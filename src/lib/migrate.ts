import type { LegacyData } from './types'

const read = (k: string): unknown => {
  try {
    const raw = localStorage.getItem(`life-os:${k}`)
    return raw === null ? null : JSON.parse(raw)
  } catch {
    return null
  }
}

/** What the earlier browser-only version left in this browser, if anything. */
export function readLocalLegacy(): { data: Omit<LegacyData, 'migrated_at'>; name: string } | null {
  const entries = read('entries')
  if (!Array.isArray(entries) || entries.length === 0) return null
  const settings = read('settings') as { name?: string } | null
  return { data: { entries, rules: read('rules'), settings, build: read('build') }, name: typeof settings?.name === 'string' ? settings.name : '' }
}

/**
 * Merge this browser's old entries into what is already stored in the account.
 * Entries are matched by id, so running it from several devices never duplicates or drops any.
 * Returns null when the account already holds everything.
 */
export function mergeLegacy(stored: LegacyData | null, local: Omit<LegacyData, 'migrated_at'>): LegacyData | null {
  if (!stored) return { ...local, migrated_at: new Date().toISOString() }
  const key = (e: { id?: string }) => e.id ?? JSON.stringify(e)
  const seen = new Set(stored.entries.map(key))
  const extra = local.entries.filter((e) => !seen.has(key(e)))
  if (extra.length === 0) return null
  return { ...stored, entries: [...stored.entries, ...extra], migrated_at: new Date().toISOString() }
}
