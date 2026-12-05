import { sound } from './sound'
import { slug, UNIT_ONE, UNIT_SHORT, type ActivityType, type Entry, type Item, type Unit } from './engine'
import { fmtX, inferSkill, rankFor, SKILL_LABEL, type Quest } from './progress'
import { useStore, VERSION_PREFIX, type AddResult, type EntryPatch, type ExportBlob } from './store'
import { useToast } from './toast'

export const fmtAmount = (amount: number, unit: Unit | null) =>
  unit ? `${amount} ${amount === 1 ? UNIT_ONE[unit] : UNIT_SHORT[unit]}` : ''

/** Find a type by id, label or slug (case-insensitive). */
export function matchType(types: ActivityType[], name: string) {
  const n = name.trim().toLowerCase()
  const s = slug(n)
  return types.find((t) => t.id === n || t.label.toLowerCase() === n || t.id === s)
}

/** User-facing actions: mutate the store and report back like a build system. */
export function useActions() {
  const store = useStore()
  const toast = useToast()

  const announce = (r: AddResult) => {
    if (r.streakExtended && r.streak > 1) toast(`✓ Streak extended → ${r.streak}d`)
    if (r.levelUp) toast(`✓ Released: level ${r.levelUp}`, 'major version bump')
    if (r.rankUp) toast(`✓ Promoted: ${r.rankUp}`, `rank ${rankFor(r.levelUp ?? 1).index + 1} of 5`)
    for (const s of r.skillUps) toast(`✓ ${SKILL_LABEL[s.id as keyof typeof SKILL_LABEL]} → lv ${s.level}`, 'skill up')
  }

  /** Existing type for a name, or a new custom one (minutes, 1 XP/min, skill guessed from the name). */
  const ensureType = (name: string, partial?: Partial<ActivityType>) => {
    const found = matchType(store.rules.types, name)
    if (found) return { type: found, created: false }
    const label = name.trim().replace(/[-_]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase()).slice(0, 24)
    const type = store.createType(label, { skill: inferSkill(name), ...partial })
    return { type, created: true }
  }

  const undoDelete = (e: Entry, label: string) =>
    toast(`↺ Reverted: ${label}`, `commit ${e.hash}`, {
      label: 'Undo',
      run: () => {
        store.restoreEntry(e)
        toast('✓ Restored', `commit ${e.hash}`)
      },
    })

  return {
    ensureType,

    log(input: { type: string; amount: number; note?: string; date?: string }) {
      const { type, created } = ensureType(input.type)
      if (created) toast(`✓ New type: ${type.label}`, `${type.xpPerUnit} xp/${UNIT_ONE[type.unit]} · ${SKILL_LABEL[type.skill]}`)
      const amount = Math.max(1, Math.min(9999, Math.round(input.amount)))
      const r = store.addEntry({ type: type.id, amount, note: input.note, date: input.date })
      sound.deploy()
      const mult = r.item.mult > 1 ? ` (${fmtX(r.item.mult)})` : ''
      toast(`✓ Deployed: ${type.label} ${fmtAmount(amount, type.unit)} +${r.item.xp}xp${mult}`, `build ${VERSION_PREFIX}${r.item.build} · ${r.item.hash}`)
      announce(r)
      return r.item
    },

    update(id: string, patch: EntryPatch) {
      const it = store.updateEntry(id, patch)
      if (it) toast(`✓ Amended: ${it.label} ${fmtAmount(it.amount, it.unit)} → ${it.xp}xp`, `commit ${it.hash}`)
      return it
    },

    remove(item: Item) {
      const e = store.deleteEntry(item.id)
      if (e) undoDelete(e, `${item.quest ? item.quest.title : item.label} −${item.xp}xp`)
    },

    completeQuest(q: Quest) {
      const r = store.addEntry({ type: 'quest', amount: 0, quest: { id: q.id, title: q.title, bonus: q.bonus, skill: q.skill } })
      sound.deploy()
      toast(`✓ Quest complete: ${q.title} +${q.bonus}xp`, `build ${VERSION_PREFIX}${r.item.build} · ${r.item.hash}`)
      announce(r)
      return r.item
    },

    reopenQuest(id: string) {
      const e = store.deleteEntry(id)
      if (e?.quest) toast(`↺ Quest reopened −${e.quest.bonus}xp`, e.quest.title)
    },

    toggleNightShift() {
      const on = !store.settings.nightShift
      store.setSettings({ nightShift: on })
      toast(on ? '✓ Night Shift enabled' : '✓ Night Shift disabled', on ? 'warm display · low light' : 'standard display')
    },

    toggleSound() {
      const on = !store.settings.sound
      store.setSettings({ sound: on })
      sound.setEnabled(on)
      if (on) sound.press()
      toast(on ? '✓ Sound on' : '✓ Muted')
    },

    rename(name: string) {
      const n = name.trim().slice(0, 24)
      if (!n) return
      store.setSettings({ name: n })
      toast(`✓ Committed: name → ${n}`)
    },

    wipe() {
      if (!window.confirm('Delete every entry? Rules and settings stay. This cannot be undone.')) return
      store.wipe()
      toast('✓ Wiped. Fresh repo.', `build ${VERSION_PREFIX}2`)
    },

    exportJson() {
      const blob = new Blob([JSON.stringify(store.exportData(), null, 2)], { type: 'application/json' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `life-os-${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
      toast(`✓ Exported ${store.entries.length} entries`, a.download)
    },

    async importJson(file: File) {
      try {
        const blob = JSON.parse(await file.text()) as ExportBlob
        if (blob.app !== 'life-os' || !Array.isArray(blob.entries) || !blob.rules) throw new Error('not a Life OS export')
        if (store.entries.length && !window.confirm(`Replace your ${store.entries.length} entries with ${blob.entries.length} from this file?`)) return
        store.importData(blob)
        toast(`✓ Imported ${blob.entries.length} entries`, file.name)
      } catch (err) {
        toast('✕ Import failed', err instanceof Error ? err.message : 'unreadable file')
      }
    },
  }
}

/**
 * "log reading 20 pages chapter 3" | "workout 45" | "log deep work 60m" → parts, or null.
 * The unit word is optional and only checked loosely; the type decides the real unit.
 */
export function parseLog(input: string) {
  const m = input
    .trim()
    .match(/^(?:log\s+)?([a-z][a-z0-9 _-]*?)\s+(\d{1,4})(?:\s*(m|min|mins|minutes|p|pg|pgs|page|pages|r|rep|reps)\b)?(?:\s+(.+))?$/i)
  if (!m) return null
  return { type: m[1].trim().toLowerCase(), amount: Number(m[2]), note: m[4] }
}
