# Truckie Health

A wellbeing app for Australian truck drivers.

**It has one job: help a driver sleep better, and look after their waist, blood pressure and diabetes risk.** One small change at a time, around their shifts. And get them to a GP when a light says so.

The idea behind how it works: **health happens at stops.** A driver cannot use an app while driving, so the app is built around the stop. It shows where to pull over, and what to do with five minutes once you have.

> **Demo build. General wellbeing, not medical advice.**
> No health content has been clinically reviewed yet. The demo has a made-up driver to look at. A visitor can also try it as themselves: what they enter stays on their own phone and is sent nowhere.

## Where things stand

Written 9 December 2026. Updated 10 December 2026.

| Phase | What | Status |
| --- | --- | --- |
| 1 | Driver app | **Built.** Waiting for your review. |
| 1, upgraded | A real map of stops, the pit stop, the lap of Australia, moving pictures, and calmer screens | **Built.** Waiting for your review. |
| 1, after the evidence review | The snore check, My GP list, one "next up" card on Today, free phone coaching, and a page that says why the app is built this way | **Built.** Waiting for your review. |
| 1, the new front door | A welcome screen that says what the app is for, a 2-minute first check, two lights on Today, five starting checks, and a shorter Today | **Built.** Waiting for your review. |
| 2 | Coach console and challenges | Not started |
| 3 | Fleet portal and rewards | Not started |

The plan you approved is in [PLAN.md](PLAN.md). Section 11 says what the upgrade added. Section 12 says what was added after the evidence review, and why. Section 13 says what a first-time driver met when you said the app was still confusing, what the app's one goal is, and what changed. All three list the choices I made for you.

## Open it on your phone

1. Do the one-off step in the [set-up guide](docs/SETUP.md) (job A, two minutes) to put the demo on the web.
2. On an Android phone, open Chrome and go to **<https://techb54321-svg.github.io/Truckie-Health/>**.
3. Answer **Are you parked?**. The welcome screen then has two buttons:
   - **Start my 2-minute check** takes you through the app as a brand-new driver. What you enter stays on your phone.
   - **See a driver one month in** opens a made-up driver with a few weeks of history.

Nothing leaves the phone either way. After the first visit it works with no signal. To put it on the home screen, tap **Install the app**. To swap between the two, go to **More**, then **Settings**, and look under **Demo**.

Five things to try first:

- **Start my 2-minute check.** Pick "Day shifts", tap "5" for your last sleep and answer "Yes" to the first snore question. "Where you stand" shows a red sleep light and "See your GP", and the app suggests the "Sleep first" program.
- **Start pit stop** on the Today screen. It takes about five minutes, or one minute if you skip through. The check-in is its first step.
- **Your starting checks**, the card under the two lights on Today. Tap **Start** and do the next check. When you finish, the app brings you back to Today.
- On the **Body** tab, log a blood pressure of 152 over 94. Go back to **Today**: the "Waist and heart" light says "Act on this", and a "See your GP" reminder is at the top. Tap **Open my GP list**.
- The **Stops** tab. Tap **Near me**, or find a town.

## The documents

| Read this | For |
| --- | --- |
| [docs/SETUP.md](docs/SETUP.md) | Click-by-click set-up: the demo, real accounts, the AI coach. |
| [LAUNCH-CHECKLIST.md](LAUNCH-CHECKLIST.md) | Everything to settle before real drivers use it, and the open questions. |
| [AI-DATA.md](AI-DATA.md) | Exactly what is sent to the AI, and what never is. |
| [health-content/REVIEW.md](health-content/REVIEW.md) | The review sheet for a clinician: every health number and message, with its source. |
| [health-content/README.md](health-content/README.md) | How to change health content and sign a section off. |
| [PLAN.md](PLAN.md) | The plan, your decisions and the assumptions. |

## What the driver app does

There are four big tabs along the bottom: **Today, Stops, Body and Coach.** Everything else is one tap away under **More**.

