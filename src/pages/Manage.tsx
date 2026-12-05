import { useData } from '../lib/data'
import { Skeleton } from '../ui'
import { Account } from './manage/Account'
import { Holdings } from './manage/Holdings'
import { IncomeSection } from './manage/IncomeSection'

/** The only place in the app with forms. Reached from the corner menu. */
export function Manage() {
  const { ready, error, stale } = useData()
  return (
    <div className="mx-auto flex max-w-[920px] flex-col gap-12">
      <header>
        <h1 className="text-[24px] text-text">Manage data</h1>
        <p className="mt-1.5 text-[13px] text-muted">Holdings, income and settings. Changes sync to every device you sign in on.</p>
      </header>
      {error && (
        <p role="alert" className="panel px-5 py-3 text-[13px] text-text-2">
          {stale ? 'Showing the last saved copy. ' : ''}Could not reach your data: {error}
        </p>
      )}
      {!ready ? (
        <div className="flex flex-col gap-4">
          <Skeleton className="h-40 !rounded-[var(--radius-card)]" />
          <Skeleton className="h-40 !rounded-[var(--radius-card)]" />
        </div>
      ) : (
        <>
          <Holdings />
          <IncomeSection />
          <Account />
        </>
      )}
    </div>
  )
}
