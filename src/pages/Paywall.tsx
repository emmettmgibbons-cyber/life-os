import { useState } from 'react'
import { useAuth } from '../lib/auth'
import { useBilling } from '../lib/billing'
import { Button, Card } from '../ui'
import { Frame } from './Login'

// GUESS: what the plan includes. Edit freely; it is only the paywall's copy.
const INCLUDED = ['Your portfolio with live stock prices and charts', 'Money made, month by month', 'A savings goal that tracks itself', 'Your data, private to your account']

/** Shown to a signed-in user without a subscription. Their data stays in their account either way. */
export function Paywall() {
  const { email, signOut } = useAuth()
  const { billing, error: loadError, refresh, go } = useBilling()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!billing)
    return (
      <Frame>
        <Card glass className="text-center">
          {loadError ? (
            <>
              <p className="text-[14px] text-text">Could not check your subscription</p>
              <p className="mt-2 text-[13px] text-muted">{loadError}</p>
              <Button className="mt-5 w-full" onClick={refresh}>
                Try again
              </Button>
            </>
          ) : (
            <p className="text-[13px] text-muted">Checking your subscription…</p>
          )}
        </Card>
      </Frame>
    )

  const lapsed = billing.plan !== 'none'
  const trial = billing.trialDays > 0
  const start = async () => {
    setBusy(true)
    setError(await go('checkout'))
    setBusy(false)
  }

  return (
    <Frame>
      <Card glass>
        <p className="text-[15px] text-text">{lapsed ? 'Your subscription has ended' : trial ? `Try Life OS free for ${billing.trialDays} days` : 'Subscribe to Life OS'}</p>
        <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
          {billing.price ? `Then ${billing.price}. ` : ''}Cancel any time{trial ? ' before the trial ends and you pay nothing' : ''}.
        </p>
        <ul className="mt-4 flex flex-col gap-2 text-[13px] text-text-2">
          {INCLUDED.map((t) => (
            <li key={t} className="flex gap-2.5">
              <span aria-hidden className="mt-[7px] size-[5px] shrink-0 rounded-full bg-accent" />
              {t}
            </li>
          ))}
        </ul>
        {billing.open ? (
          <Button variant="primary" className="mt-5 w-full" disabled={busy} onClick={start}>
            {busy ? 'Opening checkout…' : trial ? 'Start free trial' : 'Subscribe'}
          </Button>
        ) : (
          <p className="mt-5 text-center text-[13px] text-muted">Subscriptions open soon.</p>
        )}
        {billing.hasCustomer && billing.open && (
          <Button variant="ghost" className="mt-2 w-full" onClick={() => go('portal').then(setError)}>
            Billing history
          </Button>
        )}
        {error && <p className="mt-3 text-center text-[12px] text-neg">{error}</p>}
      </Card>
      <p className="mt-5 text-center text-[12px] text-muted">
        Signed in as {email} ·{' '}
        <button type="button" className="text-text-2 hover:text-text hover:underline" onClick={signOut}>
          Sign out
        </button>
      </p>
    </Frame>
  )
}
