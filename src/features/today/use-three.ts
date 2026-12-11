/**
 * Everything the three-lights Today screen needs, read from what the phone has saved:
 * the three lights, the GP reminder, the driver's one change, the next check that is due
 * again, and which of them holds the screen's one main button.
 *
 * It adds nothing new. The lights are the ones Body check shows, and the rules are in
 * src/domain/three-risks.ts.
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { appSettings } from '../../../app.settings.ts'
import { useRepo } from '../../app/AppState.tsx'
import { useContent, useLedger, useNotNow, useToday } from '../../app/hooks.ts'
import type { FollowUpCard } from '../../domain/follow-up.ts'
import type { MemberNow } from '../../domain/front-door.ts'
import { firstWeek, serviceDue, showedUpDates } from '../../domain/long-haul.ts'
import { checkDue, latestSnoreCheck } from '../../domain/snore-check.ts'
import { changeNow, riskRows, risksChecked, suggestChange, todayFocus, type ChangeNow, type ChangeSuggestion, type Focus, type RiskRow } from '../../domain/three-risks.ts'
import { oneMore, type CheckId, type CheckReason } from '../../domain/today-plan.ts'
import { partAvailable } from '../body/use-stand.ts'
import { latestRisk } from '../gp/picture.ts'
import { useGp, type GpNow } from '../gp/use-gp.ts'

export interface Three {
  /** The three lights, in the order they are shown. */
  rows: RiskRow[]
  /** What the app knows about each number and check: the lights are worked out from these. */
  known: MemberNow[]
  /** How many of the lights have had every check done. */
  checked: number
  /** The GP reminder. null when there is nothing to say, or the GP list is switched off. */
  gp: FollowUpCard | null
  /** The driver's one change. null when none is switched on. */
  change: ChangeNow | null
  /** The change the app would suggest next. */
  suggestion: ChangeSuggestion
  /** The next check that is due again: a yearly check, or the monthly service. */
  recheck: { check: CheckId; why: CheckReason } | null
  /** What the screen's one main button is for. */
  focus: Focus
  /** The numbers and results it was all worked out from. */
  numbers: GpNow['numbers']
}

/** undefined while the phone's store is still being read. */
export function useThree(): Three | undefined {
  const repo = useRepo()
  const content = useContent()
  const today = useToday()
  const ledger = useLedger()
  const gp = useGp()
  const hidden = useNotNow()
  const habits = useLiveQuery(() => repo.db.habits.toArray(), [repo])
  const logs = useLiveQuery(() => repo.db.habitLogs.toArray(), [repo])
  return useMemo(() => {
    if (!gp || !ledger || !habits || !logs) return undefined
    const f = appSettings.features
    const known: MemberNow[] = gp.numbers.map((n) => ({ id: n.topic, light: n.light }))
    const rows = riskRows(content.frontDoor.goals, { known, available: partAvailable, hiddenUntil: hidden, today })
    const change = changeNow(
      content.oneChange,
      content.habits.items.map((h): string => h.key),
      habits,
      logs,
      today,
    )
    const card = f.gpList ? gp.card : null

    // A check that has never been done belongs to its light, above. Only checks done before are "due again".
    const first = new Set<string>(rows.flatMap((r) => (r.check ? [r.check] : [])))
    const again = f.longHaul
      ? oneMore({
          gp: null,
          starting: null,
          firstWeekRunning: firstWeek(content.longHaul, showedUpDates(ledger), today).running,
          snoreCheckDue: f.snoreCheck && !first.has('snore') && checkDue(latestSnoreCheck(gp.snoreChecks)?.localDate ?? null, content.snoreCheck.repeatAfterMonths, today),
          diabetesCheckDue: !first.has('diabetes') && checkDue(latestRisk(gp.risks)?.localDate ?? null, content.ausdrisk.repeatAfterMonths, today),
          serviceDue: serviceDue(content.longHaul, gp.entries, today).filter((measure) => !first.has(measure)),
          hiddenUntil: hidden,
          today,
        })
      : null
    const recheck = again?.kind === 'check' ? { check: again.check, why: again.why } : null

    return {
      rows,
      known,
      checked: risksChecked(rows),
      gp: card,
      change,
      // After a week of one habit, the app suggests a different one.
      suggestion: suggestChange(content.oneChange, rows, change?.habitKey ?? null),
      recheck,
      focus: todayFocus({ gp: card, rows, change, recheck }),
      numbers: gp.numbers,
    }
  }, [content, today, ledger, gp, hidden, habits, logs])
}
