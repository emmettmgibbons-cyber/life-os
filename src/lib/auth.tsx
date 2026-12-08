import type { Session } from '@supabase/supabase-js'
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { configured, supabase } from './supabase'

type Auth = {
  /** undefined while the saved session is being restored */
  session: Session | null | undefined
  email: string
  signIn: (email: string, password: string) => Promise<string | null>
  /** null when signed in straight away, 'confirm' when a confirmation email was sent, otherwise an error to show */
  signUp: (email: string, password: string) => Promise<string | null>
  signOut: () => Promise<void>
}

const Ctx = createContext<Auth | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(configured ? undefined : null)

  useEffect(() => {
    if (!configured) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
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
      async signUp(email, password) {
        if (password.length < 8) return 'Use at least 8 characters.'
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: window.location.origin } })
        if (error) return /registered|exists/i.test(error.message) ? 'That email already has an account. Sign in instead.' : error.message
        // With email confirmation on (Supabase's default) there is no session until the link is opened.
        return data.session ? null : 'confirm'
      },
      async signOut() {
        await supabase.auth.signOut()
        // drop this device's offline copies; the account keeps everything
        for (const k of ['life-os:cache:v2', 'life-os:prices:v1']) localStorage.removeItem(k)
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
