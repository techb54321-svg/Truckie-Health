/**
 * The cards the Today screen uses for a GP reminder and for a check that is due.
 *
 * With the three lights switched off, the Today screen offers ONE of them at a time, apart
 * from the day's steps (see oneMore in src/domain/today-plan.ts): a GP reminder first, then
 * the next check. The checks come one at a time too: the first checks in their order, then
 * the yearly checks and the monthly service. "See a doctor today" sits above the day's
 * steps. Everything else sits under them.
 * With the three lights switched on, TodayThree.tsx uses the same two cards.
 * (The driver medical countdown is not one of these. It is a row of its own on Today.)
 *
 * "Not now" puts off the one thing on show and the next one takes its place.
 * The wording and the timing live in health-content (follow-up.ts, long-haul.ts, front-door.ts).
 */
import { BedDouble, Droplets, HeartPulse, Moon, Ruler, Stethoscope, Weight, type LucideIcon } from 'lucide-react'
import { useMemo, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { appSettings } from '../../../app.settings.ts'
import { useRepo } from '../../app/AppState.tsx'
import { useContent, useLedger, useNotNow, useToday } from '../../app/hooks.ts'
import { addDays } from '../../domain/dates.ts'
import { askAgainOn, type FollowUpCard } from '../../domain/follow-up.ts'
import { startingDone, startingHidden, startingNow } from '../../domain/front-door.ts'
import { firstWeek, serviceDue, showedUpDates } from '../../domain/long-haul.ts'
import { checkDue, latestSnoreCheck } from '../../domain/snore-check.ts'
import { checkNotNowKey, oneMore, type CheckId, type CheckReason, type OneMore } from '../../domain/today-plan.ts'
import { setNotNow } from '../../lib/prefs.ts'
import { Button } from '../../ui/Button.tsx'
import { useToast } from '../../ui/PointsToast.tsx'
import { cardForAction } from '../../ui/SafetyCard.tsx'
import { MEASURE_ROUTES } from '../body/summary.ts'
import { partAvailable } from '../body/use-stand.ts'
import { FROM_TODAY } from '../body/way-back.ts'
import { latestRisk } from '../gp/picture.ts'
import { useGp } from '../gp/use-gp.ts'

/** Works out the one thing to offer. undefined while the phone's store is still being read. */
export function useOneMore(): OneMore | null | undefined {
  const content = useContent()
  const today = useToday()
  const ledger = useLedger()
  const gp = useGp()
  const hidden = useNotNow()
  return useMemo(() => {
    if (!gp || !ledger) return undefined
    const f = appSettings.features
    const rules = content.longHaul
    const starting = f.startingCheck ? startingNow(content.frontDoor.starting, { done: startingDone(gp), available: partAvailable, hiddenUntil: startingHidden(content.frontDoor.starting, hidden), today }) : null
    return oneMore({
      gp: f.gpList ? gp.card : null,
      starting,
      firstWeekRunning: firstWeek(rules, showedUpDates(ledger), today).running,
      // The yearly checks and the monthly service are part of "built for the long haul".
      snoreCheckDue: f.longHaul && f.snoreCheck && checkDue(latestSnoreCheck(gp.snoreChecks)?.localDate ?? null, content.snoreCheck.repeatAfterMonths, today),
      diabetesCheckDue: f.longHaul && checkDue(latestRisk(gp.risks)?.localDate ?? null, content.ausdrisk.repeatAfterMonths, today),
      serviceDue: f.longHaul ? serviceDue(rules, gp.entries, today) : [],
      hiddenUntil: hidden,
      today,
    })
  }, [content, today, ledger, gp, hidden])
}

type Look = 'plain' | 'gp' | 'urgent'

/** The frame every card shares: a small line saying what it is, an icon, a title, a line or two, and a row of buttons. */
function Frame({ icon: Icon, variant = 'plain', lead, title, actions, stack = false, children }: { icon: LucideIcon; variant?: Look; lead?: string; title: string; actions: ReactNode; stack?: boolean; children: ReactNode }) {
  const box = variant === 'urgent' ? 'border-2 border-stop bg-stop/10' : variant === 'gp' ? 'border-2 border-caution bg-caution/10' : 'border border-line bg-surface'
  const iconColour = variant === 'urgent' ? 'text-stop' : variant === 'gp' ? 'text-caution' : 'text-brand'
  return (
    <div className={`rounded-2xl p-4 ${box}`}>
      <div className="flex items-start gap-3">
        <Icon aria-hidden className={`mt-0.5 size-7 shrink-0 ${iconColour}`} />
        <div className="min-w-0 flex-1">
          {lead ? <p className="text-sm font-bold text-muted">{lead}</p> : null}
          <h3 className="text-xl font-bold leading-tight">{title}</h3>
          {children}
        </div>
      </div>
      <div className={stack ? 'mt-4 flex flex-col gap-2' : 'mt-3 flex flex-wrap gap-2'}>{actions}</div>
    </div>
  )
}

/** "big" stacks the buttons and makes the first one full-size: for the three-lights Today screen, where this card can hold the screen's one main button. */
export function GpCard({ card, main, big = false }: { card: FollowUpCard; main: boolean; big?: boolean }) {
  const { t } = useTranslation()
  const repo = useRepo()
  const { showMessage } = useToast()
  const navigate = useNavigate()
  const content = useContent()
  const today = useToday()
  const c = content.followUp
  // "Diabetes risk · Waist size · Weight": one short line, however many there are.
  const names = card.topics.map((topic) => c.topics.find((x) => x.id === topic)?.name ?? topic).join(' · ')

  if (card.kind === 'been-yet') {
    return (
      <Frame
        icon={Stethoscope}
        title={c.reminder.beenYetTitle}
        stack={big}
        actions={
          <>
            <Button
              size={big ? 'xl' : 'md'}
              full={big}
              variant={main ? 'primary' : 'secondary'}
              onClick={() => {
                void repo.markFollowUps('seen', c)
                showMessage(c.reminder.thanks)
              }}
            >
              {t('gp.seen')}
            </Button>
            <Button size="md" full={big} variant={big ? 'ghost' : 'secondary'} onClick={() => void repo.snoozeFollowUps('booked', askAgainOn(c, today))}>
              {t('gp.notYet')}
            </Button>
          </>
        }
      >
        <p className="mt-1">
          <span className="text-muted">{c.reminder.beenYetLead}</span> <span className="font-bold">{names}</span>
        </p>
      </Frame>
    )
  }

  const safetyCard = content.safety.cards.find((x) => x.id === cardForAction(content.safety, card.action))
  const snoozeDays = card.snoozeDays
  return (
    <Frame
      icon={Stethoscope}
      variant={card.action === 'urgent' ? 'urgent' : 'gp'}
      title={safetyCard?.title ?? t('gp.title')}
      stack={big}
      actions={
        <>
          <Button size={big ? 'xl' : 'md'} full={big} variant={main ? 'primary' : 'secondary'} onClick={() => navigate('/gp-list')}>
            {t('gp.open')}
          </Button>
          {snoozeDays === null ? null : (
            <Button size="md" full={big} variant={big ? 'ghost' : 'secondary'} onClick={() => void repo.snoozeFollowUps('open', addDays(today, snoozeDays))}>
              {t('common.notNow')}
            </Button>
          )}
        </>
      }
    >
      <p className="mt-1">
        <span className="text-muted">{c.reminder.listLead}</span> <span className="font-bold">{names}</span>
      </p>
    </Frame>
  )
}

export const CHECK_ICONS: Record<CheckId, LucideIcon> = { sleep: BedDouble, snore: Moon, diabetes: Droplets, waist: Ruler, bp: HeartPulse, weight: Weight }

export interface CheckWords {
  name: string
  /** The one line under the name. */
  text: string
  /** The screen the check lives on. */
  to: string
  button: string
}

/** What each check is called, the one line under it, where it lives and what its button says. */
export function useCheckWords(): Record<CheckId, CheckWords> {
  const { t } = useTranslation()
  const content = useContent()
  const { yearly } = content.longHaul
  return {
    sleep: { name: t('body.measure.sleep'), text: t('body.empty.sleep'), to: `/body/${MEASURE_ROUTES.sleep}`, button: t('body.add.sleep') },
    snore: { name: content.snoreCheck.name, text: yearly.snoreCheck.text, to: '/snore-check', button: t('common.start') },
    diabetes: { name: t('body.measure.diabetes'), text: yearly.diabetesCheck.text, to: '/diabetes-check', button: t('common.start') },
    waist: { name: t('body.measure.waist'), text: t('body.empty.waist'), to: `/body/${MEASURE_ROUTES.waist}`, button: t('body.add.waist') },
    bp: { name: t('body.measure.bp'), text: t('body.empty.bp'), to: `/body/${MEASURE_ROUTES.bp}`, button: t('body.add.bp') },
    weight: { name: t('body.measure.weight'), text: t('body.empty.weight'), to: `/body/${MEASURE_ROUTES.weight}`, button: t('body.add.weight') },
  }
}

/** "lead" is the small line above the name. Left out, it is "Monthly service" or "Your next check". "big" stacks the buttons and makes the first one full-size. */
export function CheckCard({ check, why, main, lead, big = false }: { check: CheckId; why: CheckReason; main: boolean; lead?: string; big?: boolean }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const content = useContent()
  const today = useToday()
  const { service, notNowDays } = content.longHaul
  const c = useCheckWords()[check]
  return (
    <Frame
      icon={CHECK_ICONS[check]}
      lead={lead ?? (why === 'service' ? service.title : content.frontDoor.starting.title)}
      title={c.name}
      stack={big}
      actions={
        <>
          <Button size={big ? 'xl' : 'md'} full={big} variant={main ? 'primary' : 'secondary'} onClick={() => void navigate(c.to, FROM_TODAY)}>
            {c.button}
          </Button>
          {/* Only this one check is put off. The next one takes its place. */}
          <Button size="md" full={big} variant={big ? 'ghost' : 'secondary'} onClick={() => setNotNow(checkNotNowKey(check), addDays(today, notNowDays))}>
            {t('common.notNow')}
          </Button>
        </>
      }
    >
      <p className="mt-1">{c.text}</p>
      {why === 'service' ? <p className="mt-2 text-sm text-muted">{check === 'bp' ? service.noGear : service.text}</p> : null}
    </Frame>
  )
}

/**
 * Draws the one thing on offer.
 * "main" makes its first button the screen's main button. The Today screen passes true only
 * once the check-in and the stretch are done, so there is never more than one main button.
 */
export function OneMoreCard({ thing, main }: { thing: OneMore; main: boolean }) {
  if (thing.kind === 'gp') return <GpCard card={thing.card} main={main} />
  return <CheckCard check={thing.check} why={thing.why} main={main} />
}
