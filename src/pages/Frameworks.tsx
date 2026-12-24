import { bySort } from '../lib/book'
import { useBook } from '../lib/store'
import { Button } from '../ui'
import { Ask } from './Ask'
import { Column, Row, Rows, SideSwitch, Title } from './bare'
import { Back } from './parts'
import type { Kind } from './QuickAdd'

/** What to say, one script for each situation. */
export function Frameworks({ add }: { add: (k: Kind) => void }) {
  const { view: book } = useBook()
  return (
    <Column>
      <div className="grid gap-1">
        <Back to={{ page: 'learn' }}>Learn</Back>
        <Title>Scripts</Title>
      </div>
      <SideSwitch />
      <Ask />
      <Rows label="Scripts">
        <Row to={{ page: 'framework', id: 'pushback' }}>When they push back</Row>
        {bySort(book.frameworks).map((f) => (
          <Row key={f.id} to={{ page: 'framework', id: f.id }}>
            {f.name}
          </Row>
        ))}
      </Rows>
      <Button onClick={() => add('framework')} className="h-12 !rounded-full !text-[15px]">
        New script
      </Button>
    </Column>
  )
}
