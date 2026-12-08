import { useEffect, useState, type ReactNode } from 'react'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { fmtDate, useBilling } from '../../lib/billing'
import { useData } from '../../lib/data'
import { cn } from '../../lib/cn'
import { Button, Input } from '../../ui'
import { Section } from './parts'

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-line px-5 py-4 last:border-0">
      <div className="min-w-0">
        <p className="text-[13px] text-text">{label}</p>
        {hint && <p className="mt-0.5 text-[12px] text-muted">{hint}</p>}
      </div>
      <div className="flex items-center gap-2">{children}</div>
    </div>
  )
}

/** Text or number setting with its own Save button, shown only when changed. */
function Editable({ value, onSave, type = 'text', prefix, label }: { value: string; onSave: (v: string) => Promise<void>; type?: 'text' | 'number'; prefix?: string; label: string }) {
  const [v, setV] = useState(value)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  useEffect(() => setV(value), [value])
  const changed = v.trim() !== value
  return (
    <>
      {changed && (
        <Button
          size="sm"
          variant="primary"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            setError(false)
            try {
              await onSave(v.trim())
            } catch {
              setError(true)
            } finally {
              setBusy(false)
            }
          }}
        >
          Save
        </Button>
      )}
      {error && <span className="text-[12px] text-neg">Not saved</span>}
      <div className="relative">
        {prefix && <span className="num pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-muted">{prefix}</span>}
        <Input
          aria-label={label}
          type={type}
          min={type === 'number' ? 0 : undefined}
          step={type === 'number' ? 1 : undefined}
          value={v}
          onChange={(e) => setV(e.target.value)}
          className={cn('w-[200px]', type === 'number' && 'num', prefix && 'pl-6')}
        />
      </div>
    </>
  )
}

type Status = { owner: boolean; anthropic?: boolean; prices?: boolean; serverKey?: boolean; stripe?: boolean; webhook?: boolean }

function KeyStatus({ on, pending }: { on: boolean | undefined; pending: boolean }) {
  const unknown = pending || on === undefined
  return (
    <span className="flex items-center gap-2 text-[13px] text-text-2">
      <span aria-hidden className={cn('size-[6px] rounded-full', unknown ? 'bg-muted' : on ? 'bg-pos' : 'bg-neg')} />
      {pending ? 'Checking' : on === undefined ? 'Unknown' : on ? 'Connected' : 'Not set'}
    </span>
  )
}

export function Account() {
  const { email, signOut } = useAuth()
  const { settings, saveSettings } = useData()
  const [status, setStatus] = useState<Status | null>(null)
  const [statusError, setStatusError] = useState(false)

  useEffect(() => {
    api<Status>('status').then(setStatus, () => setStatusError(true))
  }, [])
  const pending = !status && !statusError
  const { billing, go } = useBilling()
  const [billingError, setBillingError] = useState<string | null>(null)
  const owner = Boolean(billing?.owner)

  const planText = !billing
    ? ''
    : billing.plan === 'owner'
      ? 'Owner account: no subscription needed.'
      : billing.plan === 'trialing'
        ? `Free trial until ${fmtDate(billing.trialEnd)}.${billing.cancelAtPeriodEnd ? ' Ends then: it will not renew.' : billing.price ? ` Then ${billing.price}.` : ''}`
        : billing.plan === 'active'
          ? billing.cancelAtPeriodEnd
            ? `Cancelled. Access until ${fmtDate(billing.periodEnd)}.`
            : `Active. Renews ${fmtDate(billing.periodEnd)}${billing.price ? ` at ${billing.price}` : ''}.`
          : billing.plan === 'past_due'
            ? 'Your last payment failed. Update your card to keep access.'
            : 'No active subscription.'

  const exportLegacy = () => {
    const blob = new Blob([JSON.stringify(settings.legacy, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'life-os-activity-archive.json'
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <>
      <Section title="Dashboard">
        <Row label="Savings goal" hint="Shown on the Dashboard. Progress counts your total made: stock gains plus all income. Leave empty for no goal.">
          {settings.savings_goal === undefined ? (
            <span className="max-w-[260px] text-right text-[12px] text-muted">
              Turn this on by running <span className="num">supabase/migrations/2026-12-07_savings_goal.sql</span> in Supabase.
            </span>
          ) : (
            <Editable
              label="Savings goal in dollars"
              type="number"
              prefix="$"
              value={settings.savings_goal === null ? '' : String(settings.savings_goal)}
              onSave={async (v) => {
                if (v === '') return saveSettings({ savings_goal: null })
                const n = Number(v)
                if (!(n > 0)) throw new Error('invalid')
                await saveSettings({ savings_goal: Math.round(n * 100) / 100 })
              }}
            />
          )}
        </Row>
      </Section>

      <Section title="Subscription">
        <Row label="Plan" hint={planText}>
          {billing?.hasCustomer && billing.open && (
            <Button onClick={async () => setBillingError(await go('portal'))}>Manage billing</Button>
          )}
          {billingError && <span className="text-[12px] text-neg">{billingError}</span>}
        </Row>
      </Section>

      {owner && (
      <Section title="AI assistant">
        <Row label="Budget" hint="The assistant on the Code page stops when its total spend reaches this amount.">
          <Editable
            label="AI budget in dollars"
            type="number"
            prefix="$"
            value={String(settings.ai_budget_usd)}
            onSave={async (v) => {
              const n = Number(v)
              if (!(n >= 0)) throw new Error('invalid')
              await saveSettings({ ai_budget_usd: Math.round(n * 100) / 100 })
            }}
          />
        </Row>
        <Row label="Anthropic API key" hint="Stored on the server as ANTHROPIC_API_KEY. Never sent to the browser.">
          <KeyStatus on={status?.anthropic} pending={pending} />
        </Row>
        <Row label="Stock price API key" hint="Stored on the server as TWELVE_DATA_API_KEY.">
          <KeyStatus on={status?.prices} pending={pending} />
        </Row>
        {statusError && (
          <Row label="Server" hint="The server routes could not be reached, so key status is unknown.">
            <span className="text-[13px] text-muted">Unavailable</span>
          </Row>
        )}
      </Section>
      )}

      {owner && (
        <Section title="Subscriptions (owner only)">
          <Row label="Supabase secret key" hint="SUPABASE_SECRET_KEY, server only. Needed for billing and shared stock prices.">
            <KeyStatus on={status?.serverKey} pending={pending} />
          </Row>
          <Row label="Stripe key and price" hint="STRIPE_SECRET_KEY and STRIPE_PRICE_ID.">
            <KeyStatus on={status?.stripe} pending={pending} />
          </Row>
          <Row label="Stripe webhook" hint="STRIPE_WEBHOOK_SECRET, for /api/stripe-webhook.">
            <KeyStatus on={status?.webhook} pending={pending} />
          </Row>
        </Section>
      )}

      <Section title="Account">
        <Row label="Name">
          <Editable label="Display name" value={settings.display_name} onSave={(v) => saveSettings({ display_name: v })} />
        </Row>
        <Row label="Signed in as">
          <span className="text-[13px] text-text-2">{email}</span>
        </Row>
        {settings.legacy && (
          <Row label="Earlier activity log" hint={`${settings.legacy.entries.length} entries carried over from the old version, kept safe in your account.`}>
            <Button onClick={exportLegacy}>Download</Button>
          </Row>
        )}
        <Row label="Sign out" hint="You will need your email and password to get back in.">
          <Button onClick={signOut}>Sign out</Button>
        </Row>
      </Section>
    </>
  )
}
