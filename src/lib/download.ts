import { today } from './format'
import { supabase } from './supabase'

/** Everything in the account, including what earlier versions of the app saved. */
const TABLES = ['frameworks', 'framework_parts', 'cards', 'note_areas', 'notes', 'activity', 'funnel_stages', 'funnel_skills', 'funnel_lines', 'funnel_notes', 'coach_memory', 'holdings', 'income', 'skill_nodes', 'settings', 'sales_log', 'road', 'road_tapes']
// tapes are big, so only a few at a time
const pageFor = (table: string) => (table === 'road_tapes' ? 3 : 1000)

async function all(table: string): Promise<unknown[] | null> {
  const rows: unknown[] = []
  const PAGE = pageFor(table)
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from(table).select('*').order(table === 'settings' ? 'user_id' : 'id').range(from, from + PAGE - 1)
    // a table this database never had is simply left out
    if (error && (error.code === 'PGRST205' || error.code === '42P01')) return null
    if (error) throw new Error(error.message)
    rows.push(...data)
    if (data.length < PAGE) return rows
  }
}

export async function downloadCopy(device: unknown[], road: unknown[] = []) {
  const out: Record<string, unknown[]> = {}
  for (const [i, rows] of (await Promise.all(TABLES.map(all))).entries()) if (rows) out[TABLES[i]] = rows
  // practice and calls that may not have reached the account yet
  if (device.length) out.sales_log_on_this_device = device
  if (road.length) out.road_on_this_device = road
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }))
  a.download = `life-os-${today()}.json`
  a.click()
  URL.revokeObjectURL(a.href)
}
