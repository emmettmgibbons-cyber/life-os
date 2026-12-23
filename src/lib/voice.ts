import { useSyncExternalStore } from 'react'
import { compose, dedupe, flat, type Heard, type Style } from './dictation'

/**
 * Voice typing with the speech recognition built into the browser.
 * One field listens at a time. Words are written into the field as real input,
 * so every page keeps saving the way it already does.
 */
type Alternative = { transcript: string }
type Result = { isFinal: boolean; 0: Alternative }
type ResultEvent = { results: ArrayLike<Result> }
type Recognition = {
  lang: string
  continuous: boolean
  interimResults: boolean
  start(): void
  stop(): void
  abort(): void
  onstart: (() => void) | null
  onresult: ((e: ResultEvent) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
}
type Engine = new () => Recognition
export type TextBox = HTMLInputElement | HTMLTextAreaElement
export type VoiceState = { el: TextBox | null; status: 'off' | 'starting' | 'on' | 'stopping'; hearing: boolean; problem: string }

const LONG_PAUSE = 2500
const GIVE_UP = 60_000
// with "Desktop site" on, Android calls itself plain Linux
const android = /Android/i.test(navigator.userAgent) || (/Linux/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
const safari = /^((?!Chrome|Chromium|Android|CriOS|Edg).)*Safari/i.test(navigator.userAgent) || /iPhone|iPad/i.test(navigator.userAgent)
const engine = () => {
  const w = window as unknown as { SpeechRecognition?: Engine; webkitSpeechRecognition?: Engine }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

const PROBLEMS: Record<string, string> = {
  none: 'This browser has no voice typing. Use Chrome, Edge or Safari, or the microphone on your phone’s keyboard.',
  'not-allowed': 'The microphone is blocked. Allow it for this site in your browser’s settings, then try again.',
  'service-not-allowed': 'Voice typing is turned off on this device. On iPhone, turn on Dictation in Settings, General, Keyboard.',
  'audio-capture': 'No microphone found. Check that it is plugged in and turned on.',
  network: 'Voice typing could not connect. Check your internet, or try Chrome or Safari.',
  'language-not-supported': 'Your browser cannot type by voice in this language.',
  quiet: 'Stopped, because it went quiet. Press the microphone to carry on.',
  full: 'This box is full.',
  broken: 'Voice typing stopped working. Press the microphone to try again.',
}

const OFF: VoiceState = { el: null, status: 'off', hearing: false, problem: '' }
let state = OFF
const watchers = new Set<() => void>()
const show = (change: Partial<VoiceState>) => {
  state = { ...state, ...change }
  watchers.forEach((w) => w())
}

type Session = {
  el: TextBox
  style: Style
  rec: Recognition | null
  /** What was in the field on each side of the cursor when this stretch began. */
  before: string
  after: string
  /** Finished stretches, then what the current recogniser has heard. */
  done: Heard[]
  live: Heard[]
  /** What the field should hold, to notice when someone else changes it. */
  wrote: string
  cursor: number
  heardAt: number
  startedAt: number
  fails: number
  worked: boolean
  /** Results already moved to `done`, and the words of the last one. */
  skip: number
  moved: string
  timer: number
  tidyUp: () => void
}
let now: Session | null = null
let writing = false
/** Waiting for the last words before saving. */
let waiting: (() => void)[] = []

function anchor(s: Session) {
  const { el } = s
  const end = el.value.length
  const mine = document.activeElement === el
  s.before = el.value.slice(0, mine ? (el.selectionStart ?? end) : end)
  s.after = mine ? el.value.slice(el.selectionEnd ?? end) : ''
  s.done = []
  s.live = []
  s.wrote = el.value
  s.cursor = mine ? (el.selectionStart ?? end) : end
}

/** Put the words in the field the way typing would. */
function write(s: Session, finished = false) {
  const { el } = s
  const heard = [...s.done, ...s.live]
  if (!heard.length) return
  let said = compose(heard, s.before, s.after, { ...s.style, done: finished })
  const room = el.maxLength >= 0 ? el.maxLength - s.before.length - s.after.length : Infinity
  const full = said.length > room
  if (full) said = said.slice(0, Math.max(0, room))
  const value = s.before + said + s.after
  if (value !== el.value) {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
    writing = true
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value)
    el.dispatchEvent(new Event('input', { bubbles: true }))
    writing = false
  }
  s.wrote = el.value
  s.cursor = Math.min(s.before.length + said.length, el.value.length)
  if (document.activeElement === el) el.setSelectionRange(s.cursor, s.cursor)
  // keep the newest words in view
  if (!s.after) el.scrollTop = el.scrollHeight
  if (full) end(s, 'full')
}

function end(s: Session, problem = '') {
  if (now !== s) return
  now = null
  window.clearTimeout(s.timer)
  s.tidyUp()
  const { rec } = s
  s.rec = null
  try {
    rec?.abort()
  } catch {
    /* already stopped */
  }
  show({ ...OFF, el: problem ? s.el : null, problem: PROBLEMS[problem] ?? problem })
  // the page takes in the last words first
  const next = waiting
  waiting = []
  if (next.length) window.setTimeout(() => next.forEach((f) => f()))
}

function listen(s: Session) {
  const Engine = engine()!
  const rec = new Engine()
  s.rec = rec
  s.startedAt = Date.now()
  s.skip = 0
  s.moved = ''
  rec.lang = navigator.language || 'en-US'
  rec.interimResults = true
  // Android repeats itself in one long session, so there it listens in short ones, back to back
  rec.continuous = !android
  const mine = () => now === s && s.rec === rec
  rec.onstart = () => {
    if (mine() && state.status === 'starting') show({ status: 'on' })
  }
  rec.onresult = (e) => {
    if (!mine()) return
    // the field was taken away, or something else changed it
    if (!s.el.isConnected) return end(s)
    if (s.el.value !== s.wrote) return again(s)
    const t = Date.now()
    // iPhones can start their guess over after a pause: what was there before is finished, not replaced
    const newest = e.results[e.results.length - 1]
    const guess = flat(newest?.[0].transcript ?? '')
    const old = flat(s.live.at(-1)?.text ?? '')
    if (safari && !newest?.isFinal && guess && t - s.heardAt > 700 && old.split(/\s+/).length > 3 && guess.length < old.length / 2 && guess.split(' ')[0] !== old.split(' ')[0] && e.results.length - s.skip <= s.live.length) {
      s.done.push(...s.live)
      s.live = []
      s.skip = e.results.length - 1
      s.moved = old
    }
    // the final version has it all after all
    if (s.moved && guess.startsWith(s.moved)) {
      s.done.pop()
      s.moved = ''
    }
    const texts = dedupe(Array.from(e.results, (r) => r[0].transcript).slice(s.skip).filter((x) => x.trim()), android)
    if (!texts.length) return
    const quiet = t - s.heardAt > LONG_PAUSE
    s.live = texts.map((text, i) => ({ text, pause: s.live[i]?.pause ?? (quiet && s.done.length + i > 0) }))
    s.heardAt = t
    s.fails = 0
    s.worked = true
    if (!state.hearing || state.status === 'starting') show({ hearing: true, ...(state.status === 'starting' && { status: 'on' as const }) })
    write(s)
  }
  rec.onerror = (e) => {
    if (!mine() || e.error === 'no-speech' || e.error === 'aborted') return
    // the phone may not have let go of the microphone yet: try again a few times
    if (e.error === 'audio-capture' && s.worked) return
    // it worked a moment ago, so this is not about permission
    end(s, e.error in PROBLEMS && !(e.error === 'not-allowed' && s.worked) ? e.error : 'broken')
  }
  // browsers stop by themselves after a while; carry on until told to stop
  rec.onend = () => {
    if (!mine()) return
    s.rec = null
    s.done.push(...s.live)
    s.live = []
    if (!s.el.isConnected) return end(s)
    if (state.status === 'stopping') return finish(s)
    if (Date.now() - s.heardAt > GIVE_UP) return finish(s, 'quiet')
    s.fails = Date.now() - s.startedAt < 1000 ? s.fails + 1 : 0
    if (s.fails > 5) return finish(s, 'broken')
    s.timer = window.setTimeout(() => now === s && listen(s), s.fails ? 400 : 80)
  }
  try {
    rec.start()
  } catch {
    end(s, 'broken')
  }
}

function finish(s: Session, problem = '') {
  if (now !== s) return
  if (s.el.isConnected && s.el.value === s.wrote) write(s, true)
  end(s, problem)
}

/** You typed, or moved the cursor: keep what is there and carry on from the new spot. */
function again(s: Session) {
  if (now !== s) return
  window.clearTimeout(s.timer)
  const { rec } = s
  s.rec = null
  try {
    rec?.abort()
  } catch {
    /* already stopped */
  }
  anchor(s)
  if (state.status === 'stopping') return end(s)
  // wait for a gap in the typing before listening again
  s.timer = window.setTimeout(() => {
    if (now !== s) return
    if (!s.el.isConnected) return end(s)
    anchor(s)
    listen(s)
  }, 350)
}

export function startVoice(el: TextBox, style: Style) {
  if (now) stopNow()
  if (!engine()) return show({ ...OFF, el, problem: PROBLEMS.none })
  const s: Session = { el, style, rec: null, before: '', after: '', done: [], live: [], wrote: '', cursor: 0, heardAt: Date.now(), startedAt: 0, fails: 0, worked: false, skip: 0, moved: '', timer: 0, tidyUp: () => {} }
  anchor(s)
  const onInput = (e: Event) => {
    if (!writing && e.target === el) again(s)
  }
  const onMove = () => {
    if (writing || document.activeElement !== el || el.value !== s.wrote || (el.selectionStart === s.cursor && el.selectionEnd === s.cursor)) return
    // nothing said yet: just start from the new spot
    if (s.done.length + s.live.length === 0) anchor(s)
    else again(s)
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return
    // the first Esc only stops listening; it does not close or undo anything
    e.preventDefault()
    e.stopImmediatePropagation()
    stopVoice()
  }
  const onHide = () => document.visibilityState === 'hidden' && finish(s)
  el.addEventListener('input', onInput)
  document.addEventListener('selectionchange', onMove)
  el.addEventListener('click', onMove)
  el.addEventListener('keyup', onMove)
  window.addEventListener('keydown', onKey, true)
  document.addEventListener('visibilitychange', onHide)
  // a field that closes takes the microphone with it, even in silence
  const gone = window.setInterval(() => !el.isConnected && end(s), 500)
  s.tidyUp = () => {
    el.removeEventListener('input', onInput)
    document.removeEventListener('selectionchange', onMove)
    el.removeEventListener('click', onMove)
    el.removeEventListener('keyup', onMove)
    window.removeEventListener('keydown', onKey, true)
    document.removeEventListener('visibilitychange', onHide)
    window.clearInterval(gone)
  }
  now = s
  show({ el, status: 'starting', hearing: false, problem: '' })
  listen(s)
}

/** Stop listening, and wait a moment for the last few words. */
export function stopVoice() {
  const s = now
  if (!s || state.status === 'stopping') return
  if (!s.rec) return finish(s)
  show({ status: 'stopping' })
  window.clearTimeout(s.timer)
  s.timer = window.setTimeout(() => finish(s), 2000)
  try {
    s.rec.stop()
  } catch {
    finish(s)
  }
}

/** Stop at once with the words already on screen. For when they are about to be saved. */
export function stopNow() {
  if (now) end(now)
}

/** Stop listening, then do this once the last words are in the field. */
export function afterVoice(f: () => void) {
  waiting.push(f)
  stopVoice()
}
/** Saving while still talking: true when the form will send itself in a moment, with the last words in it. */
export function sendAfterVoice(form: HTMLFormElement): boolean {
  if (!now) return false
  afterVoice(() => form.isConnected && form.requestSubmit())
  return true
}

export const toggleVoice = (el: TextBox, style: Style) => (now?.el === el ? stopVoice() : startVoice(el, style))
export const isListening = (el: Element) => now?.el === el

export const useVoice = () =>
  useSyncExternalStore(
    (w) => {
      watchers.add(w)
      return () => watchers.delete(w)
    },
    () => state,
  )
