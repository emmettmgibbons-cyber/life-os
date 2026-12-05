import { CardStack } from './dashboard/Cards'
import { GoalMeter, QuickLog } from './dashboard/Goal'
import { Greeting, NoticeStrip } from './dashboard/Header'
import { Advisor, Feed, Movement, RecentTable, TypesList } from './dashboard/Lists'
import { Overview } from './dashboard/Overview'
import { Performance } from './dashboard/Performance'
import { SummaryRow } from './dashboard/Summary'
import { ActivityTiles } from './dashboard/Tiles'
import { TotalTime } from './dashboard/TotalTime'

const row = 'grid grid-cols-1 gap-4 md:grid-cols-6 xl:grid-cols-12'

export function Dashboard() {
  return (
    <div className="flex flex-col gap-4">
      <Greeting />
      <NoticeStrip />
      <SummaryRow />

      <div className={row}>
        <CardStack className="md:col-span-6 xl:col-span-4" />
        <Overview className="md:col-span-6 xl:col-span-8" />
      </div>

      <div className={row}>
        <Performance className="md:col-span-6 xl:col-span-8" />
        <GoalMeter className="order-first md:order-none md:col-span-6 xl:col-span-4" />
      </div>

      <div className={row}>
        <TotalTime className="md:col-span-6 xl:col-span-8" />
        <div className="grid grid-cols-1 gap-4 md:col-span-6 md:grid-cols-2 xl:col-span-4 xl:grid-cols-1 xl:content-start">
          <Advisor />
          <QuickLog />
        </div>
      </div>

      <div className={row}>
        <div className="flex min-w-0 flex-col gap-4 md:col-span-6 xl:col-span-8">
          <RecentTable />
          <Movement />
        </div>
        <div className="grid grid-cols-1 gap-4 md:col-span-6 md:grid-cols-2 xl:col-span-4 xl:grid-cols-1 xl:content-start">
          <TypesList />
          <Feed />
        </div>
      </div>

      <div className="mt-2">
        <ActivityTiles />
      </div>
    </div>
  )
}
