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
import { agree, checkinQuestion, enterDemo, goTo, keptRows, openCheckin, openTab, setUp, startAsNew, startPitStop, todayTasks, typeInto, words } from './helpers.ts'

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
    await todayTasks(page).nth(1).click()

    // A whole pit stop: check-in, a routine and the tasks. The lap picture at the end is the app's own file.
    await startPitStop(page, content.pitStop.moments[1].name)
    const mind = content.checkins.items.find((i) => i.area === 'mind')!
    const mindName = content.areas.items.find((a) => a.id === 'mind')!.name
    await (await checkinQuestion(page, mindName, mind.question)).getByRole('button').nth(1).click()
    await page.getByRole('button', { name: words('pitstop.checkin.skip') }).click()
    await page.getByRole('button', { name: words('pitstop.move.start') }).click()
    await expect(page.getByRole('timer')).toBeVisible()
    for (;;) {
      const finish = page.getByRole('button', { name: words('programs.finishRoutine') })
      if (await finish.count()) {
        await finish.click()
        break
      }
      await page.getByRole('button', { name: words('programs.nextStep') }).click()
    }
    await page.getByRole('button', { name: words('pitstop.tasks.finish') }).click()
    await expect(page.getByRole('heading', { level: 1, name: words('pitstop.done.title') })).toBeVisible()
    await page.getByRole('button', { name: words('pitstop.done.backToToday') }).click()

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
    for (const screen of ['/programs', '/habits', '/progress', '/lap', '/medical', '/roster', '/more', '/settings', '/settings/privacy', '/settings/ai-data', '/settings/about', '/diabetes-check', '/phone-coaching', '/settings/evidence']) {
      await goTo(page, screen)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    }

    // The snore check, saved, and then the GP list: booked, been. None of it goes anywhere.
    if (appSettings.features.snoreCheck) {
      const snore = content.snoreCheck
      await goTo(page, '/snore-check')
      await page.getByRole('button', { name: words('snore.start') }).click()
      for (const question of snore.questions) {
        await page.getByRole('radiogroup', { name: question.text }).getByRole('radio', { name: snore.answers.yes, exact: true }).click()
      }
      await page.getByRole('button', { name: words('snore.save') }).click()
      await expect(page.getByText(words('snore.savedNote'))).toBeVisible()
    }
    if (appSettings.features.gpList) {
      await goTo(page, '/gp-list')
      await expect(page.getByRole('heading', { level: 1, name: words('gp.title') })).toBeVisible()
      if (appSettings.features.snoreCheck) await page.getByRole('button', { name: words('gp.booked') }).click()
      await page.getByRole('button', { name: words('gp.seen') }).click()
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

    // Then a check-in at the first pit stop, and a waist measurement.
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
