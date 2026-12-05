import { useState } from 'react'
import { cn } from '../../lib/cn'
import { useData } from '../../lib/data'
import { LABEL_DEFAULTS } from '../../lib/types'
import { Segmented, Skeleton } from '../../ui'
import { Assistant } from './Assistant'
import { SkillTree } from './SkillTree'
import { SourceView } from './SourceView'

type Tab = 'source' | 'skills' | 'assistant'

/** Console layout: source or skill tree in the centre, the assistant on the right. */
export default function CodePage() {
  const { skills, settings, ready } = useData()
  const [tab, setTab] = useState<Tab>('skills')
  const skillsLabel = settings.labels.skills ?? LABEL_DEFAULTS.skills
  const center = tab === 'assistant' ? 'skills' : tab

  return (
    <div className="fixed inset-x-0 bottom-0 top-[var(--nav-h)] flex flex-col lg:flex-row">
      <section className={cn('flex min-h-0 min-w-0 flex-1 flex-col', tab === 'assistant' && 'max-lg:hidden')}>
        <header className="flex h-12 shrink-0 items-center border-b border-line px-4">
          <Segmented
            id="code-tab"
            label="View"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'source', label: 'Source' },
              { value: 'skills', label: skillsLabel },
            ]}
          />
          {/* the assistant gets its own tab when there is no room for a side panel */}
          <button type="button" onClick={() => setTab('assistant')} className="ml-auto rounded-full border border-line px-3 py-1 text-[12px] text-text-2 lg:hidden">
            Assistant
          </button>
        </header>
        <div className="relative min-h-0 flex-1 bg-surface-1">
          {center === 'source' ? (
            <SourceView />
          ) : !ready ? (
            <div className="flex gap-16 p-10">
              <Skeleton className="h-[100px] w-[232px] !rounded-[14px]" />
              <Skeleton className="h-[100px] w-[232px] !rounded-[14px]" />
            </div>
          ) : (
            <SkillTree nodes={skills} />
          )}
        </div>
      </section>
      <aside aria-label="Assistant" className={cn('flex min-h-0 w-full shrink-0 flex-col border-line lg:w-[360px] lg:border-l', tab !== 'assistant' && 'max-lg:hidden', tab === 'assistant' && 'max-lg:flex-1')}>
        <header className="flex h-12 shrink-0 items-center border-b border-line px-4 lg:hidden">
          <button type="button" onClick={() => setTab('skills')} className="rounded-full border border-line px-3 py-1 text-[12px] text-text-2">
            Back
          </button>
        </header>
        <Assistant />
      </aside>
    </div>
  )
}
