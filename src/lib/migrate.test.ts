import { describe, expect, it } from 'vitest'
import { mergeLegacy } from './migrate'

const local = (ids: string[]) => ({ entries: ids.map((id) => ({ id, type: 'coding', amount: 30 })), rules: { types: [] }, settings: { name: 'Sam' }, build: 7 })

describe('mergeLegacy', () => {
  it('stores everything on first migration', () => {
    const out = mergeLegacy(null, local(['a', 'b']))!
    expect(out.entries).toHaveLength(2)
    expect(out.rules).toEqual({ types: [] })
    expect(out.build).toBe(7)
    expect(out.migrated_at).toBeTruthy()
  })
  it('does nothing when the account already has every entry', () => {
    const stored = mergeLegacy(null, local(['a', 'b']))!
    expect(mergeLegacy(stored, local(['a', 'b']))).toBeNull()
  })
  it('adds entries from a second device without duplicating or dropping any', () => {
    const stored = mergeLegacy(null, local(['a', 'b']))!
    const out = mergeLegacy(stored, local(['b', 'c']))!
    expect(out.entries.map((e) => e.id)).toEqual(['a', 'b', 'c'])
  })
})
