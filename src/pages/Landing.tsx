import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react'
import { Check, Coffee, LineChart, Smartphone, Target, Wallet } from 'lucide-react'
import { joinWaitlist, track, type JoinResult } from '../lib/track'
import { cn } from '../lib/cn'

/*
 * Public landing page for people who are not signed in.
 * Lines marked GUESS are first-version assumptions for Emmett to confirm.
 */

// GUESS: who visitors are, for the optional waitlist question
const PLAYS = ['Indie SaaS / apps', 'Freelance or agency', 'Creator', 'Online store', 'Side project next to a job', 'Something else']
// GUESS: price ranges around the planned $5 to $9 a month, only to learn willingness to pay
const PAY = ['Nothing, only free', 'Up to $4 a month', '$5 to $9 a month', '$10 to $15 a month', 'More than $15 a month']

function Logo() {
  return (
    <span className="flex items-center gap-2.5 text-[15px] font-medium">
      <span aria-hidden className="grid size-[18px] place-items-center rounded-[5px] border border-line-2">
        <span className="size-[6px] rounded-[2px] bg-accent" />
      </span>
      Life OS
    </span>
  )
}

function goToJoin(where: string) {
  track('cta_click', { where })
  const el = document.getElementById('join-email-hero') as HTMLInputElement | null
  document.getElementById('join')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' })
  el?.focus({ preventScroll: true })
}

const FIELD = 'h-11 w-full rounded-[var(--radius-control)] border border-line bg-white/[0.03] px-3.5 text-[14px] text-text outline-none transition-colors placeholder:text-muted hover:border-line-2 focus:border-white/30'

