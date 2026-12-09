/**
 * Picks the server the app talks to.
 *
 * The address and the public key of the Supabase project are read when the app is built
 * (see .env.example and the "Check and publish" workflow). The public key is safe to ship:
 * it only lets someone knock on the door. The row locks in the database decide what opens.
 *
 * With no address set, the app runs as a demo only and nothing leaves the phone.
 */
import { NoBackend, type Backend } from './backend.ts'
import { SupabaseBackend } from './supabase-backend.ts'

export function createBackend(): Backend {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim()
  // Newer Supabase projects call it a "publishable" key. Older ones call it the "anon" key. Either works.
  const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY)?.trim()
  if (!url || !key) return new NoBackend()
  return new SupabaseBackend(url, key)
}
