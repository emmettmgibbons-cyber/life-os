import { useState, type FormEvent } from 'react'
import { useAuth } from '../lib/auth'
import { configured } from '../lib/supabase'
import { Button, Card, Field, Input } from '../ui'

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh place-items-center px-5">
      <div aria-hidden className="backdrop" />
      <div className="w-full max-w-[360px]">
        <div className="mb-8 flex items-center justify-center gap-2.5 text-[15px] font-medium">
          <span aria-hidden className="grid size-[18px] place-items-center rounded-[5px] border border-line-2">
            <span className="size-[6px] rounded-[2px] bg-accent" />
          </span>
          Life OS
        </div>
        {children}
      </div>
    </div>
  )
}

export function Login() {
  const { signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!configured)
    return (
      <Frame>
        <Card glass className="text-center">
          <p className="text-[14px] text-text">Storage is not connected yet</p>
          <p className="mt-2 text-[13px] leading-relaxed text-muted">
            Add <span className="num text-text-2">VITE_SUPABASE_URL</span> and <span className="num text-text-2">VITE_SUPABASE_PUBLISHABLE_KEY</span> to the environment variables, then redeploy.
          </p>
        </Card>
      </Frame>
    )

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(await signIn(email, password))
    setBusy(false)
  }

  return (
    <Frame>
      <Card glass>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Field label="Email">
            <Input type="email" autoComplete="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Password" error={error ?? undefined}>
            <Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Button type="submit" variant="primary" disabled={busy} className="mt-1 w-full">
            {busy ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>
      </Card>
      <p className="mt-5 text-center text-[12px] text-muted">
        <a href="#/" className="rounded-[6px] transition-colors hover:text-text-2">
          Back to the home page
        </a>
      </p>
    </Frame>
  )
}
