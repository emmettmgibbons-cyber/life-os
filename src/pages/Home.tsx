import { useEffect, useMemo, useState } from 'react'
import { go } from '../hooks/useHashRoute'
import { cn } from '../lib/cn'
import { deckOf } from '../lib/deck'
import { getDrill, startDrill } from '../lib/drill'
import { dayKey } from '../lib/format'
import { lessonSeen } from '../lib/lesson'
import { useLog } from '../lib/log'
import { currentWeek } from '../lib/road'
import { useRoad } from '../lib/roadStore'
import type { Studio } from '../lib/sales'
import { useBook } from '../lib/store'
import { todayFor } from '../lib/today'
import { Column } from './bare'
import { DARK, Paper } from './road/bits'

/** One thing to do, and one button that does it. */
export function Home({ log }: { log: (s?: Studio) => void }) {
  const { view: book, side, setSide } = useBook()
  const { tries, lines, calls, studios, sales } = useLog()
  const { road } = useRoad()
  const [now, tick] = useState(() => new Date())
  useEffect(() => {
    const t = window.setInterval(() => tick(new Date()), 60_000)
    return () => window.clearInterval(t)
  }, [])
  const t = useMemo(() => {
    const week = currentWeek(road.weeks, dayKey(now))
    const lesson = week && !week.done && !lessonSeen(week.id, dayKey(now)) ? week.title : null
    return todayFor({ now, side, lesson, tries, deck: deckOf(book, lines, side), calls, studios, sales })
  }, [now, side, road, tries, book, lines, calls, studios, sales])
  const act = () => {
    const d = t.do
    if (t.side && t.side !== side) setSide(t.side)
    if (d.type === 'lesson') return go({ page: 'road' })
    if (d.type === 'calls') return go({ page: 'calls', id: d.people ? 'people' : undefined })
    if (d.type === 'log') return log(d.studio)
    // the card you left off on is still in your hand
    if (d.line || getDrill().left !== d.left) startDrill(side, d)
    go({ page: 'cards' })
  }
  return (
    <Column>
      <Paper label="Today" className="flex min-h-[320px] flex-col">
        <p className="text-[15px] text-ink/70">Today</p>
        <h1 className="mt-2 text-balance break-words text-[34px] leading-[1.12] tracking-[-0.025em]">{t.text}</h1>
        {t.more && <p className="mt-3 text-[16px] leading-snug text-ink/75">{t.more}</p>}
        <div className="mt-auto pt-10">
          <button type="button" onClick={act} className={cn('w-full', t.done ? 'h-12 rounded-full border border-ink/25 px-5 text-[15px] font-medium hover:bg-ink/5' : DARK)}>
            {t.button}
          </button>
        </div>
      </Paper>
    </Column>
  )
}
