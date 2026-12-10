/**
 * "Tired right now?" on the Today screen: what to do when sleepiness hits, in a few lines.
 * The words are in health-content/front-door.ts and the safety card in safety.ts.
 */
import { BatteryLow, Check, ChevronRight, MapPinned, Moon } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { appSettings } from '../../../app.settings.ts'
import { useContent } from '../../app/hooks.ts'
import { Button } from '../../ui/Button.tsx'
import { RowLink } from '../../ui/Card.tsx'
import { SafetyCardView } from '../../ui/SafetyCard.tsx'
import { Sheet } from '../../ui/Sheet.tsx'

export function TiredNow() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const content = useContent()
  const { tired } = content.frontDoor
  const [open, setOpen] = useState(false)
  const f = appSettings.features
  // The line about the snore check only makes sense while the snore check is switched on.
  const points = tired.points.filter((point) => point.id !== 'often' || f.snoreCheck)
  return (
    <>
      <RowLink icon={<BatteryLow aria-hidden className="size-7 text-brand" />} title={tired.title} right={<ChevronRight aria-hidden className="size-6 text-muted" />} onClick={() => setOpen(true)} />
      <Sheet title={tired.title} open={open} onClose={() => setOpen(false)}>
        <SafetyCardView id={tired.card} />
        <ul className="mt-4 flex flex-col gap-3">
          {points.map((point) => (
            <li key={point.id} className="flex items-start gap-3">
              <Check aria-hidden className="mt-1 size-5 shrink-0 text-brand" strokeWidth={3} />
              <span>{point.text}</span>
            </li>
          ))}
        </ul>
        <div className="mt-5 flex flex-col gap-3">
          {f.stopsMap ? (
            <Button size="lg" full icon={<MapPinned aria-hidden className="size-6" />} onClick={() => void navigate('/stops')}>
              {t('today.tired.findStop')}
            </Button>
          ) : null}
          {f.snoreCheck ? (
            <Button size="lg" full variant="secondary" icon={<Moon aria-hidden className="size-6" />} onClick={() => void navigate('/snore-check')}>
              {content.snoreCheck.name}
            </Button>
          ) : null}
        </div>
      </Sheet>
    </>
  )
}
