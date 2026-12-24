import { useSyncExternalStore } from 'react'
import type { Side } from './book'
import type { Dealt, KindKey } from './pushback'

/**
 * What the practice card is on. Lives outside the pages, so moving between
 * Overview and Cards does not change the card in your hand.
 */
export type Step = 'sort' | 'say' | 'check'
export type Hand = Dealt & { step: Step; guess: KindKey | null; said: string; ticks: { agree?: boolean; ask?: boolean; return?: boolean }; shown: boolean; logged: boolean; since: number; unsure?: boolean }
type State = { hand: Record<Side, Hand | null>; only: KindKey[] | null; left: number }

let state: State = { hand: { cold: null, closing: null }, only: null, left: 0 }
const listeners = new Set<() => void>()
export const setDrill = (change: Partial<State>) => {
  state = { ...state, ...change }
  listeners.forEach((fn) => fn())
}
export const setHand = (side: Side, hand: Hand | null) => setDrill({ hand: { ...state.hand, [side]: hand } })
export const getDrill = () => state
export const useDrill = () => useSyncExternalStore((fn) => (listeners.add(fn), () => void listeners.delete(fn)), getDrill)

/** Start a short run: these kinds, or one line. */
export function startDrill(side: Side, { only = null, left = 5, line }: { only?: KindKey[] | null; left?: number; line?: Dealt & { unsure?: boolean } }) {
  setDrill({ only, left, hand: { ...state.hand, [side]: line ? handFor(line) : null } })
}
export const handFor = (d: Dealt & { unsure?: boolean }, step: Step = 'sort'): Hand => ({ ...d, step, guess: null, said: '', ticks: {}, shown: false, logged: false, since: Date.now() })
