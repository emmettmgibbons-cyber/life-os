import { useEffect, useState } from 'react'
import { check, useOutbox } from './account'
import { Refused } from './outbox'
import { supabase } from './supabase'

/**
 * The road and its tapes are no longer in the app, but this device may still hold some that never
 * reached the account. They are sent, so nothing written before is lost.
 */
type Kept = { id: string; uid: string; mime: string; bytes: ArrayBuffer; sent: boolean; gone?: boolean }
const roadKey = (uid: string) => `life-os:road:v1:${uid}`

const done = <T,>(r: IDBRequest<T>) => new Promise<T>((ok, no) => ((r.onsuccess = () => ok(r.result)), (r.onerror = () => no(r.error))))
function text(bytes: ArrayBuffer) {
  const b = new Uint8Array(bytes)
  let s = ''
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000))
  return btoa(s)
}
async function sendTapes(uid: string) {
  if (!(await indexedDB.databases()).some((d) => d.name === 'life-os-tapes')) return
  const db = await done(indexedDB.open('life-os-tapes', 1))
  const shelf = (mode: IDBTransactionMode) => db.transaction('tapes', mode).objectStore('tapes')
  try {
    for (const t of await done(shelf('readonly').getAll() as IDBRequest<Kept[]>)) {
      if (t.uid !== uid || t.sent) continue
      try {
        const { error, status } = t.gone ? await supabase.from('road_tapes').delete().in('id', [t.id]) : await supabase.from('road_tapes').upsert({ id: t.id, mime: t.mime, data: text(t.bytes) } as never)
        check(error, status)
      } catch (e) {
        if (e instanceof Refused) continue
        throw e
      }
      await (t.gone ? done(shelf('readwrite').delete(t.id)) : done(shelf('readwrite').put({ ...t, sent: true })))
    }
  } finally {
    db.close()
  }
}

function SendRoad({ uid }: { uid: string }) {
  useOutbox(roadKey(uid), 'road')
  return null
}
export function Leftovers({ uid }: { uid: string }) {
  const [road] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(roadKey(uid)) ?? 'null')?.queue?.length > 0
    } catch {
      return false
    }
  })
  useEffect(() => {
    // offline, or no table for them: they stay here and go next time
    const send = () => void sendTapes(uid).catch(() => {})
    send()
    window.addEventListener('online', send)
    return () => window.removeEventListener('online', send)
  }, [uid])
  return road ? <SendRoad uid={uid} /> : null
}
