import { ChevronRight, Timer } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Navigate, useNavigate, useParams } from 'react-router'
import { useRepo } from '../../app/AppState.tsx'
import { useContent, useSettings } from '../../app/hooks.ts'
import { findProgram } from '../../domain/shift.ts'
import { AreaIcon } from '../../ui/AreaIcon.tsx'
import { Button } from '../../ui/Button.tsx'
import { Card, RowLink, SectionTitle } from '../../ui/Card.tsx'
import { useToast } from '../../ui/PointsToast.tsx'
import { Screen } from '../../ui/Screen.tsx'

export function ProgramDetail() {
  const { t } = useTranslation()
  const { id } = useParams()
  const repo = useRepo()
  const navigate = useNavigate()
  const content = useContent()
  const settings = useSettings()
  const { showMessage } = useToast()
  const program = content.programs.items.find((p) => p.id === id)

  if (!program) return <Navigate to="/programs" replace />
  if (!settings) return <Screen title={program.name} back="/programs">{null}</Screen>

  const isCurrent = findProgram(content.programs, settings.programId).id === program.id && settings.programId !== null
  const routines = program.routines.map((rid) => content.routines.items.find((r) => r.id === rid)).filter((r) => r !== undefined)
  const sampleTasks = content.tasks.items.filter((task) => (program.focus as readonly string[]).includes(task.area)).slice(0, 4)

  const start = async () => {
    await repo.setProgram(program.id)
    showMessage(t('programs.started', { name: program.name }))
    navigate('/programs')
  }

  return (
    <Screen
      title={program.name}
      back="/programs"
      footer={
        <Button size="xl" full onClick={() => void start()}>
          {isCurrent ? t('programs.restart') : t('programs.start')}
        </Button>
      }
    >
      <Card>
        <p className="text-lg">{program.summary}</p>
        <p className="mt-2 font-bold">{t('programs.daysLong', { count: program.days })}</p>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
          {program.focus.map((area) => (
            <span key={area} className="flex items-center gap-2 text-sm">
              <AreaIcon area={area} className="size-5" />
              {content.areas.items.find((a) => a.id === area)?.name}
            </span>
          ))}
        </div>
        {isCurrent ? <p className="mt-3 font-bold text-brand">{t('programs.thisIsYours')}</p> : null}
      </Card>

      <SectionTitle>{t('programs.howItWorks')}</SectionTitle>
      <p className="text-muted">{t('programs.howItWorksText')}</p>

      <SectionTitle>{t('programs.sampleTasks')}</SectionTitle>
      <ul className="flex flex-col gap-2">
        {sampleTasks.map((task) => (
          <li key={task.id} className="flex items-start gap-3 rounded-2xl border border-line bg-surface p-3">
            <AreaIcon area={task.area} className="mt-0.5 size-5" />
            <span>{task.text}</span>
          </li>
        ))}
      </ul>

      <SectionTitle>{t('programs.routinesTitle')}</SectionTitle>
      <div className="flex flex-col gap-3">
        {routines.map((r) => (
          <RowLink
            key={r.id}
            icon={<Timer aria-hidden className="size-7 text-brand" />}
            title={r.name}
            text={`${t(`programs.where.${r.where}`)} · ${t('programs.minutes', { count: r.minutes })}`}
            right={<ChevronRight aria-hidden className="size-6 text-muted" />}
            onClick={() => navigate(`/routine/${r.id}`)}
          />
        ))}
      </div>
    </Screen>
  )
}
