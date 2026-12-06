import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../../lib/auth'
import { cn } from '../../lib/cn'
import { useData } from '../../lib/data'
import { average, findByPath, pathOf, sortedStages, stagePath } from '../../lib/funnel'
import { LABEL_DEFAULTS } from '../../lib/types'
import { Quiet, Segmented, Skeleton } from '../../ui'
import { Assistant, COMMANDS, type CoachHandle } from './Assistant'
import { Funnel } from './Funnel'
import { Palette, type PaletteItem } from './Palette'
import { SkillPanel } from './SkillPanel'
import { SourceView } from './SourceView'
import { useFunnel } from './useFunnel'

type Tab = 'source' | 'funnel' | 'coach'

const SHORTCUTS: [string, string][] = [
  ['Ctrl K', 'Command palette'],
  ['/', 'Focus the coach'],
  ['← → ↑ ↓', 'Move between skills'],
  ['Enter', 'Open a skill'],
  ['Esc', 'Close a panel'],
  ['?', 'This list'],
]
const tokens = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n))
const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)

/** Console layout: source or sales funnel in the centre, the coach on the right, a status bar below. */
export default function CodePage() {
  const { session } = useAuth()
  const { settings } = useData()
  const uid = session?.user.id
  const fn = useFunnel(uid)
  const { funnel, status } = fn
  const [tab, setTab] = useState<Tab>('funnel')
  const [openId, setOpenId] = useState<string | null>(null)
  const [palette, setPalette] = useState(false)
  const [help, setHelp] = useState(false)
  const [coachStats, setCoachStats] = useState<{ tokens: number; model: string | null }>({ tokens: 0, model: null })
  const coach = useRef<CoachHandle>(null)
  const funnelLabel = settings.labels.skills ?? LABEL_DEFAULTS.skills
  const center = tab === 'coach' ? 'funnel' : tab
  const open = funnel.skills.find((s) => s.id === openId) ?? null

  const reveal = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'center', behavior: 'smooth' }))
  const openSkill = useCallback((id: string) => {
    setTab('funnel')
    setOpenId(id)
    reveal(`skill-${id}`)
  }, [])
  const openPath = useCallback(
    (path: string) => {
      const s = findByPath(funnel, path)
      if (s) openSkill(s.id)
    },
    [funnel, openSkill],
  )
  const toCoach = useCallback((act: (c: CoachHandle) => void) => {
    setTab((t) => (window.matchMedia('(min-width: 1024px)').matches ? t : 'coach'))
    requestAnimationFrame(() => coach.current && act(coach.current))
  }, [])

  // page shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPalette((v) => !v)
        return
      }
      if (e.key === 'Escape') {
        if (palette) setPalette(false)
        else if (help) setHelp(false)
        else if (openId) setOpenId(null)
        return
      }
      if (typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === '/') {
        e.preventDefault()
        toCoach((c) => c.focus())
      } else if (e.key === '?') {
        e.preventDefault()
        setHelp((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [palette, help, openId, toCoach])

  const items = useMemo<PaletteItem[]>(
    () => [
      { group: 'View', code: 'funnel', label: funnelLabel, run: () => setTab('funnel') },
      { group: 'View', code: 'source', label: 'Source', run: () => setTab('source') },
      ...sortedStages(funnel).map((st) => ({
        group: 'Stage',
        code: stagePath(st),
        label: st.name,
        run: () => {
          setTab('funnel')
          reveal(`stage-${st.slug}`)
        },
      })),
      ...funnel.skills.map((s) => ({ group: 'Skill', code: pathOf(funnel, s), label: s.name, run: () => openSkill(s.id) })),
      ...COMMANDS.map((c) => ({ group: 'Coach', code: c.name, label: c.hint, run: () => toCoach((h) => (c.needsText ? h.fill(`${c.name} `) : h.run(c.name))) })),
    ],
    [funnel, funnelLabel, openSkill, toCoach],
  )

  const sync = status === 'missing' ? 'not set up' : status === 'loading' ? 'loading' : status === 'error' ? 'offline' : fn.saving ? 'saving' : fn.error ? 'not saved' : 'saved'

  return (
    <div className="fixed inset-x-0 bottom-0 top-[var(--nav-h)] flex flex-col">
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <section className={cn('flex min-h-0 min-w-0 flex-1 flex-col', tab === 'coach' && 'max-lg:hidden')}>
          <header className="flex h-12 shrink-0 items-center border-b border-line px-4">
            <Segmented
              id="code-tab"
              label="View"
              value={center}
              onChange={setTab}
              options={[
                { value: 'source', label: 'Source' },
                { value: 'funnel', label: funnelLabel },
              ]}
            />
            {/* the coach gets its own tab when there is no room for a side panel */}
            <button type="button" onClick={() => setTab('coach')} className="ml-auto rounded-full border border-line px-3 py-1 text-[12px] text-text-2 lg:hidden">
              Coach
            </button>
          </header>
          <div className="relative min-h-0 flex-1 bg-surface-1">
            {center === 'source' ? (
              <SourceView />
            ) : status === 'loading' ? (
              <div className="flex flex-col items-center gap-7 p-12">
                <Skeleton className="h-[150px] w-full max-w-[1040px] !rounded-[20px]" />
                <Skeleton className="h-[150px] w-full max-w-[1004px] !rounded-[20px]" />
              </div>
            ) : status === 'missing' ? (
              <Quiet title="One step left: add the funnel tables" className="h-full">
                In Supabase, open SQL Editor, paste the file <span className="num">supabase/migrations/2026-12-06_sales_funnel.sql</span> (it is in the Source tab), press Run, then reload this page.
              </Quiet>
            ) : status === 'error' ? (
              <Quiet title="The funnel could not be loaded" className="h-full">
                {fn.error}
              </Quiet>
            ) : (
              <>
                <Funnel
                  funnel={funnel}
                  openId={openId}
                  onOpen={(id) => setOpenId((cur) => (cur === id ? null : id))}
                  onAdd={(stageId, name) => {
                    const id = fn.addSkill(stageId, name)
                    if (id) setOpenId(id)
                  }}
                />
                <AnimatePresence>{open && <SkillPanel key="panel" funnel={funnel} skill={open} api={fn} onClose={() => setOpenId(null)} />}</AnimatePresence>
              </>
            )}
          </div>
        </section>
        <aside aria-label="Sales coach" className={cn('flex min-h-0 w-full shrink-0 flex-col border-line lg:w-[360px] lg:border-l', tab !== 'coach' && 'max-lg:hidden', tab === 'coach' && 'max-lg:flex-1')}>
          <header className="flex h-12 shrink-0 items-center border-b border-line px-4 lg:hidden">
            <button type="button" onClick={() => setTab('funnel')} className="rounded-full border border-line px-3 py-1 text-[12px] text-text-2">
              Back
            </button>
          </header>
          <Assistant
            ref={coach}
            uid={uid}
            funnel={funnel}
            unavailable={status === 'missing' ? 'The coach turns on once the funnel tables are added.' : null}
            onFunnelChanged={fn.reload}
            onOpenSkill={openPath}
            onSession={setCoachStats}
          />
        </aside>
      </div>

      {/* status bar, like a code editor's */}
      <footer className="num flex h-6 shrink-0 items-center gap-4 border-t border-line px-4 text-[11px] text-muted" style={{ letterSpacing: 0 }} aria-label="Status">
        <span className="flex items-center gap-1.5" aria-live="polite" title={fn.error ?? undefined}>
          <span aria-hidden className={cn('size-[5px] rounded-full', sync === 'saved' ? 'bg-white/30' : 'bg-accent')} />
          {sync}
        </span>
        {status === 'ready' && (
          <>
            <span>{funnel.skills.length} skills</span>
            <span className="max-sm:hidden">avg {average(funnel.skills).toFixed(1)}</span>
          </>
        )}
        <span className="ml-auto max-sm:hidden">{coachStats.model ?? 'model —'}</span>
        <span className="max-sm:ml-auto">{tokens(coachStats.tokens)} tok this session</span>
        <button type="button" onClick={() => setPalette(true)} className="transition-colors hover:text-text-2 max-sm:hidden" aria-label="Open the command palette">
          ctrl+k
        </button>
        <button type="button" onClick={() => setHelp((v) => !v)} aria-expanded={help} aria-label="Keyboard shortcuts" className="transition-colors hover:text-text-2">
          ?
        </button>
      </footer>

      <AnimatePresence>
        {help && (
          <motion.div
            role="dialog"
            aria-label="Keyboard shortcuts"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="glass absolute bottom-9 right-3 z-30 w-60 !rounded-[14px] !bg-[rgb(22_22_24/0.86)] p-3"
          >
            <dl className="flex flex-col gap-1.5">
              {SHORTCUTS.map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-3">
                  <dt className="text-[12px] text-text-2">{v}</dt>
                  <dd className="num text-[11px] text-muted">{k}</dd>
                </div>
              ))}
            </dl>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>{palette && <Palette items={items} onClose={() => setPalette(false)} />}</AnimatePresence>
    </div>
  )
}