function WaitlistForm({ id, where }: { id: string; where: string }) {
  const uid = useId()
  const [email, setEmail] = useState('')
  const [plays, setPlays] = useState('')
  const [pay, setPay] = useState('')
  const [trap, setTrap] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<JoinResult | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    // bots fill the hidden field; pretend it worked and save nothing
    if (trap) return setResult('joined')
    setBusy(true)
    const r = await joinWaitlist({ email, builds: plays || undefined, would_pay: pay || undefined })
    setBusy(false)
    setResult(r)
    if (r === 'joined') track('waitlist_join', { where, builds: plays || 'none', would_pay: pay || 'none' })
  }

  if (result === 'joined' || result === 'already')
    return (
      <div role="status" className="flex items-start gap-3 rounded-[var(--radius-card)] border border-line bg-white/[0.03] p-5">
        <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-accent/15 text-accent">
          <Check size={14} aria-hidden />
        </span>
        <div>
          <p className="text-[15px] text-text">{result === 'joined' ? 'You’re on the list.' : 'You’re already on the list.'}</p>
          <p className="mt-1 text-[13px] leading-relaxed text-text-2">We’ll email you once, when early access opens. Nothing else.</p>
        </div>
      </div>
    )

  return (
    <form onSubmit={submit} className="flex flex-col gap-3" aria-describedby={`${uid}-status`}>
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <label htmlFor={id} className="sr-only">
          Email
        </label>
        <input id={id} type="email" required autoComplete="email" inputMode="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className={FIELD} />
        <button type="submit" disabled={busy} className="h-11 shrink-0 rounded-[var(--radius-control)] bg-text px-5 text-[14px] font-medium text-bg transition-colors hover:bg-white disabled:opacity-50">
          {busy ? 'Joining…' : 'Join the waitlist'}
        </button>
      </div>
      <div className="grid gap-2.5 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="label">What do you build? (optional)</span>
          <select value={plays} onChange={(e) => setPlays(e.target.value)} className={cn(FIELD, 'appearance-none')}>
            <option value="">Choose one</option>
            {PLAYS.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="label">What would you pay for it? (optional)</span>
          <select value={pay} onChange={(e) => setPay(e.target.value)} className={cn(FIELD, 'appearance-none')}>
            <option value="">Choose one</option>
            {PAY.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
      </div>
      {/* spam trap: hidden from people and screen readers */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden value={trap} onChange={(e) => setTrap(e.target.value)} className="absolute left-[-9999px] size-px opacity-0" />
      <p id={`${uid}-status`} role="status" className={cn('text-[12px]', result === 'error' ? 'text-neg' : 'text-muted')}>
        {result === 'error' ? 'That didn’t go through. Check the email and try again.' : 'One email when early access opens. No spam, and you can leave any time.'}
      </p>
    </form>
  )
}

function Section({ id, eyebrow, title, intro, children, className }: { id?: string; eyebrow?: string; title: string; intro?: ReactNode; children?: ReactNode; className?: string }) {
  const hid = useId()
  return (
    <section id={id} aria-labelledby={hid} className={cn('py-16 sm:py-24', className)}>
      {eyebrow && <p className="label mb-3 text-accent">{eyebrow}</p>}
      <h2 id={hid} className="max-w-[22ch] text-[28px] leading-[1.15] text-text sm:text-[36px]">
        {title}
      </h2>
      {intro && <p className="mt-4 max-w-[58ch] text-[15px] leading-relaxed text-text-2 sm:text-[16px]">{intro}</p>}
      {children}
    </section>
  )
}

/** A drawn preview of the dashboard, in the app's own style. Example numbers, labelled as such. */
function DashPreview() {
  // a fixed, made-up curve: only there to show the shape of the chart
  const pts = [38, 44, 41, 52, 49, 58, 55, 63, 60, 71, 68, 79, 84]
  const w = 320
  const h = 96
  const x = (i: number) => (i / (pts.length - 1)) * w
  const y = (v: number) => h - ((v - 30) / 60) * h
  const line = pts.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  const bars = [22, 30, 26, 41, 37, 52]
  return (
    <figure>
      <div className="panel overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface-1 p-5 sm:p-6" role="img" aria-label="Preview of the dashboard with example numbers: portfolio value with a rising chart, money made this month and a savings goal">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="label">Portfolio</p>
            <p className="num mt-1.5 text-[34px] leading-none tracking-[-0.03em] text-text sm:text-[40px]">$48,210.32</p>
            <p className="num mt-2 text-[12px] text-pos">↗ +$612.40 (+1.29%) <span className="font-sans text-muted">today</span></p>
          </div>
          <span className="rounded-full border border-line px-2.5 py-1 text-[11px] text-text-2">Example</span>
        </div>
        <svg viewBox={`0 0 ${w} ${h}`} className="mt-5 h-24 w-full" preserveAspectRatio="none" aria-hidden>
          <defs>
            <linearGradient id="lp-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#ffc799" stopOpacity="0.18" />
              <stop offset="1" stopColor="#ffc799" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={`${line} L${w},${h} L0,${h} Z`} fill="url(#lp-fill)" />
          <path d={line} fill="none" stroke="#ffc799" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-[12px] border border-line bg-line">
          <div className="bg-surface-1 p-4">
            <p className="label">Made this month</p>
            <p className="num mt-1.5 text-[20px] text-text">$9,840.00</p>
            <div className="mt-3 flex h-10 items-end gap-1.5">
              {bars.map((b, i) => (
                <span key={i} className={cn('flex-1 rounded-[3px]', i === bars.length - 1 ? 'bg-accent' : 'bg-white/[0.10]')} style={{ height: `${(b / 52) * 100}%` }} />
              ))}
            </div>
          </div>
          <div className="bg-surface-1 p-4">
            <p className="label">Savings goal</p>
            <p className="num mt-1.5 text-[20px] text-text">68%</p>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
              <span className="block h-full w-[68%] rounded-full bg-accent" />
            </div>
            <p className="num mt-2 text-[11px] text-muted">$34,000 of $50,000</p>
          </div>
        </div>
      </div>
      <figcaption className="mt-3 text-center text-[12px] text-muted">The dashboard, drawn with example numbers.</figcaption>
    </figure>
  )
}

const FEATURES = [
  { icon: Wallet, title: 'Money made', body: 'Log what comes in, from any source. See this month against last month and six months of bars at a glance.' },
  { icon: LineChart, title: 'Your portfolio', body: 'Add your stocks once. Prices refresh every few minutes while the market is open, with a chart from one day to all time.' },
  { icon: Target, title: 'A savings goal', body: 'Pick one number. Watch the bar fill as you save, without opening a spreadsheet.' },
  { icon: Smartphone, title: 'Laptop or phone', body: 'Opens in any browser. Check it from the café, the train or bed, and add it to your home screen like an app.' },
]

const STEPS = [
  ['Add your numbers', 'Type in your income and the stocks you hold. It takes a few minutes, once.'],
  ['Glance each morning', 'One screen tells you what you made, what you own and how close the goal is.'],
  ['Get back to building', 'No budgeting homework, no alerts, no feed. Close the tab and ship.'],
]

const FAQ = [
  ['How much will it cost?', 'One simple monthly plan. The founding price goes to the waitlist first, before anyone else sees it.'],
  ['Does it connect to my bank?', 'No. You add income and holdings yourself, so you never hand over a bank login.'],
  ['Where do stock prices come from?', 'From a market data service, refreshed every few minutes while the market is open. If it is slow, you see the last known price with a note.'],
  ['Who can see my numbers?', 'Only you. Every row is locked to your account.'],
  ['When can I use it?', 'Early access opens to the waitlist first. Join and you’ll get one email when it does.'],
]

let viewed = false

export function Landing() {
  useEffect(() => {
    // once per page load, even when React runs effects twice in development
    if (!viewed) track('landing_view')
    viewed = true
    document.title = 'Life OS · Your money, at a glance, for solo founders'
    return () => {
      document.title = 'Life OS'
    }
  }, [])

  return (
    <div className="min-h-dvh">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[var(--radius-control)] focus:bg-text focus:px-3 focus:py-2 focus:text-bg">
        Skip to content
      </a>
      <div aria-hidden className="backdrop" />

      <header className="glass-bar sticky top-0 z-40 border-b border-line">
        <div className="mx-auto flex h-[var(--nav-h)] max-w-[calc(var(--page-max)+2*var(--page-x))] items-center justify-between px-[var(--page-x)]">
          <a href="#main" aria-label="Life OS, top of page" className="rounded-[6px]">
            <Logo />
          </a>
          <nav aria-label="Site" className="flex items-center gap-1.5">
            <a href="#/signin" className="rounded-[var(--radius-control)] px-3 py-2 text-[13px] text-text-2 transition-colors hover:text-text">
              Sign in
            </a>
            <button type="button" onClick={() => goToJoin('nav')} className="h-9 rounded-[var(--radius-control)] bg-text px-3.5 text-[13px] font-medium text-bg transition-colors hover:bg-white">
              Join the waitlist
            </button>
          </nav>
        </div>
      </header>

      <main id="main" tabIndex={-1} className="mx-auto max-w-[calc(var(--page-max)+2*var(--page-x))] px-[var(--page-x)] outline-none">
        {/* Hero */}
        <section aria-labelledby="hero-title" className="grid items-center gap-12 pb-16 pt-14 sm:pt-20 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:pb-24">
          <div id="join">
            <p className="label mb-4 text-accent">For solo founders · Early access soon</p>
            <h1 id="hero-title" className="text-[40px] leading-[1.05] text-text sm:text-[56px]">
              Know your numbers before your coffee cools.
            </h1>
            <p className="mt-5 max-w-[46ch] text-[16px] leading-relaxed text-text-2 sm:text-[17px]">
              Life OS is one calm, dark screen for what you made this month, what your stocks are worth and how close you are to your savings goal. Look once, then get back to building.
            </p>
            <div className="mt-8 max-w-[520px]">
              <WaitlistForm id="join-email-hero" where="hero" />
            </div>
          </div>
          <DashPreview />
        </section>

        <Section eyebrow="What you get" title="Three numbers that matter. Nothing else." intro="Most money apps want an hour of your week. Life OS shows you income, investments and savings on one page, so checking in takes ten seconds.">
          <ul className="mt-10 grid gap-[var(--gap)] sm:grid-cols-2">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <li key={title} className="rounded-[var(--radius-card)] border border-line bg-white/[0.02] p-6">
                <Icon size={18} aria-hidden className="text-accent" />
                <h3 className="mt-4 text-[17px] text-text">{title}</h3>
                <p className="mt-2 text-[14px] leading-relaxed text-text-2">{body}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section eyebrow="How it works" title="Set it up once. Glance every day.">
          <ol className="mt-10 grid gap-[var(--gap)] md:grid-cols-3">
            {STEPS.map(([title, body], i) => (
              <li key={title} className="border-t border-line-2 pt-5">
                <span className="num text-[13px] text-accent">0{i + 1}</span>
                <h3 className="mt-2 text-[17px] text-text">{title}</h3>
                <p className="mt-2 text-[14px] leading-relaxed text-text-2">{body}</p>
              </li>
            ))}
          </ol>
        </Section>

        <Section eyebrow="Pricing" title="One simple monthly plan.">
          <div className="mt-8 max-w-[520px] rounded-[var(--radius-card)] border border-line bg-white/[0.02] p-6">
            <p className="text-[15px] text-text">Founding member price</p>
            {/* PLACEHOLDER: planned at $5 to $9 a month, exact price not set. Replace once Emmett decides. */}
            <p className="mt-2 text-[14px] leading-relaxed text-text-2">Shared with the waitlist first, before it goes public. Founding members keep their price.</p>
            <ul className="mt-5 flex flex-col gap-2 text-[14px] text-text-2">
              {['Income, portfolio and savings goal', 'Live stock prices', 'Works on phone and computer', 'Cancel any time'].map((t) => (
                <li key={t} className="flex items-center gap-2.5">
                  <Check size={14} aria-hidden className="text-accent" />
                  {t}
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => goToJoin('pricing')} className="mt-6 h-10 rounded-[var(--radius-control)] border border-line bg-white/[0.04] px-4 text-[13px] font-medium text-text transition-colors hover:border-line-2 hover:bg-white/[0.07]">
              Get the founding price
            </button>
          </div>
        </Section>

        <Section eyebrow="Questions" title="Before you join.">
          <div className="mt-8 max-w-[760px] divide-y divide-line border-y border-line">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group py-4">
                <summary className="flex cursor-default list-none items-center justify-between gap-4 rounded-[6px] text-[15px] text-text [&::-webkit-details-marker]:hidden">
                  {q}
                  <span aria-hidden className="text-muted transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-3 max-w-[60ch] text-[14px] leading-relaxed text-text-2">{a}</p>
              </details>
            ))}
          </div>
        </Section>

        <section aria-labelledby="final-title" className="my-10 rounded-[var(--radius-card)] border border-line bg-white/[0.02] px-6 py-12 sm:px-12 sm:py-16">
          <div className="mx-auto max-w-[560px] text-center">
            <Coffee size={20} aria-hidden className="mx-auto text-accent" />
            <h2 id="final-title" className="mt-4 text-[28px] leading-tight text-text sm:text-[34px]">
              Your money, one glance a day.
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-text-2">Join the waitlist for early access and the founding price.</p>
            <div className="mt-7 text-left">
              <WaitlistForm id="join-email-final" where="final" />
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-[calc(var(--page-max)+2*var(--page-x))] flex-wrap items-center justify-between gap-3 border-t border-line px-[var(--page-x)] py-8 text-[12px] text-muted">
        <span>© {new Date().getFullYear()} Life OS</span>
        <a href="#/signin" className="rounded-[6px] transition-colors hover:text-text-2">
          Sign in
        </a>
      </footer>
    </div>
  )
}
