/**
 * Keeps track of who is using the app (nobody, the demo driver, or a signed-in driver),
 * opens their private store on the phone, and runs syncing in the background.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { appSettings } from '../../app.settings.ts'
import type { Backend, Session } from '../data/backend.ts'
import { DEMO_DB, TruckieDb, dbNameForUser, deleteLocalStore } from '../data/db.ts'
import { seedDemo } from '../data/demo.ts'
import { Repo } from '../data/repo.ts'
import { SyncEngine, looksOnline, type SyncStatus } from '../data/sync.ts'

export type AppStatus = 'loading' | 'signedOut' | 'needsCode' | 'ready'
export type AppMode = 'none' | 'demo' | 'user'

const MODE_KEY = 'truckie.mode'
const ROLE_KEY = 'hasDriverRole'

export interface SyncInfo {
  status: SyncStatus
  /** Changes on the phone that have not reached the server yet. */
  pending: number
  lastSyncedAt: string | null
}

export interface AppStateValue {
  status: AppStatus
  mode: AppMode
  session: Session | null
  repo: Repo | null
  backend: Backend
  sync: SyncInfo
  syncNow: () => Promise<boolean>
  startDemo: () => Promise<void>
  resetDemo: () => Promise<void>
  leaveDemo: () => Promise<void>
  signIn: (email: string, password: string) => Promise<void>
  signUp: (input: { email: string; password: string; displayName: string }) => Promise<void>
  redeemCode: (code: string) => Promise<boolean>
  signOut: () => Promise<void>
  /** Deletes the account and everything on the server and the phone. */
  deleteEverything: () => Promise<void>
}

const Ctx = createContext<AppStateValue | null>(null)

function readMode(): string | null {
  try {
    return localStorage.getItem(MODE_KEY)
  } catch {
    return null
  }
}

function writeMode(mode: string | null) {
  try {
    if (mode) localStorage.setItem(MODE_KEY, mode)
    else localStorage.removeItem(MODE_KEY)
  } catch {
    // Storage blocked (private browsing). The app still works for this visit.
  }
}

export interface AppStateProviderProps {
  backend: Backend
  children: ReactNode
  /** Tests pass a fixed clock. */
  now?: () => Date
}

