import { Activity, BookOpen, Code2, Dumbbell, Megaphone, type LucideIcon } from 'lucide-react'

const ICONS: Record<string, LucideIcon> = { workout: Dumbbell, reading: BookOpen, coding: Code2, sales: Megaphone }

/** Icon for an activity type; custom types get a generic one. */
export const typeIcon = (id: string): LucideIcon => ICONS[id] ?? Activity
