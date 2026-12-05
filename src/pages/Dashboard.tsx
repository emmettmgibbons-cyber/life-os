import { CardStack } from './dashboard/Cards'
import { GoalMeter, QuickLog } from './dashboard/Goal'
import { Greeting, NoticeStrip } from './dashboard/Header'
import { Advisor, Feed, Movement, RecentTable, TypesList } from './dashboard/Lists'
import { Overview } from './dashboard/Overview'
import { Performance } from './dashboard/Performance'
import { TotalTime } from './dashboard/TotalTime'

const row = 'grid grid-cols-1 gap-4 md:grid-cols-6 xl:grid-cols-12'

/** Fintech wallet layout on top, Wix store-admin layout below, all on black. */
export function Dashboard() {
  return (
    <div className="flex flex-col gap-4">
      <Greeting />
      <NoticeStrip />

      <div className={row}>
        <CardStack className="md:col-span-6 xl:col-span-4" />
        <Overview className="md:col-span-6 xl:col-span-8" />
      </div>

      <div className={row}>
        <GoalMeter className="md:col-span-6 xl:col-span-8" />
        <QuickLog className="md:col-span-6 xl:col-span-4" />
      </div>

      <div className={row}>
        <RecentTable className="md:col-span-6 xl:col-span-8" />
        <Movement className="md:col-span-6 xl:col-span-4" />
      </div>

      <div className={row}>
        <div className="flex min-w-0 flex-col gap-4 md:col-span-6 xl:col-span-8">
          <Performance />
          <TotalTime />
        </div>
        <div className="grid grid-cols-1 gap-4 md:col-span-6 md:grid-cols-2 xl:col-span-4 xl:grid-cols-1 xl:content-start">
          <Advisor />
          <TypesList />
          <Feed className="md:col-span-2 xl:col-span-1" />
        </div>
      </div>
    </div>
  )
}