- **Are you parked?** Asked every time the app opens, and again after 5 minutes away. "No, I'm driving" locks the app.
- **The first two minutes.** A new driver gets the consent screen, their usual week, one tap for how long their last sleep was, and the five snore check questions. "Where you stand" then shows their first lights, and the app suggests one program and says why. Every health question can be skipped, and nothing is saved until the driver taps "Save and carry on".
- **Today.** Two lights at the top: "Sleep", and "Waist and heart". Then one big button, **Start pit stop**, and three small tasks from the driver's program. At the bottom: "Tired right now?" and "Your progress". No calorie counting.
- **Starting checks.** Five checks fill in the two lights: sleep hours, the snore check, the diabetes risk check, waist and blood pressure. A card on Today offers them one at a time.
- **Pit stop.** A guided five minutes for when the truck is stopped: the check-in, one stretch and the day's tasks, one thing on the screen at a time. The check-in covers the five areas (Eat, Move, Sleep, Mind, Check-ups), one tap each. After the Sleep question, one more tap logs the hours slept. The pit stop suits the point in the shift, and goes gently on a rough day.
- **Next up.** One card on Today, and only ever one: a GP reminder, a welcome back after a few days away, a yearly nudge for the snore check or the diabetes risk check, or a monthly "service" for the body check numbers. "Not now" puts a card away for two weeks, or three days for "see your GP soon". A "see a doctor today" reminder cannot be put away.
- **Tired right now?** One row on Today: stop and rest, a short nap, a walk before driving again, and the way to the nearest place to stop.
- **Stops.** A real map of Australia with about 8,200 real rest areas, service centres and fuel stops, in every state and territory. Find a town, or tap **Near me**. Show only the stops with truck parking, toilets, food or fuel. Each stop says what it has, what it does not have, and what is not known. It works with no signal.
- **Body.** Blood pressure, waist, weight, sleep hours and the diabetes risk (AUSDRISK) questions, shown like a truck dashboard with green, amber and red lights, and history over time. The numbers sit in the same two groups as the lights on Today.
- **Snore check.** Five yes-or-no questions about snoring and tiredness, in the first check and in Body. Any "yes" says "see your GP" and explains what a sleep study and treatment involve. It is not a test, and "no" to everything is never shown as an all-clear. Only the result is kept, never the answers.
- **My GP list.** When a light says "see your GP", it goes on one short list with the driver's latest numbers and questions they could ask. Three buttons: "I've booked a visit", "I've been", "Stop reminding me". It earns no points and is sent to no one.
- **Free phone coaching.** The free health coaching services that state governments pay for, each with a button to ring it.
- **Coach.** An AI coach, and the driver's side of a chat with a human coach.
- **Lap of Australia.** Every point moves the driver's truck 1 km around a real lap of the country, town by town.
- **Roster.** The driver sets their usual week: day, night, long-haul or day off. Tasks, meal timing and sleep tips fit the shift.
- **Programs and 5-minute routines** to do in or beside the truck, one step at a time. Each step has a moving picture of the move.
- **Habits, streaks, points, levels and trophies.** Points are for taking part, never for results.
- **Roadhouse food guide.** Meal times for the driver's shift, then best picks at common roadhouse and fast-food chains, searchable, with traffic lights.
- **Driver medical.** A countdown to the next commercial driver medical, with a get-ready checklist.
- **Privacy.** Clear consent, a switch for every extra use, "Download my information" and "Delete my account and information". The welcome, consent, Body and driver medical screens each say in one line who can see what.
- **Settings.** Day or night colours, and three text sizes. **Why it is built this way** sets out what the studies of truck driver health programs found, and says plainly that this app is unproven.

## What is real and what is placeholder

