import { isAuthRetryableFetchError, type Session } from '@supabase/supabase-js'
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { configured, supabase } from './supabase'

type Auth = {
  /** undefined while the saved session is being restored */
  session: Session | null | undefined
  email: string
  signIn: (email: string, password: string) => Promise<string | null>
  signOut: () => Promise<void>
}

/** Offline with an old token: still your device, so show what is saved on it. The server checks everything anyway. */
function lastSession(): Session | null {
  try {
    const key = Object.keys(localStorage).find((k) => /^sb-.+-auth-token$/.test(k))
    const s = JSON.parse((key && localStorage.getItem(key)) || 'null')
    return s?.user?.id ? (s as Session) : null
  } catch {
    return null
  }
}

const Ctx = createContext<Auth | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(configured ? undefined : null)

  useEffect(() => {
    if (!configured) return
    supabase.auth.getSession().then(({ data, error }) => setSession(data.session ?? (error && isAuthRetryableFetchError(error) ? lastSession() : null)))
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      // the first event is the saved session again, which the line above already reads
      if (s || event === 'SIGNED_OUT') setSession(s)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const value = useMemo<Auth>(
    () => ({
      session,
      email: session?.user.email ?? '',
      async signIn(email, password) {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (!error) return null
        return /invalid login/i.test(error.message) ? 'That email and password do not match.' : error.message
      },
      async signOut() {
        await supabase.auth.signOut()
        // drop this device's offline copies; the account keeps everything
        for (const k of ['life-os:cache:v2', 'life-os:prices:v1', 'life-os:funnel:v1', 'life-os:funnel:v2', 'life-os:book:v1', 'life-os:book:v2']) localStorage.removeItem(k)
        for (const k of Object.keys(localStorage))
          // calls that never reached the account stay until they do
          if (k.startsWith('life-os:log:') && JSON.parse(localStorage.getItem(k)!).queue?.length === 0) localStorage.removeItem(k)
      },
    }),
    [session],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAuth outside AuthProvider')
  return v
}
