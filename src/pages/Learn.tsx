import { go } from '../hooks/useHashRoute'
import { cn } from '../lib/cn'
import { currentWeek } from '../lib/road'
import { useRoad } from '../lib/roadStore'
import { Skeleton } from '../ui'
import { Column, Row, Rows } from './bare'
import { DARK, Paper, useToday } from './road/bits'

/** This week on top, then everything else as a plain list. */
export function Learn() {
  const { road, empty, home } = useRoad()
  const week = currentWeek(road.weeks, useToday())
  return (
    <Column>
      {empty && home === null ? (
        <Skeleton className="h-52 !rounded-[22px]" />
      ) : (
        <Paper label="This week">
          <p className="text-[15px] text-ink/70">{week?.done ? 'This week. You’ve got it' : 'This week'}</p>
          <h1 className="mt-1.5 text-balance break-words text-[26px] leading-[1.15] tracking-[-0.02em]">{empty ? 'Load your road' : (week?.title ?? 'Nothing planned')}</h1>
          <button type="button" onClick={() => go({ page: 'road' })} className={cn(DARK, 'mt-6 w-full')}>
            Open it
          </button>
        </Paper>
      )}
      <Rows label="Learn">
        <Row to={{ page: 'cards' }}>Cards</Row>
        <Row to={{ page: 'frameworks' }}>Scripts</Row>
        <Row to={{ page: 'notes' }}>Notes</Row>
        {!empty && <Row to={{ page: 'road', id: 'road' }}>The whole road</Row>}
      </Rows>
    </Column>
  )
}