| Part | Real | Placeholder or not done yet |
| --- | --- | --- |
| The app itself | Every screen above works, on the phone and with no signal. | |
| The demo | Runs fully on the phone. A visitor can look at a made-up driver, or try the app as a new driver. | The made-up driver and their history are invented. What a visitor enters as a new driver stays on their own phone, and the health wording they see has not been clinically reviewed ([launch checklist](LAUNCH-CHECKLIST.md), item 38). |
| The first check, the two lights and the starting checks | Work, with and without signal. The lights use the same cut-offs as Body check, and the snore check is the same one. | The two groups, the order of the checks and the rules for the first program are my own choices, for clinical review (review sheet, section 25). The "Sleep first" program is a sample, like the others. |
| Accounts and the database | Built and tested: sign-up with an access code, consent, saving, two phones, download, delete, and a lock on every table. | Not connected yet. It needs your own Supabase project ([set-up guide](docs/SETUP.md), job B). Password reset is not built. |
| AI coach | The server side is built and tested with a stand-in for the AI. | Needs your Anthropic key (job C). No real answer has been seen yet. In the demo it shows six sample replies. |
| Human coach chat | The driver's side. Red-flag words bring up the 000 or Lifeline card. | There are no coaches until Phase 2. In the demo the coach is made up. |
| Health numbers and messages | Each one has its source and is in the review sheet. | **None has been clinically reviewed.** Some sources could not be opened. |
| Daily tasks, habits, check-in questions | Work as designed. | The wording is a first draft for you to review. |
| Programs and routines | The player works: steps, timer, points, and a moving picture for every step. | The programs and routines are samples. The pictures are simple drawings made for the demo, not photos or video, and no physio has checked them. |
| The Stops map | Real places, from open data: the coast, borders, highways and towns from the Australian Government's Digital Atlas, rest areas from government lists (Transport for NSW's, and the national list for the other states and the Northern Territory), and fuel stops and most service centres from OpenStreetMap. Search, "Near me", the choices and the list all work, with no signal too. | **The national list has no licence written on it.** Ask its publisher before launch ([launch checklist](LAUNCH-CHECKLIST.md), item 25). One switch takes it off the map. Fuel stops come from a map made by volunteers, so some are missing. Nobody has checked the stops on the road. "Near me" has not been tried on a real phone. |
| Street detail on the map | The switch works, and it is off until the driver turns it on. | It uses OpenStreetMap's free service, which is fine for a demo only. No real street picture has been seen yet. |
| Pit stop | Works from start to finish, and earns the same points as doing its parts one at a time. | Which routines it offers, and when it "goes gently", are a first draft for clinical review. |
| Lap of Australia | The route is real: 14,910 km along real highways, through 99 real towns. | The distance is points, not driving: 1 point is 1 km. |
| Snore check | Works: five questions and three results. A result that says "see your GP" goes on the GP list. | Our own five questions, not a tested questionnaire. The wording, and what it says about licences, need a clinician and a lawyer ([launch checklist](LAUNCH-CHECKLIST.md), items 30 and 31). |
| My GP list and the "next up" card | Work, with and without signal. The list follows the lights, and remembers "booked" and "been". | "I've been" is the driver's word. Nothing checks it. How long each reminder stays quiet is my own choice, for clinical review. |
| Free phone coaching | Six real services. Each name, number and "who it is for" line was read on the service's own website on 10 December 2026. | The app has no arrangement with any of them. Tasmania, the ACT and the Northern Territory are pointed to the national line. Check every number again before launch. |
| "Why it is built this way" | Each finding has its study behind it, listed in the review sheet. | Eight of the sixteen papers were read in full. For the other eight, only the summary was read. |
| Roadhouse food guide | Search and lights work. | Every pick is our own guess, marked "needs checking". Not checked against any menu. |
| Diabetes risk (AUSDRISK) questions | Built in, with scoring. | Needs the department's written permission and a word-for-word check. One switch turns them off. |
| Points, streaks, levels, trophies | Real, and the phone and the database always agree. | The rewards store is Phase 3. |
| Challenges, leaderboards, social feed | | Phase 2. The app lists them as "coming in later stages". |
| Coach console, fleet portal, admin screens | | Phases 2 and 3. |

## Your rules, and how the app meets them

