/**
 * The Today screen, built around the three lights: Sleep, Diabetes risk and Blood pressure.
 *
 *   Three lights       one small box at the top, the same shape every day.
 *   A GP reminder      straight under the lights, when a light asks for a GP visit.
 *                      "See a doctor today" sits above everything and cannot be put off.
 *   The next check     the three checks are done once, one at a time. Each turns into a light.
 *   One change         one small habit for one light, ticked with one tap a day.
 *   Due again          one check at a time, when a yearly check or the monthly service is due.
 *   The rest           "Tired right now?", the driver medical countdown, and "More for today":
 *                      the check-in, the stretch and the three small things, one tap away.
 *
 * There is never more than one main button on this screen. todayFocus (three-risks.ts) says
 * which part has it, and that part comes straight under the lights so its button is on the
 * first screen. The other parts stay on the screen, quiet, so nothing is ever hidden.
 */
import { ChevronRight, CircleCheckBig, ListChecks, Stethoscope } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { appSettings } from '../../../app.settings.ts'
import { useContent, useSettings } from '../../app/hooks.ts'
import type { FollowUpCard } from '../../domain/follow-up.ts'
import { RowLink } from '../../ui/Card.tsx'
import { cardForAction } from '../../ui/SafetyCard.tsx'
import { FROM_TODAY } from '../body/way-back.ts'
import { ChangeCard } from './ChangeCard.tsx'
import { CHECK_ICONS, CheckCard, GpCard, useCheckWords } from './OneMore.tsx'
import { NextCheck, ThreeLights } from './ThreeLights.tsx'
import { TiredNow } from './TiredNow.tsx'
import { MedicalRow, ProgressRow, TodayFrame, WelcomeNote } from './TodayParts.tsx'
import { useDay } from './use-day.ts'
import { useThree } from './use-three.ts'

export function TodayThree() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const settings = useSettings()
  const day = useDay()
  const three = useThree()
  const checks = useCheckWords()
  const f = appSettings.features

  if (!settings || !day || !three) return <TodayFrame ready={false} />

  const { focus, gp, recheck } = three
  const urgent = gp?.kind === 'see-gp' && gp.action === 'urgent'
  const chevron = <ChevronRight aria-hidden className="size-6 shrink-0 text-muted" />
  const RecheckIcon = recheck ? CHECK_ICONS[recheck.check] : null

  return (
    <TodayFrame ready>
      <WelcomeNote firstDay={null} />

      {gp && urgent ? (
        // "See a doctor today" comes before everything else, and has the main button.
        <section aria-label={t('today.three.gpLabel')} className="mt-4">
          <GpCard card={gp} main big />
        </section>
      ) : null}

      <ThreeLights three={three} />

      {gp && !urgent ? (
        // Any other GP reminder sits straight under the lights: a card when it holds the main button, one amber row when it does not.
        <section aria-label={t('today.three.gpLabel')} className="mt-3">
          {focus.kind === 'gp' ? <GpCard card={gp} main big /> : <GpRow card={gp} />}
        </section>
      ) : null}

      {/* The one thing to do now comes next, so its button is on the first screen. */}
      <NextCheck three={three} />
      {recheck && focus.kind === 'recheck' ? (
        <section aria-label={t('today.three.dueAgain')} className="mt-3">
          <CheckCard check={recheck.check} why={recheck.why} main big lead={recheck.why === 'service' ? undefined : t('today.three.dueAgain')} />
        </section>
      ) : null}
      {focus.kind === 'done' ? (
        <p role="status" className="mt-4 flex items-center gap-3 text-lg font-bold">
          <CircleCheckBig aria-hidden className="size-7 shrink-0 text-brand" />
          {t('today.three.done')}
        </p>
      ) : null}

      <ChangeCard three={three} main={focus.kind === 'change'} />

      {recheck && focus.kind !== 'recheck' ? (
        <section aria-label={t('today.three.dueAgain')} className="mt-3">
          <RowLink icon={RecheckIcon ? <RecheckIcon aria-hidden className="size-7 text-brand" /> : null} title={t('today.three.dueAgain')} text={checks[recheck.check].name} right={chevron} onClick={() => void navigate(checks[recheck.check].to, FROM_TODAY)} />
        </section>
      ) : null}

      <div className="mt-6 flex flex-col gap-3">
        {f.tiredNow ? <TiredNow /> : null}
        <MedicalRow />
        {/* The check-in, the stretch and the three small things: still there, one tap away. */}
        <RowLink
          icon={<ListChecks aria-hidden className="size-7 text-brand" />}
          title={t('today.three.more.title')}
          text={`${f.pitStop ? t('today.three.more.text') : t('today.three.more.textNoStretch')} ${t('today.steps.count', { done: day.plan.done, total: day.plan.total })}`}
          right={chevron}
          onClick={() => void navigate('/day')}
        />
        <ProgressRow />
      </div>
    </TodayFrame>
  )
}

/** A GP reminder as one quiet amber row, for when the main button belongs to something else. A tap opens the GP list. */
function GpRow({ card }: { card: FollowUpCard }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const content = useContent()
  const c = content.followUp
  // One short line, however many things are on the list: "Snoring and tiredness + 2 more". The GP list has them all.
  const [first = '', ...rest] = card.topics.map((topic) => c.topics.find((x) => x.id === topic)?.name ?? topic)
  const names = rest.length ? t('today.three.gpAndMore', { first, count: rest.length }) : first
  const safetyCard = card.kind === 'see-gp' ? content.safety.cards.find((x) => x.id === cardForAction(content.safety, card.action)) : null
  const title = card.kind === 'been-yet' ? c.reminder.beenYetTitle : (safetyCard?.title ?? t('gp.title'))
  return (
    <button type="button" onClick={() => void navigate('/gp-list')} className="flex min-h-16 w-full items-center gap-3 rounded-2xl border-2 border-caution bg-caution/10 p-4 text-left">
      <Stethoscope aria-hidden className="size-7 shrink-0 text-caution" />
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{title}</span>
        <span className="block text-sm">{names}</span>
      </span>
      <ChevronRight aria-hidden className="size-6 shrink-0 text-muted" />
    </button>
  )
}
