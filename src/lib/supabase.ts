import { createClient, type SupabaseClient } from '@supabase/supabase-js'

declare const __SUPABASE_URL__: string
declare const __SUPABASE_KEY__: string

// set at build time from the environment (see vite.config.ts)
const url = __SUPABASE_URL__
// the publishable key is designed for browsers; row level security does the protecting
const key = __SUPABASE_KEY__

export const configured = Boolean(url && key)
export const supabase: SupabaseClient = configured ? createClient(url!, key!, { auth: { persistSession: true, autoRefreshToken: true } }) : (null as unknown as SupabaseClient)