| Your rule | What the app does | How it is checked |
| --- | --- | --- |
| Clear consent | Nothing is kept until the driver agrees. Every extra use has its own switch, off to start. Each yes and no is saved with its date. | Tests: an account cannot save health information before consent, or after withdrawing it. |
| Download or delete | Two buttons under Privacy. Delete removes the account and every row about the person. | Tests check every table is emptied, on a real Supabase. |
| Hosted in Australia | The database is set up for Supabase's Sydney region. Two things go elsewhere, and only if the driver switches them on: AI coach messages, and requests for street pictures on the map, which carry no health information. | You pick Sydney when you create the project. See the launch checklist, items 12 and 26. |
| Location | Off until the driver says yes. Used on the phone only, to put the closest stops first. Never saved, never sent, never shown to a coach or employer, never told to the AI. | Tests check the question is asked first and the answer can be taken back. A phone-browser test checks nothing leaves the phone, "Near me" included. |
| Every table locked | Row locks in the database itself, not just in the screens. | 205 privacy tests try to read, change and delete other people's rows, the snore check and GP list included. A test fails if a new table is left unlocked. |
| Employers see totals only | Nothing employer-facing exists yet. | Phase 3 builds it, with groups of 10 or more. |
| Nothing to read or type while moving | The "Are you parked?" check, and no notifications at all. If "Near me" finds the phone moving faster than 15 km/h, the question comes back. | Phone-browser tests check nothing behind the question can be touched. |
| Big buttons, dark mode | Night colours by default. Every button is at least 44 pixels high. | A test measures every button on every main screen, at the smallest text size. |
| General wellbeing only | No diagnosis and no medicine advice. Red-flag readings and words show "see your GP", "call 000" or Lifeline 13 11 14. The snore check never says a driver has, or does not have, sleep apnoea. | Tests on every threshold band, the safety cards, the chats and each snore check result. |
| One folder to review | Everything is in `health-content/`, each file with its sources, marked "needs clinical review". That includes the pit stop's rules and the drawings for the routines. | A test fails if a file has no source or no status, or changes after sign-off. |
| AI coach | Short, plain Australian English. Says it is an AI. Same safety rules. The key is read from a server setting. The snore check result and the GP list are never sent to it. | [AI-DATA.md](AI-DATA.md), and a test that checks the request item by item. |
| Plain English, other languages later | Every word on a screen is in a language file. | A test fails if English is typed straight into a screen. |
| Fake seed data only | The demo driver is invented. A visitor who taps "Start my 2-minute check" puts in their own answers. Those stay on their own phone and are sent nowhere. | See the launch checklist, item 38. One switch (`demoFreshStart`) turns it off. |
| Copy ideas only | The name, icon, colours and every sentence were made for this app. | See the launch checklist, item 9. |

## Change things yourself

Some things you can change on GitHub's website, with no tools. Others need three commands run afterwards.

1. Open the file on GitHub and click the pencil (**Edit this file**).
2. Make the change, then click **Commit changes**.
3. Watch the **Actions** tab. A green tick means every check passed and the app was published again, about 3 minutes later. A red cross means a check failed and **nothing was published**: the app stays as it was. Click the cross to read why.

**On the website.** Each kind of change in this table was tried on 9 December 2026, and every check still passed.

| To change | Edit |
| --- | --- |
| The colours, the slogan (`tagline`), or the short name under the icon | [`app.settings.ts`](app.settings.ts). The home-screen icon keeps its old colour until a developer makes the icons again (`npm run icons`). |
| The words on a screen or a button | The matching file in [`src/locales/en-AU/`](src/locales/en-AU/). Change the text on the right of each line, never the name on the left. Keep anything in `{{double curly brackets}}`: the app fills those in. |
| Switch the built-in diabetes questions off | `ausdriskInApp` in [`app.settings.ts`](app.settings.ts). The screen then sends the driver to the official tool and lets them type their score in. |
| Take the demo strip off | `demoBuild` in [`app.settings.ts`](app.settings.ts). Only after the launch checklist is done. The strip still shows while someone is trying the made-up driver. |

**Switches for the upgrade.** Each new part has its own switch in [`app.settings.ts`](app.settings.ts). Change `true` to `false` and that part disappears, with nothing else affected. A test turns all six off together and checks the app still works. They have not been tried one at a time through GitHub's website.

| Switch | What goes when it is `false` |
| --- | --- |
| `stopsMap` | The Stops tab and its map. |
| `nearMe` | The "Near me" button. The app then never asks for location. |
| `onlineStreetDetail` | The "street detail" switch. The map then never fetches anything from outside. |
| `pitStop` | The pit stop button on Today. |
| `lapOfAustralia` | The lap of Australia. |
| `animatedRoutines` | The movement in the routine pictures. They stand still. |

**Switches for the parts added after the evidence review.** These work the same way. A test turns all five off together and checks the app still works, and that a high reading still shows "See your GP".

| Switch | What goes when it is `false` |
| --- | --- |
| `snoreCheck` | The snore check: its tile in Body, its card on Today and its trophy. |
| `gpList` | My GP list and the GP reminder on Today. The lights and their "see your GP" messages stay. |
| `longHaul` | Every "next up" card except the GP reminder: the first-week goal, the welcome back, the monthly service and the yearly nudge for the two checks. Also the "Due for a check" notes in Body, and the trophies that count weeks. |
| `phoneCoaching` | The Free phone coaching screen. |
| `evidencePage` | The "Why it is built this way" page. |

