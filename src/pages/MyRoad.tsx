import { useEffect, useRef, useState } from 'react'
import { go, hrefFor, useHashRoute } from '../hooks/useHashRoute'
import { today as dayNow } from '../lib/format'
import { addDays } from '../lib/road'
import type { Backup, Compare } from '../lib/roadFile'
import { useRoad } from '../lib/roadStore'
import { Button, Skeleton } from '../ui'
import { Back } from './parts'
import { day, Head, QUIET_LINK, useToday, type Say } from './road/bits'
import { RoadView, SkillsView, YearView } from './road/Views'
import { WeekView } from './road/Week'

const VIEWS = ['week', 'year', 'road', 'skills'] as const
type View = (typeof VIEWS)[number]

function save(file: Backup) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(file)], { type: 'application/json' }))
  a.download = `my-road-backup-${dayNow()}.json`
  a.click()
  // a phone may still be reading it
  window.setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
}

/** Picks road.json or a backup, says what is in it, and saves only when told to. */
function useLoad(say: Say) {
  const { look, loadRoad, restore } = useRoad()
  const input = useRef<HTMLInputElement>(null)
  const [found, setFound] = useState<{ file: Backup; diff: Compare; tapes: number } | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const read = async (f: File) => {
    setError('')
    setFound(null)
    const r = await look(await f.text())
    if (typeof r === 'string') return setError(r)
    if (r.kind === 'backup') return setFound(r)
    if (!r.add.length) return say({ text: 'Your road is already here. Nothing changed.' })
    say({ text: 'Your road is in. Anything you wrote stays as it is.', undo: loadRoad(r.add) })
  }
  const bring = async (useFile: boolean) => {
    setBusy(true)
    try {
      const failed = await restore(found!.file, useFile)
      if (failed.length) setError(`Everything you wrote is back, but part of the file didn’t fit in this browser. Free up some space, or connect to the internet, and load it again.`)
      else {
        setFound(null)
        say({ text: 'Your backup is loaded.' })
      }
    } catch {
      setError('Part of it didn’t load. This browser may be out of room. Nothing you had is gone. Try again.')
    }
    setBusy(false)
  }
  const n = found?.diff
  const ui = (
    <>
      <input ref={input} type="file" accept=".json,application/json" aria-label="Pick a file" className="sr-only" tabIndex={-1} onChange={(e) => (e.target.files?.[0] && void read(e.target.files[0]), (e.target.value = ''))} />
      {error && (
        <p role="alert" className="mt-2 text-[14px] text-neg">
          {error}
        </p>
      )}
      {found && n && (
        <div role="group" aria-label="Load a backup" className="mt-3 rounded-[16px] border border-line-2 p-4 text-[14px] leading-relaxed">
          <p className="text-text">
            A backup from {new Date(found.file.saved).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}.
          </p>
          <p className="mt-1 text-text-2">
            {n.missing.length ? `${n.missing.length} ${n.missing.length === 1 ? 'thing isn’t' : 'things aren’t'} here now and will come back. ` : 'Nothing is missing here. '}
            {n.different.length > 0 && `${n.different.length} ${n.different.length === 1 ? 'is' : 'are'} different from what’s here. `}
            Nothing gets deleted.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {n.different.length > 0 ? (
              <>
                <Button variant="primary" disabled={busy} onClick={() => bring(false)} className="h-11 !text-[14px]">
                  Keep mine, add what’s missing
                </Button>
                <Button disabled={busy} onClick={() => bring(true)} className="h-11 !text-[14px]">
                  Use the backup’s version
                </Button>
              </>
            ) : (
              <Button variant="primary" disabled={busy} onClick={() => bring(false)} className="h-11 !px-6 !text-[14px]">
                Load it
              </Button>
            )}
            <Button variant="ghost" disabled={busy} onClick={() => setFound(null)} className="h-11 !text-[14px]">
              Cancel
            </Button>
          </div>
        </div>
      )}
    </>
  )
  return { ui, pick: () => input.current?.click() }
}

