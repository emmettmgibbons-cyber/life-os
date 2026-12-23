import { useMemo } from 'react'
import { today } from '../lib/format'
import { useBook } from '../lib/store'
import { streakOf } from '../lib/streak'

export function useStreak() {
  const { activity } = useBook().book
  const day = today()
  return useMemo(() => streakOf(activity.map((a) => a.day), day), [activity, day])
}
