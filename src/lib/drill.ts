import { useSyncExternalStore } from 'react'
import type { Side } from './book'
import type { Dealt, KindKey } from './pushback'

/** The card in your hand and how many are left. Lives outside the pages, so leaving and coming back changes nothing. */
export type Hand = Dealt & { flipped: boolean }
type State = { hand: Record<Side, Hand | null>; only: KindKey[] | null; left: number; total: number }

let state: State = { hand: { cold: null, closing: null }, only: null, left: 0, total: 0 }
const listeners = new Set<() => void>()
export const setDrill = (change: Partial<State>) => {
  state = { ...state, ...change }
  listeners.forEach((fn) => fn())
}
export const setHand = (side: Side, hand: Hand | null) => setDrill({ hand: { ...state.hand, [side]: hand } })
export const getDrill = () => state
export const useDrill = () => useSyncExternalStore((fn) => (listeners.add(fn), () => void listeners.delete(fn)), getDrill)

/** Start a short run: these kinds, or one line. */
export function startDrill(side: Side, { only = null, left = 5, line }: { only?: KindKey[] | null; left?: number; line?: Dealt } = {}) {
  setDrill({ only, left, total: left, hand: { ...state.hand, [side]: line ? { ...line, flipped: false } : null } })
}
