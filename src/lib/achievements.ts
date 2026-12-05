import { Award, BookOpen, Brain, Code2, Crown, Dumbbell, Flame, Hourglass, Megaphone, Medal, Rocket, Sparkles, Target, Trophy, type LucideIcon } from 'lucide-react'
import type { Derived, Entry, Rules } from './engine'

export type AchievementDef = {
  id: string
  title: string
  desc: string
  icon: LucideIcon
  target: number
  /** current value toward `target` */
  value: (d: Derived, ctx: { entries: Entry[]; rules: Rules }) => number
}

export type Achievement = Omit<AchievementDef, 'value'> & { value: number; earned: boolean; earnedAt?: number }

const skill = (id: string) => (d: Derived) => d.skills.find((s) => s.id === id)?.level ?? 1

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first-commit', title: 'First Commit', desc: 'Log your first activity.', icon: Rocket, target: 1, value: (_, c) => c.entries.filter((e) => !e.quest).length },
  { id: 'hat-trick', title: 'Hat Trick', desc: 'Reach a 3-day streak.', icon: Flame, target: 3, value: (d) => d.bestStreak },
  { id: 'week-warrior', title: 'Week Warrior', desc: 'Reach a 7-day streak.', icon: Flame, target: 7, value: (d) => d.bestStreak },
  { id: 'unbreakable', title: 'Unbreakable', desc: 'Reach a 30-day streak.', icon: Crown, target: 30, value: (d) => d.bestStreak },
  { id: 'operator', title: 'Operator', desc: 'Reach level 5.', icon: Award, target: 5, value: (d) => d.player.level },
  { id: 'specialist', title: 'Specialist', desc: 'Reach level 10.', icon: Medal, target: 10, value: (d) => d.player.level },
  { id: 'quest-clear', title: 'Side Quest', desc: 'Complete a daily quest.', icon: Target, target: 1, value: (d) => d.questsDone },
  { id: 'full-clear', title: 'Full Clear', desc: 'Complete all 3 quests in one day.', icon: Sparkles, target: 1, value: (d) => d.fullClears },
  { id: 'questmaster', title: 'Questmaster', desc: 'Complete 25 daily quests.', icon: Trophy, target: 25, value: (d) => d.questsDone },
  { id: 'iron', title: 'Iron Body', desc: 'Strength level 5.', icon: Dumbbell, target: 5, value: skill('strength') },
  { id: 'big-brain', title: 'Big Brain', desc: 'Mind level 5.', icon: Brain, target: 5, value: skill('mind') },
  { id: 'ten-x', title: '10x Engineer', desc: 'Code level 5.', icon: Code2, target: 5, value: skill('code') },
  { id: 'closer', title: 'Closer', desc: 'Persuasion level 5.', icon: Megaphone, target: 5, value: skill('persuasion') },
  {
    id: 'bookworm',
    title: 'Bookworm',
    desc: 'Read 500 pages in total.',
    icon: BookOpen,
    target: 500,
    value: (d) => d.items.reduce((a, i) => a + (i.unit === 'pages' && !i.quest ? i.amount : 0), 0),
  },
  {
    id: 'deep-session',
    title: 'Deep Session',
    desc: 'Log 120+ minutes in a single entry.',
    icon: Hourglass,
    target: 120,
    value: (d) => d.items.reduce((a, i) => Math.max(a, i.unit === 'minutes' ? i.amount : 0), 0),
  },
]

export const ACHIEVEMENT_COUNT = ACHIEVEMENTS.length

export function evaluateAchievements(d: Derived, entries: Entry[], rules: Rules, earnedAt: Record<string, number> = {}): Achievement[] {
  return ACHIEVEMENTS.map(({ value, ...a }) => {
    const v = value(d, { entries, rules })
    return { ...a, value: Math.min(v, a.target), earned: v >= a.target, earnedAt: earnedAt[a.id] }
  })
}
