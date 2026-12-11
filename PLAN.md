# Truckie Health: the plan

**Status: plan approved. Phase 1 (the driver app) is built. So is the upgrade you asked for on top of it ([section 11](#11-the-upgrade-health-happens-at-stops)), the changes that came out of the evidence review ([section 12](#12-after-the-evidence-review-from-red-light-to-gp)), the new front door you asked for when you said it was still confusing ([section 13](#13-the-front-door-one-goal-and-a-first-two-minutes-that-says-so)), the step-by-step layout you asked for after that ([section 14](#14-step-by-step-one-list-one-count-one-button)), and the three lights and one change you asked for after trying it on your phone ([section 15](#15-three-lights-one-change)). All six are waiting for your review. Phases 2 and 3 are not started.** What was built, and what is still placeholder, is in [README.md](README.md).
Written 9 December 2026. Sections 11 to 14 added 10 December 2026. Section 15 added 11 December 2026.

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

Because your first use is a demo, the login screen will have a "Try the demo" button. It loads a made-up driver with a few weeks of history. Nothing leaves the phone, and it needs no login and no signal. Handy for showing people in a shed or a truck yard. (That button is now called "See a driver one month in", and section 13 added a second one.)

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

## 12. After the evidence review: from red light to GP

Written 10 December 2026. You asked me to add to the app, and tweak it, using the rapid evidence review done for this project (December 2026): what has been tried with truck drivers before, what worked, and where the gaps are.

Before using a figure from the review, I checked it against the paper's own published summary or an Australian government page. Where a paper says less than the review did, the app follows the paper. Eight of the sixteen papers were read in full. (Section 15 added one more paper, read in full, so it is nine of seventeen now.) For the other eight, only the summary was read. For one paper, the pooled 2024 review, the full paper says more than its own summary does, and the app follows the full paper.

**The idea.** Past programs mostly helped for a few months and then faded. The review found none that followed a worrying result through to a GP visit. So this round adds the "what next" after a red light, and builds the app for the long haul. As before, every new part has its own off switch in `app.settings.ts`.

### What the studies found, and what was added

| What was found | What was added or changed | Off switch |
|---|---|---|
| **Sleep apnoea is common in drivers, and mostly missed.** In one Australian study of 517 long-distance drivers, a home sleep test found about 4 in 10 were likely to have it. Fewer than 1 in 20 had been told. At one large United States trucking company, drivers who used their treatment had about the same rate of serious crashes as other drivers. | **Snore check.** Five yes-or-no questions in Body check. Any "yes" says "see your GP", and the screen explains what a sleep study and treatment involve. Only the result is saved, never the answers. Each work shift also has one new tip about snoring. | `snoreCheck` |
| **A health check only helps if the person gets to care afterwards.** In a United Kingdom trial, about 9 in 10 drivers in the program said feedback from their health checks pushed them to change something. The review found no truck driver program that followed a worrying result through to a GP visit. | **My GP list.** When a light says "see your GP", it goes on one short list, with the driver's latest numbers and questions they could ask. Three buttons: "I've booked a visit", "I've been", "Stop reminding me". One gentle reminder on Today. Nothing on it earns points. Nothing on it is sent to anyone. | `gpList` |
| **Programs work for a while, then fade.** In the United Kingdom trial, an extra 1,000 steps a day at 6 months was gone by 16 to 18 months. In a United States trial, drivers who took part a lot early on did best. | **Built for the long haul.** One "next up" card on Today: a first-week goal, a no-guilt welcome back, a monthly "service" for the body check numbers, and a yearly nudge for the two checks. New trophies count weeks, not days in a row, so a break does not wipe them out. | `longHaul` |
| **Drivers in the United Kingdom trial asked for more frequent contact.** The app's own human coach is not built yet (Phase 2). | **Free phone coaching.** A list of the free health coaching lines that state governments already pay for, with a button to ring each one. | `phoneCoaching` |
| **A bit more fruit, veg and movement, but the proof is thin.** A 2024 review pooled 19 studies. From before a program to after it, drivers ate a little more fruit and vegetables and were more active. Neither change showed up against drivers who did not get a program. Weight, blood pressure and sleep did not change. | Two new daily tasks about fruit and veg. Still no calorie counting and no food diary. | |
| **If logging is a hassle, drivers stop.** In a small Australian study, 4 in 10 drivers never started, and food logging dropped away to almost nothing. | No change needed. Check-ins are one tap and there is no food diary. The new parts keep to that: the snore check is five taps. | |
| **Short exercise sessions can fit a driver's day.** In a pilot study of 44 delivery drivers in Brisbane, one short, hard session three times a week improved fitness. It started with supervision. | **Brisk bursts walk.** A new 5-minute routine, at moderate effort only: "you can still talk". No hard, out-of-breath session is offered until a clinician decides what screening should come first. | |
| **A big meal in the middle of a night shift may not help.** Small Australian sleep laboratory studies, in healthy young adults who were not truck drivers. | The night-shift tips already said to keep it light. The studies are now listed as their sources. | |
| **Money rewards were not the main thing.** In a small Australian study, drivers found them less useful than the tracker and the app. | No change to points. Rewards stay small, and only for taking part. | |
| **Nobody has shown that an app like this works.** | **"Why it is built this way".** A page under Settings that sets out each finding and what the app does about it. It says plainly that this app is unproven. | `evidencePage` |

Two more changes came from the review rather than from a paper I could check:

- **Privacy up front.** The review says drivers hold back when they think an employer or a licensing authority might see their health information. So the welcome screen, the consent screen, Body check and the driver medical screen now each say, in one line, who can see what. Body check has a "Who can see my numbers?" button.
- **The AI coach has four new rules.** Be warm after a break, with no guilt and no catching up. Point snoring and tiredness to a GP, without saying what it is or what it could mean for a licence. Encourage a GP visit and never suggest putting one off. Make no privacy promise beyond what the Privacy screen says. **Nothing new is sent to the AI:** not the snore check result, and not the GP list.

While testing, I also found and fixed a fault from Phase 1: on the diabetes risk check, the result went blank after tapping "Save my result". A test now covers it.

### Choices I made for you. Tell me if any are wrong.

1. **The snore check is our own five questions, not a scored questionnaire.** The validated ones (such as STOP-Bang and the Epworth Sleepiness Scale) belong to other people and need permission. "No" to everything is never shown as an all-clear, because the Australian study found that what drivers said about themselves picked up sleep apnoea poorly.
2. **Only the result of the snore check is kept.** The answers are forgotten as soon as the result shows. The check earns 20 points once a year, the same whatever the result.
3. **The licence question is answered plainly and carefully.** The snore check says licensing authorities look at each driver case by case, that a conditional licence is one option while sleep apnoea is being treated, and that a long-term condition that may affect safe driving has to be reported. Those lines follow Victorian and New South Wales government pages. The national standard could not be opened, so the lines are flagged for a word-for-word check.
4. **The GP list follows the lights.** Something goes on when its light says "see your GP", and comes off when the light no longer does. Short sleep does not go on the list, because one bad week on the road is common. After "I've been", the same thing stays quiet for 90 days. After "Stop reminding me", 180 days. A newer and more serious reading always gets through.
5. **"See a doctor today" cannot be put off.** "See your GP" can be hidden for 14 days, and "see your GP soon" for 3. These numbers are my own choices. They are in `health-content/follow-up.ts` for review.
6. **Nothing about a GP visit earns points.** Seeing a GP is not a game, and points for it would reward a health result by the back door.
7. **One card at a time on Today.** The order is: GP reminder, welcome back, snore check, first-week goal, diabetes risk check, monthly service. There are still no phone notifications. (Section 13 changed this a little: the first snore check and diabetes risk check are now offered by the "Your starting checks" card, and the first-week goal sits in the pit stop card.)
8. **The app does not say who is eligible** for a Heart Health Check, a Medicare-funded sleep study or a coaching service. It suggests asking. The rules I found are in the review sheet for the clinician.
9. **The AI coach does not give the coaching lines' phone numbers,** in case it gets one wrong. It says a GP can point the driver to one. The numbers are on the Free phone coaching screen, and a test pins each one to the health-content folder.
10. **No "used my CPAP" habit.** Treatment is between the driver and their doctor. This is a question for the clinical reviewer.
11. **The evidence page is under Settings, where any driver can read it.** It never names the other programs' products.

### Not built, and why

- **Home sleep test kits, or booking a sleep study.** This is the biggest gap the review points to. It needs a clinical partner, and it would take the app past "general wellbeing only". The app stops at "ask your GP".
- **Sending anything to a GP or a sleep clinic.** The GP list stays on the driver's phone, for the driver to show if they want to.
- **Reminders by notification or text message.** Drivers in one trial asked for more contact, so this is now a question for you. It needs care with the road-safety rule.
- **Workplace features.** One trial found drivers with a supportive supervisor did better. That belongs with the fleet portal (Phase 3), inside the "groups of 10 or more" rule.
- **A human coach.** Phase 2.
- **Measuring whether the app works.** This is the honest gap. Planning a proper evaluation is on the launch checklist.

The checks for these parts, and everything to settle before launch, are in [README.md](README.md) and [LAUNCH-CHECKLIST.md](LAUNCH-CHECKLIST.md), Part 11.

## 13. The front door: one goal, and a first two minutes that says so

Written 10 December 2026. You said: "I still find it confusing." You asked me to open the app the way a truck driver would for the first time, walk through it, say what the goal of the app is, and make it an unbeatable tool for metabolic and sleep health.

This round added almost nothing new. It put what was already there in order, behind one goal. As before, every new part has its own off switch in `app.settings.ts`.

**Since then:** [section 14](#14-step-by-step-one-list-one-count-one-button) changed how Today is laid out, and [section 15](#15-three-lights-one-change) changed it again: the two lights are now three, and the welcome line and the first-program step are different. This section is kept as it was written.

### What a first-time driver met

I opened the published app on a phone-sized screen with nothing saved, and wrote down what was on each screen.

- **The welcome screen made no promise.** It had a slogan, three privacy lines and one button: "Try the demo". It did not say what the app would do for the driver, or what would happen next.
- **There was no first-time path.** "Try the demo" dropped the visitor into the made-up driver's account, a month in. Nobody could try the app as themselves.
- **Today had 12 blocks, 25 things to tap and 17 numbers.** A flame with "17" and a star with "2,785" had no words beside them. The check-in showed twice, and so did the tasks. Below them sat a lap of Australia, a tip, meal times, habits and the driver medical.
- **Four to-do lists overlapped** (the check-in, the tasks, the habits and the routines), with five ways of keeping score (points, a streak, levels, trophies and the lap).
- **The parts most likely to change a driver's health were the hardest to find.** The snore check sat behind one small card. Waist, blood pressure and the diabetes risk check were on a second tab, as five lights and six numbers with no "do this next".
- **Nowhere did the app say what it was for,** or show the driver whether it was working.

### The goal

**One job: help a driver sleep better, and look after their waist, blood pressure and diabetes risk. One small change at a time, around their shifts. And get them to a GP when a light says so.**

Those are the two things the evidence review points to for drivers: sleep (too little of it, and sleep apnoea that nobody has picked up), and what doctors call metabolic health. The app calls the second one "Waist and heart", because a tired driver should not have to learn a new word. Every part of the app now has to serve one of the two, or step back.

The welcome screen says it in a line: "Helps you sleep better and look after your waist, blood pressure and diabetes risk." The new slogan is "Sleep better. Feel better. Stay on the road." Both are yours to change.

### What changed

| Part | What it is now | Off switch |
|---|---|---|
| **The welcome screen** | One line on what the app is for. Three steps on how it works. Three lines on who can see what. Two buttons: "Start my 2-minute check" and "See a driver one month in". The buttons stay at the bottom of the screen on any phone. The words above them scroll. | `demoFreshStart` (the first button, while the app is a demo) |
| **A 2-minute first check** | After the consent screen and the usual week, the driver taps how long their last sleep was, then answers the five snore check questions. "Where you stand" then shows a sleep light, the snore check result, and the three checks still to do. Last, the app suggests one program and says why. Six steps. Every health question can be skipped. | `startingCheck` |
| **Five starting checks** | Sleep hours, the snore check, the diabetes risk check, waist and blood pressure. The first two are in the 2-minute check. The other three need a tape measure, a blood pressure machine or three quiet minutes, so a card on Today offers them one at a time. | `startingCheck` |
| **Two lights on Today** | "Sleep" (sleep hours and the snore check) and "Waist and heart" (waist, blood pressure, weight and the diabetes risk check). Each shows the worst light in its group, in words: "Good", "Keep an eye on it" or "Act on this". It also says how many are not checked yet. A tap opens Body check. | `whereYouStand` |
| **One pit stop a day** | The check-in now lives inside the pit stop, one tap from Today, so it is no longer on the screen twice. After the Sleep question, one more tap logs the hours slept. That keeps the sleep light up to date with no typing. | `pitStop` (from section 11) |
| **"Tired right now?"** | One row on Today. It says to stop and rest, and that a short nap and a walk help. It leads to the nearest place to stop and to the snore check. | `tiredNow` |
| **Body check, in the same two groups** | Each group has its light and a program that suits it. A number with nothing logged yet is one short row. On a small phone, or with bigger text, the row of lights at the top breaks into the same two groups. Once waist, blood pressure or weight has readings on more than one day, it shows where it started. | `whereYouStand` |
| **More, in three short groups** | "Day to day", "Checks and care" and "You and this app". | |
| **One new program** | "Sleep first": 21 days of small sleep tasks. It is placeholder content, like the other programs. | |

**What moved off Today.** Nothing was removed from the app.

| Was on Today | Where it is now |
|---|---|
| The flame and the star with bare numbers | One row at the bottom of Today, in words: "Your progress. 17 days in a row. 2,785 points." |
| The quick check-in | Inside the pit stop. |
| The lap of Australia card | The pit stop's end screen, with a line saying how it works, and Progress. |
| The tip for today | The pit stop's end screen. After the last stop of the day it is a sleep tip. |
| Meal times for the shift | The top of the Food guide. |
| Habits | More. |
| The first-week goal | Inside the pit stop card. |

**The honest count.** For the made-up driver, Today went from 25 things to tap to 18, and from 197 words to 168. It is still about three screens long, because three tasks in big type take room. What changed more is the order. Today now reads top to bottom as "where you stand", then "what to do today", and every number has words beside it.

### Choices I made for you. Tell me if any are wrong.

1. **Two lights, not one score.** A single "health score" would look like a medical verdict, and it would hide which number needs attention. Each group shows its worst light. A group with nothing checked shows no light.
2. **The five starting checks, and their order.** The two that need no equipment come first. Weight is left out of the five, because waist says more and scales are harder to find on the road. Weight still counts toward the "Waist and heart" light once it is logged.
3. **Sleep is logged in whole hours with one tap,** from "3 or less" to "10 or more". The app asks once in the first check, then once a day after the Sleep question in the check-in. It never asks for typing.
4. **The first sleep light comes from one sleep, and says so.** After that it follows the average over a week, as before. For one short sleep, "Where you stand" shows the red light but not the "See your GP" card. Under 5 hours, it shows "Sleepy? Stop and rest". The Sleep screen in Body check shows the full advice, as before.
5. **Nothing from the first check is saved until the driver taps "Save and carry on".** "Don't save" keeps none of it. The snore check still keeps only its result, never the answers.
6. **How the first program is picked.** A night roster gets "Night shift reset". A red sleep light gets "Sleep first". Everyone else gets "Kickstart". The driver can pick any other program on the same screen.
7. **A visitor to the demo can now type in their own answers.** Before, the public link only showed the made-up driver. "Start my 2-minute check" lets anyone try the app as themselves. What they enter stays on their own phone and is never sent anywhere, and every screen says "Demo. Saved on this phone only." **Please decide if you are comfortable with this while the health wording is still waiting for a clinician.** If not, set `demoFreshStart` to `false` and the public link goes back to the made-up driver only.
8. **The check-in is one tap away from Today, not on it.** Your brief put the check-in on the Today screen. I moved it inside the pit stop so that Today has one main button. If you want it back on Today as well, say so.
9. **Only one card asks for a check at a time.** While "Your starting checks" is offering a check, the yearly checks and the monthly service wait. A check the driver puts off there is not asked for by another card. A "See your GP" reminder always comes first and never waits.
10. **A check opened from Today comes back to Today,** where the next one is offered.
11. **The app says "program" everywhere.** Before, some screens said "plan".
12. **Points are unchanged.** Logging sleep earns the usual 10 points, once a week, so tapping every day cannot farm points. The snore check still earns 20, once a year. Nothing is earned for what a number is.
13. **Nothing new is sent to the AI coach.** The snore check result, the two lights, the starting checks and the GP list are not sent. If a driver has switched on "body check numbers", their average sleep was already one of those numbers, and a one-tap sleep log now feeds that average.

### Not done, and why

- **Reminders by notification.** The app still only speaks when the driver opens it. This is the biggest thing left for keeping drivers coming back. It is a question for you, because of the road-safety rule.
- **Waist, blood pressure and the diabetes risk check inside the first two minutes.** They need a tape measure, a machine or more time. Asking for them at the door would lose drivers before they start.
- **The consent screen for the AI coach.** It is still about 160 words. It has to say exactly what is sent and where, so I left it alone.
- **Real accounts.** A driver's own account still waits on the secure Australian database (see [docs/SETUP.md](docs/SETUP.md)). Until then, the fresh start keeps everything on the phone.
- **Proof that it works.** Nobody has shown that an app like this improves sleep or waistlines. That is still the honest gap, and it is on the launch checklist.

The checks for these parts, and everything to settle before launch, are in [README.md](README.md) and [LAUNCH-CHECKLIST.md](LAUNCH-CHECKLIST.md), Part 12.

## 14. Step by step: one list, one count, one button

Written 10 December 2026. You said: "its still confusing. make it step by step." You asked what would make it unbeatable and very useful, and to imagine being a truck driver.

This round added no feature and no health advice. It changed the order things are shown in, so a driver is never left to work out what to do next. No health number, light or safety card changed. As before, the parts have their own off switches in `app.settings.ts`.

**Since then:** [section 15](#15-three-lights-one-change) moved the numbered list off Today to a screen of its own, "More for today", and built Today around three lights and one change. The list itself, the check-in, the stretch and the GP list's four steps are as described here. This section is kept as it was written, apart from one count that is kept up to date.

### What a first-time driver met

I opened the published app on a phone-sized screen as a new driver who slept five hours and answered "Yes" to snoring. After the 2-minute check, the Today screen looked like this:

- **Five blocks, each asking for something different.** A "See your GP" card, two lights, "Your starting checks", the pit stop with a first-week goal inside it, and "Today's three".
- **Three main buttons on one screen:** "Open my GP list", "Start" (for the diabetes risk check) and "Start pit stop". Nothing said which came first.
- **Four counts:** "2 of 5 done", "0 of 5", "1 of 5 days done" and "0 of 3 done". Each counted something different.
- **A word to learn.** "Pit stop" meant a check-in, a stretch and the day's tasks bundled together. A driver had to tap it to find that out.
- **The GP list was a page to read, not a job to do.** It showed a list, some numbers and some questions, with nothing saying what to do first.

The app had one goal by then. But its first screen still handed the driver a pile, and left the sorting to them.

### The rule

**Today is one numbered list. The app opens the next step for you. Everything else waits its turn.**

So Today has one list, one count, and never more than one main button. Tests check the one-button rule for a brand-new driver, for the made-up driver, with the first two steps done, and with a GP reminder on show.

### What changed

| Part | What it is now | Off switch |
|---|---|---|
| **Today** | One list called "Today's steps", with one count ("2 of 5 done"). Step 1 is "Check in": five quick questions, about a minute. Step 2 is "Stretch": one short routine, about five minutes. Steps 3, 4 and 5 are the day's three small things, in the order of a shift, each ticked with one tap. The next step is opened up, and it holds the only main button on the screen. On the first day a line says "Welcome aboard. Start with step 1." | `pitStop` (when off, the check-in is answered on Today itself and there is no stretch step, so the day has four steps) |
| **The check-in and the stretch** | They carry the same numbers as Today: "Step 1 of 5" and "Step 2 of 5" at the top. The check-in asks one question at a time, and shows no button until all five are answered. Then it offers "Next: stretch". The stretch asks "Where are you at?" with one tap, so the routine fits. "Not now" there goes straight back to Today. The finish screen says "Nice work", how many of the day's steps are done, and what comes next. | `pitStop` |
| **"One more thing"** | Under the steps, Today offers at most one other thing: a "See your GP" reminder, or the next check. "Not now" puts that one thing away for 14 days, and the next takes its place. (A "See your GP soon" reminder comes back after 3 days, as it did before.) The order is choice 4 below. | `gpList` (the GP reminder), `startingCheck` (the starting checks), `snoreCheck` (the snore check), `longHaul` (the yearly checks and the monthly service) |
| **"See a doctor today"** | The one exception. It sits above the steps and has no "Not now". | `gpList` |
| **"Where you stand"** | One quiet row near the bottom of Today, with a light for "Sleep" and one for "Waist and heart". It asks for nothing. A tap opens Body check. | `whereYouStand` |
| **The GP list** | When something is on the list, the screen lays the visit out as four numbered steps: 1 "Book a visit", 2 "Take your numbers", 3 "Questions you could ask", 4 "Tell the app when you have been". The main button is on the next step: "I've booked a visit" first, then "I've been". | `gpList` |
| **The welcome screen** | "How it works" now names the same three things the app then does: "A 2-minute check", "A few small steps each day" and "One check at a time". | |
| **A question for people who tried an earlier demo** | The demo keeps what a visitor did on their own phone. So someone who tried an earlier version would open this one half-way through. They are asked once: "This demo has changed. It now takes you one step at a time. Want to see it from the start, as a new driver?" | `demoFreshStart` |

**What moved.** Nothing was removed from the app.

| Was on Today | Where it is now |
|---|---|
| The two lights, "Sleep" and "Waist and heart", as two tiles at the top | One quiet row near the bottom of Today. Also on Body check, and on "Where you stand" at the end of the 2-minute check. |
| "Your starting checks", with its own count | "One more thing", as "Your next check". One check at a time, with no second count. |
| The pit stop card, with its two small tiles | Steps 1 and 2 of the list. |
| The first-week goal | The finish screen after a stretch. |
| The words "pit stop" | Gone from everything a driver sees. The name lives on in the `pitStop` switch and in section 16 of the review sheet. |

**The honest count.** I measured the Today screen the same way on the published app and on this one, at phone size, for three drivers.

| Driver | Before | Now |
|---|---|---|
| New driver, 5 hours of sleep, "Yes" to snoring | 195 words, 19 things to tap, 3.1 screens long, 3 main buttons | 151 words, 17 things to tap, 2.5 screens long, 1 main button |
| New driver, 7 hours of sleep, "No" to every snore question | 177 words, 17 things to tap, 2.9 screens long, 2 main buttons | 152 words, 17 things to tap, 2.5 screens long, 1 main button |
| The made-up driver, a month in | 168 words, 18 things to tap, 2.8 screens long, 2 main buttons | 164 words, 18 things to tap, 2.7 screens long, 1 main button |

For a new driver that is a seventh to a quarter fewer words. For the made-up driver the count is about the same, because a check, his driver medical countdown and his two lights are all on show. So the gain is in the order more than the amount: every one of them has one list, one count, and one main button where there were two or three. Today is still more than two screens long, because five steps in big type take room. What a driver needs first, step 1 and its button, is at the top without scrolling.

### Choices I made for you. Tell me if any are wrong.

1. **One list, one count, and never more than one main button on Today.** Everything else on the screen is a plain row or a plain button. If you would rather see more at once, this is the choice to push back on.
2. **The check-in opens on its own screen, one question at a time.** Your brief put the one-tap check-in on the Today screen. It is now step 1 at the top of Today, and one tap opens it. This keeps Today short, and one big question to a screen is easier for a tired driver than five on one page. To have it answered on Today itself, set `pitStop` to `false`. That also takes the stretch step away.
3. **The three small things are shown in the order of a shift:** start of shift, at a stop, any time, after your shift. They can be ticked at any time. They do not wait for steps 1 and 2.
4. **One other thing at a time, in this order:** a "See your GP" reminder, then one check at a time. The checks go: the starting checks in their order, the yearly snore check, the yearly diabetes risk check, then the monthly service one number at a time. While one card is on show, the ones behind it wait.
5. **The driver medical countdown keeps a row of its own.** Once the medical is 60 days away or less, one row near the bottom of Today shows the days left, as it did before. It is a countdown, not a job in the queue. So it is always on show, no other reminder hides it, and it cannot be put off.
6. **A "See your GP" reminder sits under the day's steps. "See a doctor today" sits above them and cannot be put off.** Before this round, both sat at the top of Today. I moved the first one down so the screen has one clear place to start. It is still the first thing offered after the steps, in an amber box. But on a phone it is now below the first screenful, so a driver has to scroll to see it. The safety card that shows with the reading itself, the lights on Body check and the GP list have not moved. **This is a health-safety choice, so please look at it.** Putting the reminder back above the steps is a small change.
7. **"Not now" is remembered for each check on its own, for 14 days.** It puts one check away, and the next thing in the order takes the spot. A check that was put off can still be done at any time from Body check.
8. **The two lights are one quiet row under the steps, and the first-week goal is off Today.** The lights used to be two tiles at the top of Today. Now one row near the bottom shows a light for "Sleep" and one for "Waist and heart", and a tap opens Body check. The row is there because not every red light has a reminder. By an earlier choice a red sleep light does not go on the GP list (question 43 on the review sheet). And a GP reminder goes quiet after "Not now", "I've been" or "Stop reminding me", even if the light is still red. The row keeps both lights in sight whatever is put off. It is below the first screenful, so a driver has to scroll to see it. The first-week goal shows on the finish screen after a stretch.
9. **The name "pit stop" is gone, and the parts of a routine are called "moves".** So the day counts "Step 2 of 5" and the routine inside it counts "Move 3 of 6", and the two are not mixed up. Drivers see "Check in" and "Stretch".
10. **The GP list is four steps, and the main button moves to the next one.** The step names are new wording. They add no advice. They are in `health-content/follow-up.ts`, marked for clinical review.
11. **People who tried an earlier demo are asked once whether to start again.** "Start from the beginning" wipes the demo from their phone. "Keep going" changes nothing. Only the demo asks. A driver with an account never sees it.

### What would make it unbeatable

You asked this directly, so here is my honest answer. More screens will not do it. The app now tells a driver what to do next. What would make it hard to beat is everything around the app: a nudge at the right time, a real person, a way from a worrying result to a real test, and proof that it works. Most of that needs you.

**Built now.** These are the things a driver would notice.

- **It always says what to do next.** One step, one button, about a minute.
- **It fits the shift.** Day, night or long-haul changes the tasks, the tips and the meal times.
- **It works with no signal and needs no typing.** Big buttons, dark screen, nothing to read while moving.
- **It finds the two things that matter most and follows through.** The snore check, the diabetes risk check, waist and blood pressure are offered one at a time. A worrying result goes on a GP list with the driver's numbers and questions to ask, as four steps.
- **It is private from the boss, and says so on the first screen.**
- **It knows the road.** A real map with about 8,200 real rest areas, service centres and fuel stops, and a "Near me" button.

**Needs you.** In the order I think would make the most difference.

1. **A nudge at the right time.** The app only speaks when a driver opens it. I think one reminder a day, at a time the driver picks, would do more to keep drivers coming back than any new screen. This is your call because of the road-safety rule: a phone that lights up in a moving cab is a risk. A careful version would be one reminder a day at most, at a time the driver sets for when they are parked, with nothing to read beyond "Your check-in is ready". On Android, a web app can only send a reminder through a server, so this also waits on the secure database.
2. **A real person.** Drivers in the United Kingdom trial asked for more frequent contact (section 12). An AI coach cannot be that. Phase 2 builds the coach console. Finding the coaches, and deciding who pays them, is yours.
3. **A way from "see your GP" to a sleep study.** The snore check finds the risk and the GP list gets a driver to a GP. The next gap is the wait and cost of a sleep study, and the fear of what a result means for a licence. A sleep clinic or telehealth partner, with a known price and plain words about the licence, would close it. That needs a clinical partner, and wording a clinician and a lawyer have checked.
4. **Real food, checked.** The roadhouse food guide is placeholder data marked "needs checking". A dietitian checking real menus at, say, the 50 busiest stops would make it something a driver could trust at the counter.
5. **The clinical review.** 26 sections and 83 questions are waiting on the review sheet. No real driver should use the app before then.
6. **A try-out with real drivers.** Five drivers for a week, to see where they get stuck. Then a longer one that measures what matters: do they still open it after a month, did they do the snore check, did anyone with a red light see a GP.
7. **Real accounts.** They wait on the secure Australian database ([docs/SETUP.md](docs/SETUP.md)). Until then everything stays on one phone, and a lost phone loses it.
8. **Fleets and rewards.** Phase 3. An employer who pays for the app and rewards taking part, and who only ever sees totals for groups of ten or more, is the most likely way drivers would hear about it.

Wearables, voice mode, health check stations and app store versions are still on the "later" list (section 9).

### Not done, and why

- **Reminders.** See above. Not built, because it is your decision.
- **Nothing was cut.** Habits, trophies, the lap of Australia and the rest are still there, one or two taps from Today. If watching drivers shows that some of them are noise, taking them out is quick. I did not want to guess.
- **No driver has tried it.** I walked through it as a first-time driver and counted what was on each screen. That is not the same as a tired driver at a roadhouse at 2 am. Whether it is clear to them is still unknown.
- **The first two minutes are unchanged.** The 2-minute check, "Where you stand" and the program choice are as section 13 left them. Its health questions were already one to a screen.
- **Proof that it works.** Still the honest gap, as in section 13.

The checks for these parts, and everything to settle before launch, are in [README.md](README.md) and [LAUNCH-CHECKLIST.md](LAUNCH-CHECKLIST.md), Part 13.

## 15. Three lights, one change

Written 11 December 2026. You tried the step-by-step app on your phone and said: "I dont think truckies will spend time on it." Then you said the whole point is to improve the risk of diabetes and high blood pressure, and sleep. I sent you a sketch of a Today screen built around those three, and you said: "can you 100x it". I took that as the go-ahead to build it.

This round changed what the app asks of a driver: less each day, and all of it pointed at the three risks. No light changed its cut-offs, and no safety card changed. All of it sits behind one switch in `app.settings.ts`, `threeRisks`. Setting it to `false` puts the step-by-step layout of section 14 back.

### What the app was asking for

I looked at what the step-by-step Today asked of a driver, every day.

- **Five steps a day.** A check-in of five questions, a five-minute stretch and three small things to tick. That is about six minutes and more than a dozen taps, every day, before any health check.
- **Nothing on the first screen said sleep, diabetes or blood pressure.** The lights were one quiet row near the bottom of Today, named "Sleep" and "Waist and heart".
- **The daily steps were not tied to the three risks.** A driver could finish all five steps every day for a month and never check their blood pressure.
- **The checks that matter queued behind everything else,** as "one more thing" under the day's steps.

Two reviews of the research point the same way. I found both through PubMed.

- A 2026 review of 6 studies of health apps for truck drivers found that drivers kept tools that were quick and fitted their driving day. They dropped tools that needed a lot of input. Its authors recommend tasks of 10 to 20 seconds. The studies were small and short, and none was Australian. (Tadina and others, Healthcare 2026: <https://doi.org/10.3390/healthcare14030340>)
- A 2024 review of 19 studies found that health programs for truck drivers did not shift blood pressure, weight or sleep. (Virgara and others, BMC Public Health 2024: <https://doi.org/10.1186/s12889-024-19929-1>) So habits alone are not enough to lean on. Knowing your numbers, and getting to a GP when a light says so, matter at least as much.

### The rule

**Three checks, done once. Three lights. One small change, one tap a day.** Everything else is one tap away, and nothing nags.

### What changed

| Part | What it is now | Off switch |
|---|---|---|
| **The welcome screen** | One line: "Know where you stand on sleep, diabetes risk and blood pressure. Then change one small thing at a time." Three steps: "Three quick checks", "Three lights", "One small change a week". The main button reads "Start the 2-minute sleep check". | `threeRisks` |
| **The first two minutes** | The consent screen, the usual week, one tap for the last sleep, the five snore check questions, then "Where you stand". Then Today. The step that asked the driver to pick a program is gone: the app starts one quietly, by the same rules as before. | `threeRisks` (the program step), `startingCheck` (the sleep check) |
| **Today: three lights** | One box at the top, the same shape every day: "Sleep", "Diabetes risk" and "Blood pressure". Each row says "Not checked yet" or the light's words: "Good", "Keep an eye on it" or "Act on this". Until all three are checked the box is headed "Your three checks" and counts them ("1 of 3 done"). A tap on a light opens its check, or Body check once the check is done. | `threeRisks` |
| **Today: the next check** | One card under the lights, with the only main button on the screen: "Your next check. About 3 minutes. Diabetes risk. A few quick questions about you." "Not now" puts that check off for 14 days. Its light stays on the screen as "Not checked yet". | `startingCheck` |
| **Today: your one change this week** | Once the checks are done, the app suggests one small habit for the light that needs it most, and says why in one line. After that the card has one button, "Did it today", and a strip showing the week day by day. After seven days it asks: keep going, or try a different one? | `threeRisks` |
| **Today: a GP reminder** | "See a doctor today" sits above everything and cannot be put off. Any other GP reminder sits straight under the lights, on the first screenful. | `gpList` |
| **Today: a check that is due again** | The yearly checks and the monthly service come back one at a time. Each waits as one quiet row until the day's change is ticked. | `longHaul` |
| **"More for today"** | One row near the bottom of Today. It opens the day's numbered list on a screen of its own: check in, stretch and the three small things, with the one count, exactly as section 14 built it. | `threeRisks` (off puts the list back on Today) |
| **Body check** | Three groups, to match: "Sleep", "Diabetes risk" (the risk check, waist and weight) and "Blood pressure". | `whereYouStand` |
| **More** | "Your one change" takes the place of "Habits". The screen shows the change on the go and its week, then every habit on offer, grouped by light. While a change is running, the screen opens with that one picked and the big button switched off, with the line "Tap a different one to swap.", so one stray tap cannot swap a change and start its week again. | `threeRisks` |
| **"Why it is built this way"** | One finding added: "Drivers keep apps that are quick and fit the shift." | `evidencePage` |
| **The demo** | The made-up driver has all three lights checked and one change on the go. People who tried an earlier demo are asked once: "This demo has changed. It is now built around three lights: sleep, diabetes risk and blood pressure. Want to see it from the start, as a new driver?" | `demoFreshStart` |

**What moved.** Nothing was removed from the app.

| Was | Where it is now |
|---|---|
| "Today's steps" on Today | Behind "More for today", one tap from Today. The row shows the count. |
| The two lights, as one quiet row near the bottom of Today | Three lights, in one box at the top of Today. |
| A "See your GP" reminder under the day's steps, below the first screenful | Straight under the lights, on the first screenful. |
| Habits under More, up to five at a time | "Your one change", one at a time. On Today and under More. |
| Picking a program at the end of set-up | The app starts one. Programs is still under More, and any program can be swapped in there. |
| Waist as one of the first checks | The diabetes risk check asks for a waist size range. A measured waist is asked for with the monthly service. |
| "Welcome aboard. Start with step 1." | Gone. The next check sits under the lights with its button, so the screen says where to start. |

**The honest count.** I measured the Today screen the same way on the published app and on this one, at phone size, for the same three drivers as in section 14. Both were measured on 11 December 2026.

| Driver | Before (step by step) | Now |
|---|---|---|
| New driver, 5 hours of sleep, "Yes" to snoring | 151 words, 17 things to tap, 2.5 screens long, 1 main button | 120 words, 16 things to tap, 1.9 screens long, 1 main button |
| New driver, 7 hours of sleep, "No" to every snore question | 152 words, 17 things to tap, 2.5 screens long, 1 main button | 112 words, 15 things to tap, 1.8 screens long, 1 main button |
| The made-up driver, a month in | 168 words, 18 things to tap, 2.7 screens long, 1 main button | 140 words, 15 things to tap, 1.8 screens long, 1 main button |

That is a fifth to a quarter fewer words for a new driver, and a sixth fewer for the made-up driver. Today is now two screens long or less, where it was two and a half or more. The main button is on the first screen in all three, as it was before. That is on a phone the size of a Pixel 7, with the text size the app starts with. With the biggest text, or on a smaller phone, the button can take a short scroll to reach.

The bigger change does not show in that table. It is what a day asks for. Before: five steps, about six minutes. Now: three checks, done once, which the app says take about six minutes in all. After that, one tap a day. The check-in, the stretch and the three small things are still there for a driver who wants them.

### Choices I made for you. Tell me if any are wrong.

1. **The daily ask is one tap, and the day's numbered list is off Today.** Your brief put three small tasks and a one-tap check-in on the Today screen. Both are now one tap away, behind "More for today". This is the biggest step away from what you first asked for. I made it because you said drivers would not spend the time. To put the list back on Today, set `threeRisks` to `false`.
2. **The three lights are named for the three risks: "Sleep", "Diabetes risk" and "Blood pressure".** "Waist and heart" is gone. Waist and weight sit under "Diabetes risk", so a red waist turns that light red even when the risk check itself came out low. On Body check each number keeps its own light under the group's, so a driver can see which number it comes from.
3. **Three first checks, in this order: sleep, diabetes risk, blood pressure.** The ones that need no equipment come first. The sleep check is one tap for hours slept and the five snore check questions. Waist is no longer one of the first checks, because it needs a tape measure and the risk check already asks for a waist size range.
4. **The minutes on the screen are my own estimates.** "About 2 minutes" for the sleep check, "about 3" for the diabetes risk check, "about 1" for a blood pressure reading, and "about 6 minutes in total" on the welcome screen. Nobody has timed them with a driver.
5. **One main button on Today, and what it is for.** It goes to the first of these that applies: "See a doctor today" or "See your GP soon"; the next first check; any other GP reminder; the one change; then a check that is due again. Everything else stays on the screen as a quiet row. Nothing is hidden.
6. **Where a GP reminder sits. This is a health-safety choice, so please look at it.** "See a doctor today" sits above everything and cannot be put off. Every other GP reminder sits straight under the lights, on the first screenful, which is higher than section 14 had it. But while a first check is still to do, a routine "See your GP" reminder is one amber row there, and the check holds the main button. I chose this because a new driver often gets "See your GP" from the snore check in their first two minutes, and I did not want that to stop them finishing the other two checks. "See your GP soon" never waits. Swapping the order is a small change.
7. **One change at a time, a week at a time.** Starting a new change switches the old one off. After seven days the card asks "keep going, or try a different one?", and shows how many days were ticked. It never calls a week a failure. Seven days is my own number.
8. **Which habit goes with which light.** Three habits are offered for each light, and the first is the one the app suggests. Sleep: no caffeine 6 hours before sleep. Diabetes risk: no sugary drinks today. Blood pressure: no salt added to my food today. The app suggests a change for a red light first, then an amber one. The driver can pick any habit, for any light. The full list is in [LAUNCH-CHECKLIST.md](LAUNCH-CHECKLIST.md), item 51.
9. **Two new habits: "No salt added to my food today" and "No alcohol today".** Both are for the blood pressure light. The alcohol one comes with a line of care that is my own, not from a source: "Drink heavily most days? Talk to your GP before you cut right back." The app gives no number of drinks and no grams of salt.
10. **No promise is made.** The line under each habit says "can" or "helps", and none says a habit will change a light. The 2024 review found that programs did not shift blood pressure, weight or sleep, so a promise would not be honest. A test checks every line for promise words.
11. **The first program starts without being asked for.** The rules are the ones from section 13: "Night shift reset" for a night roster, "Sleep first" for a red sleep light, "Kickstart" for everyone else. It decides which three small things show under "More for today".
12. **Points and the streak are unchanged.** A tick earns the 5 points a habit always did, once a day, whatever any light says. "Days in a row" still counts days with a check-in. So a driver who only ever ticks their change earns points but builds no streak. Changing that means changing the points rules on the phone and in the database, so I left it for you.
13. **Nothing new is kept, and nothing new is sent to the AI coach.** The one change is a habit and its ticks, which the app already kept, so the consent wording did not change. The three lights are not sent to the AI. A driver who has switched on "activity" for the AI coach was already sending a count of habits ticked.

### Not done, and why

- **Reminders.** Still not built, because it is your decision under the road-safety rule. It matters more now. The whole day is one tap, and nothing tells a driver it is waiting.
- **No driver has tried it.** I measured the screen and tapped through it at phone size. That is not a tired driver at a roadhouse at 2 am.
- **The three checks have not been timed.** See choice 4.
- **Nothing was cut.** The check-in, the stretch, the tasks, the programs, the lap of Australia and the trophies are all still there, one or two taps from Today. If a try-out shows drivers never open them, taking them out is quick. I did not want to guess.
- **A ticked change does not keep the streak going.** See choice 12.
- **The first screen names two conditions.** That is what you asked for, and it is closer to the TGA's medical device line than "waist and heart" was. A regulatory adviser has not seen it. It is in [LAUNCH-CHECKLIST.md](LAUNCH-CHECKLIST.md), items 3 and 48.
- **Proof that it works.** Still the honest gap. No study has tested three lights and one change a week. The 2026 review behind "keep it quick" is six small studies from overseas.

The list of what would make the most difference next is still the one in [section 14](#what-would-make-it-unbeatable). For this layout I would put three things first: a week's try-out with five drivers, your decision on reminders, and a clinician's answers to questions 66 to 83 on the review sheet.

The checks for these parts, and everything to settle before launch, are in [README.md](README.md) and [LAUNCH-CHECKLIST.md](LAUNCH-CHECKLIST.md), Part 14.
