import { Mic, Pause, Play, Square } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '../../lib/cn'
import { dayLabel } from '../../lib/format'
import { partFor, type Tape } from '../../lib/road'
import { useRoad } from '../../lib/roadStore'
import { finish, MAX_SECONDS, type Recorded } from '../../lib/tapes'
import { stopNow } from '../../lib/voice'
import { Button, Select } from '../../ui'
import { DeleteButton } from '../parts'
import type { Say } from './bits'

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
/** Only one tape talks at a time. */
let playing: HTMLAudioElement | null = null

function Sound({ name, load, seconds }: { name: string; load: () => Promise<{ bytes: ArrayBuffer; mime: string } | null>; seconds: number }) {
  const el = useRef<HTMLAudioElement>(null)
  const [src, setSrc] = useState<string>()
  const [problem, setProblem] = useState('')
  const [on, setOn] = useState(false)
  const [at, setAt] = useState(0)
  const [again, retry] = useState(0)
  useEffect(() => {
    let url = ''
    let left = false
    setProblem('')
    load().then(
      (t) => {
        if (left) return
        if (!t) return setProblem('The sound isn’t on this device. It’s on the one you recorded it with.')
        setSrc((url = URL.createObjectURL(new Blob([t.bytes], { type: t.mime }))))
      },
      () => !left && setProblem('Couldn’t get this one. Check your connection.'),
    )
    return () => {
      left = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [again])
  const toggle = () => {
    const a = el.current!
    if (!a.paused) return a.pause()
    if (playing !== a) playing?.pause()
    playing = a
    a.play().catch(() => setProblem('This browser can’t play it.'))
  }
  return (
    <div className="mt-2">
      {/* its own timer only: the length in the file can be wrong in some browsers */}
      <audio ref={el} src={src} preload="auto" onPlay={() => setOn(true)} onPause={() => setOn(false)} onEnded={() => (setOn(false), setAt(0))} onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)} />
      <button type="button" disabled={!src} onClick={toggle} aria-label={`${on ? 'Pause' : 'Play'} ${name}`} className="flex h-12 w-full items-center gap-3 rounded-full bg-white/[0.06] px-4 text-[14px] text-text transition-colors hover:bg-white/[0.1] disabled:opacity-50">
        {on ? <Pause aria-hidden size={16} fill="currentColor" /> : <Play aria-hidden size={16} fill="currentColor" />}
        <span aria-hidden className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-white/15">
          <span className="block h-full rounded-full bg-text" style={{ width: `${Math.min(100, (at / Math.max(1, seconds)) * 100)}%` }} />
        </span>
        <span className="num text-[13px] text-text-2">{clock(on || at ? at : seconds)}</span>
      </button>
      {problem && (
        <p className="mt-2 text-[13px] leading-snug text-text-2">
          {problem}{' '}
          <button type="button" onClick={() => retry((n) => n + 1)} className="underline underline-offset-4">
            Try again
          </button>
        </p>
      )}
    </div>
  )
}

const WHY: Record<string, string> = {
  NotAllowedError: 'The microphone is off for this page. Turn it on in your browser’s settings, then try again.',
  NotFoundError: 'There’s no microphone on this device.',
  NotReadableError: 'Another app is using the microphone. Close it and try again.',
}

