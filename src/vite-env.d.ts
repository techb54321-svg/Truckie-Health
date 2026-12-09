/** Settings read when the app is built. See .env.example. */
interface ImportMetaEnv {
  /** The address of the Supabase project (Sydney). Empty means "demo only". */
  readonly VITE_SUPABASE_URL?: string
  /** The project's public key. Safe to publish: the database's row locks do the protecting. */
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string
  /** The older name for the same public key. */
  readonly VITE_SUPABASE_ANON_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
