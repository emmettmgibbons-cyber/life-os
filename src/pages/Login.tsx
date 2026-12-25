import { useState, type FormEvent } from 'react'
import { useAuth } from '../lib/auth'
import { configured } from '../lib/supabase'

const FIELD = 'h-14 w-full rounded-[16px] border border-line-2 bg-transparent px-4 text-[17px] outline-none placeholder:text-text-2 focus:border-white/40'

export function Login() {
  const { signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(await signIn(email, password))
    setBusy(false)
  }
  return (
    <main className="mx-auto grid min-h-dvh max-w-[400px] content-center px-5">
      {configured ? (
        <form onSubmit={submit} className="grid gap-3.5">
          <h1 className="mb-2 text-center text-[28px] font-medium tracking-[-0.025em]">Life OS</h1>
          <input type="email" aria-label="Email" placeholder="Email" autoComplete="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} className={FIELD} />
          <input type="password" aria-label="Password" placeholder="Password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={FIELD} />
          {error && (
            <p role="alert" className="text-[15px] text-neg">
              {error}
            </p>
          )}
          <button disabled={busy} className="h-[54px] rounded-full bg-text text-[16px] font-medium text-bg disabled:opacity-60">
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      ) : (
        <p className="text-center text-[16px]">Storage is not connected yet. Add the two Supabase values, then deploy again.</p>
      )}
    </main>
  )
}
