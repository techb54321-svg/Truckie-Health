/** Where the driver's truck is on the lap, and how to say it. Shared by the Lap screen and the small lap card. */
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { appSettings } from '../../../app.settings.ts'
import { useProgress, useToday } from '../../app/hooks.ts'
import { lapNow, type LapNow } from '../../domain/lap.ts'
import type { LapFile } from '../../domain/map-files.ts'
import { formatNumber } from '../../lib/format.ts'
import { loadLap, useMapFile } from '../../lib/map-data.ts'

export interface LapState {
  /** The lap file. Null while it is being read, or when it could not be read. */
  lap: LapFile | null
  /** Where the truck is. Null until the lap file and the driver's points are both ready. */
  now: LapNow | null
  failed: boolean
  retry: () => void
}

export function useLap(): LapState {
  const file = useMapFile(loadLap)
  const progress = useProgress(useToday())
  const points = progress?.points
  const now = useMemo(() => (file.data && points !== undefined ? lapNow(file.data, points, appSettings.lap.kmPerPoint) : null), [file.data, points])
  return { lap: file.data, now, failed: file.failed, retry: file.retry }
}

/** A distance still to go. It never says "0 km" for a town that has not been reached. */
const toGo = (km: number) => Math.max(1, Math.round(km))

export function useLapWords() {
  const { t, i18n } = useTranslation()
  return useMemo(() => {
    const n = (value: number) => formatNumber(value, i18n.language, 0)
    return {
      n,
      /** "1,240 km" */
      km: (km: number) => t('lap.km', { km: n(Math.round(km)) }),
      /** "1,240 km" still to go to somewhere. */
      kmToGo: (km: number) => t('lap.km', { km: n(toGo(km)) }),
      /** "86 km past Ceduna" */
      where: (now: LapNow) => {
        if (now.sinceLast >= 1) return t('lap.pastTown', { km: n(Math.round(now.sinceLast)), town: now.last.name })
        return now.townsReached === 1 ? t('lap.atStart', { town: now.last.name }) : t('lap.inTown', { town: now.last.name })
      },
      /** "Next: Penong in 73 km" */
      next: (now: LapNow) => t('lap.nextTown', { town: now.next.name, km: n(toGo(now.toNext)) }),
    }
  }, [t, i18n.language])
}
