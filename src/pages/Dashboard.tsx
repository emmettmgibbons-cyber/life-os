import { useState } from 'react'
import { Button, Card, CardTitle, ChartFrame, Delta, Field, Input, Quiet, Segmented, Select, Skeleton, Stat } from '../ui'

const usd = (v: number) => v.toLocaleString('en-US', { style: 'currency', currency: 'USD' })

/** Temporary: shows the shared components until the real dashboard lands in phase 6. */
export function Dashboard() {
  const [range, setRange] = useState('1M')
  return (
    <div className="flex flex-col gap-[var(--gap)]">
      <Card glass hover>
        <Stat label="Hero stat" value={128450.32} format={usd} size="hero">
          <Delta value={1} text="+$1,204.11 (0.95%)" />
        </Stat>
      </Card>
      <div className="grid gap-[var(--gap)] md:grid-cols-3">
        <Card>
          <Stat label="Stat, large" value={4210} format={usd}>
            <Delta value={-1} text="-2.4%" />
          </Stat>
        </Card>
        <Card>
          <Stat label="Stat, medium" value={18} format={(v) => String(Math.round(v))} size="md" />
        </Card>
        <Card>
          <Stat label="No value yet" value={null} format={usd} />
        </Card>
      </div>
      <ChartFrame glass title="Chart frame" state="loading" controls={<Segmented id="kit" label="Range" value={range} onChange={setRange} options={['1D', '1W', '1M', '1Y', 'All'].map((v) => ({ value: v, label: v }))} />} />
      <div className="grid gap-[var(--gap)] md:grid-cols-2">
        <ChartFrame title="Empty chart" state="empty" emptyHint="Shown when there is no data to draw." height={180} />
        <Card className="flex flex-col gap-4">
          <CardTitle>Controls</CardTitle>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary">Primary</Button>
            <Button>Quiet</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Delete</Button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Ticker">
              <Input placeholder="AAPL" />
            </Field>
            <Field label="Type" error="Example error">
              <Select defaultValue="sale">
                <option value="sale">Sale</option>
                <option value="other">Other income</option>
              </Select>
            </Field>
          </div>
          <Skeleton className="h-4 w-40" />
          <Quiet title="Quiet state">One calm line for empty and error states.</Quiet>
        </Card>
      </div>
    </div>
  )
}