export function AppStateProvider({ backend, children, now }: AppStateProviderProps) {
  const [status, setStatus] = useState<AppStatus>('loading')
  const [mode, setMode] = useState<AppMode>('none')
  const [session, setSession] = useState<Session | null>(null)
  const [repo, setRepo] = useState<Repo | null>(null)
  const [sync, setSync] = useState<SyncInfo>({ status: 'idle', pending: 0, lastSyncedAt: null })
  const engineRef = useRef<SyncEngine | null>(null)
  const repoRef = useRef<Repo | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const syncNowRef = useRef<() => Promise<boolean>>(async () => false)
  const navigate = useNavigate()
  const navigateRef = useRef(navigate)
  navigateRef.current = navigate

  /** After signing out, leaving the demo or deleting the account: always back to the welcome screen. */
  const showWelcome = useCallback(() => {
    void navigateRef.current('/welcome', { replace: true })
    setSession(null)
    setMode('none')
    setStatus('signedOut')
  }, [])

  const closeStore = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    repoRef.current?.db.close()
    repoRef.current = null
    engineRef.current = null
    // Show the "loading" screen while one store closes and the next opens,
    // so no screen is ever drawn without a store behind it.
    setStatus('loading')
    setRepo(null)
  }, [])

  const syncNow = useCallback(async (): Promise<boolean> => {
    const engine = engineRef.current
    const current = repoRef.current
    if (!engine || !current) return false
    if (!looksOnline()) {
      setSync((s) => ({ ...s, status: 'offline' }))
      return false
    }
    setSync((s) => ({ ...s, status: 'syncing' }))
    const result = await engine.syncNow()
    if (repoRef.current !== current) return false // signed out while syncing
    const pending = await current.countUnsynced()
    const last = (await current.db.meta.get('lastSyncedAt'))?.value as string | undefined
    setSync({ status: result.ok ? 'idle' : result.error === 'network' ? 'offline' : 'error', pending, lastSyncedAt: last ?? null })
    return result.ok
  }, [])
  syncNowRef.current = syncNow

  const openUserStore = useCallback(
    (userId: string): Repo => {
      const db = new TruckieDb(dbNameForUser(userId))
      const next = new Repo(db, {
        now,
        onChange: () => {
          // Wait a moment so a burst of taps goes up together.
          if (timerRef.current) clearTimeout(timerRef.current)
          timerRef.current = setTimeout(() => void syncNowRef.current(), 2500)
        },
      })
      repoRef.current = next
      engineRef.current = new SyncEngine(db, backend)
      setRepo(next)
      return next
    },
    [backend, now],
  )

  const enterAsUser = useCallback(
    async (s: Session) => {
      closeStore()
      const next = openUserStore(s.userId)
      setSession(s)
      setMode('user')
      writeMode('user')
      // Is this account allowed in as a driver? Ask the server; if there is no signal, use what we knew last time.
      let allowed = ((await next.db.meta.get(ROLE_KEY))?.value as boolean | undefined) ?? false
      try {
        allowed = await backend.hasDriverRole()
        await next.db.meta.put({ key: ROLE_KEY, value: allowed })
      } catch {
        // No signal: keep the remembered answer.
      }
      if (allowed) {
        await syncNowRef.current()
        setStatus('ready')
      } else {
        setStatus('needsCode')
      }
    },
    [backend, closeStore, openUserStore],
  )

  const enterDemo = useCallback(
    async (reseed: boolean) => {
      closeStore()
      const db = new TruckieDb(DEMO_DB)
      const seeded = await db.meta.get('demoSeededOn')
      if (reseed || !seeded) await seedDemo(db, now ? now() : new Date())
      const next = new Repo(db, { now })
      repoRef.current = next
      setRepo(next)
      setSession(null)
      setMode('demo')
      writeMode('demo')
      setStatus('ready')
    },
    [closeStore, now],
  )

  // Starting up: carry on where the driver left off.
  useEffect(() => {
    let cancelled = false
    void (async () => {
      if (readMode() === 'demo' && appSettings.features.demoMode) {
        await enterDemo(false)
        return
      }
      const existing: Session | null = backend.configured ? await backend.getSession().catch(() => null) : null
      if (cancelled) return
      if (existing) await enterAsUser(existing)
      else setStatus('signedOut')
    })()
    return () => {
      cancelled = true
    }
    // Runs once at start-up on purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Sync when signal comes back, when the app is opened again, and every few minutes.
  useEffect(() => {
    if (mode !== 'user' || status !== 'ready') return
    const kick = () => {
      if (document.visibilityState === 'visible') void syncNowRef.current()
    }
    window.addEventListener('online', kick)
    document.addEventListener('visibilitychange', kick)
    const every = setInterval(kick, 5 * 60 * 1000)
    return () => {
      window.removeEventListener('online', kick)
      document.removeEventListener('visibilitychange', kick)
      clearInterval(every)
    }
  }, [mode, status])

  const value = useMemo<AppStateValue>(
    () => ({
      status,
      mode,
      session,
      repo,
      backend,
      sync,
      syncNow,
      startDemo: () => enterDemo(false),
      resetDemo: () => enterDemo(true),
      leaveDemo: async () => {
        closeStore()
        await deleteLocalStore(DEMO_DB)
        writeMode(null)
        showWelcome()
      },
      signIn: async (email, password) => {
        await enterAsUser(await backend.signIn(email, password))
      },
      signUp: async (input) => {
        const s = await backend.signUp(input)
        await enterAsUser(s)
        // Keep the name on the phone too, so it shows straight away.
        await repoRef.current?.saveProfile({ displayName: input.displayName.trim() })
      },
      redeemCode: async (code) => {
        const ok = await backend.redeemAccessCode(code)
        if (ok) {
          await repoRef.current?.db.meta.put({ key: ROLE_KEY, value: true })
          await syncNowRef.current()
          setStatus('ready')
        }
        return ok
      },
      signOut: async () => {
        const userId = session?.userId
        await syncNowRef.current().catch(() => false)
        closeStore()
        await backend.signOut().catch(() => {})
        // Nothing is left behind on a shared phone. The driver's data is safe on the server.
        if (userId) await deleteLocalStore(dbNameForUser(userId))
        writeMode(null)
        showWelcome()
      },
      deleteEverything: async () => {
        const userId = session?.userId
        await backend.deleteAccount()
        closeStore()
        if (userId) await deleteLocalStore(dbNameForUser(userId))
        writeMode(null)
        showWelcome()
      },
    }),
    [status, mode, session, repo, backend, sync, syncNow, enterDemo, enterAsUser, closeStore, showWelcome],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAppState(): AppStateValue {
  const value = useContext(Ctx)
  if (!value) throw new Error('useAppState must be used inside AppStateProvider')
  return value
}

/** The store for whoever is using the app. Only call on screens shown after sign-in or in the demo. */
export function useRepo(): Repo {
  const { repo } = useAppState()
  if (!repo) throw new Error('No store is open')
  return repo
}