**Switches for the new front door.** These work the same way. A test turns all four off together and checks the app goes back to how it was.

| Switch | What goes when it is `false` |
| --- | --- |
| `startingCheck` | The 2-minute first check and the "Your starting checks" card. Set-up goes back to consent, the usual week and picking a program. |
| `whereYouStand` | The two lights on Today. Body check goes back to one list of numbers. |
| `tiredNow` | The "Tired right now?" row on Today. |
| `demoFreshStart` | "Start my 2-minute check" in the demo. The public link then shows the made-up driver only. |

In the same file, `lap.kmPerPoint` sets how far one point moves the truck, `parkedCheck.movingKmh` sets the speed that brings back "Are you parked?", and `colours.map` holds the map's colours.

A few lines of wording are checked on purpose. The lines that tell a driver their words go to an AI service outside Australia must keep saying so, and the names of the two extra AI switches are quoted in [AI-DATA.md](AI-DATA.md). Change those and a check will tell you.

**Needs three commands afterwards.**

| To change | Edit |
| --- | --- |
| The app's full name | `name` in [`app.settings.ts`](app.settings.ts) |
| The names of the five health areas | [`health-content/areas.ts`](health-content/areas.ts) |
| A health number, message, tip or task | The matching file in [`health-content/`](health-content/). Read [its guide](health-content/README.md) first. |

The name and the health content are also copied into two other places: the review sheet for your clinician ([`health-content/REVIEW.md`](health-content/REVIEW.md)) and the AI coach's copy on the server. These three commands make the copies again and check them:

```
npm run review-doc
npm run content:sync
npm test
```

They run on a computer that has the project on it, so this is a job for a developer. Or ask in a Claude Code session, which can make the change and run them for you. If you edit one of these files on the website and stop there, nothing breaks: the checks fail, and the app stays as it was until the commands are run.

A few changes always need a developer: the points rules (`src/domain/points-rules.json`), what the AI is told, and anything in the database.

## The checks

Every change is checked before it is published. Nothing reaches the public address unless every check passes. The counts are from 10 December 2026.

| Check | How many | What it covers |
| --- | --- | --- |
| **Login** | 13 | Sign-up, sign-in, the access code, wrong and short passwords, signing out, and what happens when the server ends a sign-in. |
| **Privacy rules** | 205 | Every table is locked, the snore check and the GP list included. One driver cannot read, change or delete another's rows. Consent is needed first. Download and delete work. |
| **Points** | 69 | Points only for taking part. No double pay. Daily caps. Streaks. The snore check pays once a year, the same whatever the result. The phone and the database always agree. |
| Health content | 91 | Every safety rule in the `health-content` folder, and the review sheet made from it. |
| AI coach | 105 | What is sent, what never is, the safety steps, and the server log. |
| Saving and syncing | 68 | Working with no signal, two phones, access codes. |
| Typing and switches | 32 | Number boxes typed one key at a time. The diabetes screen with the built-in questions switched off. The demo strip with the demo switch off. The app with every part of the upgrade switched off, and with every part added after the evidence review switched off. |
| The map and the stops | 74 | The map files hold real, sensible data. The rules that turn the national list of rest areas into stops. Closest stops, the choices, finding a town. Location is asked for first and can be taken back. Street detail stays off until switched on. |
| **The front door** | 53 | The welcome screen and its main button. The 2-minute check: nothing is saved until "Save", and "Don't save" keeps nothing. Every light and line of advice on "Where you stand" matches the `health-content` folder. The first program follows its rules. A goal's light is the worst light in its group, and "no signs" on the snore check is never green. One starting check at a time, in order, and "Not now" is remembered. "Tired right now?". The two kinds of demo. The app with the new front door switched off. |
| Pit stop and Today | 27 | The pit stop from start to finish, skipping, going gently, and the points it earns. The one-at-a-time check-in, with sleep hours logged in it by one tap and never asked for twice in a day. The sleep tip at the end. |
| Lap of Australia | 13 | Points to kilometres, towns reached, going round again. |
| Moving pictures | 50 | Every routine step has a drawing. No drawing ever breaks. They stand still when paused, when the phone asks for less motion, and when switched off. |
| Snore check, GP list and the long haul | 62 | Each snore check result and its message. Only the result is kept, never the answers. What goes on the GP list and when it comes off. "Booked", "been" and "stop reminding me". The starting checks and the "next up" card ask for one thing at a time, in the right order. "See a doctor today" cannot be put off. Nothing about a GP visit earns points. Each coaching phone number matches the health-content folder. |
| Everything else | 113 | Shifts, dates, body check lights, wording, and these documents. |
| Phone-browser tests | 59 | The real app in a phone-sized Chrome: the parked check, the demo, no signal, installing, big buttons, typing one key at a time, the Stops map (a stop picked from the list comes into view), the pit stop, the moving pictures, the snore check, the GP list and the starting checks card. A visitor's first two minutes: the way in is on the screen without scrolling, nothing is kept until "Save", it is still there after the app is closed, and leaving wipes it. Every screen is checked for anything that runs off the side with the biggest text. One of them only runs when the diabetes questions are switched off. |
| Server check | 300 + 1 | The privacy, points and syncing tests again, on a real throwaway Supabase. Plus a made-up driver's whole first day in a real browser. |

