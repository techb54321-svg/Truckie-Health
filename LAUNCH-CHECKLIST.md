# Launch checklist and open questions

Everything to settle before real drivers use Truckie Health, and the questions that are still open.

Written on 9 December 2026, at the end of Phase 1 (the driver app). Updated on 10 December 2026 for the upgrade: the Stops map, the pit stop, the lap of Australia and the moving pictures. The new items are in [Part 10](#part-10-the-upgrade-map-pit-stop-lap-and-pictures). Updated again on 10 December 2026 after the evidence review: the snore check, the GP list, the "next up" card, free phone coaching and the "Why it is built this way" page. Those items are in [Part 11](#part-11-after-the-evidence-review). Updated a third time on 10 December 2026 for the new front door: the 2-minute first check, the two lights and the starting checks. Those items are in [Part 12](#part-12-the-front-door). Updated a fourth time on 10 December 2026 for the step-by-step layout: Today as one numbered list, one other thing at a time, and the GP list as four steps. Those items are in [Part 13](#part-13-step-by-step). Updated on 11 December 2026 for the three lights: Today built around sleep, diabetes risk and blood pressure, three checks done once, and one small change a week. Those items are in [Part 14](#part-14-three-lights-one-change).

## Read this first

- **The app is a demo.** It is built to be shown to people with made-up data. It is not ready for real health information.
- **This is not legal advice.** The legal points below came from search summaries or from memory, because the regulators' websites could not be opened from the build machine. Each one needs a lawyer or the regulator itself.
- **No health content has been clinically reviewed.** On 11 December 2026, 0 of 26 sections were signed off. The top of the [review sheet](health-content/REVIEW.md) always shows the current count.
- Every source was looked at on 9, 10 or 11 December 2026. Web pages change, so check again before launch.
- Most items say what we found, what the app does now, and what you need to do.

## The short list

**Before you share the demo with anyone outside the team:**

1. Have the department's written permission for the diabetes risk (AUSDRISK) questions, or switch them off. It is one setting. ([item 1](#1-ausdrisk-written-permission))
2. Decide whether the food guide and the Stops map may name real businesses in a public demo. ([item 7](#7-business-names-in-the-food-guide-and-on-the-map))
3. If the AI coach is switched on, read a good sample of real answers first. ([item 14](#14-ai-coach))
4. Read the credits and licences for the map. ([item 25](#25-the-map-credits-and-licences))
5. Decide whether the snore check goes in front of people before a clinician and a regulatory adviser have seen it. It is one setting. ([item 30](#30-the-snore-check-is-it-still-general-wellbeing))
6. Decide whether a visitor to the public demo may put in their own answers before a clinician has seen the wording. It is one setting. ([item 38](#38-the-public-demo-now-takes-a-visitors-own-answers))

**Before any real driver uses it:**

7. Check the AUSDRISK questions word for word against the official form. ([item 2](#2-ausdrisk-check-every-word-against-the-official-form))
8. Get advice on whether the app is a "medical device". ([item 3](#3-is-the-app-a-medical-device-tga-rules))
9. Get a privacy lawyer to check the app against Australian privacy law. ([item 4](#4-privacy-law))
10. Have a clinician review all 26 sections and answer the 83 questions. ([item 5](#5-clinical-review-of-every-section))
11. Replace or review the placeholder content. ([item 6](#6-placeholder-content))
12. Check every phone number again. ([item 8](#8-phone-numbers-and-opening-hours))
13. Finish the security and set-up jobs in [Part 2](#part-2-security-and-set-up-jobs).
14. Finish the map jobs in [Part 10](#part-10-the-upgrade-map-pit-stop-lap-and-pictures): choose a map service for street detail, have the stops checked, and have the location wording checked.
15. Finish the jobs in [Part 11](#part-11-after-the-evidence-review): have the licence wording checked, have a lawyer check the privacy promises, check the coaching lines, and plan how to measure whether the app works.
16. Finish the jobs in [Part 12](#part-12-the-front-door): have the lights and the first check reviewed, and watch a few drivers open the app for the first time.
17. Finish the jobs in [Part 13](#part-13-step-by-step): watch a few drivers use the day's numbered steps, and decide about reminders.
18. Finish the jobs in [Part 14](#part-14-three-lights-one-change): show the new first screen to the regulatory adviser, have the three lights, the order of Today's main button and the one-change habits reviewed, time the three checks with drivers, and watch a few drivers use it for a week.

---

## Part 1. Stop signs: health and legal

### 1. AUSDRISK: written permission

- **What we found** (search summary only; the department's page would not open): the Commonwealth is reported to hold the copyright in AUSDRISK. The department is reported to prefer that people link to its website, and to ask anyone who wants to reproduce the tool to contact it. The website's general terms are reported to need written permission before material is reproduced on another website.
- **What the app does now:** the questions are built into the app and switched ON, as you asked. The switch is `ausdriskInApp` in `app.settings.ts`. Changing it to `false` makes the app link to the official tool instead, and the driver types in their score.
- **Two things to know:**
  - Turning on the public web address (job A in the [set-up guide](docs/SETUP.md)) shows the questions to anyone who has the address.
  - The project's files on GitHub are public, because the free publishing service needs that. So the question wording can already be read by anyone who looks through the files, whatever the switch says. If you want the wording out of public view until permission arrives, say so and it can be removed from the files.
- **What you need to do:**
  1. Have the department's permission in writing before anyone outside the team sees the app. Keep it on file. Contact: <https://www.health.gov.au/contacts/ausdrisk-enquiries>
  2. If the permission has not arrived by then, change `ausdriskInApp` to `false` first.
  3. When you write to the department, also ask: which waist band a waist of exactly 100 cm falls in; whether the two background questions can both score; what acknowledgement or copyright line the app must show; and whether the questions may be translated later.
  4. Ask a lawyer to read the copyright statement itself. We could not open it. Whether using the published scoring with our own wording would avoid the need for permission is a legal question we cannot answer.

### 2. AUSDRISK: check every word against the official form

- **What we found:** the points in the app match the research paper (Medical Journal of Australia, 2010), which was opened and read. The official form could not be opened. So the question wording, the result bands (5 or less, 6 to 11, 12 or more) and the waist wording are not confirmed word for word. How the form splits the background question in two, and its wording about brothers and sisters, came from a search summary. Some of the fuller question wording in the app was written from memory. healthdirect confirms that 12 or more is high.
- **The form and the paper differ.** The form has two background questions, counts brothers and sisters as well as parents, and adds a fruit and vegetable question. Its top score is 38, where the paper's is 35. The app follows the form.
- **What you need to do:** open the official form and compare it with section 7 of the review sheet, line by line. Fix any difference in `health-content/ausdrisk.ts`.
  - Tool page: <https://www.health.gov.au/resources/apps-and-tools/the-australian-type-2-diabetes-risk-assessment-tool-ausdrisk>
  - The form (PDF): <https://www.health.gov.au/sites/default/files/2025-03/the-australian-type-2-diabetes-risk-assessment-tool-ausdrisk-pdf-version.pdf>

### 3. Is the app a "medical device"? (TGA rules)

- **What we found** (search summaries only; the TGA's pages would not open):
  - Software with a medical purpose can be a medical device. Some software is excluded by law.
  - A "general health or wellness" exclusion (reported as item 14B) covers consumer software that promotes general health by measuring or monitoring things like movement, sleep, heart rate and blood pressure.
  - A "behavioural coaching" exclusion is reported for software about general wellness, such as weight, exercise or diet, as long as it does not give information that would normally need a health professional to interpret.
  - **A conflict:** one TGA examples document is reported to say that a tool tracking a user's health information, including blood pressure, IS a medical device that must be registered. We could not open it to see the context. It probably depends on what the software is intended for.
  - The TGA's guidance is reported as updated on 16 March 2026. Other websites mention 2026 changes that tighten an exemption for software that supports clinical decisions. Not confirmed.
  - From memory, not checked: the exclusions may not cover software intended for a serious disease or condition, and predicting a disease is part of the legal meaning of a medical device.
- **Where this app could cross the line** (our reading, not advice):
  1. **Blood pressure lights.** Tracking for general wellness may be excluded. Screening for, or monitoring, high blood pressure may not be.
  2. **The AUSDRISK score.** It predicts the risk of a disease. There may be an exclusion for digital versions of published calculators, but we could not confirm it.
  3. **The AI coach.** It is told to stay on general wellbeing. If it gave individual diagnosis or treatment suggestions, regulation becomes more likely.
  4. **Claims.** Words like "detects", "diagnoses", "treats", "monitors" or "prevents" a disease make regulation more likely.
  5. **The snore check** (added after the evidence review). It asks about signs of a named condition, sleep apnoea, and suggests a GP visit. It gives no score and says it is not a test. Asking about signs of a condition may still count as screening. ([item 30](#30-the-snore-check-is-it-still-general-wellbeing))
  6. **The three lights and the one change** (added on 11 December 2026). The first screen now names diabetes risk and blood pressure, and the app suggests a habit "for" a light that is amber or red. It makes no promise, and gives no diagnosis and no medicine advice. But it is closer to being about two named conditions than a general wellbeing tracker is. ([item 48](#48-what-the-first-screen-now-says-the-app-is-for))
- **What the app does now:** it uses general wellbeing wording, says results are not a diagnosis, gives no medicine advice, and points to a GP.
- **What you need to do:**
  1. Get advice from a regulatory adviser, or ask the TGA, before launch. Show them the welcome screen, the Today screen with its three lights and one change, the blood pressure screen, the diabetes risk check, the snore check, the GP list and the AI coach.
  2. Decide whether each of those features stays, changes or goes.
  3. Keep the app store listing and all marketing to general wellbeing. No disease claims.
  4. Pages to give the adviser:
     - <https://www.tga.gov.au/resources/guidance/understanding-general-health-or-wellness-software-exclusion>
     - <https://www.tga.gov.au/resources/guidance/understanding-if-changes-software-based-medical-device-regulation-affect-you>
     - <https://www.tga.gov.au/sites/default/files/2024-07/excluded-software.pdf>
     - <https://www.legislation.gov.au/F2018L01350/2024-07-01/2024-07-01/text/original/pdf>

### 4. Privacy law

- **What we found** (search summaries only; the privacy regulator's pages would not open):
  - The Privacy Act is reported to apply to every organisation that provides a health service and holds health information, however small (reported as section 6D(4)(b)). The usual small business exemption does not cover them.
  - The general small business exemption (turnover of $3 million or less) still exists for other businesses. The government is reported to have agreed in principle to remove it. That is not law yet.
  - People can now sue directly over a serious invasion of privacy. This is reported to have started on 10 June 2025.
  - New transparency rules for automated decision-making are reported to start on 10 December 2026. One legal publisher says so. It is not confirmed on a government page. This matters because the app has an AI coach.
  - A Children's Online Privacy Code is reported as due by 10 December 2026. It probably does not apply to an adults-only app.
- **From memory, not checked. Put these to a lawyer:**
  - Health information is "sensitive information". Collecting it generally needs consent.
  - Whether a wellbeing app counts as a "health service" decides whether the Act applies to a small operator. Assume it does.
  - Sending personal information overseas has its own rule. This matters for the AI coach.
  - Serious data breaches must be reported to the regulator and to the people affected.
  - New South Wales, Victoria and the ACT have their own health records laws that reach private organisations.
  - Showing employers only groups of 10 or more lowers the chance of working out who someone is. It does not remove it, for example in a small depot.
- **What the app does now:**
  - Asks for consent in plain words before anything is kept. Each extra use (the AI coach, and later a human coach, company totals, leaderboards and the feed) has its own switch, off until the driver turns it on. Every yes and no is saved with its date and the version of the wording.
  - Lets a driver download everything held about them, and delete their account and everything in it.
  - Keeps accounts and health entries in Sydney, with a lock on every table.
  - Has no employer access of any kind yet. The fleet portal, with its "groups of 10 or more" rule, is Phase 3.
  - Uses the phone's location only if the driver says yes, only on the phone, and only to put the closest stops first. It is not saved and not sent. ([item 28](#28-location))
  - Keeps two more kinds of health information since the evidence review: the result of the snore check (never the answers), and the driver's GP list. The consent wording names both, and its version number went up so every yes is recorded against the new wording.
  - Makes stronger privacy promises on its screens than before, such as "Your employer never sees them". ([item 32](#32-the-privacy-promises-the-app-now-makes))
  - **There is no privacy policy yet.** The app shows short plain statements. A full policy needs writing and a lawyer's check.
- **What you need to do:** ask a privacy lawyer to check:
  1. the consent wording and the notice shown when data is collected, and to help write the privacy policy
  2. whether the Act and the state health records laws apply to you
  3. the AI coach: give the lawyer [AI-DATA.md](AI-DATA.md), which says exactly what is sent overseas
  4. your plan for a data breach
  5. that the app is for adults (18 and over). Today that is a tick box at sign-up and nothing more
  6. whether 10 is a big enough group for employer reports at small sites
  7. what actually happened with the two items dated 10 December 2026
  8. how long deleted information lingers in Supabase's own logs and backups ([item 12](#12-where-things-really-run-and-are-kept))
  9. the Stops map: the location wording ([item 28](#28-location)) and the outside map service used for street detail ([item 26](#26-street-detail-choose-a-proper-map-service))
  10. the privacy promises the app now makes in one line on its screens, and whether "never" can be said ([item 32](#32-the-privacy-promises-the-app-now-makes))
  - Pages to give the lawyer:
    - <https://www.oaic.gov.au/privacy/australian-privacy-principles/australian-privacy-principles-guidelines/chapter-b-key-concepts>
    - <https://www.oaic.gov.au/privacy/your-privacy-rights/more-privacy-rights/statutory-tort-for-serious-invasions-of-privacy>
    - <https://www.oaic.gov.au/privacy/privacy-registers/privacy-codes/childrens-online-privacy-code>

### 5. Clinical review of every section

- **Where things stand:** 0 of 26 sections are marked "clinically reviewed". Two sections came with the upgrade: the drawings for the routines, and the guided stretch (it was called the pit stop when it was built). Five more came after the evidence review: the snore check, the GP list, the long haul cards, free phone coaching, and the "Why it is built this way" page. One more came with the new front door. It is now the three lights, the first checks and the first program. One more came with the three lights: which habit is offered for which light. The app is built so nothing can be marked reviewed without a named reviewer, a date and a fingerprint of the exact content checked. If the content changes afterwards, a test fails until it is reviewed again.
- **What you need to do:** review [health-content/REVIEW.md](health-content/REVIEW.md), starting with "Questions for the reviewer". Sign each section off by following "How to mark a file as clinically reviewed" in [health-content/README.md](health-content/README.md).
- [Part 4](#part-4-for-the-clinical-reviewer) below gathers the points that are easy to miss.

### 6. Placeholder content

These were made up for the demo. They are not from a source.

| What | Who should check it | Review sheet section |
| --- | --- | --- |
| The 5-minute routines (every movement, time and safety note) | A physio or exercise physiologist | 14. 5-minute routines |
| The moving drawing for each routine step. They are simple stick-person drawings made for the demo | A physio or exercise physiologist, watching each one in the app. Replace them with real photos or video when you can | 15. Drawings for the 5-minute routines |
| The guided stretch (step 2 on Today): which routines it offers at each point in a shift, and when it goes gently | A clinician | 16. Guided stretch (pit stop) |
| The programs (names, lengths and plans), including the new "Sleep first" | Replace with programs designed with coaches | 17. Programs |
| The roadhouse and fast-food guide (every pick and light) | A dietitian, against current menus | 18. Roadhouse and fast-food guide |
| The daily tasks and habits. Two habits are new: "No salt added to my food today" and "No alcohol today" | A clinician: safe, sensible and realistic for drivers? | 12. Daily tasks<br>13. Habits |
| The daily check-in questions and follow-up messages | A clinician, especially Mind and Check-ups | 9. Daily check-in questions |
| The red-flag words that set off a safety card in the chats | A clinician: add words a driver would really use | 2. Red-flag words for the coach chats |
| The snore check's five questions. They are our own wording of the signs on two health pages, not a tested questionnaire | A GP or sleep physician | 20. Snore check: signs of sleep apnoea |
| The GP list: how long each reminder stays quiet, and the questions a driver could ask | A GP | 21. GP list: follow-up after a red light |
| The first-week goal, the welcome back and the monthly service. Every number is our own | A clinician, and a few drivers | 22. Long haul: first week, welcome back and regular checks |
| The front door: the three groups of lights, the four first checks and their order, the minutes each check is said to take, where a GP reminder sits on Today, the rules for the first program, and the "Tired right now?" help. All our own choices | A clinician, and a few drivers | 25. Front door: the three lights, the first checks and the first program |
| The one change a week: which habits are offered for each light, the one line under each that says why, and the week of seven days. All our own choices | A clinician, with a dietitian for the salt, alcohol and sugary-drink habits | 26. One change a week: which habit for which light |
| The made-up demo driver and the sample AI replies in the demo | Nobody. They are only for the demo | |

### 7. Business names in the food guide and on the map

- **What the app does now:** the guide names real businesses: BP truck stops, Ampol, Shell, 7-Eleven, McDonald's, Hungry Jack's, KFC, Subway, Red Rooster, Oporto, Guzman y Gomez and Domino's. It gives their food a green, amber or red light. Every pick is our own guess, labelled "needs checking". None was checked against a menu or nutrition panel. The app is not connected to, or endorsed by, any of them.
- **Since the upgrade:** the Stops map shows real fuel stops and service centres, with the names OpenStreetMap gives them. Where a stop's brand is in the food guide, the stop links to that brand's picks.
- **What you need to do:** ask a lawyer whether naming and rating these businesses is acceptable. Or change the guide to general names only, such as "any servo" or "burger chains". Decide before the demo goes to a wide audience.

### 8. Phone numbers and opening hours

- **What we found:** every number and opening time in the app was read on a healthdirect or Lifeline page on 9 December 2026. Two exceptions: Quitline's hours were not checked (the app says "Check opening hours"), and the app does not say whether phone calls to these numbers are free. The app does call TIACS's counselling free, which was read on Lifeline's page.
- **Since the evidence review:** the Free phone coaching screen lists six services and their phone numbers. Each was read on the service's own website on 10 December 2026. ([item 34](#34-free-phone-coaching-the-numbers-and-the-rules))
- **What you need to do:** ring or look up every number again just before launch, and then on a regular date. The lists are in sections 1 and 23 of the review sheet.

### 9. The name, and being original

- **What the app does now:** the name "Truckie Health", the icon, the colours and every sentence were made for this app. Nothing was taken from the US products or anyone else. Their names, logos, wording, screens and look were not used.
- **Not checked:** whether "Truckie Health" is free to use in Australia.
- **What you need to do:**
  1. Search the business names register (ASIC) and the trade marks register (IP Australia) for the name, and check a web address is available.
  2. Before launch, ask someone who knows Rolling Strong and Offshift to look through the app and confirm nothing reads or looks like theirs.
  - If the name has to change, it is one line in `app.settings.ts`.

---

## Part 2. Security and set-up jobs

### 10. Protect the logins that open everything

- **What the app does now:** drivers can only reach their own rows. But whoever holds the **Supabase login** can read the whole database, and whoever holds the **GitHub login** can change the app.
- **What you need to do:**
  1. Turn on two-step sign-in for both accounts.
  2. Keep the list of people with access short, and write it down.
  3. Never put the Supabase secret key, the database password or the Anthropic key in a file, an email or a chat. They belong only in GitHub Secrets and Supabase.
  4. Before launch, have an independent security tester try to break in.

### 11. Sign-in jobs that are switched off for the demo

| What | Now | Before launch |
| --- | --- | --- |
| Confirming an email address | Off. Anyone can sign up with any address. | Turn it on: change `enable_confirmations` to `true` in `supabase/config.toml` and run "Set up the server". |
| Password reset | **Not built.** Supabase's built-in email only reaches your own team, at 2 emails an hour. | Sign up for an email sending service, connect it to Supabase, and have the reset screens built. |
| Access code | One shared code, good for 500 people. | Phase 3 replaces it with a code for each company. |
| Passwords | At least 10 characters. | Consider Supabase's check against leaked passwords (a paid plan). |
| The demo strip and the demo buttons | On. Once accounts are switched on, "Create account" becomes the big button, "Start the 2-minute sleep check" goes, and "See a driver one month in" stays as a smaller button. | Change `demoBuild` to `false` in `app.settings.ts`. The strip then only shows while someone is in the demo. Decide whether to keep the made-up driver (`demoMode`). |

### 12. Where things really run and are kept

- **What we found** (read on Supabase's own pages): choosing Sydney keeps the database, the sign-in service and stored files in Sydney. But "backups, logs … Edge Function execution, and sub-processors" can sit elsewhere. Supabase's own words: "Region selection is a data-location control, not proof of regulatory compliance."
- **What the app does now:**
  - The app asks for the AI coach's server function to run in Sydney on every call.
  - The server log holds short codes only. No names, no typed words, no health numbers.
  - Deleting an account removes every row about that person from our tables. A test checks every table.
- **Not confirmed:**
  - that the function really runs in Sydney on your project. It can only be checked once your project exists
  - where Supabase keeps logs and backups, and for how long
  - how long a deleted account lingers in Supabase's own sign-in logs and backups
- **What you need to do:** ask Supabase these three questions in writing, or have a developer check, and give the answers to your privacy lawyer. Check which backups your Supabase plan includes.
- **A practical note (from memory, not checked):** on the free plan, Supabase may pause a project that nobody has used for about a week. If sign-in stops working, open the Supabase dashboard and restore the project.

### 13. Its own web address

The free address (`techb54321-svg.github.io/Truckie-Health/`) is fine for a demo. Before launch, move to your own address. Two reasons: it looks trustworthy, and the free address shares its storage space on each phone with any other site you publish under the same GitHub name.

After moving, set `ALLOWED_ORIGINS` so only your address can call the AI coach (see the [set-up guide](docs/SETUP.md)).

### 14. AI coach

[AI-DATA.md](AI-DATA.md) has the detail. The jobs:

1. **No real answer has been seen yet.** Everything was tested against a stand-in for the AI service. Once your key is in, read a large sample of real answers, including awkward questions, before anyone else does. Then have a clinician do the same.
2. **Overseas handling.** Messages are handled outside Australia. The app says so before the driver turns the AI coach on. Ask your lawyer whether that consent is enough, or whether you need an Australian-hosted route. One may be possible through a cloud provider that runs the same AI in Sydney. That is not built and not checked in detail.
3. **Anthropic's terms.** What Anthropic keeps, and for how long, was read on its public pages on 9 December 2026. Check the terms of your own account.
4. **Spending.** Set a monthly limit in the Claude Console. The app allows 30 messages a day for each driver.
5. **The rules and checks need clinical review.** The standing instructions (section 8 of the review sheet), the red-flag words and the checks on answers (section 2).
6. **The safety net has limits.** See [Part 6](#part-6-limits-of-the-safety-features).

### 15. Road safety

- **What the app does now:** asks "Are you parked?" every time it opens, and again after 5 minutes away. Answering "No, I'm driving" locks the app. Buttons are large, the night colours are the default, and the app sends no notifications at all.
- **Limits:** the check relies on an honest answer. The app does not follow the phone's movement. A passenger can use the app by saying so.
- **One backstop, added with the Stops map:** when a driver taps "Near me", the phone says where it is and, on some phones, how fast it is moving. If that is faster than 15 km/h, the parked question comes back. Many phones give no speed for a single reading, so do not rely on it.
- **The Stops map is the part most tempting to use on the move.** It sits behind the same parked check as everything else. Ask your road safety adviser about it by name.
- **What you need to do:** ask a road safety adviser, and a few drivers, whether this is enough. Test the wording with tired readers. The time before it asks again is `askAgainAfterMinutes` in `app.settings.ts`, and the speed is `movingKmh` in the same file.

### 16. Test with real drivers

Nothing has been tried by a driver yet. Before launch, watch a few drivers use it: on older Android phones, in bright sun and at night, with large text, and with poor signal. Check the reading level of every sentence with them.

---

## Part 3. Open questions for you

### Questions I need answered

1. Has the department been asked for AUSDRISK permission? If not, should the questions be switched off until it arrives?
2. Who will do the clinical review, and roughly when?
3. Should the food guide keep real business names in the demo?
4. Is one shared access code enough for the demo, or do you want one for each group you show it to?
5. Do you want password reset built before Phase 2? It needs an email sending service, which is a small monthly cost.
6. Is the AI coach's running cost acceptable (about 1 to 2 US cents a message), or should a cheaper AI model be tried?
7. For Phase 2: who will the first coaches be? The plan assumes coaches work for you, not for employers, and that you assign each driver to a coach.
8. Should the Stops map show real fuel stops by name in the public demo? It is the same question as number 3.
9. The Australian Government's national list of rest areas is now on the map. No licence is written on that list, so nothing says how it may be re-used. Is it all right to leave it in the demo while you ask, or should it come off the map until the answer is back? ([item 25](#25-the-map-credits-and-licences))
10. Are the nine choices I made for the upgrade right? They are in [PLAN.md](PLAN.md), section 11.
11. Are the eleven choices I made after the evidence review right? They are in [PLAN.md](PLAN.md), section 12.
12. Should the snore check stay in the public demo before a clinician and a regulatory adviser have seen it? One switch takes it out. ([item 30](#30-the-snore-check-is-it-still-general-wellbeing))
13. Do you want reminders? Drivers in one trial asked for more contact. My suggestion is one a day at most, switched on by the driver, at a time they pick. Today the app sends none.
14. In Phase 2, should a coach ever see a driver's snore check result or GP list? The app now tells drivers "Only you can see this", so my plan is no. ([item 32](#32-the-privacy-promises-the-app-now-makes))
15. How do you want to measure whether the app works, and with whom? ([item 36](#36-measuring-whether-it-works))
16. Are the thirteen choices I made for the new front door right? They are in [PLAN.md](PLAN.md), section 13.
17. May a visitor to the public demo put in their own answers ("Start the 2-minute sleep check") before a clinician has reviewed the wording? What they enter stays on their own phone. One switch turns it off. ([item 38](#38-the-public-demo-now-takes-a-visitors-own-answers))
18. Your brief put three small tasks and a one-tap check-in on the Today screen. Since the three lights, both are one tap away: the "More for today" row on Today opens them as one numbered list. Today itself now asks for a check now and then, and one tick a day. Is that right? One switch (`threeRisks`) puts the numbered list back on Today. ([item 47](#47-today-is-three-lights-and-one-change))
19. Are the goal and the slogan right? "Sleep better. Feel better. Stay on the road." and "Know where you stand on sleep, diabetes risk and blood pressure. Then change one small thing at a time." ([item 48](#48-what-the-first-screen-now-says-the-app-is-for))
20. Are the eleven choices I made for the step-by-step layout right? They are in [PLAN.md](PLAN.md), section 14.
21. Today has one main button. It goes to the first of these that applies: "See a doctor today" or "See your GP soon"; the next first check; any other GP reminder; the one change; then a check that is due again. Is that the right order? One part of it is a health-safety choice: while a first check is still to do, a routine "See your GP" reminder is an amber row under the lights, not the main card. Should it take the main button ahead of the checks? ([item 50](#50-where-a-gp-reminder-sits-and-what-gets-the-main-button))
22. The lights are back at the top of Today, as three. The first-week goal ("5 days out of 7") still shows only when a stretch is finished, and the stretch is now under "More for today". Do you want the first-week goal kept there, moved or dropped? ([item 44](#44-what-moved-and-what-came-off-today))
23. Someone who comes back to an older copy of the public demo is asked once: "This demo has changed. Start from the beginning?" Is that all right? ([item 46](#46-the-this-demo-has-changed-question))
24. Are the thirteen choices I made for the three lights right? They are in [PLAN.md](PLAN.md), section 15.
25. "Days in a row" still counts check-in days only. A driver who ticks their one change every day, and never opens the check-in, gets points but no streak. Should a ticked change keep the streak going? It is a change to the points rules, on the phone and in the database, so I left it for you. ([item 51](#51-one-change-a-week))
26. The new habit "No alcohol today" is offered for the blood pressure light, with a line of care that is my own: "Drink heavily most days? Talk to your GP before you cut right back." Are you comfortable with it in the public demo before a clinician has seen it? Taking it out is one line in `health-content/one-change.ts`. ([item 51](#51-one-change-a-week))
27. The welcome screen says the three checks take "About 6 minutes in total". Nobody has timed them. Can you time yourself, or a driver, and tell me? ([item 49](#49-the-three-checks-and-the-minutes-they-are-said-to-take))

### Choices I made that are easy to change

Tell me if you want any of these changed.

| Choice | Where it is set |
| --- | --- |
| Points: 5 for a check-in, 10 for a task, 15 for a routine, 5 for a habit, 10 for logging a body check, 20 for the diabetes risk check, 20 for the snore check (once a calendar year). Daily caps stop anyone farming points. | `src/domain/points-rules.json` |
| Points are for taking part only. Logging a reading earns the same whatever the number is. A test checks this. | The same file |
| A streak forgives one missed day a week. | The same file |
| The five levels are named after trucks: ute, rigid, semi, B-double, road train. | `src/locales/en-AU/levels.json` |
| "Are you parked?" is asked again after 5 minutes away. | `app.settings.ts` |
| The parked check has an "I'm a passenger" answer. | `src/app/ParkedGate.tsx` |
| No notifications of any kind. | Not built |
| Buttons are at least 44 pixels high, even at the smallest text size. A test checks every screen. | `tests/e2e/look.spec.ts` |
| The AI coach: 500 letters a message, the last 10 messages as memory, 30 messages a day. | `health-content/ai-coach.ts` |
| An AI try that fails still counts towards the 30, so a fault cannot run up a bill. | `supabase/functions/_shared/ai-coach.ts` |
| A message that sets off a safety card is never saved on the server. | The same file |
| If the AI names any medicine at all, its answer is replaced by a fixed "talk to your GP or pharmacist" message. This is strict on purpose. | `health-content/red-flags.ts` |
| The server log holds short codes only, never words or names. | `supabase/functions/ai-coach/index.ts` |
| Steps are typed in by the driver. Wearables come later. | |
| Each new part has its own off switch: `stopsMap`, `nearMe`, `onlineStreetDetail`, `pitStop`, `lapOfAustralia`, `animatedRoutines`. | `app.settings.ts` |
| Location and street detail are both off until the driver turns them on. | `src/lib/prefs.ts` |
| "Near me" brings back the parked question above 15 km/h. | `parkedCheck.movingKmh` in `app.settings.ts` |
| One point moves the truck 1 km around the lap of Australia. | `lap.kmPerPoint` in `app.settings.ts` |
| The stretch is about 5 minutes. The check-in and the stretch give no points of their own: only the check-in answers and the routine do. | `health-content/pit-stop.ts` |
| The map's colours, and a pin colour for each kind of stop. | `colours.map` in `app.settings.ts` |
| Each part added after the evidence review has its own off switch: `snoreCheck`, `gpList`, `longHaul`, `phoneCoaching`, `evidencePage`. | `app.settings.ts` |
| The snore check is offered again after 12 months. Any one "yes" suggests a GP visit. | `health-content/snore-check.ts` |
| The GP list: "Not now" hides a reminder for 14 days (3 days for "see your GP soon"). "Been yet?" is asked 14 days after "I've booked". The same thing stays quiet for 90 days after "I've been" and 180 days after "Stop reminding me". | `health-content/follow-up.ts` |
| Nothing on the GP list earns points. | `src/domain/points-rules.json` has no award for it |
| The first-week goal is 5 days out of 7. "Good to see you back" shows after 3 days away. The monthly service is every 28 days. "Not now" hides a card for 14 days. | `health-content/long-haul.ts` |
| Today is built around three lights and one change. It never has more than one main button. A test checks this. | `src/features/today/TodayThree.tsx` |
| What Today's one main button is for, in order: "See a doctor today" or "See your GP soon", the next first check, any other GP reminder, the one change, then a check that is due again. | `todayFocus` in `src/domain/three-risks.ts` |
| The day's steps (check in, stretch, then the three small things in the order of a shift) are one numbered list with one count, on a screen of their own: "More for today". | `src/domain/today-plan.ts` and `src/features/today/Day.tsx` |
| Only "see a doctor today" sits above the three lights. Any other GP reminder sits straight under them. | `src/features/today/TodayThree.tsx` |
| The driver medical countdown is a row of its own near the bottom of Today, once it is amber, red or overdue. It is always on show and cannot be put off. | `src/features/today/TodayParts.tsx` |
| The three lights are one box at the top of Today. A tap on a light opens its check, or Body check once the check is done. | `src/features/today/ThreeLights.tsx` |
| The GP list lays a visit out as four numbered steps: book, take your numbers, questions to ask, say when you have been. | `health-content/follow-up.ts` |
| Someone who comes back to an older copy of the demo is asked once whether to start from the beginning. | `DEMO_TOUR` in `src/lib/prefs.ts` |
| The new trophies count weeks, not days in a row. | `src/domain/trophies.ts` |
| Each part of the new front door has its own off switch: `startingCheck`, `whereYouStand`, `tiredNow`, `demoFreshStart`. | `app.settings.ts` |
| The three lights and the one change share one off switch: `threeRisks`. Off puts the numbered list back on Today, the program choice back in set-up, and up to five habits back under More. | `app.settings.ts` |
| The slogan under the app's name. | `tagline` in `app.settings.ts` |
| The line under the slogan, and the three "How it works" steps. | `src/locales/en-AU/auth.json` |
| The three lights and what is in each. The four first checks, their order, and the minutes each is said to take. The hours on the one-tap sleep buttons. The rules for the first program. | `health-content/front-door.ts` |
| Which habits are offered for each light, the line under each, and the week of 7 days. | `health-content/one-change.ts` |
| A driver has one change at a time. Starting a new one switches the old one off. A tick earns the 5 points a habit always did, once a day. | `chooseChange` in `src/data/repo.ts` |
| "Days in a row" counts check-in days only. A ticked change counts for the welcome back, the first-week goal and the trophies that count weeks, but not for the streak. | `activeDatesFromLedger` in `src/domain/points.ts` |
| A starting check put off with "Not now" stays away for 14 days, like the other cards. | `health-content/long-haul.ts` |
| Logging sleep earns 10 points once a week, however often it is logged. | `src/domain/points-rules.json` |
| You, as admin, cannot read a driver's health entries inside the app. | The database locks |

The 13 assumptions in [PLAN.md](PLAN.md) (section 7) still stand. Section 11 adds nine choices made for the upgrade, section 12 adds eleven made after the evidence review, section 13 adds thirteen made for the new front door, section 14 adds eleven made for the step-by-step layout, and section 15 adds thirteen made for the three lights. Tell me if any are wrong.

---

## Part 4. For the clinical reviewer

The review sheet's "Questions for the reviewer" lists 83 points, each with its section. In short:

| Topic | Questions | What they are about |
| --- | --- | --- |
| Emergencies and support | 1 and 2 | When to say "call 000" for a heart attack, and the warning-sign list |
| Red-flag words | 3 | Words about snoring and breathing in sleep, which can set off the 000 card or nothing at all |
| Blood pressure | 4 to 9 | Readings taken by the driver, "very high" and "low" readings, what counts as normal, and a new guideline on its way |
| Waist | 10 and 11 | A waist of exactly 94 or 80 cm, and people the numbers fit less well |
| Weight | 12 and 13 | Whether a red light on weight is the right message, and people BMI fits less well |
| Sleep | 14 and 15 | The cut-offs for the lights, and the "Sleepy? Stop and rest" card |
| Diabetes risk check | 16 to 21 | Permission, the word-for-word check, a waist of exactly 100 cm, which waist list, under-25s, and the result messages |
| AI coach | 22 | Whether the AI should give the coaching lines' phone numbers |
| Driver medical | 23 | The get-ready checklist, which was written from memory |
| Shift tips | 24 to 27 | Nap length, when to sleep on night shift, caffeine with high blood pressure, and the new snoring tip |
| Daily tasks | 28 | Whether to mention the Heart Health Check |
| 5-minute routines | 29 to 31 | Whether to offer anything harder than brisk walking, screening questions before exercise, and who should see a doctor first |
| The guided stretch | 32 and 33 | What the stretch step offers after a "Not right" or "Struggling" check-in |
| Food guide | 34 | Business names (a legal question) |
| Snore check | 35 to 41 | Which questions to use, how easily it says "see your GP", whether every driver should be told to ask, the lights, the licence lines, and naming CPAP |
| GP list | 42 to 48 | When something comes off the list, short sleep, every timing number, the questions to ask, finding a GP far from home, and the Heart Health Check |
| Long haul | 49 to 54 | The first-week goal, the welcome back, how often to log numbers, drivers with no blood pressure machine, the order of what Today asks for, and reminders |
| Free phone coaching | 55 to 60 | The numbers and "who it is for" lines, three places with no service confirmed, Western Australia, whether the services suit drivers, and people living with diabetes |
| Why it is built this way | 61 to 65 | Every "found" line against its paper, how sure to sound, the crash figure, the gaps list, and who should see the page |
| The front door | 66 to 75 | The three groups of lights, showing the worst light in a group, the three checks and their order, sleep logged in whole hours, a light from one sleep, the first program, the "Tired right now?" help, the headline, where a GP reminder sits on Today, and the minutes each check is said to take |
| One change a week | 76 to 83 | Each "why" line against its source, which habit for which light, the salt habit, the alcohol habit and its line of care, sugary drinks, screens before sleep, which light comes first, and a week at a time |

### Smaller choices of our own to confirm

None of these comes from a source. Each is noted in its section of the review sheet.

- "Worth a mention at your next GP visit" on the amber waist and weight messages.
- "If you have lost weight without trying, see your GP" on the lowest weight band.
- "Check again in 12 months" after the diabetes risk check. healthdirect says a GP should check diabetes risk every 3 years from age 40, and every year for Aboriginal and Torres Strait Islander adults.
- The medical countdown colours: amber at 60 days, red at 14 days.
- "No coffee or energy drinks in the 6 hours before sleep". The sources say 3 to 7 hours.
- "Screens off 30 minutes before sleep" and "20 minutes to wind down".
- The main meal before a night shift. The only Australian source found gives no clock times, so the app shows none.
- Every stretching and walking amount.
- "Worth doing again" 12 months after the snore check.
- Every timing number on the GP list: 14, 3, 14, 90 and 180 days.
- The first-week goal of 5 days out of 7, the welcome back after 3 days away, and the monthly service every 28 days.
- "Some pharmacies can check it for you", for drivers with no blood pressure machine. healthdirect says pharmacies can measure blood pressure.
- "Drink heavily most days? Talk to your GP before you cut right back.", beside the "No alcohol today" habit.
- A week of 7 days for the one change, and asking "keep going, or try a different one?" when it is up.
- "About 2 minutes", "about 3 minutes" and "about 1 minute" for the three checks. Nobody has timed them.

### Left out on purpose

Please confirm you agree with leaving these out.

- The aspirin and other medicine advice on healthdirect's heart attack page. The app gives no medicine advice.
- Caffeine amounts in milligrams, or a number of coffees or energy drinks.
- Legal blood alcohol limits for drivers, and work and rest hours. They are set by law and differ by state and scheme.
- How often a driver medical is due. It depends on the state, licence, age and scheme, so the driver types in their own date.
- Healthy Heads in Trucks & Sheds as a helpline. No phone line could be confirmed.
- A tested sleep apnoea questionnaire, such as STOP-Bang, the Epworth Sleepiness Scale or OSA50. They belong to other people and need permission.
- Who is eligible for a Heart Health Check, a Medicare-funded sleep study, or each coaching service. The app suggests asking.
- That a licence may be varied, suspended or cancelled in some cases. A New South Wales Government page says so. The app says licensing authorities look at each driver case by case.
- Hard, out-of-breath exercise, like the short sessions in the Brisbane pilot study.
- A habit for using a CPAP machine. Treatment is between the driver and their doctor.
- Home sleep test kits, and booking a sleep study.
- Amounts beside the one-change habits: grams of salt, a number of drinks, or how much sugar. The salt pages give 5 grams of salt a day. The app says only "Too much salt can raise blood pressure."
- Any promise that a habit will change a light. A 2024 review of 19 studies found driver health programs did not shift blood pressure, weight or sleep.

### Where sources disagree

| # | Topic | The sources | What the app does |
| --- | --- | --- | --- |
| 1 | Blood pressure taken at home | Guideline: 135/85 or more. healthdirect: above 140/90. | Amber from 130/85, red from 140/90. |
| 2 | What "normal" blood pressure means | Heart Foundation: under 120/80. healthdirect: under 130/85. | Green up to 129/84. |
| 3 | A "very high" reading | Guideline top category and HealthyWA (search summary only): 180/110. Some commercial websites: 180/120. healthdirect: goes by symptoms only. | "Very high" from 180 or 110. Calling 000 is tied to symptoms only. |
| 4 | Waist of exactly 94 or 80 cm | healthdirect: "or more". Heart Foundation: "over". | Follows healthdirect. |
| 5 | AUSDRISK waist of exactly 100 cm | Paper: top band. Form (search summary only): middle band. | Follows the form. |
| 6 | AUSDRISK questions | Paper: one background question, parents only, no fruit question, top score 35. Form: two background questions, brothers and sisters added, fruit and vegetable question, top score 38. | Follows the form. |
| 7 | 24 hours awake compared with alcohol | The Sleep Health Foundation gives 0.08 on one page and 0.10 on another. | Uses neither figure. |
| 8 | Alcohol | Current advice: no more than 10 standard drinks a week and 4 on any day. An older healthdirect line: 2 a day for men, 1 for women. | The AI coach uses the current advice when asked, and is told never to state legal limits for drivers. Since the three lights, the app also offers "No alcohol today" as a habit for the blood pressure light, with the line "Alcohol can raise blood pressure." It gives no number of drinks. |
| 9 | Heart attack: when to call | Heart Foundation: straight away. healthdirect: if severe, getting worse or lasting 10 minutes. | Says call now. |
| 10 | Nap length | 15 minutes; 15 to 20 minutes; up to 20 minutes. | Says 15 to 20 minutes. |
| 11 | How much caffeine is in a cup | healthdirect's cup counts do not add up against its own table. | Gives no caffeine amounts at all. The AI coach is told not to either. |
| 12 | TGA and blood pressure tracking | Listed as a wellness measure in one place. Described as a regulated device in another. | See item 3. |
| 13 | Seeing a doctor before starting to exercise | Better Health Channel: see a doctor first if you have a medical condition, are overweight, are over 40 or have not exercised in a long time. Heart Foundation: light to moderate activity is fine for most people. | Says "New to exercise, or have a health condition? Check with your GP first." Offers no hard, out-of-breath exercise. |
| 14 | Free coaching in Western Australia | The service's Western Australian page: free for adults over 18 who live in WA. Its questions page carries the South Australian rules: aged 18 to 74 with a BMI of 27 or more. | Gives one short line and says "Ring and ask". |
| 15 | How common sleep apnoea is in drivers | One Australian study (2012, 517 long-distance drivers, a one-night home test): 41% likely, on top of 4.4% already diagnosed. Another (2004, 161 drivers with a sleep study): 59.6% had disordered breathing in sleep and 15.8% had the full syndrome. | Says "about 4 in 10 were likely to have sleep apnoea", from the 2012 study, and names it as one study. |
| 16 | What the pooled 2024 review of driver health programs found | The paper's own summary: fruit and vegetable intake rose, with no other significant effect. Its results: physical activity also rose from before to after a program, and neither change showed up against comparison groups. | The "Why it is built this way" page follows the results, and says the proof is thin. |

---

## Part 5. Guidance that is about to change

### 17. Blood pressure guideline

- **What we found:** the Heart Foundation's page says "New guidelines coming soon". A draft went out for comment, and the RACGP's response is dated 23 October 2026. The draft is reported to add an "elevated" category from 120/80. The 2016 numbers were still current on 9 December 2026, as far as we could check.
- **What you need to do:** check <https://www.heartfoundation.org.au/for-professionals/hypertension> just before launch and at every content review. When the new guideline is out, the blood pressure lights (section 3) and the AI coach's facts (section 8) need redoing and reviewing again.

### 18. Movement guidelines

- **What we found:** new Australian 24-hour movement guidelines for adults came out in March 2026. The official page would not open. Other websites report about 30 minutes of activity on most days, strength work on 2 days a week, balance activities on 3 days a week, less sitting, and 7 to 9 hours of sleep (7 to 8 hours from age 65). A "7,000 steps" figure was seen only in a page title. Do not use it.
- **What the app does now:** the AI coach is told "aim for about 30 minutes of moderate activity on most days". That wording was read on healthdirect and Heart Foundation pages, and fits the reported new guideline. The diabetes risk check asks about "2.5 hours of physical activity per week", which is the form's own question.
- **What you need to do:** open the official page and check the app's wording against it.
  - <https://www.health.gov.au/topics/physical-activity/24-hour-movement-guidelines-for-all-australians/recommendations-for-adults-18-to-64-years>
  - <https://www.health.gov.au/sites/default/files/2026-03/24-hour-movement-guidelines-for-adults-older-adults-18-and-over-brochure.pdf>

### 19. Dietary guidelines

- **What we found:** a revised draft of the Australian Dietary Guidelines was reported out for comment in December 2026. The 2013 edition stays current until the new one is final. The website would not open.
- **What the app does now:** it gives general ideas only (water first; veg and fruit every day; fried food, pastries and sugary drinks only sometimes). It gives no numbers of serves.
- **What you need to do:** when the new edition is final, check the food guide, the daily tasks and the shift tips against it. <https://www.eatforhealth.gov.au>

### 20. Privacy law and TGA guidance

Both are changing. See items 3 and 4. Ask your advisers to tell you what changed in 2026.

---

## Part 6. Limits of the safety features

Know these before launch.

- **The red-flag words are English only.** The coach chats look for words such as "chest pain" and show a safety card. A driver who types in another language would not get the card. The lists are our own first draft and need a clinician's eye. They are broad on purpose, so a card will sometimes show when it is not needed.
- **The checks on the AI coach's answers are a safety net, not a guarantee.** They catch common wording about doses and diagnoses, and any medicine named. The standing instructions to the AI matter most.
- **TIACS is not a crisis line.** It must never be the only number on a mental health screen. Lifeline 13 11 14 is always listed first, and a test checks that.
- **A human coach may not read a message for hours.** The chat with a human coach still shows the 000 or Lifeline card at once when red-flag words are typed.
- **Calling 000 with no coverage.** With no mobile coverage from any provider, 000 and 112 will not connect. The app says so. Nothing was checked about satellite messaging on newer phones.
- **The snore check is not a test.** It is five questions. It will miss drivers who have sleep apnoea, and it will send some drivers to a GP who do not have it. In the Australian study, what drivers said about themselves picked up sleep apnoea poorly. So "No" to everything is never shown as an all-clear.
- **The GP list is the driver's own word.** "I've booked" and "I've been" are taps, not proof. The app cannot know whether a visit happened or what the GP said. After "I've been" the same thing stays off the list for 90 days, even if its light is still red.
- **"Not now" hides a reminder, not the advice.** A "see your GP" reminder can be put off for 14 days at a time, as often as the driver likes. The safety card still shows with every red reading. "See a doctor today" cannot be put off.
- **Words about snoring in the chats.** "I wake up choking" or "not breathing in my sleep" sets off the 000 card, because "choking" and "not breathing" are emergency words. "My wife says I stop breathing in my sleep" sets off nothing. Question 3 on the review sheet asks what should happen.
- **Other languages.** The wording can be translated, but three things need their own work in each language: the red-flag words, the checks on the AI's answers, and the AI coach's standing instructions. See "How to add another language" in [health-content/README.md](health-content/README.md).

---

## Part 7. Things that could not be confirmed

### 21. Sources seen only as a search summary

The website blocked automated reading, so only a search-result summary was seen. Open each page in a normal browser and compare it with the app. On 11 December 2026 that was 9 of the 86 sources. The review sheet lists them under "Sources that need a second look".

| Source | What it was used for | What you need to do |
| --- | --- | --- |
| The AUSDRISK tool page (Department of Health, Disability and Ageing) | The copyright position | Item 1 |
| The AUSDRISK form, PDF | Question wording, result bands, waist wording | Item 2 |
| RACGP submission on the draft blood pressure guideline (23 October 2026) | The report of a new "elevated" category | Item 17 |
| HealthyWA, "High blood pressure" | A report that 180/110 is called very high | Open it and check. <https://healthywa.health.wa.gov.au/Articles/F_I/High-blood-pressure> |
| 24-hour movement guidelines (March 2026) | The activity wording | Item 18 |
| Australian Dietary Guidelines (2013) | General eating ideas | Item 19 |
| "Assessing Fitness to Drive", 2022 edition (Austroads) | The driver medical checklist. Since the evidence review, also the two lines about licences in the snore check | Check the checklist with a GP who does commercial driver medicals. Check the licence lines word for word ([item 31](#31-what-the-app-says-about-licences)). <https://austroads.gov.au/publications/assessing-fitness-to-drive/ap-g56> |
| How often fatigue-accredited drivers need a medical | One reported example: every 3 years up to age 49, every year from 50 | Nothing to fix. The app states no interval: the driver types in their own date. Keep it that way unless a source is confirmed. |
| Healthy Heads in Trucks & Sheds | An industry wellbeing program | The app does not list it, because no phone line could be confirmed. Decide whether to add it once checked. |

The privacy regulator's pages and the TGA's pages were also seen only as search summaries (items 3 and 4).

### 22. Written from memory

No source was read for these. Treat each as a lead to check, not a fact.

- **The driver medical checklist:** what the medical covers and what to bring.
- **Some AUSDRISK question wording.** See item 2.
- **Commercial drivers have their own blood pressure standard,** which differs from the general categories. No number was confirmed. The app states none. Decide whether the blood pressure screen should say that licence medicals use their own standard.
- **Blood alcohol limits for heavy vehicle drivers** are stricter than for car drivers and set by each state. No figure was confirmed. The app states none, and the AI coach is told not to.
- **The alcohol advice** (10 standard drinks a week, 4 on any day) was read on healthdirect and Heart Foundation pages. The national guideline itself was not opened.
- **The privacy and TGA points** marked "from memory" in items 3 and 4.

### 23. Other gaps

- **No blood pressure number for calling 000.** No Australian page we could open gives one. The app never ties "call 000" to a number, only to symptoms. A test checks that.
- **Sleep for people aged 65 and over.** No separate figure was confirmed. A figure of 7 to 8 hours was seen in a search summary only. The app uses 7 to 9 hours for all adults.
- **Checked blood pressure monitors.** healthdirect says to use a monitor that has been validated, and points to a list kept by the Menzies Institute. That list was not opened. The app says to use an upper-arm cuff, not a wrist or finger monitor. Decide whether to add "use a validated monitor" and a link.
- **TIACS.** Its number and hours were read on two pages (Lifeline's directory and healthdirect). Its own website was not opened.
- **Websites that would not open:** health.gov.au, eatforhealth.gov.au, tga.gov.au, austroads.gov.au, nhvr.gov.au, oaic.gov.au, and the Heart Foundation's document store, which holds the full 2016 blood pressure guideline and its home blood pressure guide. On 10 December 2026 these would not open either: ntc.gov.au (the National Transport Commission), transport.vic.gov.au, racgp.org.au, act.gov.au, monash.edu and unisa.edu.au.
- **Research papers.** Seventeen papers sit behind the "Why it is built this way" page and the new parts. Nine were read in full. For the other eight, only the published summary was read. The list of sources in the review sheet says which. ([item 35](#35-the-evidence-page-and-what-may-be-claimed))
- **Coaching programs in Tasmania, the ACT and the Northern Territory** could not be confirmed. Drivers there are pointed to a national information line. ([item 34](#34-free-phone-coaching-the-numbers-and-the-rules))
- **Four pages read through a page-reading tool.** The Heart Foundation's salt page, healthdirect's salt page and its type 2 diabetes page were read on 11 December 2026 through a tool that returns a page's text, and the Heart Foundation's blood pressure page was read again the same way. Only words that were in that text are used. Open each in a normal browser and compare it with section 26 of the review sheet.

### 24. Built but not yet tried for real

- **The real server.** Sign-up, the locks, saving, two phones, download and delete were all tested on a throwaway copy of Supabase. Your own project in Sydney will be the first real one.
- **The "Set up the server" button** has never been pressed on a real project.
- **The AI coach** has never given a real answer (item 14).
- **Installing on a real Android phone.** The install files and offline working were tested in a phone-sized Chrome on a computer, not on a handset.
- **"Near me" on a real phone.** It was tested with a pretend location in a phone-sized Chrome. It has not been tried on a handset, outdoors, or where GPS is poor.
- **The map on an old or cheap phone.** The map needs a graphics feature that nearly every phone has. Without it, the app shows the stops as a list. How smoothly the map moves on a slow phone was not measured.
- **Street detail.** The switch was tested against a stand-in. No real street picture has been fetched, because the build machine may not reach that website.
- **"Open in maps".** The link was checked, but not tapped on a real phone.
- **The snore check and the GP list on the real server.** Their two new tables, with their locks, went through the same tests as the rest on a throwaway copy of the database. They have never run on your own project. The set-up button adds them when it is next pressed.
- **The new parts with real drivers.** Nobody outside the build has used the snore check, the GP list, the three lights, the one change, or the day's numbered steps.

---

## Part 8. Keeping it current after launch

- **Set a review date.** Web pages change. Every source was looked at on 9, 10 or 11 December 2026.
- **At every review:** check the phone numbers (the support lines and the six coaching services), the blood pressure guideline page, and every source the review sheet lists under "Sources that need a second look".
- **When new research comes out:** update the "Why it is built this way" page. It should never claim more than the studies show.
- **After any change to health content:** the changed section needs clinical review again. The app's checks enforce this (see [health-content/README.md](health-content/README.md)).
- **After any change to what the AI is told:** update [AI-DATA.md](AI-DATA.md) and the consent wording. A test fails until the note and the code agree.
- **When Supabase or Anthropic change their terms or prices:** read item 12 and item 14 again.
- **Every few months:** have the map made again (`npm run map:data`, a developer job). Stops open, close and change. The app shows the date the map was made.

---

## Part 9. Notes for a developer

Small things that do not block a demo.

- **Supabase keys.** The app uses the new "publishable" key and falls back to the old `anon` key. Supabase says the old keys go in early 2027.
- **Database version.** `supabase/config.toml` says Postgres 17. A project on another version may need that line changed.
- **"RLS enabled, no policy".** Supabase's security adviser will list a few tables this way. That is intended: only the server may touch them.
- **GitHub's building blocks.** The workflows use `actions/checkout@v4` and friends, which still work but show an "old version" warning. Newer versions exist.
- **App size.** The app itself is one file of about 890 KB (about 270 KB as sent). The map engine is a second file of about 1.1 MB (300 KB as sent), fetched with the rest but only run when the Stops tab opens. With the map's own data, about 6.2 MB is stored on the phone at the first visit, which is about 1.6 MB as sent.
- **The map engine's helper file** ends in `.mjs`. The web host must send it as JavaScript, or the map will not draw. GitHub Pages does. Check this on any new host.
- **Where the map data is fetched from.** `npm run map:data` reads the publishers' own map services (the Digital Atlas of Australia, Transport for NSW, the National Freight Data Hub, and a copy of OpenStreetMap that is published as a map service). The addresses are in `scripts/map/sources.ts`. It keeps what it fetched in `.cache/map`.
- **Sign-in limits.** Supabase limits sign-ups to about 30 every 5 minutes from one internet address. A room full of people on one Wi-Fi could hit that.
- **Parts and their licences.** Everything the app ships is open source and free for commercial use: React, React Router, i18next and zod (MIT), Dexie (Apache 2.0), Lucide icons (ISC), MapLibre GL JS, which draws the map (BSD 3-Clause), and the Atkinson Hyperlegible Next typeface (SIL Open Font Licence). The map data has its own licences ([item 25](#25-the-map-credits-and-licences)).

---

## Part 10. The upgrade: map, pit stop, lap and pictures

Added on 10 December 2026. What these parts are, and the choices made for them, is in [PLAN.md](PLAN.md), section 11.

### 25. The map: credits and licences

- **What the app does now:** the map is made from open data. The full credits are in the app (Stops, then "About this map"), and a short credit line sits on the map itself.

| What | From | Licence |
| --- | --- | --- |
| Coast, state borders, towns, highways and main roads | The Australian Government's Digital Atlas of Australia (Geoscience Australia), which uses Geoscape data | Creative Commons Attribution 4.0 |
| Rest areas in New South Wales | Transport for NSW, "NSW Rest Areas" | Creative Commons Attribution |
| Rest areas in the other states and the Northern Territory | The Australian Government's National Freight Data Hub, "National Formal Rest Areas" | **None is written on the list** |
| Other rest areas, service centres and fuel stops | OpenStreetMap contributors | Open Database Licence 1.0 |

- **What we found:**
  - The first, second and fourth licences were read on each data service's own page on 9 December 2026.
  - The national list was read on 10 December 2026. Its record on data.gov.au gives the licence as "not specified". The record says the list is "sourced from open data that state and territory governments publish". The map service that holds the list has a credit line: "State and Territories of the Commonwealth of Australia". Its only terms are a notice. It says the information is "indicative only", that it "includes material provided by parties other than the Commonwealth of Australia", and that the Commonwealth is not liable for errors. Nothing says how the list may be re-used.
  - The data.gov.au record for the NSW list says "Creative Commons Attribution 3.0 Australia".
- **The national list: a choice I made for you.** You OK'd adding the list. I found the missing licence afterwards. I left the list in. Its publisher says the Hub is there to "provide open access to government data", and the list is made to help drivers find a place to rest. The app says plainly that the licence is not settled. Its credit in the app reads: "None is written on the list. Re-use is to be confirmed with the Hub before launch." It is the same position as the AUSDRISK questions: built in, with permission still to get.
- **Not confirmed:**
  - Whether the national list may be re-used in an app, and on what terms.
  - The exact credit wording Transport for NSW asks for.
  - OpenStreetMap's licence has a "share alike" rule. If you publish a changed copy of its data, you must offer that copy on the same terms. Our stops file is a changed copy. It is trimmed and tidied, and it is mixed with the two government lists: where a government list and OpenStreetMap both have the same rest area, the file keeps the government one. The file sits in the public project files, which is probably how the rule is met. Whether the government lists may be offered on those terms depends on their licences. No lawyer has checked this.
- **What you need to do:**
  - Email the National Freight Data Hub and ask for the answer in writing. A draft is below.
  - Until the answer is back, keep the app to a private demo, or take the list off the map. Taking it off is one switch ([item 27](#27-the-stops-are-they-right)).
  - Ask a lawyer to read the four licences against how the app uses the data, and to check the credit wording.
  - Keep the credits screen whenever the design changes. If the project files are ever made private, ask again, because the stops file would then stop being public.

**Draft email to the National Freight Data Hub** (freightdatahub@infrastructure.gov.au, the contact on the data.gov.au record):

> Subject: Re-use of the "National Formal Rest Areas" data in a driver health app
>
> Hello,
>
> I am building Truckie Health, a wellbeing app for Australian truck drivers. It has a map of places to pull over. I would like it to show the rest areas in your "National Formal Rest Areas" data.
>
> The data.gov.au record does not name a licence. Could you tell me:
>
> 1. May the data be copied into an app and shown to drivers, including in a product that is sold?
> 2. Under what licence? Creative Commons Attribution 4.0 would suit, because the app mixes your data with other open data, including OpenStreetMap.
> 3. What credit wording would you like? The app now says: "National Formal Rest Areas, from the National Freight Data Hub (Australian Government). Source: State and Territories of the Commonwealth of Australia."
> 4. How often is the data updated?
>
> Thank you,
> (your name)

### 26. Street detail: choose a proper map service

- **What the app does now:** the map's own roads and towns are stored on the phone. A driver can also switch on "street detail", which fetches extra map pictures when zoomed in close. The switch is off to start, and the app says what it means before the driver turns it on. The pictures come from OpenStreetMap's own free computers. The address is `links.streetTiles` in `app.settings.ts`.
- **Why it matters:**
  - That service then sees the phone's internet address and which part of the map is being looked at. Nothing about the driver or their health is sent.
  - From memory, not checked: the service is run from outside Australia, and its rules say it is for light use and may be cut off for busy apps. It is fine for a demo.
- **What you need to do:** before launch, choose a paid or self-hosted map service, ideally one that keeps its computers in Australia. Put its address in `links.streetTiles`, read its privacy terms, and name it in the privacy policy. Or set `onlineStreetDetail` to `false`: the switch disappears and the map never fetches anything.

### 27. The stops: are they right?

- **What the app does now:** the map made on 10 December 2026 has 8,181 places to pull over: 5,056 rest areas, 148 service centres and 2,977 fuel stops. Each one says where its facts came from. It lists what the stop has, what it does not have, and what is "not known". It tells the driver "Places change. Follow the signs on the road." Distances are in a straight line, and the app says so.
- **Where the stops come from:**

| Stops | From | How many |
| --- | --- | --- |
| Rest areas and service centres in New South Wales | Transport for NSW's list | 869 |
| Rest areas in the other states and the Northern Territory | The national list | 3,787 |
| Rest areas that neither list has | OpenStreetMap | 464 |
| Service centres outside New South Wales | OpenStreetMap | 84 |
| Fuel stops, everywhere | OpenStreetMap | 2,977 |

- **How the national list is used.** The rules are in `scripts/map/national.ts`, with tests.
  - **Truck parking.** 2,136 stops are marked for trucks, 1,515 of them from the national list. The list has a "heavy vehicle area" tick. With the tick, the app says "Truck parking". Without it, the app says "not known", because a missing tick is not a "no". It says "no" only where the list says cars only, or its notes say no trucks.
  - **Left out on purpose:** 20 rows that the list's own notes call closed, removed, private or bypassed, 95 lookouts and camping areas, and 138 rest areas that are not beside any main road in the map's road data.
  - **Service centres and roadhouses.** The list has 101 outside New South Wales. The app takes these from OpenStreetMap, which knows their names and brands. 19 of the 101 have no match there, so they are not on the map. Examples: Kybong and Morayfield in Queensland, Kalkallo in Victoria, Cataby in Western Australia.
  - **Names.** Most rows have no name, so the app shows "Rest area" and the road.
- **Limits:**
  - No list has every stop. Fuel stops, and service centres outside New South Wales, come from OpenStreetMap, which volunteers keep up to date. It misses some stops and some facts.
  - The app does not know opening hours, whether a rest area has closed since the list was made, or whether a truck of a given size can get in.
  - The app does not know the legal work and rest hours, and it does not record rest breaks. A stretch or a stop in the app is not an entry in a work diary.
  - Stops open, close and change after the map is made. The app shows the date it was made.
- **Taking the national list off the map.** One switch does it: `USE_NATIONAL_REST_AREAS` in `scripts/map/sources.ts`. Set it to `false`, run `npm run map:data`, then `npm test`, and publish. Rest areas outside New South Wales then come from OpenStreetMap again: about 1,100 of them, in place of the national list's 3,787. The national list's credit leaves the app. A test will ask for the numbers in this checklist to be updated. It is a developer job of a few minutes.
- **What you need to do:**
  - Ask a few drivers to check the stops they know well, in more than one state.
  - Settle the national list's licence ([item 25](#25-the-map-credits-and-licences)).
  - Have the map made again every few months ([Part 8](#part-8-keeping-it-current-after-launch)).
  - Ask your road safety adviser whether "follow the signs" is enough.

### 28. Location

- **What the app does now:** "Near me" on the Stops map first asks the driver in plain words. Then the phone asks its own question. The phone works out where it is once. The app uses that to put the closest stops first, and keeps it only while the Stops screen is open. It is never saved and never sent. The app does not follow the driver. The Privacy screen has a switch to take the yes back. A phone-browser test checks that nothing leaves the phone in the demo, "Near me" included.
- **"Open in maps"** hands the stop's position to the phone's own maps app, so the driver can get directions. That app is not ours and has its own privacy rules. We do not hand it the driver's position.
- **What you need to do:** ask your privacy lawyer whether the wording is enough, and what the privacy policy should say about location even though it never leaves the phone. Try "Near me" on a real phone ([item 24](#24-built-but-not-yet-tried-for-real)).

### 29. The pit stop, the lap and the moving pictures

- **The pit stop** is now steps 1 and 2 of the day's list: check in, then stretch. Drivers no longer see the words "pit stop" ([Part 13](#part-13-step-by-step)), and since the three lights the list is one tap from Today, under "More for today" ([Part 14](#part-14-three-lights-one-change)). The stretch offers a routine to suit the point in the shift. It goes gently after a rough check-in answer: when a driver says their body does not feel right, it offers slow breathing only and shows the "See your GP" card again. These rules are section 16 of the review sheet, with two questions for the reviewer.
- **The meal line** on the stretch's finish screen comes from the shift tips (section 11 of the review sheet).
- **The moving pictures** are simple drawings made for the demo. Nobody with training has checked that each one shows its move safely. Section 15 of the review sheet lists all 29, what each is meant to show, and where a drawing falls short of its words. Real photos or video can replace them one step at a time. The switch `animatedRoutines` keeps the drawings still.
- **The lap of Australia** turns points into distance: 1 point is 1 km. It has nothing to do with where the driver really is. The lap is 14,910 km of real highway, worked out from the road data, through 99 real towns. It is not a suggested drive.
- **Points are still only for taking part.** The check-in and the stretch give no points of their own. A test checks that they earn exactly what their parts earn.
- **What you need to do:** have a clinician and a physio review sections 14 to 16 of the review sheet. Try the stretch with drivers. Is five minutes right? Are the three answers to "Where are you at?" the right ones?

---

## Part 11. After the evidence review

Added on 10 December 2026. What these parts are, and the choices made for them, is in [PLAN.md](PLAN.md), section 12. Each has its own off switch in `app.settings.ts`: `snoreCheck`, `gpList`, `longHaul`, `phoneCoaching` and `evidencePage`.

### 30. The snore check: is it still "general wellbeing"?

- **What the app does now:** Body check has a snore check. It asks five yes-or-no questions about snoring and tiredness. Any "yes" shows an amber light and the "See your GP" card. A "yes" to nodding off at the wheel shows a red light, the "See your GP soon" card and the "Sleepy? Stop and rest" card. "No" to everything shows no light, and says questions like these miss a lot of sleep apnoea. The screen says twice that it is not a test and not a diagnosis. It gives no score.
- **Why it is there:** in one Australian study, a home sleep test found about 4 in 10 long-distance drivers were likely to have sleep apnoea, and fewer than 1 in 20 had been told.
- **The risk:** the app's rule is "general wellbeing only, no diagnosis". Asking about the signs of a named condition sits close to that line, and may matter under the TGA's rules ([item 3](#3-is-the-app-a-medical-device-tga-rules)).
- **What you need to do:**
  1. Show the snore check to the regulatory adviser along with the other screens in item 3.
  2. Have a GP or sleep physician answer questions 35 to 41 on the review sheet (section 20). The first is whether to use a tested questionnaire in place of our five questions. Those belong to other people and need permission.
  3. Decide whether it stays in the public demo until both have looked. To take it out, set `snoreCheck` to `false` in `app.settings.ts`. The snoring tip in the shift tips, and the snore question the AI coach offers, are separate: they are in sections 11 and 8 of the review sheet.

### 31. What the app says about licences

Drivers fear that a sleep apnoea diagnosis costs them their licence. The app answers plainly, and makes no promise.

- **What the app says,** under "What happens if I get checked?" in the snore check:
  - "Licensing authorities look at each driver case by case and may ask for medical reports. A conditional licence is one option while sleep apnoea is being treated."
  - "A long-term condition that may affect safe driving has to be reported to your state licensing authority. The rules differ by state. Your GP can explain what applies to you."
- **What we found:** the two lines follow a Victorian Government health page and a New South Wales Government page, both opened and read on 10 December 2026. The national standard, "Assessing Fitness to Drive" (2022), would not open. Nor would the National Transport Commission's website or Transport Victoria's. No other state was checked.
- **Left out:** the New South Wales page also says a licence may be varied, suspended or cancelled in some cases. The app does not say that. Question 40 on the review sheet asks whether it should.
- **The AI coach** is told never to say what snoring or sleep apnoea could mean for a licence. It says that is one for the driver's GP.
- **What you need to do:**
  1. Check both lines word for word against the current national standard for commercial drivers, with a GP who does driver medicals.
  2. Check that both lines are true in every state and territory.
  3. Ask a lawyer whether the app should say anything at all about a driver's duty to report.

### 32. The privacy promises the app now makes

The review says drivers hold back when they think an employer or a licensing authority might see their health information. So the app now says who can see what, in one line, on the screens where it matters.

- **What the app says:**
  - Welcome screen: "Your numbers are yours. Your employer never sees them." "Not part of your driver medical." "Download or delete everything, any time."
  - Consent screen and Privacy screen: "The app never sends anything to the doctor who does your medical, or to a licensing authority."
  - Driver medical screen: "A reminder only. The app never sends anything to the doctor who does your medical, your employer or a licensing authority."
  - Snore check: "Only you can see your result. The app never sends it to your employer, a licensing authority or a doctor."
  - My GP list: "Only you can see this. The app never sends it to a GP, your employer or anyone else."
- **Why they are true today:** nothing in the app sends health information to an employer, a doctor or a licensing authority. No employer or coach access exists yet. The two new tables are locked so only their owner can read them, and tests check that. The AI coach is not sent the snore check result or the GP list ([AI-DATA.md](AI-DATA.md)).
- **Where "never" could be wrong:**
  1. **A court or a regulator.** A subpoena, a court order or a regulator's notice could force whoever runs the service to hand over what the server holds. The app's words are about what the app does, not about what the law can require.
  2. **The people who run the server.** "Only you can see it" means no other user of the app. Someone holding the server's master key can read the database. This was already true in Phase 1.
  3. **Phase 2 (coaches).** The plan lets a coach see a driver's information if the driver says yes. The snore check and the GP list say "Only you", with no exception. So coaches must not see them, or the wording and the consent must change first.
  4. **Phase 3 (fleets).** Company totals must leave out snore check results and GP list counts, even for groups of 10 or more. "Six drivers at this depot were told to see a GP about snoring" is the kind of total that could change how a depot is treated.
- **What you need to do:** ask your privacy lawyer whether these promises can be made as written, and what the privacy policy must say beside them. Tell me the answer to question 14 in [Part 3](#part-3-open-questions-for-you) before Phase 2 is built.

### 33. The GP list and its reminder on Today

- **What the app does now:** when a light says "see your GP", it goes on the driver's GP list. The list lays the visit out as four numbered steps: book a visit, take your numbers, questions you could ask, and tell the app when you have been. The driver can tap "I've booked a visit", "I've been" or "Stop reminding me". On Today a GP reminder sits straight under the three lights ([item 50](#50-where-a-gp-reminder-sits-and-what-gets-the-main-button)). Nothing on the list earns points.
- **It adds no new health advice.** The list repeats what the lights already said. The safety cards still show with every red reading, whatever is on the list or put off.
- **Every number is our own choice:** how long "Not now" lasts, when the app asks "Been to the GP yet?", and how long something stays quiet after "I've been". They are in sections 21 and 22 of the review sheet (questions 42 to 54).
- **The lights behind it have not changed.** Whether a red light on weight or waist is the right message is still question 12 on the review sheet. With the GP list, those lights now also lead to a reminder.
- **What you need to do:**
  1. Have a GP answer questions 42 to 54.
  2. Watch drivers use it. Is one card at a time right? Does "Been to the GP yet?" read as care, or as nagging?
  3. Decide about reminders (question 13 in [Part 3](#part-3-open-questions-for-you)).

### 34. Free phone coaching: the numbers and the rules

- **What the app does now:** a screen under More, also linked from the GP list, lists free health coaching services that state governments pay for. Most are run for them by a health charity or a company. Each has a button to ring it. The app refers nobody and tells the services nothing.

  | Where | Service | Number in the app |
  | --- | --- | --- |
  | New South Wales | Get Healthy Service | 1300 806 258 |
  | Victoria | Life! program | 13 74 75 |
  | Queensland | My health for life | 1800 006 445 |
  | South Australia | Better Health Coaching Service | 1300 822 953 |
  | Western Australia | Better Health Coaching Service | 1300 822 953 |
  | Tasmania, ACT and Northern Territory | 1800PREVENT (Diabetes Australia), an information line | 1800 773 8368 |

- **What we found:** each number was read on the service's own website on 10 December 2026. Each service has its own rules on who can join: age, weight, a risk score, where you live. The app gives one short line for each and says "Ring and ask". Programs for Tasmania, the ACT and the Northern Territory could not be confirmed. The Western Australian website gives two different sets of rules (row 14 under [Where sources disagree](#where-sources-disagree)).
- **Not checked:** whether these services want to be listed in an app, whether a driver who lives in one state and works in another can join, and whether calls booked for set times suit drivers at all.
- **What you need to do:**
  1. Ring or look up every number again just before launch.
  2. Ask each service whether it is happy to be listed, and how it handles drivers who are rarely home.
  3. Have a clinician answer questions 55 to 60 on the review sheet (section 23).
  - To take the screen out, set `phoneCoaching` to `false`.

### 35. The evidence page and what may be claimed

- **What the app does now:** "Why it is built this way", under Settings, sets out eleven findings from studies of driver health programs, and what the app does about each. It says: "No app like this one has been proven to work."
- **What we found:** the page started from the rapid evidence review done for this project (December 2026). Each figure was then checked against the paper's own published summary. Where the review and a paper differed, the page follows the paper. Seventeen papers are listed. Nine were read in full. For the other eight, only the summary was read. One finding was added with the three lights, from a 2026 review of 6 studies: drivers keep apps that are quick and fit the shift. I found that paper myself through PubMed. It was not in the evidence review.
- **One paper says more than its own summary.** For the pooled 2024 review, the page follows the full paper (row 16 under [Where sources disagree](#where-sources-disagree)).
- **Be careful with two findings.** The "five times" crash figure comes from one United States trucking company where treatment was required by the employer. It is a look back at records, not a trial. The night-shift meal studies were of healthy young adults in a sleep laboratory, not truck drivers. The page says both.
- **What you need to do:**
  1. Check every "found" line against its paper (section 24 of the review sheet, questions 61 to 65). You know this research better than I do.
  2. Keep all marketing inside what this page says. A claim that the app prevents, detects or treats anything would also matter under the TGA's rules ([item 3](#3-is-the-app-a-medical-device-tga-rules)).
  3. Decide whether drivers should see the page, or only fleets and coaches. To take it out, set `evidencePage` to `false`.

### 36. Measuring whether it works

This is the honest gap. I found no trial that tested an app like this with Australian truck drivers.

- **What the app does now:** nothing. It collects no usage statistics and measures no results. That was a privacy choice.
- **What the studies suggest is worth measuring:** whether drivers keep using it past 6 and 12 months, because most programs had faded by then. Whether a red light leads to a GP visit, and a snore check to a sleep study and treatment. And who is missing: almost all the drivers studied were men at larger companies. The studies say little about women, owner-drivers, or drivers who speak a language other than English.
- **What it would take:** a research plan, approval from a human research ethics committee, and a separate, clear consent from each driver for research use. None of that is built. The GP list ("booked", "been") could give counts, but only with that consent, and only ever as totals.
- **What you need to do:** decide who would run an evaluation and when. Tell me before Phase 3, because the fleet portal is where group totals are built.

### 37. Exercise: nothing harder without screening

- **What the app does now:** one new routine, "Brisk bursts walk": five minutes of walking, with three short brisk bursts at an effort where "you can still talk". No routine in the app asks for a hard, out-of-breath effort. The others are stretches, an easy walk, slow squats and calf raises, and breathing.
- **What we found:** a pilot study of 44 delivery drivers in Brisbane found one short, hard exercise session three times a week improved fitness. It began with supervision. The app has no supervision, so it does not copy it. Australian sources disagree on who should see a doctor before starting to exercise (row 13 under [Where sources disagree](#where-sources-disagree)).
- **What you need to do:** have a physio or exercise physiologist answer questions 29 to 31 on the review sheet (section 14): whether to offer anything harder, and what screening should come first. A set of six screening questions exists (the Adult Pre-Exercise Screening System). It is other people's work and would need to be credited properly.

---

## Part 12. The front door

Added on 10 December 2026. What these parts are, and the choices made for them, is in [PLAN.md](PLAN.md), section 13. Each has its own off switch in `app.settings.ts`: `startingCheck`, `whereYouStand`, `tiredNow` and `demoFreshStart`. Updated on 11 December 2026: the two lights became three, and the items below say what the app does now.

### 38. The public demo now takes a visitor's own answers

- **What the app does now:** the welcome screen has two buttons. "See a driver one month in" opens the made-up driver, as before. "Start the 2-minute sleep check" lets a visitor go through the app as themselves: the consent screen, their usual week, their last sleep, the snore check questions, and anything they log afterwards.
- **Where their answers go:** nowhere. The demo has no server. What a visitor enters is kept in the browser on their own phone. Every screen says "Demo. Saved on this phone only." The consent screen says: "The health information in it is still waiting for a clinical check." Starting again, opening the made-up driver or leaving the demo wipes it. So does "Delete" under Privacy.
- **The risk:** a real person can now get a real-looking result, such as a red sleep light or "Worth raising with your GP", from wording no clinician has signed off. Before this, the public link could only show made-up numbers.
- **Not checked:** whether a demo that keeps a visitor's answers on their own phone, and sends them nowhere, needs anything more under privacy law than the consent screen it shows now. That is a question for your privacy lawyer ([item 4](#4-privacy-law)).
- **What you need to do:** decide whether you are comfortable with this while the clinical review is still to come (question 17 in [Part 3](#part-3-open-questions-for-you)). To turn it off, set `demoFreshStart` to `false` in `app.settings.ts`. The public link then shows the made-up driver only.

### 39. The first check and "Where you stand"

- **What the app does now:** a new driver gets five short steps: the consent screen, their usual week, one tap for how long their last sleep was, the five snore check questions, and "Where you stand". Then Today opens. The app no longer asks the driver to pick a program: it starts one quietly, by the same rules, and the driver can swap it under Programs. Every health question can be skipped. Nothing from the check is saved until the driver taps "Save and carry on".
- **It adds no new numbers.** The sleep light uses the cut-offs already in the sleep section. The snore check is the one from [item 30](#30-the-snore-check-is-it-still-general-wellbeing), with the same result and the same cards. Only its result is kept, never the answers.
- **Our own choices, all for review:** a sleep light from a single sleep, which the screen says in words. No "See your GP" card on this screen for one short sleep. Sleep in whole hours, from "3 or less" to "10 or more". Which program is started first. They are questions 69 to 71 on the review sheet (section 25).
- **The slogan and the goal** are a promise of sorts: "Sleep better. Feel better. Stay on the road." Nobody has shown that this app does that ([item 35](#35-the-evidence-page-and-what-may-be-claimed)). The line under it now reads "Know where you stand on sleep, diabetes risk and blood pressure. Then change one small thing at a time." Question 73 on the review sheet asks whether both are fair.
- **What you need to do:**
  1. Have a clinician answer questions 66 to 75 on the review sheet.
  2. Show the welcome screen and "Where you stand" to the regulatory adviser along with the other screens in [item 3](#3-is-the-app-a-medical-device-tga-rules).
  3. Watch five drivers open the app for the first time. Does the sleep check take about two minutes? Can each of them say, afterwards, what the app is for?
  - To take the first check out, set `startingCheck` to `false`. Set-up is then the consent screen and the usual week only.

### 40. The lights show the worst in each group

- **What the app does now:** Body check is laid out in three groups, each with one light. "Sleep" covers sleep hours and the snore check. "Diabetes risk" covers the diabetes risk check, waist and weight. "Blood pressure" is blood pressure on its own. Each shows the worst light in its group, with the words "Good", "Keep an eye on it" or "Act on this". The same three lights are the box at the top of Today ([item 47](#47-today-is-three-lights-and-one-change)). "Where you stand", at the end of the first check, shows the sleep light and says the other two come next. (There were two groups, "Sleep" and "Waist and heart", until the three lights.)
- **It is not a score.** No number is worked out, and nothing is added up. A group with nothing checked shows "No light yet".
- **The risk:** a green light on a group can look like an all-clear when part of the group has not been checked. On Body check each number that is not checked yet shows that in its own row, right under the group's light. The box on Today says "1 not checked yet" beside a light when one of its checks is still to do. Waist and weight are optional, so they never hold the "Diabetes risk" light back. The snore check never gives a green light, so "Sleep: Good" always comes from sleep hours alone.
- **Waist and weight sit under "Diabetes risk".** So a red waist or a red weight turns that light red, even when the diabetes risk check itself came out low. On Body check each number keeps its own light under the group's, so a driver can see which number it comes from. Question 66 on the review sheet asks whether that is right.
- **Also for the regulatory adviser:** rolling several readings up into one light is a step closer to "interpreting" a person's health than showing each reading on its own ([item 3](#3-is-the-app-a-medical-device-tga-rules)).
- **What you need to do:** have a clinician answer questions 66 and 67 on the review sheet. To go back to one flat list of numbers, set `whereYouStand` to `false`.

### 41. Today has less on it: check that nothing got lost

- **What moved:** the quick check-in is step 1 of the day's list, and opens on its own screen. The lap of Australia and the tip for the day are on the finish screen after a stretch. Meal times are at the top of the Food guide. Habits are under More, as "Your one change". Points and the streak are one row at the bottom of Today, in words. Nothing was removed from the app. Since the three lights, the day's list is itself one tap from Today, under "More for today" ([item 47](#47-today-is-three-lights-and-one-change)).
- **Your brief put the check-in on the Today screen.** It is now two taps away: "More for today", then step 1. That is question 18 in [Part 3](#part-3-open-questions-for-you).
- **Only one check is asked for at a time.** A driver who taps "Not now" on a check is not asked for that check again for 14 days, and the next thing takes its place. Its light stays on the screen as "Not checked yet", so it is never hidden ([item 50](#50-where-a-gp-reminder-sits-and-what-gets-the-main-button)).
- **"Tired right now?" is new,** and repeats advice already in the app: stop and rest, a short nap, a walk before driving again, and the snore check if it happens a lot. Like every screen, it is behind the "Are you parked?" check. Question 72 on the review sheet asks whether anything is missing.
- **Safety has not changed.** The safety cards still show with every red reading. The parked check, the big buttons and the text sizes are as before, and the tests for them now cover the new screens.
- **What you need to do:** try it with drivers. Do they find the check-in? Do they miss anything that moved? To take the row out, set `tiredNow` to `false`.

---

## Part 13. Step by step

Added on 10 December 2026, after you said the app was still confusing and asked for it to be step by step. What changed, and the choices made, is in [PLAN.md](PLAN.md), section 14. No health number, light or safety card changed. This part is about the order things are shown in. Updated on 11 December 2026: the numbered list moved off Today to its own screen, and the items below say what the app does now.

### 42. The day's steps are one numbered list

- **What the app does now:** the day has one list called "Today's steps", with one count ("2 of 5 done"). Step 1 is the check-in. Step 2 is the stretch. Steps 3, 4 and 5 are the day's three small things, in the order of a shift, each ticked with one tap. The next step is opened up and holds the only main button on the screen. Since the three lights the list is on its own screen, "More for today", one tap from Today, and the row that opens it shows the count.
- **The same numbers carry through.** The check-in and the stretch say "Step 1 of 5" and "Step 2 of 5" at the top. The finish screen says how many of the day's steps are done and what comes next.
- **Checked by tests:** neither Today nor "More for today" ever has more than one main button. The count on Today's row matches the count inside the steps. A step that is done can still be opened. The check-in and the stretch lead back to "More for today".
- **Not checked:** whether drivers find it clear, or whether they open "More for today" at all. Nobody outside the build has used it. The counts for the Today screen, before and after, are in [PLAN.md](PLAN.md), sections 14 and 15.
- **What you need to do:** watch five drivers use it for a week. Do they find "More for today"? Do they finish step 1? Do they tick the small things, or leave them once their one change is ticked?

### 43. One other thing at a time: the order, and what waits

- **What the app does now:** Today asks for one thing at a time, and that one thing holds the main button. The order changed with the three lights, and is set out in [item 50](#50-where-a-gp-reminder-sits-and-what-gets-the-main-button). "Not now" still puts off the one thing on show for 14 days, and the next takes its place. A "See your GP soon" reminder comes back after 3 days, as it did before.
- **"See a doctor today" is the exception.** It sits above everything on Today and has no "Not now".
- **What this means in practice:** a driver who never taps "Not now" and never acts sees the same card every day. With the numbered list switched back on (`threeRisks` set to `false`), the older order applies: a GP reminder first, then one check at a time, under the day's steps.
- **Where the GP reminder sits.** In the step-by-step layout a "See your GP" reminder sat under the day's steps, below the first screenful. Since the three lights it sits straight under the lights, on the first screenful ([item 50](#50-where-a-gp-reminder-sits-and-what-gets-the-main-button)).
- **The driver medical is not part of this.** Its countdown is a row of its own near the bottom of Today, once it is amber, red or overdue, as it was before. It is always on show, no other reminder hides it, and it cannot be put off.
- **Safety has not changed.** The safety cards still show with every red reading and on the GP list, whatever is on offer or put off on Today.
- **What you need to do:** tell me if the order is right (question 21 in [Part 3](#part-3-open-questions-for-you)). Have the clinician look at it with questions 53 and 74 on the review sheet.

### 44. What moved, and what came off Today

- **The lights** were two tiles at the top of Today, then one quiet row near the bottom. Since the three lights they are one box at the top of Today: "Sleep", "Diabetes risk" and "Blood pressure". A tap on a light opens its check, or Body check once the check is done.
- **Why the lights stay on Today.** Not every red light has a reminder on Today. By an earlier choice, a red sleep light does not go on the GP list (question 43 on the review sheet). And a GP reminder goes quiet after "Not now" (14 days), "I've been" (90 days) or "Stop reminding me" (180 days), even if the light is still red. The box keeps all three lights in sight on Today whatever is put off.
- **The first-week goal** ("5 days out of 7") is no longer a card on Today. It shows on the finish screen after a stretch, where a day gets counted. A ticked change counts as a day too.
- **The words "pit stop"** are gone from what drivers see. It is "Check in" and "Stretch" now. The name lives on in the settings switch and the review sheet's section 16.
- **The risk, now gone:** in the step-by-step layout the lights row was below the first screenful. The three lights are at the top.
- **What you need to do:** tell me what you want done with the first-week goal (question 22 in [Part 3](#part-3-open-questions-for-you)).

### 45. The GP list as four steps

- **What the app does now:** when something is on the list, the screen shows it and then "Your visit, step by step": 1 Book a visit, 2 Take your numbers, 3 Questions you could ask, 4 Tell the app when you have been. The main button is on the next step: "I've booked a visit" first, then "I've been". "Stop reminding me" sits under the steps.
- **It adds no new advice.** The wording of the questions, the safety card on top, the phone line for finding a GP and every timing number are as they were. The four step names are new wording, in `health-content/follow-up.ts`, marked for review.
- **What you need to do:** have the GP reviewer read the four step names with section 21 of the review sheet.

### 46. The "This demo has changed" question

- **What the app does now:** the demo keeps what a visitor did on their own phone. So someone who tried an earlier version would open the new one half-way through, and miss the new first-time path. They are asked once: "This demo has changed. It is now built around three lights: sleep, diabetes risk and blood pressure. Want to see it from the start, as a new driver?" "Start from the beginning" wipes the demo from their phone and shows the welcome screen. "Keep going" changes nothing. Either way it is not asked again. Anyone who tried the demo before 11 December 2026 will be asked.
- **Only the demo asks.** A driver with an account never sees it. It comes after the "Are you parked?" check, like everything else.
- **What you need to do:** nothing, unless you would rather it did not ask (question 23 in [Part 3](#part-3-open-questions-for-you)). To change when it asks, a developer changes one name: `DEMO_TOUR` in `src/lib/prefs.ts`.

---

## Part 14. Three lights, one change

Added on 11 December 2026. You said you did not think truckies would spend time on the app, and that the whole point is to improve the risk of diabetes and high blood pressure, and sleep. What changed, and the choices made, is in [PLAN.md](PLAN.md), section 15. One switch in `app.settings.ts`, `threeRisks`, turns all of it off and puts the step-by-step layout back.

No light changed its cut-offs, and no safety card changed. Two habits and the lines under the one-change habits are new health wording. They are section 26 of the review sheet.

### 47. Today is three lights and one change

- **What the app does now:** the Today screen has one box at the top with three lights: "Sleep", "Diabetes risk" and "Blood pressure". Under it comes the one thing to do now, which holds the only main button. For a new driver that is the next of three checks. Once the checks are done it is "Your one change this week": one small habit, ticked with one tap a day. Below that are "Tired right now?", the driver medical countdown, "More for today" and "Your progress".
- **What moved.** Nothing was removed from the app.

  | Was | Where it is now |
  | --- | --- |
  | "Today's steps" on Today: check in, stretch and the three small things | One tap away, behind the "More for today" row. The row shows the count ("1 of 5 done"). |
  | Habits under More, up to five at a time | "Your one change" under More, and the card on Today. One at a time. |
  | Picking a program at the end of set-up | The app starts one quietly, by the same rules. The driver can swap it under Programs. |
  | Waist as one of the first checks | The diabetes risk check asks for a waist size range. A measured waist is asked for later, with the monthly service. |

- **Your brief put three small tasks and a one-tap check-in on the Today screen.** Both are now one tap from it. That is the biggest change from what you first asked for, so it is question 18 in [Part 3](#part-3-open-questions-for-you).
- **Checked by tests:** Today never has more than one main button: for a brand-new driver, part-way through the checks, with a GP reminder on show, and for the made-up driver. Nothing is hidden: a check that is put off, a GP reminder and a check that is due again each stay on the screen as a row.
- **Measured, not tested with drivers:** for a new driver the Today screen went from about 150 words and 2.5 screens long to about 115 words and 2 screens, with the main button on the first screen. That was measured on one phone size (a Pixel 7), with the text size the app starts with. With the biggest text the button takes a short scroll to reach. The figures are in [PLAN.md](PLAN.md), section 15. Nobody outside the build has used it.
- **What you need to do:** watch five drivers use it for a week. Do they tick their one change? Do they ever open "More for today"? To go back to the numbered list on Today, set `threeRisks` to `false`.

### 48. What the first screen now says the app is for

- **What the app says:** the welcome screen reads "Know where you stand on sleep, diabetes risk and blood pressure. Then change one small thing at a time." Today names the three lights. The one change is offered "For your sleep", "For your diabetes risk" or "For your blood pressure".
- **Why:** you said the whole point is to improve the risk of diabetes and high blood pressure, and sleep. Before this the first screen spoke of "waist and heart".
- **The risk:** your rule is "general wellbeing only". The more plainly an app is about named conditions, the less it looks like general wellbeing under the TGA's rules ([item 3](#3-is-the-app-a-medical-device-tga-rules)). The app gives no diagnosis and no medicine advice, and it never says a habit will change a light: each line says "can" or "helps", and a test checks for promise words. But suggesting a habit because a light is amber or red is a step past showing a number.
- **Not checked:** what a regulatory adviser makes of it.
- **What you need to do:**
  1. Show the welcome screen, Today and the one-change screen to the regulatory adviser, with the other screens in item 3.
  2. Have the clinician answer questions 66, 67 and 73 on the review sheet.
  3. Keep marketing inside what "Why it is built this way" says ([item 35](#35-the-evidence-page-and-what-may-be-claimed)).

### 49. The three checks, and the minutes they are said to take

- **What the app does now:** each light has one first check.

  | Light | Its first check | Said to take | Where it happens |
  | --- | --- | --- | --- |
  | Sleep | One tap for how long the last main sleep was, then the five snore check questions | About 2 minutes | In the first run, straight after the consent screen and the usual week |
  | Diabetes risk | The diabetes risk (AUSDRISK) questions | About 3 minutes | Offered on Today |
  | Blood pressure | One reading from a machine | About 1 minute | Offered on Today, after the diabetes risk check |

- **The welcome screen adds them up:** "About 6 minutes in total, done once."
- **Nobody has timed them.** The minutes are my own estimates (question 75 on the review sheet). The diabetes risk check also still waits on the department's permission ([item 1](#1-ausdrisk-written-permission)). With `ausdriskInApp` set to `false` the app sends the driver to the official tool and asks for their score, so the three minutes would need checking again.
- **Blood pressure needs a machine.** The card says: "No blood pressure machine? Some pharmacies can check it for you. Skip it if you cannot get to one." "Not now" puts the check off for 14 days. The light then stays on Today as "Not checked yet", and the app moves on to the one change.
- **Waist is no longer one of the first checks,** and weight never was. Both still count toward the "Diabetes risk" light once they are logged (question 68 on the review sheet).
- **What you need to do:** time the three checks with a few drivers, and tell me the real numbers. Have the clinician answer questions 68 and 75.

### 50. Where a GP reminder sits, and what gets the main button

- **What the app does now:** Today's one main button goes to the first of these that applies.
  1. "See a doctor today" or "See your GP soon".
  2. The next first check that has not been done or put off.
  3. Any other GP reminder: a routine "See your GP", or "Been to the GP yet?".
  4. The one change: pick one, then look back after a week, then tick today.
  5. A check that is due again: the yearly snore check, the yearly diabetes risk check, or the monthly service one number at a time.
- **"See a doctor today"** sits above everything, the lights included, and has no "Not now".
- **Every other GP reminder sits straight under the three lights,** on the first screenful. In the step-by-step layout it was below the day's steps, where a driver had to scroll to see it.
- **A health-safety choice for you.** While a first check is still to do, a routine "See your GP" reminder is one amber row under the lights, and the check holds the main button. Once the checks are done or put off, the reminder becomes the main card. I chose this because a new driver often gets a "See your GP" from the snore check in their first two minutes, and I did not want that to stop them finishing the other two checks. The other way round is a small change. It is question 21 in [Part 3](#part-3-open-questions-for-you) and question 74 on the review sheet.
- **A check that is due again waits for the day's tick.** It is one quiet row until today's change is ticked, and then opens into a card with the main button.
- **Safety has not changed.** The safety card still shows with every red reading, on the reading's own screen and on the GP list, whatever Today is asking for.
- **What you need to do:** tell me if the order is right. Have the clinician look at it with questions 53 and 74 on the review sheet.

### 51. One change a week

- **What the app does now:** when the checks are done, Today suggests one habit for the light that needs it most: a red light first, then an amber one, in the order Sleep, Diabetes risk, Blood pressure. The driver can start that one or pick any other. From then on the card has one button, "Did it today", and a strip showing the week day by day. After seven days it asks: "Keep it going for another week, or try a different one. Either is fine." It never calls a week a failure.
- **The habits on offer.** The first in each row is the one the app suggests.

  | Light | Habits | The line under the first one |
  | --- | --- | --- |
  | Sleep | "No caffeine 6 hours before sleep", "Dark, cool place to sleep", "Screens off 30 minutes before sleep" | "Caffeine can keep you awake for hours after your last cup." |
  | Diabetes risk | "No sugary drinks today", "10-minute walk at a stop", "Fruit or veg with a meal" | "Water instead of soft drinks and energy drinks is an easy way to cut down on sugar." |
  | Blood pressure | "No salt added to my food today", "10-minute walk at a stop", "No alcohol today" | "Too much salt can raise blood pressure." |

- **Two habits are new:** "No salt added to my food today" and "No alcohol today". The second comes with a line of care that is my own, not from a source: "Drink heavily most days? Talk to your GP before you cut right back." (questions 78 and 79 on the review sheet, and question 26 in [Part 3](#part-3-open-questions-for-you)).
- **No promise is made.** A 2024 review of 19 studies found driver health programs did not shift blood pressure, weight or sleep. So the card never says a habit will change a light. A test checks every line for promise words, medicine words and result words.
- **"One at a time" rests on thin evidence.** A 2026 review of 6 small studies overseas reports that drivers dropped tools that needed frequent input. Its authors recommend very short tasks. Nobody has tested one change a week.
- **Points.** A tick earns the 5 points a habit always did, once a day. Nothing is earned for a light changing colour. "Undo" takes the tick back and leaves the points, as it always has for habits.
- **"Days in a row" has not changed.** It counts days with a check-in. A ticked change counts as showing up for the welcome back, the first-week goal and the trophies that count weeks, but not for the streak (question 25 in [Part 3](#part-3-open-questions-for-you)).
- **No new kind of information is kept, and nothing new is sent to the AI coach.** The one change is a habit and its ticks, which the app already kept. The consent wording did not change. A driver who has switched on "activity" for the AI coach was already sending a count of habits ticked ([AI-DATA.md](AI-DATA.md)). The three lights are not sent.
- **What you need to do:** have a clinician, with a dietitian, answer questions 76 to 83 on the review sheet (section 26). Watch whether drivers keep ticking past the first week.

### 52. The made-up driver looks different

- **What the app does now:** with the three lights switched on, the made-up driver has all three checks done, one change on the go ("No sugary drinks today", three days ticked this week), and a GP visit already booked, so no GP reminder shows on Today. With them switched off, the made-up driver is as before: four habits at once, and the numbered list on Today. Everything about this driver is still invented.
- **What you need to do:** nothing. If you show the demo to someone who saw it before, they will be asked once whether to start again ([item 46](#46-the-this-demo-has-changed-question)).

---

## Later, not built

You asked for these to be listed and not built: **wearables, voice mode, health check stations, and app store versions.**

Also worth doing later: text-message sign-in, reminders (if drivers want them, and only when parked), an Australian-hosted route for the AI coach, real exercise videos, more languages, and password reset.

Ideas that came with the upgrade: stops along a planned trip (it needs a route-planning service), opening hours and fuel prices at stops (they need a paid data feed), and letting drivers report a stop that has closed or changed.

Ideas that came from the evidence review: home sleep test kits through a clinical partner, a one-page summary a driver can print for their GP, one opt-in reminder a day, workplace features for supervisors (inside the "groups of 10 or more" rule), and a research consent so the app can be properly evaluated.

An idea that came with the three lights: a ticked change that keeps the streak going. It needs the points rules changed on the phone and in the database.

What would make the biggest difference next, and what each needs from you, is in [PLAN.md](PLAN.md), section 14. What the three lights left undone is in section 15.

Still to come in the plan: **Phase 2** (coach console, challenges, the optional social feed) and **Phase 3** (fleet portal with group totals only, rewards).
