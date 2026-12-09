/**
 * The "Demo. Fake data only." strip, with the demo switch turned OFF
 * (demoBuild: false in app.settings.ts, which is how the real thing will run).
 *
 * The strip must still show whenever the made-up driver is on the screen, so nobody mistakes
 * the sample numbers for their own. This test flips the switch for itself.
 */
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type * as Settings from '../../app.settings.ts'
import { appSettings } from '../../app.settings.ts'
import { App } from '../../src/app/App.tsx'
import { FakeBackend } from '../../src/data/fake-backend.ts'
import { words } from './words.ts'

vi.mock('../../app.settings.ts', async (importOriginal) => {
  const real = await importOriginal<typeof Settings>()
  return { ...real, appSettings: { ...real.appSettings, demoBuild: false } }
})

function Router({ children }: { children: ReactNode }) {
  return <MemoryRouter>{children}</MemoryRouter>
}

beforeEach(() => {
  localStorage.clear()
})

describe('With the demo switch off', () => {
  it('is really switched off for this test', () => {
    expect(appSettings.demoBuild).toBe(false)
  })

  it('shows no demo strip on the welcome screen, and shows it as soon as the made-up driver opens', async () => {
    const user = userEvent.setup()
    render(<App backend={new FakeBackend()} Router={Router} />)
    await user.click(await screen.findByRole('button', { name: words('parked.yes') }))
    const tryDemo = await screen.findByRole('button', { name: words('auth.tryDemo') })
    expect(screen.queryByText(words('common.demoStrip'))).toBeNull()

    await user.click(tryDemo)
    await screen.findByRole('heading', { name: words('today.title') })
    expect(screen.getByText(words('common.demoStrip'))).toBeInTheDocument()
  })

  it('does not tell someone creating a real account that it is a demo build', async () => {
    const user = userEvent.setup()
    render(<App backend={new FakeBackend()} Router={Router} />)
    await user.click(await screen.findByRole('button', { name: words('parked.yes') }))
    await user.click(await screen.findByRole('button', { name: words('auth.createAccount') }))
    await screen.findByLabelText(words('auth.email'))
    expect(screen.queryByText(words('auth.demoBuildWarning'))).toBeNull()
  })
})
