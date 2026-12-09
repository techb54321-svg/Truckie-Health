/**
 * The diabetes risk check with the in-app questions switched OFF
 * (ausdriskInApp: false in app.settings.ts).
 *
 * With the switch off, the app must not show the department's questions. It sends the driver
 * to the official tool and lets them type their score in. This test flips the switch for
 * itself, so it runs whichever way the switch is set in app.settings.ts.
 */
import { render, screen, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type * as Settings from '../../app.settings.ts'
import { appSettings } from '../../app.settings.ts'
import { content } from '../../health-content/index.ts'
import { App } from '../../src/app/App.tsx'
import { FakeBackend } from '../../src/data/fake-backend.ts'
import { classifyAusdriskScore } from '../../src/domain/body.ts'
import { words, wordsAnywhere, wordsPattern } from './words.ts'

vi.mock('../../app.settings.ts', async (importOriginal) => {
  const real = await importOriginal<typeof Settings>()
  return { ...real, appSettings: { ...real.appSettings, features: { ...real.appSettings.features, ausdriskInApp: false } } }
})

const c = content.ausdrisk

function Router({ children }: { children: ReactNode }) {
  return <MemoryRouter>{children}</MemoryRouter>
}

/** Opens the demo and goes to the diabetes risk check, tapping through the real screens. */
async function openCheck(): Promise<UserEvent> {
  const user = userEvent.setup()
  render(<App backend={new FakeBackend()} Router={Router} />)
  await user.click(await screen.findByRole('button', { name: words('parked.yes') }))
  await user.click(await screen.findByRole('button', { name: words('auth.tryDemo') }))
  await screen.findByRole('heading', { name: words('today.title') })
  await user.click(within(screen.getByRole('navigation', { name: words('nav.label') })).getByRole('link', { name: words('nav.body') }))
  await user.click(await screen.findByRole('button', { name: wordsAnywhere('body.measure.diabetes') }))
  await screen.findByRole('heading', { level: 1, name: words('body.measure.diabetes') })
  return user
}

async function start(user: UserEvent) {
  await user.click(screen.getByRole('button', { name: new RegExp(`^(${words('diabetes.start')}|${words('diabetes.startAgain')})$`) }))
  await screen.findByRole('heading', { level: 1, name: words('diabetes.resultTitle') })
}

const scoreBox = () => screen.getByLabelText<HTMLInputElement>(words('diabetes.typeScore'))

/** None of the department's question wording may be on the screen. */
function expectNoQuestions() {
  const onScreen = document.body.textContent ?? ''
  for (const q of c.questions) {
    expect(onScreen).not.toContain(q.text)
    // Short answers like "Yes" and "No" turn up inside ordinary words, so only the longer ones are checked.
    for (const option of q.options) {
      if (option.label.length >= 12) expect(onScreen, `"${option.label}" is on the screen`).not.toContain(option.label)
    }
  }
  expect(onScreen).not.toContain(c.waist.text)
  expect(onScreen).not.toContain(c.waist.groupQuestion.text)
  expect(onScreen).not.toContain(c.intro)
}

beforeEach(() => {
  localStorage.clear()
})

describe('Diabetes risk check with the in-app questions switched off', () => {
  it('is really switched off for this test', () => {
    expect(appSettings.features.ausdriskInApp).toBe(false)
  })

  it('sends the driver to the official tool and shows none of the questions', async () => {
    const user = await openCheck()
    expect(screen.getByText(words('diabetes.officialIntro'))).toBeInTheDocument()
    expectNoQuestions()

    await start(user)
    const link = screen.getByRole('link', { name: words('diabetes.openOfficial') })
    expect(link).toHaveAttribute('href', appSettings.links.ausdriskOfficial)
    expect(link).toHaveAttribute('target', '_blank')
    expect(screen.queryByText(wordsPattern('diabetes.questionOf'))).toBeNull()
    expect(screen.queryByRole('radio')).toBeNull()
    expectNoQuestions()
  })

  it('shows no light and nothing to save until a score has been typed in', async () => {
    const user = await openCheck()
    await start(user)
    expect(scoreBox().value).toBe('')
    expect(screen.queryByText(words('diabetes.yourScore'))).toBeNull()
    for (const band of c.bands) expect(screen.queryByText(band.title)).toBeNull()
    expect(screen.queryByRole('button', { name: words('diabetes.save') })).toBeNull()
    // There is still a way out.
    expect(screen.getByRole('button', { name: words('diabetes.dontSave') })).toBeInTheDocument()
    expect(screen.getByText(words('diabetes.notDiagnosis'))).toBeInTheDocument()
  })

  it('gives a typed score the same light and advice as the in-app check, and keeps only the score', async () => {
    const user = await openCheck()
    await start(user)
    const typed = 14
    const band = classifyAusdriskScore(c, typed)
    expect(band.id).toBe('high')

    await user.click(scoreBox())
    await user.keyboard(String(typed))
    expect(scoreBox()).toHaveFocus()
    expect(await screen.findByText(band.title)).toBeInTheDocument()
    expect(screen.getByText(band.advice)).toBeInTheDocument()
    const cardId = content.safety.actionCards[band.action as keyof typeof content.safety.actionCards]
    const card = content.safety.cards.find((x) => x.id === cardId)!
    expect(screen.getAllByRole('alert').some((el) => el.textContent?.includes(card.title))).toBe(true)
    expect(screen.getByText(words('diabetes.notDiagnosis'))).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: words('diabetes.save') }))
    await screen.findByRole('button', { name: words('diabetes.backToBody') })
    // Once saved, the box is gone, so the light on the screen cannot drift away from what was saved.
    expect(screen.queryByLabelText(words('diabetes.typeScore'))).toBeNull()

    const names = (await indexedDB.databases()).map((d) => d.name ?? '').filter((n) => n.startsWith('truckie-'))
    const rows: Record<string, unknown>[] = []
    for (const name of names) {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open(name)
        open.onsuccess = () => resolve(open.result)
        open.onerror = () => reject(open.error)
      })
      if (db.objectStoreNames.contains('ausdrisk')) {
        rows.push(
          ...(await new Promise<Record<string, unknown>[]>((resolve, reject) => {
            const all = db.transaction('ausdrisk').objectStore('ausdrisk').getAll()
            all.onsuccess = () => resolve(all.result as Record<string, unknown>[])
            all.onerror = () => reject(all.error)
          })),
        )
      }
      db.close()
    }
    const mine = rows.filter((r) => r.score === typed && r.band === band.id && r.deleted === false)
    expect(mine.length).toBeGreaterThan(0)
    const allowed = ['id', 'localDate', 'score', 'band', 'contentVersion', 'deleted', 'updatedAt', 'dirty']
    for (const row of rows) expect(Object.keys(row).filter((k) => !allowed.includes(k))).toEqual([])
  })

  it('does not accept a score the official tool cannot give', async () => {
    const user = await openCheck()
    await start(user)
    await user.click(scoreBox())
    await user.keyboard(String(c.scoreInput.max + 15))
    expect(await screen.findByText(words('body.outOfRange'))).toBeInTheDocument()
    expect(screen.queryByText(words('diabetes.yourScore'))).toBeNull()
    expect(screen.queryByRole('button', { name: words('diabetes.save') })).toBeNull()

    // Wiping the box takes the warning away again, and there is still nothing to save.
    await user.clear(scoreBox())
    expect(screen.queryByText(words('body.outOfRange'))).toBeNull()
    expect(screen.queryByRole('button', { name: words('diabetes.save') })).toBeNull()
  })

  it('starts with an empty box each time the check is done again', async () => {
    const user = await openCheck()
    await start(user)
    await user.click(scoreBox())
    await user.keyboard('3')
    expect(await screen.findByText(classifyAusdriskScore(c, 3).title)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: words('common.back') }))
    await start(user)
    expect(scoreBox().value).toBe('')
    expect(screen.queryByText(words('diabetes.yourScore'))).toBeNull()
  })
})
