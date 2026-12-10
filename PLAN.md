# Truckie Health: the plan

**Status: plan approved. Phase 1 (the driver app) is built. So is the upgrade you asked for on top of it ([section 11](#11-the-upgrade-health-happens-at-stops)). Both are waiting for your review. Phases 2 and 3 are not started.** What was built, and what is still placeholder, is in [README.md](README.md).
Written 9 December 2026. Section 11 added 10 December 2026.

## 1. What I will build

One web app with four doors, all at one web address:

| Who | What they use |
|---|---|
| Drivers | A phone app. It installs from Chrome on Android and keeps working with poor signal. |
| Health coaches | A web console for their own drivers. |
| Fleets (employers) | A web portal that only ever shows group totals. |
| You (admin) | Screens to manage content, coaches and companies. |

Everything is original. The name, words, screens and artwork are written fresh. I will not copy anything from the US apps.

## 2. What you decided

| Question | Your answer |
|---|---|
| First use | A demo to show people. Fake drivers only. |
| Driver login | Email and password. |
| AI coach | It may be told a driver's program, check-ins and body check numbers, but only if that driver switches each one on. |
| Build tools | React, TypeScript, Tailwind and Supabase, published with GitHub Pages. |
| Where it lives | Its own repository, `Truckie-Health`. |

## 3. The tools, in plain words

- **The app** is built with React, TypeScript and Tailwind. After the first visit the whole app is stored on the phone, so it opens with no signal. Anything a driver logs offline is saved on the phone and sent when signal returns.
- **Login and the database** use Supabase in its Sydney data centre. Every table has a lock on it, so each person can only reach what they are allowed to see. The locks sit in the database itself, not just in the screens.
- **The AI coach** is Claude, made by Anthropic. The phone never talks to Anthropic directly. It talks to a small server function in Supabase, which reads the API key from an environment variable.
- **Publishing** uses GitHub Pages, which is free. It holds the app's files only. No health data is stored there.
- **Why not Next.js:** it shines for public websites. This is a logged-in app that must work offline, and the setup above does that with one less company handling data.
- **Cost while testing:** GitHub and Supabase are free at this size. The AI coach costs roughly 1 to 2 US cents a message with the model I will use, and far less with a smaller one.

## 4. How your rules are met

| Your rule | How the build meets it |
|---|---|
| Clear consent | A plain consent screen at sign-up. Sharing with a coach and using the AI coach are separate switches, off until the driver turns them on. Every yes and no is recorded with its date. |
| Download or delete | Two buttons in Settings: "Download my data" and "Delete my account and data". |
| Hosted in Australia | All personal data sits in Supabase Sydney. One exception, by the driver's choice: AI coach messages go to Anthropic, which is overseas. |
| Every table locked | Database locks on every table. An automated test fails if any table is ever left unlocked. |
| Employers see totals only | The fleet portal cannot read any single person's rows. It gets totals only, and any group under 10 shows as "not enough people". |
| Road safety | An "Are you parked?" check when the app opens, and again whenever it has been closed for a few minutes. Big buttons, dark mode by default, no notifications. |
| Health safety | General wellbeing only. Red-flag answers and readings show fixed "see your GP" or "call 000" messages. Mind screens show Lifeline 13 11 14. |
| One folder to review | Every threshold and piece of health content sits in `health-content/`, each with its source and marked "needs clinical review". |
| AI coach | Short, plain, friendly Australian English. It says it is an AI and follows the same safety rules. A fixed safety net catches red-flag words whatever the AI says. A file called `AI-DATA.md` lists exactly what is sent, and a test keeps the code honest to that list. |
| Language | Every on-screen word lives in a language file, so more languages can be added later. |
| Fake data only | All seed people are invented. |

## 5. Three phases, with a stop after each

**Phase 1: Driver app**
Sign-up, login and consent. "Are you parked?" check. Today screen with three tasks and five one-tap check-ins. Roster and shift-aware tips. Programs with 5-minute routines. Habits, streaks, points, levels and trophies. AI coach, and the driver's side of human coach chat. Roadhouse food guide. Body check dashboard with history. Driver medical countdown and checklist. Download and delete my data. Tests for login, privacy and points. README and launch checklist.

**Phase 2: Coach console and challenges**
Coach console: only drivers who agreed to share, their programs and tasks, chat, notes. Challenges with leaderboards. The optional social feed and family invites. Admin screens for content and coaches.

**Phase 3: Fleet portal and rewards**
Fleet portal: company code, challenges, reward budgets, group totals. Points store and company-funded rewards. Admin screens for companies and rewards.

After each phase I stop and tell you how to open it on your phone, what is real and what is placeholder.

## 6. One extra idea: demo mode

Because your first use is a demo, the login screen will have a "Try the demo" button. It loads a made-up driver with a few weeks of history. Nothing leaves the phone, and it needs no login and no signal. Handy for showing people in a shed or a truck yard.

## 7. Things I have assumed. Tell me if any are wrong.

1. **AUSDRISK questions are built in (your decision).** The Australian Government owns the copyright and asks people to contact it before reproducing the tool, and you told me you have or will get that permission before showing the app to anyone. The questions and scoring sit in `health-content/` marked "needs clinical review". One switch in `app.settings.ts` (`ausdriskInApp`) turns the in-app questions off and shows a link to the official tool instead.
2. **Even you, as admin, cannot read a driver's health entries in the app.** Admin screens manage content and accounts only. (Whoever holds the Supabase login can still see the raw database, so that login needs strong protection. It is on the launch checklist.)
3. **Coaches work for you, not for employers.** You assign each driver to a coach.
4. **Employers see how many drivers joined, never who.** I also suggest employers see taking-part totals and check-in trends only, and no body check numbers even as totals.
5. **Rewards are sent out by you, not the employer.** The employer sets a budget and sees the total spent.
6. **Points are only ever for taking part.** Logging a reading earns the same points whatever the number is.
7. **Steps are typed in by the driver** for now, since wearables come later.
8. **Family join by invite from a driver.** Adults only. They see the feed and nothing else.
9. **Streaks forgive one missed day a week,** so a rough shift does not wipe out a streak.
10. **No push notifications in this version,** to keep phones quiet on the road.
11. **The demo asks for an access code at sign-up** and shows a "Demo: fake data only" strip, because the web address is public.
12. **The AI coach uses Claude Opus 5.5.** A cheaper model is a one-line change if you prefer.
13. **Safety numbers can only change by editing the `health-content/` folder,** never from an admin screen, so every change leaves a record.

## 8. What I need from you

**Done:** the new repository exists and I can reach it.

**Now:** your OK on this plan, and one 30-second step so I can test the published app myself while I build:

1. Open <https://github.com/techb54321-svg/Truckie-Health/settings/pages>.
2. Under "Build and deployment", set **Source** to **GitHub Actions**.

The app will then be published at `https://techb54321-svg.github.io/Truckie-Health/`.

**Later, when Phase 1 is ready (I will give exact clicks):**

- About 15 minutes: create a free Supabase project in Sydney and paste a few keys into GitHub. This switches on real login and the database. Until then the app works in demo mode.
- Optional: an Anthropic API key switches on the AI coach.

## 9. Later, not built now

Wearables. Voice mode. Health check stations. App store versions.

I would add to this list: text-message login, reminders, an Australian-hosted route for the AI coach, real exercise videos, and more languages.

After the upgrade I would also add: "stops along my trip" (it needs a route-planning service), and opening hours or fuel prices at stops (they need a paid data feed).

## 10. Before any real driver uses it

I will keep the full list in `LAUNCH-CHECKLIST.md`. The big ones:

- Clinical review of everything in `health-content/`.
- Privacy and legal review. Health information has extra rules under the Privacy Act.
- Permission for AUSDRISK.
- A check that the app stays on the "general wellbeing" side of the TGA's medical device rules.
- Its own web address. The free GitHub address is shared with your other sites, which is fine for a demo only.
- For the AI coach: safety testing, and either each driver's clear consent to overseas processing or a move to the Australian-hosted route.
- A new Australian blood pressure guideline is on its way. The thresholds will need checking against it.

## 11. The upgrade: "health happens at stops"

Written 10 December 2026. You asked me to make the app amazing, simple and real, "with real maps". This time you asked me not to stop for questions. So at every fork I took the most private option, and gave every new part its own off switch in `app.settings.ts`.

**The idea.** A driver cannot use an app while driving. Every healthy thing they can do happens when the truck is stopped. So the app is now built around the stop: where to pull over, and what to do with five minutes once you have.

### What was added

| New part | What it is | Off switch |
|---|---|---|
| **Stops** | A real map of Australia with 8,181 real places to pull over: rest areas, service centres and fuel stops. Find a town, or tap "Near me". Show only the stops with truck parking, toilets, food or fuel. It works with no signal. | `stopsMap`, `nearMe`, `onlineStreetDetail` |
| **Pit stop** | One big button on Today. It walks the driver through a check-in, one stretch and the day's tasks in about 5 minutes, one thing on the screen at a time. | `pitStop` |
| **Lap of Australia** | Every point moves the driver's truck 1 km along a real lap of the country: 14,910 km of real highway, through 99 real towns. | `lapOfAustralia` |
| **Moving pictures** | Each routine step has a simple moving drawing, in place of "Picture coming soon". | `animatedRoutines` |
| **A calmer app** | Four tabs (Today, Stops, Body, Coach) and a More screen. Today is shorter. The check-in asks one question at a time. | |

### Choices I made for you. Tell me if any are wrong.

1. **The map lives on the phone.** Looking at the map, finding a town and opening a stop send nothing to anyone.
2. **Location is off until the driver says yes.** It is used on the phone only, to put the closest stops first. It is never saved, never sent to the server, never shown to a coach or an employer, and never sent to the AI.
3. **"Near me" also checks speed.** If the phone says it is moving faster than 15 km/h, the "Are you parked?" question comes back.
4. **Street detail is off until the driver switches it on.** Those map pictures come from an outside map service (OpenStreetMap), which then sees the phone's internet address and the part of the map being looked at. Nothing about the driver or their health is sent.
5. **"Open in maps" hands over the stop, not the driver.** The phone's own maps app gets the stop's position so it can give directions.
6. **No new points rules.** A pit stop earns the same points as doing its parts one at a time. The lap only shows the points total as distance. Points are still only for taking part.
7. **Stops are shown as the map data lists them.** The app says where each stop came from, says what is "not known", and tells the driver to follow the signs on the road.
8. **The pit stop goes gently on a rough day.** If the driver's check-in says their body does not feel right, it offers slow breathing in place of stretches, with the "see your GP" card. This rule is in `health-content/` for clinical review.
9. **The national list of rest areas is on the map, with a licence question still open.** You OK'd adding it. The Australian Government publishes it as open data, but no licence is written on it, so nothing says how it may be re-used. I left it in and said so in the app's credits. Ask its publisher before launch: a draft email is in [LAUNCH-CHECKLIST.md](LAUNCH-CHECKLIST.md), item 25. One switch takes the list off the map.

### Where the map comes from

All of it is open data. All but one part may be re-used with credit. The one gap is the national list of rest areas, which has no licence written on it (choice 9). The credits are in the app, under Stops, "About this map".

| What | From |
|---|---|
| Coast, state borders, highways and towns | The Australian Government's Digital Atlas of Australia (Geoscience Australia, Geoscape) |
| Rest areas in New South Wales | Transport for NSW's own list |
| Rest areas in the other states and the Northern Territory | The national list ("National Formal Rest Areas", from the Australian Government's National Freight Data Hub). Added on 10 December 2026. |
| Other rest areas, service centres and fuel stops | OpenStreetMap, a map made by volunteers |

### Not done

- **Service centres from the national list.** The app takes service centres and roadhouses from OpenStreetMap, which knows their names and brands. The national list has 19 that OpenStreetMap does not, and those are not on the map.
- **Stops along a trip.** The app shows stops near a town or near the driver. It does not plan a route.
- **Photos or video for routines.** The moving pictures are simple drawings, not film of a real person.

The checks for the upgrade, and everything to settle before launch, are in [README.md](README.md) and [LAUNCH-CHECKLIST.md](LAUNCH-CHECKLIST.md).
