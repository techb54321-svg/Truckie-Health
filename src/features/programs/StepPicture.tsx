/**
 * The drawing for one step of a routine: a stick person showing the move.
 *
 * It moves while "moving" is true, and stands still in its clearest position otherwise.
 * One switch in app.settings.ts (animatedRoutines) keeps every drawing still.
 * Screen readers are told what the drawing shows, in the words from health-content.
 */
import { useTranslation } from 'react-i18next'
import { appSettings } from '../../../app.settings.ts'
import { useContent } from '../../app/hooks.ts'
import { RoutineFigure } from '../../ui/RoutineFigure.tsx'

export interface StepPictureProps {
  /** The picture's name, as a step in health-content/routines.ts gives it. */
  picture: string
  moving?: boolean
  /** A small picture beside words that already name the move: screen readers skip it. */
  decorative?: boolean
  className?: string
}

export function StepPicture({ picture, moving = false, decorative = false, className }: StepPictureProps) {
  const { t } = useTranslation()
  const { routinePictures } = useContent()
  const described: Readonly<Record<string, { shows: string } | undefined>> = routinePictures.items
  const figure = <RoutineFigure picture={picture} label={described[picture]?.shows ?? t('programs.pictureLabel')} paused={!moving || !appSettings.features.animatedRoutines} />
  return decorative ? (
    <span aria-hidden className={className}>
      {figure}
    </span>
  ) : (
    <div className={className}>{figure}</div>
  )
}
