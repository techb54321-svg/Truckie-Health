/**
 * The one "next up" card on the Today screen.
 *
 * Only ONE shows at a time (see nextUp in src/domain/long-haul.ts): a GP reminder first,
 * then a welcome back, the snore check, the first-week goal, the diabetes risk check and
 * the monthly service. A GP reminder and a welcome back sit at the top of the screen. The
 * others sit under the pit stop.
 *
 * While the starting-checks card is offering a check (see StartingChecks.tsx), this card leaves
 * the checks alone: the yearly checks and the monthly service wait their turn. A check the
 * driver has put off there with "Not now" is not asked for again here.
 *
 * The wording and the timing live in health-content (follow-up.ts and long-haul.ts).
 */
import { Droplets, Flag, Gauge, Hand, Moon, Plus, Stethoscope, type LucideIcon } from 'lucide-react'
import { useMemo, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { appSettings } from '../../../app.settings.ts'
import { useRepo } from '../../app/AppState.tsx'
import { useContent, useLedger, useNotNow, useToday } from '../../app/hooks.ts'
import { addDays } from '../../domain/dates.ts'
import { askAgainOn, type FollowUpCard } from '../../domain/follow-up.ts'
import { startingDone, startingHidden, startingNow } from '../../domain/front-door.ts'
import { firstWeek, nextUp, serviceDue, showedUpDates, welcomeBack, type NextUp as NextUpCard, type NextUpKind } from '../../domain/long-haul.ts'
import { checkDue, latestSnoreCheck } from '../../domain/snore-check.ts'
import { setNotNow } from '../../lib/prefs.ts'
import { Button } from '../../ui/Button.tsx'
import { ProgressBar } from '../../ui/Controls.tsx'
import { useToast } from '../../ui/PointsToast.tsx'
import { cardForAction } from '../../ui/SafetyCard.tsx'
import { MEASURE_ROUTES } from '../body/summary.ts'
import { partAvailable } from '../body/use-stand.ts'
import { FROM_TODAY } from '../body/way-back.ts'
import { latestRisk } from '../gp/picture.ts'
import { useGp } from '../gp/use-gp.ts'

/** The cards that sit at the top of the Today screen, because they are about right now. The rest sit under the pit stop. */
const ON_TOP: readonly NextUpKind[] = ['gp', 'welcome-back']

/** Works out the one card to show. undefined while the phone's store is still being read. */
function useNextUp(hidden: Readonly<Record<string, string>>): NextUpCard | null | undefined {
  const content = useContent()
  const today = useToday()
  const ledger = useLedger()
  const gp = useGp()
  return useMemo(() => {
    if (!gp || !ledger) return undefined
    const f = appSettings.features
    const rules = content.longHaul
    const dates = showedUpDates(ledger)
    const week = firstWeek(rules, dates, today)
    const starting = f.startingCheck ? startingNow(content.frontDoor.starting, { done: startingDone(gp), available: partAvailable, hiddenUntil: startingHidden(content.frontDoor.starting, hidden), today }) : null
    // While the starting-checks card is offering a check, the yearly checks and the monthly service wait their turn.
    const laterChecks = f.longHaul && !starting?.next
    // A check the driver has just put off on that card is not asked for again on this one.
    const putOff = (check: string) => starting?.putOff.some((id) => id === check) ?? false
    // With the starting check and the pit stop both on, the first-week goal shows on the pit stop card.
    // The cards that come after it in the order still wait for the week to finish, as they always have.
    const weekElsewhere = f.startingCheck && f.pitStop
    const afterWeek = laterChecks && !(weekElsewhere && week.running)
    return nextUp({
      gp: f.gpList ? gp.card : null,
      welcomeBack: f.longHaul ? welcomeBack(rules, dates, today) : null,
      firstWeek: f.longHaul && !weekElsewhere ? week : { ...week, running: false },
      snoreCheckDue: laterChecks && f.snoreCheck && !putOff('snore') && checkDue(latestSnoreCheck(gp.snoreChecks)?.localDate ?? null, content.snoreCheck.repeatAfterMonths, today),
      diabetesCheckDue: afterWeek && !putOff('diabetes') && checkDue(latestRisk(gp.risks)?.localDate ?? null, content.ausdrisk.repeatAfterMonths, today),
      serviceDue: afterWeek ? serviceDue(rules, gp.entries, today).filter((measure) => !putOff(measure)) : [],
      hiddenUntil: hidden,
      today,
    })
  }, [content, today, ledger, gp, hidden])
}

/** The frame every card shares: an icon, a title, a line or two, and a row of buttons underneath. */
function Frame({ icon: Icon, variant = 'plain', title, actions, children }: { icon: LucideIcon; variant?: 'plain' | 'gp' | 'urgent'; title: string; actions?: ReactNode; children: ReactNode }) {
  const { t } = useTranslation()
  const box = variant === 'urgent' ? 'border-2 border-stop bg-stop/10' : variant === 'gp' ? 'border-2 border-caution bg-caution/10' : 'border border-line bg-surface'
  const iconColour = variant === 'urgent' ? 'text-stop' : variant === 'gp' ? 'text-caution' : 'text-brand'
  return (
    <section aria-label={t('today.nextUp.label')} className={`rounded-2xl p-4 ${box}`}>
      <div className="flex items-start gap-3">
        <Icon aria-hidden className={`mt-0.5 size-7 shrink-0 ${iconColour}`} />
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-bold">{title}</h2>
          {children}
        </div>
      </div>
      {actions ? <div className="mt-3 flex flex-wrap gap-2">{actions}</div> : null}
    </section>
  )
}

function GpCard({ card }: { card: FollowUpCard }) {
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
        actions={
          <>
            <Button
              size="md"
              onClick={() => {
                void repo.markFollowUps('seen', c)
                showMessage(c.reminder.thanks)
              }}
            >
              {t('gp.seen')}
            </Button>
            <Button size="md" variant="secondary" onClick={() => void repo.snoozeFollowUps('booked', askAgainOn(c, today))}>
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
      actions={
        <>
          <Button size="md" onClick={() => navigate('/gp-list')}>
            {t('gp.open')}
          </Button>
          {snoozeDays === null ? null : (
            <Button size="md" variant="secondary" onClick={() => void repo.snoozeFollowUps('open', addDays(today, snoozeDays))}>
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

/**
 * Draws the card for one of its two spots on the Today screen: <NextUp top /> above the pit stop,
 * <NextUp /> under it. Draws nothing if the card belongs in the other spot.
 */
export function NextUp({ top = false }: { top?: boolean }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const content = useContent()
  const today = useToday()
  const next = useNextUp(useNotNow())
  if (!next || ON_TOP.includes(next.kind) !== top) return null

  const c = content.longHaul
  const notNow = (
    <Button size="md" variant="secondary" onClick={() => setNotNow(next.kind, addDays(today, c.notNowDays))}>
      {t('common.notNow')}
    </Button>
  )

  if (next.kind === 'gp') return <GpCard card={next.card} />

  if (next.kind === 'welcome-back') {
    return (
      <Frame icon={Hand} title={c.welcomeBack.title}>
        <p className="mt-1">{c.welcomeBack.text}</p>
      </Frame>
    )
  }

  if (next.kind === 'first-week') {
    const week = next.week
    const count = t('today.nextUp.firstWeekCount', { done: week.daysDone, goal: week.goal })
    return (
      <Frame icon={Flag} title={c.firstWeek.title}>
        <p className="mt-1">{week.reached ? c.firstWeek.reached : c.firstWeek.text}</p>
        <p className="mb-2 mt-3 text-sm font-bold text-muted">
          {t('today.nextUp.firstWeekDay', { day: week.day, days: week.days })} · {count}
        </p>
        <ProgressBar value={Math.min(1, week.daysDone / week.goal)} label={t('today.nextUp.firstWeekProgress')} />
      </Frame>
    )
  }

  if (next.kind === 'service') {
    return (
      <Frame
        icon={Gauge}
        title={c.service.title}
        actions={
          <>
            {next.due.map((measure) => (
              <Button key={measure} size="md" icon={<Plus aria-hidden className="size-5" />} onClick={() => navigate(`/body/${MEASURE_ROUTES[measure]}`, FROM_TODAY)}>
                {t(`body.add.${measure}`)}
              </Button>
            ))}
            {notNow}
          </>
        }
      >
        <p className="mt-1">{c.service.text}</p>
        {next.due.includes('bp') ? <p className="mt-2 text-sm text-muted">{c.service.noGear}</p> : null}
      </Frame>
    )
  }

  const check = next.kind === 'snore-check' ? { icon: Moon, words: c.yearly.snoreCheck, to: '/snore-check' } : { icon: Droplets, words: c.yearly.diabetesCheck, to: '/diabetes-check' }
  return (
    <Frame
      icon={check.icon}
      title={check.words.title}
      actions={
        <>
          <Button size="md" onClick={() => navigate(check.to, FROM_TODAY)}>
            {t('common.start')}
          </Button>
          {notNow}
        </>
      }
    >
      <p className="mt-1">{check.words.text}</p>
    </Frame>
  )
}
