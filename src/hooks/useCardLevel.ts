import { useSyncExternalStore } from 'react'
import type { CardLevel } from '../lib/deck'

const KEY = 'life-os:card-level'
const watchers = new Set<() => void>()
/** How hard the practice card is. Medium until you say otherwise. */
export const cardLevel = () => {
  const n = Number(localStorage.getItem(KEY))
  return (n >= 1 && n <= 4 ? n : 2) as CardLevel
}
export function rememberCardLevel(l: CardLevel) {
  localStorage.setItem(KEY, String(l))
  watchers.forEach((w) => w())
}
export const useCardLevel = () => [useSyncExternalStore((fn) => (watchers.add(fn), () => void watchers.delete(fn)), cardLevel), rememberCardLevel] as const
