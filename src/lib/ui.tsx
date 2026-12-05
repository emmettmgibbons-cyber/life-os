import { createContext, useContext } from 'react'
import type { Route } from '../hooks/useHashRoute'

type UI = {
  navigate: (r: Route) => void
  openPalette: (prefill?: string) => void
}

export const UICtx = createContext<UI>({ navigate: () => {}, openPalette: () => {} })
export const useUI = () => useContext(UICtx)
