/**
 * The drawings for the routine steps with the moving switched OFF
 * (animatedRoutines: false in app.settings.ts).
 *
 * With the switch off, every drawing must stand still on its clearest position, even while
 * a routine is playing. This test flips the switch for itself, so it runs whichever way the
 * switch is set in app.settings.ts.
 */
import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type * as Settings from '../../app.settings.ts'
import { appSettings } from '../../app.settings.ts'
import { content } from '../../health-content/index.ts'
import { StepPicture } from '../../src/features/programs/StepPicture.tsx'
import '../../src/i18n/index.ts'

vi.mock('../../app.settings.ts', async (importOriginal) => {
  const real = await importOriginal<typeof Settings>()
  return { ...real, appSettings: { ...real.appSettings, features: { ...real.appSettings.features, animatedRoutines: false } } }
})

const shows = (picture: string) => (content.routinePictures.items as Record<string, { shows: string }>)[picture]!.shows

/** Counts the times a drawing asks the browser for "the next frame". A still drawing never asks. */
function countFrames() {
  const request = vi.fn(() => 1)
  vi.stubGlobal('requestAnimationFrame', request)
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  return request
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Routine drawings with the moving switched off', () => {
  it('stands still even while the routine is playing', () => {
    expect(appSettings.features.animatedRoutines).toBe(false)
    const frames = countFrames()
    render(<StepPicture picture="march" moving />)
    expect(screen.getByRole('img', { name: shows('march') })).toBeInTheDocument()
    expect(frames).not.toHaveBeenCalled()
  })

  it('still shows the right drawing for every step of every routine', () => {
    const frames = countFrames()
    for (const routine of content.routines.items) {
      for (const step of routine.steps) {
        const { unmount } = render(<StepPicture picture={step.picture} moving />)
        expect(screen.getByRole('img', { name: shows(step.picture) }), `${routine.id} ${step.id}`).toBeInTheDocument()
        unmount()
      }
    }
    expect(frames).not.toHaveBeenCalled()
  })

  it('hides a small picture from screen readers when the words beside it say the same thing', () => {
    render(<StepPicture picture="march" decorative />)
    expect(screen.queryByRole('img')).toBeNull()
    expect(document.querySelector('svg')).not.toBeNull()
  })
})
