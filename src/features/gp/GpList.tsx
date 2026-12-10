/**
 * My GP list: what the app has suggested seeing a GP about, and the visit laid out as four
 * numbered steps: book a visit, take your numbers, questions you could ask, and tell the app
 * when you have been. "Stop reminding me" sits under the steps.
 *
 * Nothing on this screen is new advice. It repeats what the lights on Body check already say.
 * Nothing here earns points, and nothing is sent to anyone. The wording and the timing live
 * in health-content/follow-up.ts.
 */
import { CalendarCheck, ChevronRight, Lock, Phone, PhoneCall } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { appSettings } from '../../../app.settings.ts'
import { useRepo } from '../../app/AppState.tsx'
import { useContent, useToday } from '../../app/hooks.ts'
import type { FollowUpTopic } from '../../data/types.ts'
import { isActive, lastSeenOn, listTopics, strongest } from '../../domain/follow-up.ts'
import { agoLabel, formatDate } from '../../lib/format.ts'
import { Button } from '../../ui/Button.tsx'
import { Card, RowLink, SectionTitle } from '../../ui/Card.tsx'
import { Lamp } from '../../ui/Lamp.tsx'
import { cardForAction, Disclaimer, SafetyCardView } from '../../ui/SafetyCard.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { StepBadge } from '../../ui/StepBadge.tsx'
import type { GpNumber } from './picture.ts'
import { useGp } from './use-gp.ts'

