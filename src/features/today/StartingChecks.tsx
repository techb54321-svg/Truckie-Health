/**
 * "Your starting checks" on the Today screen: the five checks that show a driver where they
 * stand, offered one at a time. The card goes away for good once all are done.
 *
 * Which checks, and in what order, is health content (health-content/front-door.ts).
 * "Not now" puts off the one check on show, and the card moves on to the next. When the
 * rest are all put off the card steps aside, and comes back when the first of them is due again.
 */
import { ListChecks } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { useContent, useNotNow, useToday } from '../../app/hooks.ts'
import { addDays } from '../../domain/dates.ts'
import { startingHidden, startingNotNowKey, startingNow, type StartingId } from '../../domain/front-door.ts'
import { setNotNow } from '../../lib/prefs.ts'
import { Button } from '../../ui/Button.tsx'
import { ProgressBar } from '../../ui/Controls.tsx'
import { MEASURE_ROUTES } from '../body/summary.ts'
import { partAvailable, useStand } from '../body/use-stand.ts'
import { FROM_TODAY } from '../body/way-back.ts'

export function StartingChecks() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const content = useContent()
  const today = useToday()
  const stand = useStand()
  const notNow = useNotNow()
  if (!stand) return null

  const rules = content.frontDoor.starting
  const now = startingNow(rules, { done: stand.startingDone, available: partAvailable, hiddenUntil: startingHidden(rules, notNow), today })
  const next = now.next
  if (!next) return null

  const yearly = content.longHaul.yearly
  // What each check is called, the one line under it, where it lives and what its button says.
  const checks: Record<StartingId, { name: string; text: string; to: string; button: string }> = {
    sleep: { name: t('body.measure.sleep'), text: t('body.empty.sleep'), to: `/body/${MEASURE_ROUTES.sleep}`, button: t('body.add.sleep') },
    snore: { name: content.snoreCheck.name, text: yearly.snoreCheck.text, to: '/snore-check', button: t('common.start') },
    diabetes: { name: t('body.measure.diabetes'), text: yearly.diabetesCheck.text, to: '/diabetes-check', button: t('common.start') },
    waist: { name: t('body.measure.waist'), text: t('body.empty.waist'), to: `/body/${MEASURE_ROUTES.waist}`, button: t('body.add.waist') },
    bp: { name: t('body.measure.bp'), text: t('body.empty.bp'), to: `/body/${MEASURE_ROUTES.bp}`, button: t('body.add.bp') },
  }
  const check = checks[next]
  const count = t('today.starting.count', { done: now.done.length, total: now.order.length })

  return (
    <section aria-label={rules.title} className="mt-3 rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-center gap-3">
        <ListChecks aria-hidden className="size-6 shrink-0 text-brand" />
        <h2 className="min-w-0 flex-1 font-bold">{rules.title}</h2>
        <span className="shrink-0 text-sm font-bold text-muted">{count}</span>
      </div>
      <div className="mt-3">
        <ProgressBar value={now.done.length / now.order.length} label={count} />
      </div>
      <p className="mt-3 text-lg">
        <span className="text-muted">{rules.nextLead}</span> <span className="font-bold">{check.name}</span>
      </p>
      <p className="text-sm text-muted">{check.text}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="md" onClick={() => void navigate(check.to, FROM_TODAY)}>
          {check.button}
        </Button>
        <Button
          size="md"
          variant="secondary"
          // Only this one check is put off. The card moves on to the next one.
          onClick={() => setNotNow(startingNotNowKey(next), addDays(today, content.longHaul.notNowDays))}
        >
          {t('common.notNow')}
        </Button>
      </div>
    </section>
  )
}
