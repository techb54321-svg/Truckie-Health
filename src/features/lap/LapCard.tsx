/** The small lap card: a picture of the lap and one line saying where the truck is. Tap it for the whole lap. */
import { ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { LapPicture } from './LapPicture.tsx'
import { useLap, useLapWords } from './use-lap.ts'

export function LapCard() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { lap, now } = useLap()
  const say = useLapWords()
  // No card until the lap is ready. If the lap file cannot be read, the screen is fine without it.
  if (!lap || !now) return null
  return (
    <button type="button" onClick={() => void navigate('/lap')} className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-left active:bg-raised">
      <LapPicture lap={lap} share={now.share} className="w-24 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-muted">{t('lap.title')}</span>
        <span className="block font-bold">{say.where(now)}</span>
        <span className="block text-sm text-muted">{say.next(now)}</span>
      </span>
      <ChevronRight aria-hidden className="size-6 shrink-0 text-muted" />
    </button>
  )
}
