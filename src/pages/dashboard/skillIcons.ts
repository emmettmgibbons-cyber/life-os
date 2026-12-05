import { Brain, Code2, Dumbbell, Megaphone, type LucideIcon } from 'lucide-react'
import type { Skill } from '../../lib/progress'

export const SKILL_ICON: Record<Skill, LucideIcon> = {
  strength: Dumbbell,
  mind: Brain,
  code: Code2,
  persuasion: Megaphone,
}
