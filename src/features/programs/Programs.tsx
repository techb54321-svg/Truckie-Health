/** Programs: the driver's current program, its 5-minute routines, and other programs to pick from. */
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { useRepo } from '../../app/AppState.tsx'
import { useContent, useSettings, useToday } from '../../app/hooks.ts'
import { findProgram, programDayIndex } from '../../domain/shift.ts'
import { AreaIcon } from '../../ui/AreaIcon.tsx'
import { Card, RowLink, SectionTitle } from '../../ui/Card.tsx'
import { ProgressBar } from '../../ui/Controls.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { StepPicture } from './StepPicture.tsx'

export function Programs() {
  const { t } = useTranslation()
  const repo = useRepo()
  const navigate = useNavigate()
  const content = useContent()
  const today = useToday()
  const settings = useSettings()
  const doneToday = useLiveQuery(() => repo.db.routineDone.where('localDate').equals(today).toArray(), [repo, today])

  if (!settings) return <Screen title={t('programs.title')}>{null}</Screen>

  const program = findProgram(content.programs, settings.programId)
  const day = programDayIndex(settings.programStartedOn, today) + 1
  const finished = day > program.days
  const mine = program.routines.map((id) => content.routines.items.find((r) => r.id === id)).filter((r) => r !== undefined)
  const others = content.routines.items.filter((r) => !(program.routines as readonly string[]).includes(r.id))
  const isDone = (id: string) => (doneToday ?? []).some((d) => d.routineId === id && !d.deleted)

  const routineRow = (r: (typeof content.routines.items)[number]) => (
    <RowLink
      key={r.id}
      icon={<StepPicture picture={r.steps[0]?.picture ?? ''} decorative className="block aspect-video w-20 overflow-hidden rounded-xl bg-raised [--figure-bg:var(--c-raised)]" />}
      title={r.name}
      text={`${t(`programs.where.${r.where}`)} · ${t('programs.minutes', { count: r.minutes })}${isDone(r.id) ? ` · ${t('programs.doneToday')}` : ''}`}
      right={isDone(r.id) ? <Check aria-hidden className="size-7 shrink-0 text-brand" strokeWidth={3} /> : <ChevronRight aria-hidden className="size-6 shrink-0 text-muted" />}
      onClick={() => navigate(`/routine/${r.id}`)}
    />
  )

  return (
    <Screen title={t('programs.title')} back="/more">
      <Card>
        <p className="text-sm text-muted">{t('programs.yourProgram')}</p>
        <h2 className="text-2xl font-bold">{program.name}</h2>
        <p className="mt-1 text-muted">{program.summary}</p>
        <div className="mt-4">
          <ProgressBar value={Math.min(1, day / program.days)} label={t('programs.dayOf', { day: Math.min(day, program.days), total: program.days })} />
          <p className="mt-2 font-bold">{finished ? t('programs.finished') : t('programs.dayOf', { day, total: program.days })}</p>
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
          {program.focus.map((area) => (
            <span key={area} className="flex items-center gap-2 text-sm">
              <AreaIcon area={area} className="size-5" />
              {content.areas.items.find((a) => a.id === area)?.name}
            </span>
          ))}
        </div>
      </Card>

      <SectionTitle>{t('programs.routinesTitle')}</SectionTitle>
      <p className="-mt-1 mb-3 text-muted">{t('programs.routinesHint')}</p>
      <div className="flex flex-col gap-3">{mine.map(routineRow)}</div>

      <SectionTitle>{t('programs.moreRoutines')}</SectionTitle>
      <div className="flex flex-col gap-3">{others.map(routineRow)}</div>

      <SectionTitle>{t('programs.allPrograms')}</SectionTitle>
      <div className="flex flex-col gap-3">
        {content.programs.items.map((p) => (
          <RowLink
            key={p.id}
            title={p.name}
            text={`${p.summary} ${t('programs.daysLong', { count: p.days })}`}
            right={p.id === program.id ? <span className="shrink-0 rounded-full bg-brand px-3 py-1 text-sm font-bold text-on-brand">{t('programs.current')}</span> : <ChevronRight aria-hidden className="size-6 text-muted" />}
            onClick={() => navigate(`/programs/${p.id}`)}
          />
        ))}
      </div>
      <p className="mt-6 text-sm text-muted">{t('programs.placeholderNote')}</p>
    </Screen>
  )
}
