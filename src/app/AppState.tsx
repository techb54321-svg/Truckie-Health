/**
 * Keeps track of who is using the app (nobody, the demo driver, or a signed-in driver),
 * opens their private store on the phone, and runs syncing in the background.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { appSettings } from '../../app.settings.ts'
import type { Backend, Session } from '../data/backend.ts'
import { DEMO_DB, TruckieDb, dbNameForUser, deleteLocalStore, deleteOtherUserStores } from '../data/db.ts'
import { demoKindOf, seedDemo, startFreshDemo, type DemoKind } from '../data/demo.ts'
import { Repo } from '../data/repo.ts'
import { SyncEngine, looksOnline, type SyncStatus } from '../data/sync.ts'
import { clearMapChoices, clearNotNow, demoIsCurrent, markDemoCurrent } from '../lib/prefs.ts'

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
  /** In the demo: the made-up driver, or a visitor starting as a new driver. null outside the demo. */
  demoKind: DemoKind | null
  /** The demo on this phone was started on an older first-time path, and nobody has been asked about it yet. */
  demoChanged: boolean
  /** The answer "keep going": carry on with the demo that is here, and do not ask again. */
  keepDemo: () => void
  /** Set when the server ended the sign-in (not the driver), so the welcome screen can say so. */
  notice: 'signedOut' | null
  session: Session | null
  repo: Repo | null
  backend: Backend
  sync: SyncInfo
  syncNow: () => Promise<boolean>
  /** Opens the demo with the made-up driver. */
  startDemo: () => Promise<void>
  /** Opens the demo as a brand-new driver: an empty store on this phone, starting at set-up. */
  startFresh: () => Promise<void>
  /** Starts the demo that is open again from the beginning. */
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
  const [demoKind, setDemoKind] = useState<DemoKind | null>(null)
  const [demoChanged, setDemoChanged] = useState(false)
  const [session, setSession] = useState<Session | null>(null)
  const [repo, setRepo] = useState<Repo | null>(null)
  const [sync, setSync] = useState<SyncInfo>({ status: 'idle', pending: 0, lastSyncedAt: null })
  const [notice, setNotice] = useState<'signedOut' | null>(null)
  /** Who is signed in right now. Empty in the demo, and from the moment a sign-out starts. */
  const userIdRef = useRef<string | null>(null)
  const engineRef = useRef<SyncEngine | null>(null)
  const repoRef = useRef<Repo | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const syncNowRef = useRef<() => Promise<boolean>>(async () => false)
  const navigate = useNavigate()
  const navigateRef = useRef(navigate)
  navigateRef.current = navigate

  /** After signing out, leaving the demo or deleting the account: always back to the welcome screen. */
  const showWelcome = useCallback(() => {
    // The next person on this phone starts fresh: street detail off, and the location question asked again.
    clearMapChoices()
    clearNotNow()
    void navigateRef.current('/welcome', { replace: true })
    setSession(null)
    setMode('none')
    setDemoKind(null)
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
    try {
      if (repoRef.current !== current) return false // signed out while syncing
      const pending = await current.countUnsynced()
      const last = (await current.db.meta.get('lastSyncedAt'))?.value as string | undefined
      if (repoRef.current !== current) return false
      setSync({ status: result.ok ? 'idle' : result.error === 'network' ? 'offline' : 'error', pending, lastSyncedAt: last ?? null })
      return result.ok
    } catch {
      // The store was closed while we were looking (the driver signed out, or was signed out).
      return false
    }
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
      userIdRef.current = s.userId
      setNotice(null)
      // A shared phone: clear out anything left by someone else who was signed in here.
      await deleteOtherUserStores(s.userId)
      const next = openUserStore(s.userId)
      setSession(s)
      setDemoKind(null)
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
    /**
     * resume = carry on with whatever demo is on this phone (the made-up driver if there is none)
     * sam    = the made-up driver, kept as it was left if it is already here
     * fresh  = an empty store, for a visitor starting as a new driver
     * again  = the demo that is here, from the beginning
     */
    async (how: 'resume' | 'sam' | 'fresh' | 'again') => {
      closeStore()
      userIdRef.current = null
      setNotice(null)
      const db = new TruckieDb(DEMO_DB)
      const started = (await db.meta.get('demoSeededOn')) !== undefined
      const here = started ? await demoKindOf(db) : null
      const clock = now ? now() : new Date()
      let kind: DemoKind
      if (how === 'fresh' || (how === 'again' && here === 'fresh')) {
        await startFreshDemo(db, clock)
        kind = 'fresh'
      } else if (how === 'again' || !here || (how === 'sam' && here !== 'sam')) {
        await seedDemo(db, clock)
        kind = 'sam'
      } else {
        kind = here
      }
      // A demo left here by an earlier version of the app: offer the new first-time path, once.
      // Only where the welcome screen has a way to start as a new driver, and only to someone
      // who is past set-up (anyone still in set-up is at the start already).
      const mayStartFresh = appSettings.features.demoFreshStart && !backend.configured
      const offer = how === 'resume' && mayStartFresh && !demoIsCurrent() && Boolean((await db.settings.get('me'))?.onboardedAt)
      if (!offer) markDemoCurrent()
      setDemoChanged(offer)
      const next = new Repo(db, { now })
      repoRef.current = next
      setRepo(next)
      setSession(null)
      setDemoKind(kind)
      setMode('demo')
      writeMode('demo')
      setStatus('ready')
    },
    [backend, closeStore, now],
  )

  // Starting up: carry on where the driver left off.
  useEffect(() => {
    let cancelled = false
    void (async () => {
      if (readMode() === 'demo' && appSettings.features.demoMode) {
        await enterDemo('resume')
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

  // The server can end a sign-in by itself: the account was deleted from another phone,
  // the driver signed out in another tab, or the sign-in ran out. Go back to the welcome screen.
  useEffect(() => {
    if (!backend.configured) return
    return backend.onAuthChange((next) => {
      const userId = userIdRef.current
      // Nobody was signed in here, or this app started the sign-out itself: nothing to do.
      if (next || !userId) return
      userIdRef.current = null
      void (async () => {
        let unsent = 0
        try {
          unsent = (await repoRef.current?.countUnsynced()) ?? 0
        } catch {
          // The store has already gone (signed out in another tab).
        }
        closeStore()
        // Nothing waiting to be sent: leave nothing on the phone.
        // Otherwise keep it, so it is sent when the driver signs in again.
        if (unsent === 0) await deleteLocalStore(dbNameForUser(userId)).catch(() => {})
        writeMode(null)
        showWelcome()
        setNotice('signedOut')
      })()
    })
  }, [backend, closeStore, showWelcome])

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
      demoKind,
      demoChanged,
      keepDemo: () => {
        markDemoCurrent()
        setDemoChanged(false)
      },
      notice,
      session,
      repo,
      backend,
      sync,
      syncNow,
      startDemo: () => enterDemo('sam'),
      startFresh: () => enterDemo('fresh'),
      resetDemo: () => enterDemo('again'),
      leaveDemo: async () => {
        closeStore()
        setDemoChanged(false)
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
        userIdRef.current = null
        closeStore()
        await backend.signOut().catch(() => {})
        // Nothing is left behind on a shared phone. The driver's data is safe on the server.
        if (userId) await deleteLocalStore(dbNameForUser(userId))
        writeMode(null)
        showWelcome()
      },
      deleteEverything: async () => {
        const userId = session?.userId
        userIdRef.current = null
        try {
          await backend.deleteAccount()
        } catch (error) {
          // Nothing was deleted (no signal, most likely). The driver is still signed in.
          userIdRef.current = userId ?? null
          throw error
        }
        closeStore()
        if (userId) await deleteLocalStore(dbNameForUser(userId))
        writeMode(null)
        showWelcome()
      },
    }),
    [status, mode, demoKind, demoChanged, notice, session, repo, backend, sync, syncNow, enterDemo, enterAsUser, closeStore, showWelcome],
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