## What is in each folder

| Folder or file | What it holds |
| --- | --- |
| `app.settings.ts` | The name, colours and switches. |
| `health-content/` | Every health number, message, question and tip, with sources. The review sheet. |
| `src/locales/` | Every word shown on a screen. |
| `public/map/` | The map's own files: the coast, roads and towns, the stops, the lap, and the credits. |
| `src/features/` | The screens, one folder for each part of the app. |
| `src/domain/` | The rules: points, streaks, shifts, body check lights, what the AI is told. |
| `src/data/` | Saving on the phone, the demo driver, and syncing with the server. |
| `src/ui/`, `src/app/`, `src/lib/` | Shared buttons and cards, the app's frame, small helpers. |
| `supabase/migrations/` | The database tables and their locks. |
| `supabase/functions/` | The AI coach's server function. |
| `tests/` | The checks. |
| `docs/` | The set-up guide. |
| `.github/workflows/` | The two buttons on GitHub: "Check and publish" and "Set up the server". |
| `scripts/` | Small tools that make the review sheet, the icons, the server copies and the map files. |

## Adding another language

The app is built so languages can be added without touching the screens. It is a job for a developer and a translator together.

1. **Screen words.** Copy `src/locales/en-AU/` to a new folder, translate the right-hand side of each line, and add the language in `src/i18n/index.ts`.
2. **Health content.** Follow "How to add another language" in [health-content/README.md](health-content/README.md). Numbers and thresholds are never translated, so they cannot drift.
3. **Three things need their own work in each language,** with a clinician who reads it: the red-flag words, the checks on the AI coach's answers, and the AI coach's standing instructions.
4. **Two files hold English on purpose** and need a translated version: `src/data/demo.ts` (the made-up demo driver) and `src/domain/ai-payload.ts` (the few lines the AI is told about the driver).

## Later, not built

You asked for these to be listed and not built: **wearables, voice mode, health check stations, and app store versions.**

More ideas for later are at the end of the [launch checklist](LAUNCH-CHECKLIST.md).

## For a developer

Needs Node 22 or later.

```
npm install
npm run dev          # the app on your own computer, as a demo
npm run check        # type check, lint, tests and build
npm run test:e2e     # the phone-browser tests
```

- **Stack:** Vite, React, TypeScript, Tailwind, Dexie (storage on the phone), MapLibre GL JS (the map), Supabase (sign-in, Postgres, one edge function), and the Anthropic API for the AI coach. It is an installable web app (PWA), published with GitHub Pages.
- **The map files** in `public/map/` are made by `npm run map:data`, which needs the internet. Run `npm test` afterwards. The launch checklist quotes the size of the map, and a test will ask you to update it.
- **A real server on your own computer:** copy `.env.example` to `.env.local` and fill it in.
- **After changing health content:** `npm run review-doc`, `npm run content:sync`, `npm test`.
- **After changing the points rules:** raise `version` in the file, then `npm run points:sync`.
- **The server check** needs Docker and the Supabase CLI. It runs on GitHub on every change (the `server-check` job in `.github/workflows/ci.yml`).
- **Secrets** live only in GitHub Secrets and Supabase. Never in a file.