export function GpList() {
  const { t, i18n } = useTranslation()
  const repo = useRepo()
  const navigate = useNavigate()
  const content = useContent()
  const today = useToday()
  const gp = useGp()
  const c = content.followUp
  const [dropping, setDropping] = useState(false)
  const [justSeen, setJustSeen] = useState(false)

  if (!gp) return <Screen title={t('gp.title')} back>{null}</Screen>

  const active = gp.rows.filter(isActive)
  const onList = listTopics(c).flatMap((topic) => {
    const row = active.find((r) => r.topic === topic)
    const info = c.topics.find((x) => x.id === topic)
    return row && info ? [{ topic, row, info, number: gp.numbers.find((n) => n.topic === topic) ?? null }] : []
  })
  const open = onList.filter((x) => x.row.status === 'open')
  // The card on top is the strongest thing the lights are saying about what is not booked yet.
  const action = open.length > 0 ? (strongest(gp.flags.filter((f) => open.some((o) => o.topic === f.topic)).map((f) => f.action)) ?? 'gp') : null
  const card = action ? cardForAction(content.safety, action) : null
  const lastSeen = lastSeenOn(gp.rows)

  const label = (topic: FollowUpTopic) => (topic === 'diabetes' ? t('body.measure.diabetes') : topic === 'snore' ? content.snoreCheck.name : t(`body.measure.${topic}`))
  const unit = (topic: FollowUpTopic) =>
    topic === 'bp' ? content.bloodPressure.unit : topic === 'waist' ? content.waist.unit : topic === 'weight' ? content.weight.unit : topic === 'sleep' ? t('body.sleepUnit') : topic === 'diabetes' ? t('diabetes.scoreUnit') : ''
  /** "148/94 mmHg · High", or just "Worth raising with your GP" for the snore check. */
  const reading = (n: GpNumber) => [n.valueText ? `${n.valueText} ${unit(n.topic)}`.trim() : null, n.averageOverDays ? t('body.sleepAverageShort', { count: n.averageOverDays }) : null, n.title].filter((part) => part !== null).join(' · ')

  const markSeen = async () => {
    const changed = await repo.markFollowUps('seen', c)
    if (changed > 0) setJustSeen(true)
  }

  // The driver's latest numbers, and who can see them.
  const numbers = (
    <>
      {gp.numbers.length === 0 ? (
        <div className="flex flex-col gap-3">
          <p className="text-muted">{t('gp.noNumbers')}</p>
          <Button variant="secondary" full onClick={() => navigate('/body')}>
            {t('gp.toBody')}
          </Button>
        </div>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-2xl border border-line bg-surface">
          {gp.numbers.map((n) => (
            <li key={n.topic} className="flex items-center gap-3 px-4 py-3">
              <Lamp light={n.light} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3 text-sm text-muted">
                  <span>{label(n.topic)}</span>
                  <span className="shrink-0">{agoLabel(n.date, today, t, i18n.language)}</span>
                </span>
                <span className="block font-bold">{reading(n)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 flex items-start gap-2 text-sm text-muted">
        <Lock aria-hidden className="mt-0.5 size-4 shrink-0" />
        {c.screen.privacy}
      </p>
    </>
  )

  /** One numbered step of the visit. */
  const step = (number: number, title: string, body: ReactNode, state: { done?: boolean; next?: boolean; tag?: string } = {}) => (
    <li className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-center gap-3">
        <StepBadge number={number} done={state.done === true} next={state.next} />
        <h3 className="min-w-0 flex-1 text-lg font-bold leading-tight">{title}</h3>
        {state.tag ? <span className="shrink-0 rounded-full border border-brand px-3 py-1 text-sm font-bold">{state.tag}</span> : null}
      </div>
      {body ? <div className="mt-3">{body}</div> : null}
    </li>
  )
  const booked = open.length === 0

  return (
    <Screen title={t('gp.title')} back>
      <p className="text-muted">{c.screen.intro}</p>

      {justSeen ? (
        <p role="status" className="mt-3 rounded-2xl border-2 border-brand bg-brand/10 p-4 font-bold">
          {c.screen.afterSeen}
        </p>
      ) : null}

      {onList.length > 0 ? (
        <>
          <div className="mt-3">
            {card ? (
              <SafetyCardView id={card} />
            ) : (
              <p role="status" className="flex items-start gap-3 rounded-2xl border-2 border-brand bg-brand/10 p-4 text-lg font-bold">
                <CalendarCheck aria-hidden className="mt-0.5 size-7 shrink-0 text-brand" />
                {c.screen.booked}
              </p>
            )}
          </div>

          <SectionTitle>{t('gp.onListTitle')}</SectionTitle>
          <ul className="flex flex-col divide-y divide-line rounded-2xl border border-line bg-surface">
            {onList.map((x) => (
              <li key={x.topic} className="flex items-center gap-3 px-4 py-3">
                <Lamp light={x.number?.light ?? null} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{x.info.name}</span>
                  {x.number ? <span className="block text-sm text-muted">{reading(x.number)}</span> : null}
                </span>
                {x.row.status === 'booked' && !booked ? <span className="shrink-0 rounded-full border border-brand px-3 py-1 text-sm font-bold">{t('gp.bookedTag')}</span> : null}
              </li>
            ))}
          </ul>

          {/* The visit, one step at a time. The next thing to do holds the screen's one main button. */}
          <SectionTitle>{c.screen.steps.title}</SectionTitle>
          <ol className="flex flex-col gap-2">
            {step(
              1,
              c.screen.steps.book,
              booked ? null : (
                <Button size="xl" full icon={<CalendarCheck aria-hidden className="size-7" />} onClick={() => void repo.markFollowUps('booked', c)}>
                  {t('gp.booked')}
                </Button>
              ),
              { done: booked, next: !booked, tag: booked ? t('gp.bookedTag') : undefined },
            )}
            {step(2, c.screen.steps.numbers, numbers)}
            {step(
              3,
              c.screen.askTitle,
              <ul className="list-disc space-y-2 pl-5">
                {onList.map((x) => (
                  <li key={x.topic}>{x.info.ask}</li>
                ))}
                <li>{c.screen.heartAsk}</li>
                <li>{c.screen.alwaysAsk}</li>
              </ul>,
            )}
            {step(
              4,
              c.screen.steps.been,
              <Button size={booked ? 'xl' : 'lg'} variant={booked ? 'primary' : 'secondary'} full onClick={() => void markSeen()}>
                {t('gp.seen')}
              </Button>,
              { next: booked },
            )}
          </ol>
          <Button className="mt-3" variant="ghost" size="lg" full onClick={() => setDropping(true)}>
            {t('gp.drop')}
          </Button>
        </>
      ) : (
        <>
          <Card className="mt-3">
            <p>{c.screen.empty}</p>
            {lastSeen ? <p className="mt-2 text-sm text-muted">{t('gp.lastVisit', { date: formatDate(lastSeen, i18n.language, { day: 'numeric', month: 'long', year: 'numeric' }) })}</p> : null}
          </Card>
          <SectionTitle>{t('gp.numbersTitle')}</SectionTitle>
          {numbers}
        </>
      )}

      <SectionTitle>{c.findGp.title}</SectionTitle>
      <Card>
        <ul className="list-disc space-y-2 pl-5">
          {c.findGp.points.map((point) => (
            <li key={point.id}>{point.text}</li>
          ))}
        </ul>
        <a href={`tel:${c.findGp.tel}`} className="mt-4 flex min-h-14 items-center justify-center gap-3 rounded-2xl border border-line bg-raised px-4 text-center font-bold">
          <Phone aria-hidden className="size-6 shrink-0" />
          {c.findGp.callLabel}
        </a>
      </Card>
      {appSettings.features.phoneCoaching ? (
        <div className="mt-3">
          <RowLink
            icon={<PhoneCall aria-hidden className="size-7 text-brand" />}
            title={t('more.phoneCoaching.title')}
            text={t('more.phoneCoaching.text')}
            right={<ChevronRight aria-hidden className="size-6 text-muted" />}
            onClick={() => navigate('/phone-coaching')}
          />
        </div>
      ) : null}

      <p className="mt-6 text-sm text-muted">{t('gp.noPoints')}</p>
      <Disclaimer />

      <Sheet title={t('gp.dropTitle')} open={dropping} onClose={() => setDropping(false)}>
        <p className="mb-4">{t('gp.dropText', { days: c.timing.quietDaysAfterDropped })}</p>
        <div className="flex flex-col gap-3">
          <Button
            variant="danger"
            size="lg"
            full
            onClick={() => {
              void repo.markFollowUps('dropped', c)
              setDropping(false)
            }}
          >
            {t('gp.dropYes')}
          </Button>
          <Button variant="secondary" size="lg" full onClick={() => setDropping(false)}>
            {t('common.cancel')}
          </Button>
        </div>
      </Sheet>
    </Screen>
  )
}
