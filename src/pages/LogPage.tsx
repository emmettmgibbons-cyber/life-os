import { PageHeader } from '../components'
import { fmtTotals } from '../lib/actions'
import { useStore } from '../lib/store'
import { useUI } from '../lib/ui'
import { EntryForm } from './log/EntryForm'
import { History } from './log/History'

export function LogPage() {
  const s = useStore()
  const { navigate } = useUI()
  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <PageHeader
        eyebrow="LOG"
        title="Activity log."
        sub={
          <>
            {s.todayItems.length ? `${s.todayItems.length} logged today · ${fmtTotals(s.todayItems)}.` : 'Nothing logged today.'} Manage activity types in{' '}
            <button type="button" onClick={() => navigate('settings')} className="text-text underline decoration-white/20 underline-offset-4 hover:decoration-accent">
              settings
            </button>
            .
          </>
        }
      />
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <EntryForm className="min-w-0 lg:col-span-5 lg:self-start xl:col-span-5" />
        <History className="min-w-0 lg:col-span-7 xl:col-span-7" />
      </section>
    </div>
  )
}
