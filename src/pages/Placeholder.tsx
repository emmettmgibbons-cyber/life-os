import type { LucideIcon } from 'lucide-react'
import { GlassCard, ProgressBar } from '../components'

export function Placeholder({ title, icon: Icon }: { title: string; icon: LucideIcon }) {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
      <GlassCard padding="lg" className="max-w-xl">
        <div className="flex items-center gap-4">
          <div className="grid size-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.04]">
            <Icon className="size-5 text-accent" />
          </div>
          <div>
            <p className="font-medium">{title} is under construction</p>
            <p className="text-sm text-muted">The design system is ready — this page comes next.</p>
          </div>
        </div>
        <ProgressBar className="mt-6" value={20} max={100} label="Build progress" valueText="20%" size="sm" />
      </GlassCard>
    </div>
  )
}
