import { sound } from './sound'
import { sampleLogs } from './stats'
import { fmtX, rankFor, type Quest } from './progress'
import { useStore, VERSION_PREFIX } from './store'
import { useToast } from './toast'

/** User-facing actions: mutate the store and report back like a build system. */
export function useActions() {
  const store = useStore()
  const toast = useToast()

  const announceLevel = (level: number) => {
    const before = rankFor(level - 1)
    const after = rankFor(level)
    toast(`✓ Released: level ${level}`, 'major version bump')
    if (after.title !== before.title) toast(`✓ Promoted: ${after.title}`, `rank ${after.index + 1} of 5`)
  }

  return {
    log(kind: string, minutes: number, note?: string) {
      const k = kind.toLowerCase().replace(/\s+/g, '-')
      const m = Math.max(1, Math.min(1440, Math.round(minutes)))
      const { entry, streakExtended, streak, levelUp } = store.addLog(k, m, { note })
      sound.deploy()
      const mult = entry.multiplier && entry.multiplier > 1 ? ` (${fmtX(entry.multiplier)})` : ''
      toast(`✓ Deployed: ${k} +${entry.xp}xp${mult}`, `build ${VERSION_PREFIX}${entry.build} · ${entry.hash}`)
      if (streakExtended) toast(`✓ Streak extended → ${streak}d`)
      if (levelUp) announceLevel(levelUp)
      return entry
    },
    completeQuest(q: Quest) {
      const { entry, streakExtended, streak, levelUp } = store.addLog('quest', 0, { xp: q.bonus, skill: q.skill, quest: q.id, note: q.title })
      sound.deploy()
      toast(`✓ Quest complete: ${q.title} +${q.bonus}xp`, `build ${VERSION_PREFIX}${entry.build} · ${entry.hash}`)
      if (streakExtended) toast(`✓ Streak extended → ${streak}d`)
      if (levelUp) announceLevel(levelUp)
      return entry
    },
    reopenQuest(logId: string) {
      const e = store.removeLog(logId)
      if (e) toast(`↺ Quest reopened −${e.xp}xp`, e.note)
    },
    revert(id: string) {
      const e = store.removeLog(id)
      if (e) toast(`↺ Reverted: ${e.kind} −${e.xp}xp`, `commit ${e.hash}`)
    },
    toggleNightShift() {
      const on = !store.settings.nightShift
      store.setSettings({ nightShift: on })
      toast(on ? '✓ Night Shift enabled' : '✓ Night Shift disabled', on ? 'warm display · low light' : 'standard display')
    },
    loadSample() {
      const logs = sampleLogs()
      store.replaceLogs(logs)
      sound.deploy()
      toast(`✓ Seeded: ${logs.length} commits`, `build ${VERSION_PREFIX}${logs[0]?.build ?? 2}`)
    },
    wipe() {
      if (!window.confirm('Delete every log? This cannot be undone.')) return
      store.replaceLogs([])
      toast('✓ Wiped. Fresh repo.', `build ${VERSION_PREFIX}2`)
    },
    rename(name: string) {
      const n = name.trim().slice(0, 24)
      if (!n) return
      store.setSettings({ name: n })
      toast(`✓ Committed: name → ${n}`)
    },
    toggleSound() {
      const on = !store.settings.sound
      store.setSettings({ sound: on })
      sound.setEnabled(on)
      if (on) sound.press()
      toast(on ? '✓ Sound on' : '✓ Muted')
    },
  }
}

/** "log workout 45 leg day" | "workout 45" → parts, or null. */
export function parseLog(input: string) {
  const m = input.trim().match(/^(?:log\s+)?([a-z][\w-]*)\s+(\d{1,4})(?:\s*(?:m|min|mins|minutes))?(?:\s+(.+))?$/i)
  if (!m) return null
  return { kind: m[1].toLowerCase(), minutes: Number(m[2]), note: m[3] }
}