/** Where all this is kept, in plain words, and the one button that puts it in a file. */
function Keep({ today, load }: { today: string; load: ReturnType<typeof useLoad> }) {
  const { home, noRoom: full, waiting, lastBackup, backup, backedUp } = useRoad()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const only = home === 'device'
  // a normal save takes a moment; only say so when it doesn't get through
  const [stuck, setStuck] = useState(false)
  useEffect(() => {
    if (!waiting) return setStuck(false)
    const t = window.setTimeout(() => setStuck(true), 4000)
    return () => window.clearTimeout(t)
  }, [waiting > 0])
  const due = only && (!lastBackup || addDays(lastBackup, 30) <= today)
  const go = async () => {
    setBusy(true)
    setNote('')
    try {
      const { file, lost } = await backup()
      save(file)
      if (!lost.length) backedUp()
      setNote(lost.length ? `Everything you wrote is in the file, but something older couldn’t be reached. Do it again on the device you used back then.` : 'Saved to a file. Put it somewhere safe, like your email or Google Drive.')
    } catch {
      setNote('That didn’t work. Try again.')
    }
    setBusy(false)
  }
  const where = full
    ? 'This browser is out of room, so your newest changes may not be saved here. Back up now.'
    : only
      ? `Your road is saved in this browser only. If you clear the browser or lose this device, it’s gone.${due && lastBackup ? ' It’s been a month since your last backup.' : ''}`
      : home === 'account'
        ? `${stuck ? 'Your newest changes are only on this device for now. They go to your account once you’re back online.' : 'Your road is saved in your account.'}`
        : 'Checking your account…'
  return (
    <section id="keep" aria-label="Keeping your road safe" className={due || full ? 'panel p-5' : 'border-t border-line pt-4'}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <p className="min-w-0 max-w-[62ch] flex-1 basis-[260px] text-[14px] leading-relaxed text-text-2">
          {where} {lastBackup ? `Last backed up ${day(lastBackup)}.` : ''}
        </p>
        <div className="flex flex-wrap items-center gap-x-4">
          <Button variant={due || full ? 'primary' : 'quiet'} disabled={busy} onClick={go} className="h-11 !px-5 !text-[14px]">
            Back up my road
          </Button>
          <button type="button" onClick={load.pick} className={QUIET_LINK}>
            Load a backup
          </button>
        </div>
      </div>
      {note && (
        <p role="status" className="mt-2 text-[14px] text-text">
          {note}
        </p>
      )}
      {load.ui}
    </section>
  )
}

export function MyRoad({ onSaved }: { onSaved: Say }) {
  const { empty, home, noRoom: full, lastBackup, cantReach } = useRoad()
  const route = useHashRoute()
  const today = useToday()
  const [month, setMonth] = useState<string | null>(null)
  const load = useLoad(onSaved)
  // once it's at the top it stays there, so what it says next is still on screen
  const urgent = full || (home === 'device' && (!lastBackup || addDays(lastBackup, 30) <= today))
  const onTop = useRef(false)
  if (urgent) onTop.current = true
  const view: View = VIEWS.find((v) => v === route.id) ?? 'week'
  const link = (id: string | undefined, text: string) => (
    <a href={hrefFor({ page: 'road', id })} className={`${QUIET_LINK} inline-flex items-center`}>
      {text}
    </a>
  )
  useEffect(() => {
    // after the page has gone to its top, which every new page does first
    const id = route.area
    if (id) window.requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }))
  }, [route.area, view])

  if (empty)
    return home === null ? (
      <div role="status" aria-label="Loading">
        {cantReach && <p className="mb-4 text-[14px] text-text-2">Can’t reach your account. Trying again every half minute.</p>}
        <Skeleton className="h-80 !rounded-[var(--radius-card)]" />
      </div>
    ) : (
      <div className="mx-auto max-w-[520px]">
        <Back to={{ page: 'learn' }}>Learn</Back>
        <Head title="Load your road">Pick the road.json file from your road kit. You only do this once, and it never writes over anything you change later. You can pick a backup here too.</Head>
        <Button variant="primary" onClick={load.pick} className="mt-5 h-12 !rounded-full !px-7 !text-[15px]">
          Pick the file
        </Button>
        {load.ui}
      </div>
    )
  const keep = <Keep today={today} load={load} />
  return (
    <div className={`mx-auto grid grid-cols-[minmax(0,1fr)] gap-5 [overflow-wrap:anywhere] [&_.break-words]:[overflow-wrap:anywhere] ${view === 'week' ? 'max-w-[560px]' : ''}`}>
      {onTop.current && keep}
      <div>{view === 'week' ? <Back to={{ page: 'learn' }}>Learn</Back> : view === 'skills' ? <Back to={{ page: 'road', id: 'road' }}>The whole road</Back> : <Back to={{ page: 'road' }}>This week</Back>}</div>
      {view === 'week' && <WeekView today={today} month={month} setAsked={setMonth} say={onSaved} />}
      {view === 'year' && <YearView today={today} open={(k) => (setMonth(k), go({ page: 'road', id: 'week', area: 'month' }))} />}
      {view === 'road' && <RoadView today={today} say={onSaved} />}
      {view === 'skills' && <SkillsView say={onSaved} />}
      {view === 'week' && (
        <div className="flex flex-wrap justify-center gap-x-7">
          {link('year', 'See the year')}
          {link('road', 'See the whole road')}
        </div>
      )}
      {view === 'road' && <div>{link('skills', 'Your six skills')}</div>}
      {view === 'road' && !onTop.current && keep}
    </div>
  )
}
