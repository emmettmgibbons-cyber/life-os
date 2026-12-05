import type { LucideIcon } from 'lucide-react'
import { ArrowRight } from 'lucide-react'
import { Button, GlassCard, PageHeader, ProgressBar } from '../components'
import { useUI } from '../lib/ui'

export function Placeholder({ id, title, icon: Icon }: { id: string; title: string; icon: LucideIcon }) {
  const { navigate } = useUI()
  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <PageHeader eyebrow={title.toUpperCase()} title={`${title}.`} sub="Not shipped yet." />
      <GlassCard title={`${id}.app`} meta="queued" padding="lg" className="max-w-xl">
        <div className="flex items-center gap-4">
          <div className="grid size-11 place-items-center rounded-2xl border border-white/10 bg-white/[0.03]">
            <Icon className="size-[18px] text-accent" />
          </div>
          <div className="font-mono text-[12.5px] leading-relaxed">
            <p className="text-text">
              <span className="text-muted">// STATUS</span> in backlog
            </p>
            <p className="text-muted">Spec’d. Not built. Next up.</p>
          </div>
        </div>
        <ProgressBar className="mt-6" value={8} max={100} label="build progress" valueText="8%" size="sm" />
        <Button className="mt-6" variant="glass" onClick={() => navigate('log')}>
          Back to work <ArrowRight className="size-4" />
        </Button>
      </GlassCard>
    </div>
  )
}
