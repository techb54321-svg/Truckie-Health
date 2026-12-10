/** Small helpers the screens share: today's date, health content, and live data from the phone's store. */
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { getContent, type Content } from '../../health-content/index.ts'
import type { SingleRow } from '../data/db.ts'
import { defaultSettings } from '../data/repo.ts'
import type { DriverSettings, ShiftType } from '../data/types.ts'
import { currentConsents, type ConsentState } from '../domain/consent.ts'
import { toLocalDate, type LocalDate } from '../domain/dates.ts'
import { activeDatesFromLedger, levelFor, streakNow, totalPoints, type Award, type LevelNow, type StreakNow } from '../domain/points.ts'
import { shiftFor } from '../domain/shift.ts'
import { getNotNow, watchNotNow } from '../lib/prefs.ts'
import { useRepo } from './AppState.tsx'

/** Health content in the driver's language. */
export function useContent(): Content {
  const { i18n } = useTranslation()
  return useMemo(() => getContent(i18n.language), [i18n.language])
}

/** What the driver has put off with "Not now", and until when. Every card that reads it sees a new "Not now" straight away. */
export function useNotNow(): Readonly<Record<string, string>> {
  return useSyncExternalStore(watchNotNow, getNotNow)
}

/** Today's date on this phone. Updates at midnight and whenever the app is opened again. */
export function useToday(): LocalDate {
  const repo = useRepo()
  const [today, setToday] = useState(() => repo.today())
  useEffect(() => {
    const check = () => setToday(repo.today())
    const every = setInterval(check, 60_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(every)
      document.removeEventListener('visibilitychange', check)
    }
  }, [repo])
  return today
}

const FALLBACK_SETTINGS = defaultSettings('')

export function useSettings(): SingleRow<DriverSettings> | undefined {
  const repo = useRepo()
  return useLiveQuery(async () => (await repo.db.settings.get('me')) ?? { ...FALLBACK_SETTINGS }, [repo])
}

export function useProfileName(): string {
  const repo = useRepo()
  return useLiveQuery(async () => (await repo.db.profile.get('me'))?.displayName ?? '', [repo]) ?? ''
}

export function useConsents(): ConsentState | undefined {
  const repo = useRepo()
  return useLiveQuery(async () => currentConsents(await repo.db.consents.toArray()), [repo])
}

export function useLedger(): Award[] | undefined {
  const repo = useRepo()
  return useLiveQuery(
    async () => (await repo.db.ledger.toArray()).map((l) => ({ key: l.awardKey, kind: l.kind, points: l.points, localDate: l.localDate })),
    [repo],
  )
}

export interface ProgressNow {
  points: number
  level: LevelNow
  streak: StreakNow
  ledger: Award[]
}

export function useProgress(today: LocalDate): ProgressNow | undefined {
  const ledger = useLedger()
  return useMemo(() => {
    if (!ledger) return undefined
    const points = totalPoints(ledger)
    return { points, level: levelFor(points), streak: streakNow(activeDatesFromLedger(ledger), today), ledger }
  }, [ledger, today])
}

/** Today's shift: a one-day change if the driver made one, otherwise the normal roster. */
export function useShift(date: LocalDate): ShiftType | undefined {
  const repo = useRepo()
  const settings = useSettings()
  const change = useLiveQuery(async () => (await repo.db.shiftDays.get(date)) ?? null, [repo, date])
  if (!settings || change === undefined) return undefined
  return shiftFor(date, settings.roster, change ? [change] : [])
}

export { toLocalDate }
