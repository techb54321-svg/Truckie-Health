/**
 * Privacy in the demo: nothing leaves the phone.
 *
 * The test taps through the whole demo while watching every request the browser makes.
 * Every one must go to the app's own address (to fetch the app's own files), and none
 * may send anything.
 */
import { expect, test } from '@playwright/test'
import { appSettings } from '../../app.settings.ts'
import { content } from '../../health-content/index.ts'
import { agree, answerMoment, backToToday, changeCard, checkinQuestion, dayListHeading, enterDemo, finishCheckin, goTo, keptRows, lightRow, openCheckin, openDay, openTab, setUp, startAsNew, todayDrawn, todayTasks, typeInto, untickedTasks, words } from './helpers.ts'

test.describe('Nothing leaves the phone in the demo', () => {
  // The app's own file store is switched off here so that every request shows up in the test.
  // offline.spec.ts covers the app with it switched on.
  // The phone is allowed to say where it is (a made-up spot near Goulburn), so the Stops map's "near me" is covered too.
  test.use({ serviceWorkers: 'block', geolocation: { latitude: -34.75, longitude: 149.72 }, permissions: ['geolocation'] })

  test('every request goes to the app\'s own address, and nothing is ever sent', async ({ page, baseURL }) => {
    const home = new URL(baseURL!).origin
    const elsewhere: string[] = []
    const sent: string[] = []
    let ownFiles = 0
    page.on('request', (request) => {
      const url = new URL(request.url())
      if (url.protocol === 'data:' || url.protocol === 'blob:') return
      if (url.origin === home) ownFiles += 1
      else elsewhere.push(request.url())
      if (request.method() !== 'GET') sent.push(`${request.method()} ${request.url()}`)
    })
    page.on('websocket', (socket) => elsewhere.push(socket.url()))

    await enterDemo(page)
    await todayDrawn(page)
    // Today's one change, ticked, then swapped for another one on its own screen.
    if (appSettings.features.threeRisks) {
      await changeCard(page).getByRole('button', { name: words('change.tick'), exact: true }).click()
      await expect(changeCard(page).getByText(words('change.ticked'), { exact: true })).toBeVisible()
      await changeCard(page).getByRole('button', { name: words('change.manage') }).click()
      const choices = page.getByRole('radiogroup', { name: words('change.chooseTitle') })
      // The screen opens on the change that is running, so there is nothing to start until another habit is tapped.
      const start = page.getByRole('button', { name: words('change.start'), exact: true })
      await expect(start).toBeDisabled()
      await expect(page.getByText(words('change.pickAnother'), { exact: true })).toBeVisible()
      await choices.getByRole('radio', { checked: false }).filter({ hasNotText: words('change.now') }).first().click()
      await start.click()
      await todayDrawn(page)
    }
    // One of the day's small things, ticked.
    await openDay(page)
    const [place] = await untickedTasks(page)
    await todayTasks(page).nth(place!).click()
    await expect(todayTasks(page).nth(place!)).toHaveAttribute('aria-pressed', 'true')

    // Steps 1 and 2 of the day: the whole check-in and a whole routine. The lap picture at the end is the app's own file.
    if (appSettings.features.pitStop) {
      await openCheckin(page)
      await finishCheckin(page)
      await page.getByRole('button', { name: words('pitstop.checkin.next') }).click()
      await answerMoment(page)
      await page.getByRole('button', { name: words('pitstop.move.start'), exact: true }).click()
      await expect(page.getByRole('timer')).toBeVisible()
      for (;;) {
        const finish = page.getByRole('button', { name: words('programs.finishRoutine') })
        if (await finish.count()) {
          await finish.click()
          break
        }
        await page.getByRole('button', { name: words('programs.nextStep') }).click()
      }
      await expect(page.getByRole('heading', { level: 1, name: words('pitstop.done.title') })).toBeVisible()
      await page.getByRole('button', { name: words('pitstop.done.backToToday') }).click()
      await expect(dayListHeading(page)).toBeVisible()
    }
    await backToToday(page)

    // The AI coach: turned on, asked a starter question, asked a typed question, and a red-flag message.
    await openTab(page, 'coach')
    await page.getByRole('button', { name: words('coach.ai.turnOn') }).click()
    await page.getByRole('button', { name: content.aiCoach.starterQuestions[0]!.text }).click()
    await expect(page.getByText(words('coach.ai.demoReply')).first()).toBeVisible()
    for (const message of ['What is a good snack for a night shift?', 'I have chest pain']) {
      await typeInto(page.getByLabel(words('coach.ai.inputLabel')), message)
      await page.getByRole('button', { name: words('coach.send') }).click()
    }
    await expect(page.getByRole('alert').first()).toBeVisible()
    await page.getByRole('tab', { name: words('coach.tab.human') }).click()
    await typeInto(page.getByLabel(words('coach.human.inputLabel')), 'Thanks for the tip')
    await page.getByRole('button', { name: words('coach.send') }).click()

    // A body reading, the food guide, and the rest of the screens.
    await goTo(page, '/body/weight')
    await page.getByRole('button', { name: words('body.add.weight') }).click()
    await page.getByRole('dialog').getByRole('button', { name: words('common.save') }).click()
    await goTo(page, '/food')
    await typeInto(page.getByLabel(words('food.searchLabel')), 'chicken')

    // The Stops map, with "near me": the map is drawn from the app's own files, and the location goes nowhere.
    await openTab(page, 'stops')
    await expect(page.locator('[data-testid="stops-map"][data-ready="true"]')).toBeVisible({ timeout: 30_000 })
    await page.getByRole('button', { name: words('stops.nearMe') }).click()
    await page.getByRole('dialog', { name: words('stops.location.title') }).getByRole('button', { name: words('stops.location.yes') }).click()
    await expect(page.getByRole('link', { name: words('stops.openInMaps') })).toBeVisible()
    await page.getByRole('button', { name: words('stops.zoomIn') }).click()
    for (const screen of ['/programs', '/habits', '/day', '/change', '/progress', '/lap', '/medical', '/roster', '/more', '/settings', '/settings/privacy', '/settings/ai-data', '/settings/about', '/diabetes-check', '/phone-coaching', '/settings/evidence']) {
      await goTo(page, screen)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    }

    // The snore check, saved, and then the GP list: booked, been. None of it goes anywhere.
    if (appSettings.features.snoreCheck) {
      const snore = content.snoreCheck
      await goTo(page, '/snore-check')
      // The made-up driver may have done this check before. Then the button says "again".
      await page.getByRole('button', { name: new RegExp(`^(${words('snore.start')}|${words('snore.startAgain')})$`) }).click()
      for (const question of snore.questions) {
        await page.getByRole('radiogroup', { name: question.text }).getByRole('radio', { name: snore.answers.yes, exact: true }).click()
      }
      await page.getByRole('button', { name: words('snore.save') }).click()
      await expect(page.getByText(words('snore.savedNote'))).toBeVisible()
    }
    if (appSettings.features.gpList) {
      await goTo(page, '/gp-list')
      await expect(page.getByRole('heading', { level: 1, name: words('gp.title') })).toBeVisible()
      // The made-up driver may have booked the visit already. Then "I've been" is the step that is left.
      const booked = page.getByRole('button', { name: words('gp.booked') })
      const been = page.getByRole('button', { name: words('gp.seen') })
      await expect(booked.or(been).first()).toBeVisible()
      if (await booked.count()) await booked.click()
      await been.click()
      await expect(page.getByText(content.followUp.screen.afterSeen)).toBeVisible()
    }
    await page.waitForLoadState('networkidle')

    // The watching works: the app's own files were seen being fetched.
    expect(ownFiles).toBeGreaterThan(3)
    expect(elsewhere, 'requests to somewhere other than the app itself').toEqual([])
    expect(sent, 'requests that send something').toEqual([])
    // Nothing is tucked away in cookies either.
    expect(await page.context().cookies()).toEqual([])
  })

  test('a visitor who goes through it as a new driver sends nothing either', async ({ page, baseURL }) => {
    test.skip(!appSettings.features.demoFreshStart, 'Starting as a new driver is switched off in app.settings.ts')
    const home = new URL(baseURL!).origin
    const elsewhere: string[] = []
    const sent: string[] = []
    page.on('request', (request) => {
      const url = new URL(request.url())
      if (url.protocol === 'data:' || url.protocol === 'blob:') return
      if (url.origin !== home) elsewhere.push(request.url())
      if (request.method() !== 'GET') sent.push(`${request.method()} ${request.url()}`)
    })
    page.on('websocket', (socket) => elsewhere.push(socket.url()))

    // Their own answers: a short sleep, and "yes" to every snore question.
    await startAsNew(page)
    await agree(page)
    await setUp(page, { roster: 'day', sleepHours: 5, snoreYesTo: content.snoreCheck.questions.map((q) => q.id) })

    // With the three lights: a light that has no check yet opens its check. As far as the first question.
    if (appSettings.features.threeRisks) {
      await lightRow(page, 'diabetes').click()
      await expect(page.getByRole('heading', { level: 1, name: words('body.measure.diabetes'), exact: true })).toBeVisible()
      if (appSettings.features.ausdriskInApp) {
        await page.getByRole('button', { name: words('diabetes.start'), exact: true }).click()
        await expect(page.getByText(words('diabetes.questionOf', { number: 1, total: content.ausdrisk.questions.length + 1 }))).toBeVisible()
      }
      await goTo(page, '/')
      await todayDrawn(page)
    }
    // Then the first question of the check-in, and a waist measurement.
    await openCheckin(page)
    const sleep = content.checkins.items.find((i) => i.area === 'sleep')!
    const sleepName = content.areas.items.find((a) => a.id === 'sleep')!.name
    await (await checkinQuestion(page, sleepName, sleep.question)).getByRole('button').nth(1).click()
    await goTo(page, '/body/waist')
    await page.getByRole('button', { name: words('body.add.waist') }).click()
    await page.getByRole('dialog').getByRole('button', { name: words('common.save') }).click()
    await goTo(page, '/gp-list')
    await expect(page.getByRole('heading', { level: 1, name: words('gp.title') })).toBeVisible()
    await page.waitForLoadState('networkidle')

    // It was all kept, on the phone.
    expect((await keptRows(page, 'bodyEntries')).length).toBeGreaterThan(0)
    expect(elsewhere, 'requests to somewhere other than the app itself').toEqual([])
    expect(sent, 'requests that send something').toEqual([])
    expect(await page.context().cookies()).toEqual([])
  })

  test('the list of files the app stores on the phone holds only its own files', async ({ request }) => {
    const worker = await (await request.get('./sw.js')).text()
    const stored = [...worker.matchAll(/url:\s*"([^"]+)"/g)].map((m) => m[1]!)
    expect(stored.length).toBeGreaterThan(5)
    expect(stored).toContain('index.html')
    expect(stored.filter((url) => /^[a-z]+:|^\/\//i.test(url))).toEqual([])
  })
})
