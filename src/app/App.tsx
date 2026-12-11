/**
 * The top of the app: who is using it, the "Are you parked?" gate, and which screen to show.
 */
import '../i18n/index.ts'
import { CloudOff, FlaskConical } from 'lucide-react'
import type { ComponentType, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { HashRouter, Navigate, Route, Routes } from 'react-router'
import { appSettings } from '../../app.settings.ts'
import type { Backend } from '../data/backend.ts'
import { AccessCode } from '../features/auth/AccessCode.tsx'
import { SignIn } from '../features/auth/SignIn.tsx'
import { SignUp } from '../features/auth/SignUp.tsx'
import { Welcome } from '../features/auth/Welcome.tsx'
import { Body } from '../features/body/Body.tsx'
import { Change } from '../features/change/Change.tsx'
import { Diabetes } from '../features/body/Diabetes.tsx'
import { Measure } from '../features/body/Measure.tsx'
import { SnoreCheck } from '../features/body/SnoreCheck.tsx'
import { Coach } from '../features/coach/Coach.tsx'
import { Food } from '../features/food/Food.tsx'
import { GpList } from '../features/gp/GpList.tsx'
import { PhoneCoaching } from '../features/gp/PhoneCoaching.tsx'
import { GpListKeeper } from '../features/gp/use-gp.ts'
import { Habits } from '../features/habits/Habits.tsx'
import { Lap } from '../features/lap/Lap.tsx'
import { Medical } from '../features/medical/Medical.tsx'
import { More } from '../features/more/More.tsx'
import { Onboarding } from '../features/onboarding/Onboarding.tsx'
import { PitStop } from '../features/pitstop/PitStop.tsx'
import { Progress } from '../features/progress/Progress.tsx'
import { ProgramDetail } from '../features/programs/ProgramDetail.tsx'
import { Programs } from '../features/programs/Programs.tsx'
import { RoutinePlayer } from '../features/programs/RoutinePlayer.tsx'
import { Roster } from '../features/roster/Roster.tsx'
import { About } from '../features/settings/About.tsx'
import { AiData } from '../features/settings/AiData.tsx'
import { Evidence } from '../features/settings/Evidence.tsx'
import { Privacy } from '../features/settings/Privacy.tsx'
import { Settings } from '../features/settings/Settings.tsx'
import { Stops } from '../features/stops/Stops.tsx'
import { Day } from '../features/today/Day.tsx'
import { Today } from '../features/today/Today.tsx'
import { useOnline } from '../lib/online.ts'
import { ToastProvider } from '../ui/PointsToast.tsx'
import { AppStateProvider, useAppState } from './AppState.tsx'
import { DemoChanged } from './DemoChanged.tsx'
import { useConsents, useSettings } from './hooks.ts'
import { TabsLayout } from './Layout.tsx'
import { ParkedGate } from './ParkedGate.tsx'

export interface AppProps {
  backend: Backend
  /** Tests pass a fixed clock. */
  now?: () => Date
  /** Tests pass an in-memory router. */
  Router?: ComponentType<{ children: ReactNode }>
}

export function App({ backend, now, Router = HashRouter }: AppProps) {
  return (
    <Router>
      <AppStateProvider backend={backend} now={now}>
        <ToastProvider>
          <Shell>
            <ParkedGate>
              <AppRoutes />
            </ParkedGate>
          </Shell>
        </ToastProvider>
      </AppStateProvider>
    </Router>
  )
}

/** The frame around every screen: room for the phone's notch, plus the demo and no-signal strips. */
function Shell({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const online = useOnline()
  const { mode, demoKind, backend } = useAppState()
  const f = appSettings.features
  // On a demo build every screen says so. On the real thing, the made-up driver's screens still do.
  const demo = appSettings.demoBuild || mode === 'demo'
  // A visitor who started as a new driver is looking at their own taps, not made-up numbers.
  const ownTaps = mode === 'demo' && demoKind === 'fresh'
  // The welcome screen of a demo that offers "start as a new driver": "fake data only" would be wrong there.
  const mayStartFresh = mode === 'none' && f.demoMode && f.demoFreshStart && !backend.configured
  return (
    <div className="safe-top safe-bottom flex h-full flex-col bg-bg text-ink">
      {demo ? (
        <p className="relative z-[70] flex items-center justify-center gap-2 border-b border-line bg-raised px-3 py-1 text-center text-sm font-bold text-muted">
          <FlaskConical aria-hidden className="size-4 shrink-0" />
          {ownTaps ? t('common.demoStripFresh') : mayStartFresh ? t('common.demoStripWelcome') : t('common.demoStrip')}
        </p>
      ) : null}
      {online ? null : (
        <p role="status" className="relative z-[70] flex items-center justify-center gap-2 border-b border-line bg-raised px-3 py-1 text-center text-sm text-muted">
          <CloudOff aria-hidden className="size-4 shrink-0" />
          {t('common.offlineStrip')}
        </p>
      )}
      <div className="relative min-h-0 flex-1">{children}</div>
    </div>
  )
}

export function Loading() {
  const { t } = useTranslation()
  return (
    <div role="status" className="flex h-full items-center justify-center p-6 text-muted">
      {t('common.loading')}
    </div>
  )
}

function AppRoutes() {
  const { status } = useAppState()
  if (status === 'loading') return <Loading />
  if (status === 'signedOut') {
    return (
      <Routes>
        <Route path="/welcome" element={<Welcome />} />
        <Route path="/signin" element={<SignIn />} />
        <Route path="/signup" element={<SignUp />} />
        <Route path="*" element={<Navigate to="/welcome" replace />} />
      </Routes>
    )
  }
  if (status === 'needsCode') return <AccessCode />
  return <ReadyRoutes />
}

/** Shown once someone is in (signed in, or in the demo). */
function ReadyRoutes() {
  const settings = useSettings()
  const consents = useConsents()
  if (!settings || !consents) return <Loading />
  // Nothing is stored until the driver has agreed, and nothing else shows until set-up is done.
  if (!consents.core || !settings.onboardedAt) return <Onboarding />
  return (
    <>
      {/* Keeps the GP list in step with the lights, whichever screen is showing. */}
      <GpListKeeper />
      <ReadyScreens />
      <DemoChanged />
    </>
  )
}

function ReadyScreens() {
  // With the three lights switched on, the day's steps have a screen of their own, and Habits is "Your one change".
  const three = appSettings.features.threeRisks
  return (
    <Routes>
      <Route element={<TabsLayout />}>
        <Route index element={<Today />} />
        {three ? <Route path="day" element={<Day />} /> : null}
        {three ? <Route path="change" element={<Change />} /> : null}
        {appSettings.features.stopsMap ? <Route path="stops" element={<Stops />} /> : null}
        <Route path="programs" element={<Programs />} />
        <Route path="programs/:id" element={<ProgramDetail />} />
        <Route path="food" element={<Food />} />
        <Route path="body" element={<Body />} />
        <Route path="body/:measure" element={<Measure />} />
        <Route path="coach" element={<Coach />} />
        <Route path="more" element={<More />} />
        <Route path="habits" element={three ? <Navigate to="/change" replace /> : <Habits />} />
        <Route path="progress" element={<Progress />} />
        {appSettings.features.lapOfAustralia ? <Route path="lap" element={<Lap />} /> : null}
        <Route path="medical" element={<Medical />} />
        {appSettings.features.gpList ? <Route path="gp-list" element={<GpList />} /> : null}
        {appSettings.features.phoneCoaching ? <Route path="phone-coaching" element={<PhoneCoaching />} /> : null}
        <Route path="roster" element={<Roster />} />
        <Route path="settings" element={<Settings />} />
        <Route path="settings/privacy" element={<Privacy />} />
        <Route path="settings/ai-data" element={<AiData />} />
        <Route path="settings/about" element={<About />} />
        {appSettings.features.evidencePage ? <Route path="settings/evidence" element={<Evidence />} /> : null}
      </Route>
      <Route path="routine/:id" element={<RoutinePlayer />} />
      {appSettings.features.pitStop ? <Route path="pitstop" element={<PitStop />} /> : null}
      <Route path="diabetes-check" element={<Diabetes />} />
      {appSettings.features.snoreCheck ? <Route path="snore-check" element={<SnoreCheck />} /> : null}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
