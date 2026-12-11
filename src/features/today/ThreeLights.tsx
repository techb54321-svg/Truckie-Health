/**
 * The three lights on the Today screen: Sleep, Diabetes risk and Blood pressure.
 *
 * ThreeLights is one small box at the top of the screen, the same shape every day: a row for
 * each light, with the light in words beside it. Before a light's check is done its row says
 * "Not checked yet". A tap opens the check that is still to do, or Body check, where every
 * number has its own light.
 *
 * NextCheck is the card under the box while a first check is still to do. It says what the
 * check is and about how long it takes, and it holds the screen's main button.
 *
 * The lights add nothing new: each is the worst light of the numbers in its group, exactly
 * as Body check shows them (see health-content/front-door.ts). They are not a score.
 */
import { Play } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { useContent, useToday } from '../../app/hooks.ts'
import { addDays } from '../../domain/dates.ts'
import { leadMember, type RiskRow } from '../../domain/three-risks.ts'
import { checkNotNowKey } from '../../domain/today-plan.ts'
import { setNotNow } from '../../lib/prefs.ts'
import { Button } from '../../ui/Button.tsx'
import { SectionTitle } from '../../ui/Card.tsx'
import { Lamp } from '../../ui/Lamp.tsx'
import { partAvailable } from '../body/use-stand.ts'
import { FROM_TODAY } from '../body/way-back.ts'
import { useCheckWords } from './OneMore.tsx'
import type { Three } from './use-three.ts'

export function ThreeLights({ three }: { three: Three }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const checks = useCheckWords()
  const { rows, known } = three
  const allChecked = three.checked === rows.length
  const title = allChecked ? t('today.three.lightsTitle') : t('today.three.checksTitle')
  // A light with a check still to do opens that check. A light that is all done opens Body check.
  const open = (row: RiskRow) => void (row.check ? navigate(checks[row.check].to, FROM_TODAY) : navigate('/body'))

  return (
    <section aria-label={title} className="mt-4">
      <SectionTitle action={allChecked ? null : <span className="text-sm font-bold text-muted">{t('today.steps.count', { done: three.checked, total: rows.length })}</span>}>{title}</SectionTitle>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
        {rows.map((row) => {
          // Nothing in this group checked yet: no light to put into words.
          const untouched = leadMember(row.goal, known, partAvailable) === null
          return (
            <li key={row.goal.id}>
              <button type="button" onClick={() => open(row)} className="flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left active:bg-raised">
                <Lamp light={row.now.light} size="sm" />
                <span className="min-w-0 flex-1 leading-snug">
                  <span className="font-bold">{row.goal.name}</span>
                  <span className="text-muted"> · </span>
                  {untouched ? <span className="text-muted">{t('today.three.notChecked')}</span> : t(`body.light.${row.now.light ?? 'none'}`)}
                  {/* A light can come from only some of the numbers in its group, so say when a check is still to do. */}
                  {!untouched && row.now.missing > 0 ? <span className="text-muted"> · {t('today.stand.missing', { count: row.now.missing })}</span> : null}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** The first check still to do, opened up into a card with the screen's main button. */
export function NextCheck({ three }: { three: Three }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const content = useContent()
  const today = useToday()
  const checks = useCheckWords()
  const { focus, rows, known } = three
  const row = focus.kind === 'check' ? rows.find((r) => r.goal.id === focus.goal) : undefined
  if (focus.kind !== 'check' || !row) return null
  const check = focus.check
  // Nothing in this group done yet: the line about the whole check. Part-way: the line about what is left.
  const untouched = leadMember(row.goal, known, partAvailable) === null
  return (
    <section aria-label={t('today.three.nextCheck', { name: row.goal.name })} className="mt-3 rounded-2xl border-2 border-brand bg-brand/10 p-4">
      <p className="text-sm font-bold text-muted">
        {content.frontDoor.starting.title} · {t('today.steps.minutes', { count: row.goal.check.minutes })}
      </p>
      <h3 className="text-2xl font-bold leading-tight">{row.goal.name}</h3>
      <p className="mt-1 text-lg">{untouched ? row.goal.check.text : checks[check].text}</p>
      <div className="mt-4 flex flex-col gap-2">
        <Button size="xl" full icon={<Play aria-hidden className="size-7" />} onClick={() => void navigate(checks[check].to, FROM_TODAY)}>
          {t('common.start')}
        </Button>
        {/* Only this one check is put off. Its light stays in the box above, and the next thing takes this card's place. */}
        <Button size="md" variant="ghost" full onClick={() => setNotNow(checkNotNowKey(check), addDays(today, content.longHaul.notNowDays))}>
          {t('common.notNow')}
        </Button>
      </div>
      {check === 'bp' ? <p className="mt-1 text-sm text-muted">{content.longHaul.service.noGear}</p> : null}
    </section>
  )
}