function Recorder({ n, part, close, saved, say }: { n: number; part: string; close: () => void; saved: () => void; say: Say }) {
  const { addTape } = useRoad()
  const [state, setState] = useState<'ready' | 'starting' | 'on' | 'working' | 'done'>('ready')
  const [secs, setSecs] = useState(0)
  const [error, setError] = useState('')
  const [tape, setTape] = useState<Recorded | null>(null)
  const [saving, setSaving] = useState(false)
  const rec = useRef<MediaRecorder | null>(null)
  const alive = useRef(true)
  const letGo = () => rec.current?.stream.getTracks().forEach((t) => t.stop())
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      if (rec.current?.state === 'recording') rec.current.stop()
      letGo()
    }
  }, [])
  useEffect(() => {
    if (state !== 'on') return
    const from = Date.now()
    const t = window.setInterval(() => {
      const s = (Date.now() - from) / 1000
      setSecs(s)
      if (s >= MAX_SECONDS && rec.current?.state === 'recording') rec.current.stop()
    }, 200)
    return () => window.clearInterval(t)
  }, [state])

  const start = async () => {
    setError('')
    setTape(null)
    setSecs(0)
    setState('starting')
    stopNow()
    playing?.pause()
    try {
      if (!navigator.mediaDevices || typeof MediaRecorder === 'undefined') throw new Error('old')
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!alive.current) return stream.getTracks().forEach((t) => t.stop())
      const r = new MediaRecorder(stream)
      const bits: Blob[] = []
      const from = Date.now()
      r.ondataavailable = (e) => e.data.size && bits.push(e.data)
      r.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop())
        if (!alive.current) return
        setState('working')
        const got = await finish(new Blob(bits, { type: r.mimeType }), (Date.now() - from) / 1000)
        if (!alive.current) return
        setTape(got)
        setState('done')
      }
      rec.current = r
      r.start()
      setState('on')
    } catch (e) {
      setState('ready')
      setError(WHY[(e as Error).name] ?? 'This browser can’t record. Try Chrome or Safari.')
    }
  }
  return (
    <div role="group" aria-label={`Record Tape ${n}`} className="mt-4 rounded-[16px] border border-line-2 p-4">
      <h3 className="text-[16px]">Tape {n}</h3>
      <p className="mt-1 text-[14px] leading-relaxed text-text">This is only you, talking alone. Never record a call.</p>
      <p className="mt-1 text-[13px] leading-relaxed text-text-2">Say your opener, the same words every time. It stops by itself after a minute.</p>
      {error && (
        <p role="alert" className="mt-3 text-[14px] leading-snug text-neg">
          {error}
        </p>
      )}
      {state === 'done' && tape && (
        <>
          {tape.quiet && (
            <p role="alert" className="mt-3 text-[14px] text-text">
              That one came out silent. Check your microphone and do it again.
            </p>
          )}
          <Sound name="what you just recorded" seconds={tape.seconds} load={async () => tape} />
        </>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {state === 'on' ? (
          <Button variant="primary" onClick={() => rec.current?.stop()} className="num h-12 flex-1 !rounded-full !text-[15px]">
            <Square aria-hidden size={13} fill="currentColor" /> Stop {clock(secs)}
          </Button>
        ) : state === 'done' && tape ? (
          <>
            <Button
              variant="primary"
              disabled={saving}
              className="h-12 flex-1 !rounded-full !text-[15px]"
              onClick={async () => {
                setSaving(true)
                try {
                  await addTape(tape, part)
                  saved()
                  say({ text: `Tape ${n} is saved.` })
                  close()
                } catch {
                  setSaving(false)
                  setError('This browser has no room for it, or blocks saving. Nothing was saved. Free up some space and tap Keep it again.')
                }
              }}
            >
              Keep it
            </Button>
            <Button onClick={start} className="h-12 !rounded-full !px-5 !text-[15px]">
              Do it again
            </Button>
          </>
        ) : (
          <Button variant="primary" disabled={state !== 'ready'} onClick={start} className="h-12 flex-1 !rounded-full !text-[15px]">
            <Mic aria-hidden size={16} strokeWidth={1.8} /> {state === 'starting' ? 'Getting ready…' : state === 'working' ? 'One second…' : 'Start recording'}
          </Button>
        )}
        {state !== 'on' && (
          <Button variant="ghost" onClick={close} className="h-12 !text-[14px]">
            Cancel
          </Button>
        )}
      </div>
    </div>
  )
}

/** Tape 1 on one side, any later one on the other. */
export function Tapes({ today, say }: { today: string; say: Say }) {
  const { road, tape, dropTape } = useRoad()
  const [recording, setRecording] = useState(false)
  const [pick, setPick] = useState<string | null>(null)
  const [first, ...rest] = road.tapes
  const other = rest.find((t) => t.id === pick) ?? rest.at(-1)
  const n = Math.max(0, ...road.tapes.map((t) => t.n)) + 1
  const part = (t: Tape) => road.parts.find((p) => p.key === t.part)?.name
  const one = (t: Tape, head?: boolean) => (
    <div key={t.id} className="min-w-0">
      {head ? (
        <Select aria-label="Which tape to compare" value={t.id} onChange={(e) => setPick(e.target.value)} className="h-9 pointer-coarse:h-11">
          {rest.map((x) => (
            <option key={x.id} value={x.id}>
              Tape {x.n}
            </option>
          ))}
        </Select>
      ) : (
        <p className="flex h-9 items-center text-[15px] text-text">Tape {t.n}</p>
      )}
      <Sound key={t.id} name={`Tape ${t.n}`} seconds={t.seconds} load={() => tape(t.id)} />
      <div className="mt-1 flex items-start justify-between gap-1">
        <p className="pt-2 text-[13px] leading-snug text-text-2">
          {dayLabel(t.on)}
          <br />
          {part(t)}
        </p>
        <DeleteButton label={`Tape ${t.n}`} onDelete={() => dropTape(t.id).then(() => say({ text: `Tape ${t.n} is deleted.` }), () => say({ text: `Tape ${t.n} couldn’t be deleted. Check your connection and try again.` }))} />
      </div>
    </div>
  )
  return (
    <section id="tapes" className="panel scroll-mt-[calc(var(--nav-h)+16px)] p-5">
      <h2 className="text-[18px]">Your tapes</h2>
      <p className="mt-1.5 text-[14px] leading-relaxed text-text-2">Make one now and one at the end of each part. Then play them side by side.</p>
      {first && (
        <div className={cn('mt-4 grid gap-4', other ? 'grid-cols-2' : 'grid-cols-1')}>
          {one(first)}
          {other && one(other, rest.length > 1)}
        </div>
      )}
      {recording ? (
        <Recorder n={n} part={partFor(road.parts, today)?.key ?? ''} say={say} close={() => setRecording(false)} saved={() => setPick(null)} />
      ) : (
        <Button variant={first ? 'quiet' : 'primary'} onClick={() => setRecording(true)} className="mt-4 h-11 w-full !rounded-full !text-[14px]">
          Record Tape {n}
        </Button>
      )}
    </section>
  )
}
