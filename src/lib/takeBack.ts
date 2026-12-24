import type { Entry } from './outbox'
import { applyCall, type Logged, type Studio } from './sales'

/** Same facts, whatever order the database gives the keys back in. */
const flat = (o: object | null) => JSON.stringify(Object.entries(o ?? {}).filter(([, v]) => v !== undefined).sort(([a], [b]) => a.localeCompare(b)))
const data = ({ id: _, ...rest }: Studio) => rest as Entry['data']

/**
 * What has to change for a call never to have happened: the later calls with
 * that studio are worked out again without it. Null when there is nothing to
 * put back, or when the studio was changed by hand and guessing would lose that.
 */
export function withoutCall(id: string, rows: Entry[]): { put: Entry[]; del: string[] } | null {
  const row = rows.find((r) => r.id === id)
  const call = row?.data as unknown as Logged | undefined
  const studio = rows.find((r) => r.type === 'studio' && r.id === call?.studioId)
  if (!row || !call || !studio || call.before === undefined) return null
  const all = rows.filter((r) => r.type === 'call' && r.data.studioId === studio.id).sort((a, b) => a.at.localeCompare(b.at))
  const run = (from: object | null, r: Entry) => data(applyCall({ name: studio.data.name, stage: 'new', ...from, id: studio.id } as Studio, { ...r.data, id: r.id, at: r.at } as unknown as Logged, (r.data.next as string) ?? null))
  const at = all.indexOf(row)
  const later = all.slice(at + 1)

  let was = run(call.before, row)
  let now: object | null = call.before
  const put: Entry[] = []
  for (const r of later) {
    if (flat({ ...(r.data.before as object), owner: 0 }) !== flat({ ...was, owner: 0 })) return null
    was = run(was, r)
    put.push({ ...r, data: { ...r.data, before: now } })
    now = run(now, r)
  }
  if (flat({ ...studio.data, owner: 0 }) !== flat({ ...was, owner: 0 })) return null
  if (!now) return { put, del: [studio.id] }
  return { put: [...put, { ...studio, data: now as Entry['data'] }], del: [] }
}
