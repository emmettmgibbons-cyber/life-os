/**
 * Voice tapes. Kept in this browser first and sent to the account after.
 * Saved as plain WAV, so they still play years from now on any phone or laptop.
 */
import { check } from './account'
import { Missing, Refused } from './outbox'
import { supabase } from './supabase'

export const MAX_SECONDS = 60
const RATE = 16000
const TABLE = 'road_tapes'
/** `gone` is a tape deleted here that the account hasn't heard about yet. */
type Kept = { id: string; uid: string; mime: string; bytes: ArrayBuffer; sent: boolean; gone?: boolean }

/* ── this browser ── */
let opening: Promise<IDBDatabase> | null = null
const open = () =>
  (opening ??= new Promise<IDBDatabase>((ok, no) => {
    const r = indexedDB.open('life-os-tapes', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('tapes', { keyPath: 'id' })
    r.onsuccess = () => {
      // some phones close it in the background: open it again next time
      r.result.onclose = () => (opening = null)
      ok(r.result)
    }
    r.onerror = () => ((opening = null), no(r.error))
  }))
async function shelf<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  return new Promise<T>((ok, no) => {
    const t = db.transaction('tapes', mode)
    const r = run(t.objectStore('tapes'))
    t.oncomplete = () => ok(r.result)
    t.onerror = t.onabort = () => no(t.error ?? r.error)
  })
}
const get = (id: string) => shelf<Kept | undefined>('readonly', (s) => s.get(id))
const keep = (t: Kept) => shelf('readwrite', (s) => s.put(t))

/* ── bytes and text ── */
export function toText(bytes: ArrayBuffer) {
  const b = new Uint8Array(bytes)
  let s = ''
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000))
  return btoa(s)
}
export const toBytes = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer as ArrayBuffer

export function wav(samples: Float32Array, rate = RATE): ArrayBuffer {
  const out = new DataView(new ArrayBuffer(44 + samples.length * 2))
  const word = (at: number, s: string) => [...s].forEach((c, i) => out.setUint8(at + i, c.charCodeAt(0)))
  word(0, 'RIFF')
  out.setUint32(4, 36 + samples.length * 2, true)
  word(8, 'WAVEfmt ')
  out.setUint32(16, 16, true)
  out.setUint16(20, 1, true)
  out.setUint16(22, 1, true)
  out.setUint32(24, rate, true)
  out.setUint32(28, rate * 2, true)
  out.setUint16(32, 2, true)
  out.setUint16(34, 16, true)
  word(36, 'data')
  out.setUint32(40, samples.length * 2, true)
  samples.forEach((x, i) => out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 0x7fff, true))
  return out.buffer as ArrayBuffer
}

export type Recorded = { bytes: ArrayBuffer; mime: string; seconds: number; quiet: boolean }
/** What the microphone gave, as a WAV. If this browser can't read its own recording, it is kept as it came. */
export async function finish(blob: Blob, seconds: number): Promise<Recorded> {
  const raw = await blob.arrayBuffer()
  try {
    const ctx = new AudioContext()
    const full = await ctx.decodeAudioData(raw.slice(0)).finally(() => void ctx.close())
    const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(full.duration * RATE)), RATE)
    const src = off.createBufferSource()
    src.buffer = full
    src.connect(off.destination)
    src.start()
    const s = (await off.startRendering()).getChannelData(0)
    let peak = 0
    for (const x of s) peak = Math.max(peak, Math.abs(x))
    return { bytes: wav(s), mime: 'audio/wav', seconds: full.duration, quiet: peak < 0.01 }
  } catch {
    return { bytes: raw, mime: blob.type || 'audio/mp4', seconds, quiet: false }
  }
}

/* ── saving, playing, deleting ── */
export async function saveTape(uid: string, id: string, bytes: ArrayBuffer, mime: string) {
  try {
    await keep({ id, uid, mime, bytes, sent: false })
  } catch {
    // no room in this browser: straight to the account, or say it didn't work
    const { error, status } = await supabase.from(TABLE).upsert({ id, mime, data: toText(bytes) } as never)
    return check(error, status)
  }
  // asks the browser not to clear this away when it runs low on room
  void navigator.storage?.persist?.().catch(() => {})
  void sendTapes(uid)
}
/** From this browser, or from the account the first time. Null when it is in neither. Throws when the account can't be reached. */
export async function loadTape(uid: string, id: string): Promise<{ bytes: ArrayBuffer; mime: string } | null> {
  const here = await get(id).catch(() => undefined)
  if (here && !here.gone) return here
  try {
    const { data, error, status } = await supabase.from(TABLE).select('id,mime,data').eq('id', id)
    check(error, status)
    const row = (data as { id: string; mime: string; data: string }[] | null)?.find((r) => r.id === id)
    if (!row) return null
    const bytes = toBytes(row.data)
    await keep({ id, uid, mime: row.mime, bytes, sent: true }).catch(() => {})
    return { bytes, mime: row.mime }
  } catch (e) {
    if (e instanceof Missing) return null
    throw e
  }
}
export async function dropTape(uid: string, id: string) {
  try {
    await keep({ id, uid, mime: '', bytes: new ArrayBuffer(0), sent: false, gone: true })
  } catch {
    const { error, status } = await supabase.from(TABLE).delete().in('id', [id])
    return check(error, status)
  }
  void sendTapes(uid)
}

let busy: Promise<void> | null = null
/** Sends what the account doesn't have yet. Safe to call at any time. */
export const sendTapes = (uid: string): Promise<void> => (busy ??= send(uid).finally(() => (busy = null)))
async function send(uid: string) {
  const tried = new Set<string>()
  try {
    for (;;) {
      // one at a time: they are big
      const next = (await shelf<Kept[]>('readonly', (s) => s.getAll())).find((t) => t.uid === uid && !t.sent && !tried.has(t.id))
      if (!next) return
      tried.add(next.id)
      try {
        const { error, status } = next.gone ? await supabase.from(TABLE).delete().in('id', [next.id]) : await supabase.from(TABLE).upsert({ id: next.id, mime: next.mime, data: toText(next.bytes) } as never)
        check(error, status)
      } catch (e) {
        if (e instanceof Refused) continue
        throw e
      }
      const now = await get(next.id)
      if (next.gone && now?.gone) await shelf('readwrite', (s) => s.delete(next.id))
      else if (now && !now.gone) await keep({ ...now, sent: true })
    }
  } catch {
    // offline, or no table yet: they stay here and go next time
  }
}
/** Tapes that are only in this browser. */
export const waitingTapes = async (uid: string) => (await shelf<Kept[]>('readonly', (s) => s.getAll())).filter((t) => t.uid === uid && !t.sent && !t.gone).length
