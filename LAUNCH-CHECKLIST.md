# Launch checklist and open questions

Everything to settle before real drivers use Truckie Health, and the questions that are still open.

Written on 9 December 2026, at the end of Phase 1 (the driver app).

## Read this first

- **The app is a demo.** It is built to be shown to people with made-up data. It is not ready for real health information.
- **This is not legal advice.** The legal points below came from search summaries or from memory, because the regulators' websites could not be opened from the build machine. Each one needs a lawyer or the regulator itself.
- **No health content has been clinically reviewed.** On 9 December 2026, 0 of 17 sections were signed off. The top of the [review sheet](health-content/REVIEW.md) always shows the current count.
- Every source was looked at on 9 December 2026. Web pages change, so check again before launch.
- Most items say what we found, what the app does now, and what you need to do.

## The short list

**Before you share the demo with anyone outside the team:**

1. Have the department's written permission for the diabetes risk (AUSDRISK) questions, or switch them off. It is one setting. ([item 1](#1-ausdrisk-written-permission))
2. Decide whether the food guide may name real businesses in a public demo. ([item 7](#7-business-names-in-the-food-guide))
3. If the AI coach is switched on, read a good sample of real answers first. ([item 14](#14-ai-coach))

**Before any real driver uses it:**

4. Check the AUSDRISK questions word for word against the official form. ([item 2](#2-ausdrisk-check-every-word-against-the-official-form))
5. Get advice on whether the app is a "medical device". ([item 3](#3-is-the-app-a-medical-device-tga-rules))
6. Get a privacy lawyer to check the app against Australian privacy law. ([item 4](#4-privacy-law))
7. Have a clinician review all 17 sections and answer the 26 questions. ([item 5](#5-clinical-review-of-every-section))
8. Replace or review the placeholder content. ([item 6](#6-placeholder-content))
9. Check every phone number again. ([item 8](#8-phone-numbers-and-opening-hours))
10. Finish the security and set-up jobs in [Part 2](#part-2-security-and-set-up-jobs).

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
- **What the app does now:** it uses general wellbeing wording, says results are not a diagnosis, gives no medicine advice, and points to a GP.
- **What you need to do:**
  1. Get advice from a regulatory adviser, or ask the TGA, before launch. Show them the blood pressure screen, the diabetes risk check and the AI coach.
  2. Decide whether each of those three features stays, changes or goes.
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
  - Pages to give the lawyer:
    - <https://www.oaic.gov.au/privacy/australian-privacy-principles/australian-privacy-principles-guidelines/chapter-b-key-concepts>
    - <https://www.oaic.gov.au/privacy/your-privacy-rights/more-privacy-rights/statutory-tort-for-serious-invasions-of-privacy>
    - <https://www.oaic.gov.au/privacy/privacy-registers/privacy-codes/childrens-online-privacy-code>

### 5. Clinical review of every section

- **Where things stand:** 0 of 17 sections are marked "clinically reviewed". The app is built so nothing can be marked reviewed without a named reviewer, a date and a fingerprint of the exact content checked. If the content changes afterwards, a test fails until it is reviewed again.
- **What you need to do:** review [health-content/REVIEW.md](health-content/REVIEW.md), starting with "Questions for the reviewer". Sign each section off by following "How to mark a file as clinically reviewed" in [health-content/README.md](health-content/README.md).
- [Part 4](#part-4-for-the-clinical-reviewer) below gathers the points that are easy to miss.

### 6. Placeholder content

These were made up for the demo. They are not from a source.

| What | Who should check it | Review sheet section |
| --- | --- | --- |
| The 5-minute routines (every movement, time and safety note) | A physio or exercise physiologist | 14 |
| The pictures for each routine step. There are none yet: each step shows "Picture coming soon" | Whoever makes the real pictures or videos | 14 |
| The programs (names, lengths and plans) | Replace with programs designed with coaches | 15 |
| The roadhouse and fast-food guide (every pick and light) | A dietitian, against current menus | 16 |
| The daily tasks and habits | A clinician: safe, sensible and realistic for drivers? | 12 and 13 |
| The daily check-in questions and follow-up messages | A clinician, especially Mind and Check-ups | 9 |
| The red-flag words that set off a safety card in the chats | A clinician: add words a driver would really use | 2 |
| The made-up demo driver and the sample AI replies in the demo | Nobody. They are only for the demo | |

### 7. Business names in the food guide

- **What the app does now:** the guide names real businesses: BP truck stops, Ampol, Shell, 7-Eleven, McDonald's, Hungry Jack's, KFC, Subway, Red Rooster, Oporto, Guzman y Gomez and Domino's. It gives their food a green, amber or red light. Every pick is our own guess, labelled "needs checking". None was checked against a menu or nutrition panel. The app is not connected to, or endorsed by, any of them.
- **What you need to do:** ask a lawyer whether naming and rating these businesses is acceptable. Or change the guide to general names only, such as "any servo" or "burger chains". Decide before the demo goes to a wide audience.

### 8. Phone numbers and opening hours

- **What we found:** every number and opening time in the app was read on a healthdirect or Lifeline page on 9 December 2026. Two exceptions: Quitline's hours were not checked (the app says "Check opening hours"), and the app does not say whether phone calls to these numbers are free. The app does call TIACS's counselling free, which was read on Lifeline's page.
- **What you need to do:** ring or look up every number again just before launch, and then on a regular date. The list is in section 1 of the review sheet.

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
| The demo strip and the "Try the demo" button | On. | Change `demoBuild` to `false` in `app.settings.ts`. The strip then only shows while someone is trying the made-up driver. Decide whether to keep the demo button. |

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
- **Limits:** the check relies on an honest answer. The app does not sense movement, because it collects no location. A passenger can use the app by saying so.
- **What you need to do:** ask a road safety adviser, and a few drivers, whether this is enough. Test the wording with tired readers. The time before it asks again is `askAgainAfterMinutes` in `app.settings.ts`.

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

### Choices I made that are easy to change

Tell me if you want any of these changed.

| Choice | Where it is set |
| --- | --- |
| Points: 5 for a check-in, 10 for a task, 15 for a routine, 5 for a habit, 10 for logging a body check, 20 for the diabetes risk check. Daily caps stop anyone farming points. | `src/domain/points-rules.json` |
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
| You, as admin, cannot read a driver's health entries inside the app. | The database locks |

The 13 assumptions in [PLAN.md](PLAN.md) (section 7) still stand. Tell me if any are wrong.

---

## Part 4. For the clinical reviewer

The review sheet's "Questions for the reviewer" lists 26 points, each with its section. In short:

| Topic | Questions | What they are about |
| --- | --- | --- |
| Emergencies and support | 1 and 2 | When to say "call 000" for a heart attack, and the warning-sign list |
| Blood pressure | 3 to 8 | Readings taken by the driver, "very high" and "low" readings, what counts as normal, and a new guideline on its way |
| Waist | 9 and 10 | A waist of exactly 94 or 80 cm, and people the numbers fit less well |
| Weight | 11 and 12 | Whether a red light on weight is the right message, and people BMI fits less well |
| Sleep | 13 and 14 | The cut-offs for the lights, and the "Sleepy? Stop and rest" card |
| Diabetes risk check | 15 to 20 | Permission, the word-for-word check, a waist of exactly 100 cm, which waist list, under-25s, and the result messages |
| Driver medical | 21 | The get-ready checklist, which was written from memory |
| Shift tips | 22 to 24 | Nap length, when to sleep on night shift, and caffeine with high blood pressure |
| Daily tasks | 25 | Whether to mention the Heart Health Check |
| Food guide | 26 | Business names (a legal question) |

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

### Left out on purpose

Please confirm you agree with leaving these out.

- The aspirin and other medicine advice on healthdirect's heart attack page. The app gives no medicine advice.
- Caffeine amounts in milligrams, or a number of coffees or energy drinks.
- Legal blood alcohol limits for drivers, and work and rest hours. They are set by law and differ by state and scheme.
- How often a driver medical is due. It depends on the state, licence, age and scheme, so the driver types in their own date.
- Healthy Heads in Trucks & Sheds as a helpline. No phone line could be confirmed.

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
| 8 | Alcohol | Current advice: no more than 10 standard drinks a week and 4 on any day. An older healthdirect line: 2 a day for men, 1 for women. | The AI coach is the only place the app gives alcohol advice. It uses the current advice, and is told never to state legal limits for drivers. |
| 9 | Heart attack: when to call | Heart Foundation: straight away. healthdirect: if severe, getting worse or lasting 10 minutes. | Says call now. |
| 10 | Nap length | 15 minutes; 15 to 20 minutes; up to 20 minutes. | Says 15 to 20 minutes. |
| 11 | How much caffeine is in a cup | healthdirect's cup counts do not add up against its own table. | Gives no caffeine amounts at all. The AI coach is told not to either. |
| 12 | TGA and blood pressure tracking | Listed as a wellness measure in one place. Described as a regulated device in another. | See item 3. |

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
- **Other languages.** The wording can be translated, but three things need their own work in each language: the red-flag words, the checks on the AI's answers, and the AI coach's standing instructions. See "How to add another language" in [health-content/README.md](health-content/README.md).

---

## Part 7. Things that could not be confirmed

### 21. Sources seen only as a search summary

The website blocked automated reading, so only a search-result summary was seen. Open each page in a normal browser and compare it with the app. On 9 December 2026 that was 9 of the 53 sources. The review sheet lists them under "Sources that need a second look".

| Source | What it was used for | What you need to do |
| --- | --- | --- |
| The AUSDRISK tool page (Department of Health, Disability and Ageing) | The copyright position | Item 1 |
| The AUSDRISK form, PDF | Question wording, result bands, waist wording | Item 2 |
| RACGP submission on the draft blood pressure guideline (23 October 2026) | The report of a new "elevated" category | Item 17 |
| HealthyWA, "High blood pressure" | A report that 180/110 is called very high | Open it and check. <https://healthywa.health.wa.gov.au/Articles/F_I/High-blood-pressure> |
| 24-hour movement guidelines (March 2026) | The activity wording | Item 18 |
| Australian Dietary Guidelines (2013) | General eating ideas | Item 19 |
| "Assessing Fitness to Drive", 2022 edition (Austroads) | The driver medical checklist | Check the checklist with a GP who does commercial driver medicals. <https://austroads.gov.au/publications/assessing-fitness-to-drive/ap-g56> |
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
- **Websites that would not open:** health.gov.au, eatforhealth.gov.au, tga.gov.au, austroads.gov.au, nhvr.gov.au, oaic.gov.au, diabetesaustralia.com.au, and the Heart Foundation's document store, which holds the full 2016 blood pressure guideline and its home blood pressure guide.

### 24. Built but not yet tried for real

- **The real server.** Sign-up, the locks, saving, two phones, download and delete were all tested on a throwaway copy of Supabase. Your own project in Sydney will be the first real one.
- **The "Set up the server" button** has never been pressed on a real project.
- **The AI coach** has never given a real answer (item 14).
- **Installing on a real Android phone.** The install files and offline working were tested in a phone-sized Chrome on a computer, not on a handset.

---

## Part 8. Keeping it current after launch

- **Set a review date.** Web pages change. Every source was looked at on 9 December 2026.
- **At every review:** check the phone numbers, the blood pressure guideline page, and every source the review sheet lists under "Sources that need a second look".
- **After any change to health content:** the changed section needs clinical review again. The app's checks enforce this (see [health-content/README.md](health-content/README.md)).
- **After any change to what the AI is told:** update [AI-DATA.md](AI-DATA.md) and the consent wording. A test fails until the note and the code agree.
- **When Supabase or Anthropic change their terms or prices:** read item 12 and item 14 again.

---

## Part 9. Notes for a developer

Small things that do not block a demo.

- **Supabase keys.** The app uses the new "publishable" key and falls back to the old `anon` key. Supabase says the old keys go in early 2027.
- **Database version.** `supabase/config.toml` says Postgres 17. A project on another version may need that line changed.
- **"RLS enabled, no policy".** Supabase's security adviser will list a few tables this way. That is intended: only the server may touch them.
- **GitHub's building blocks.** The workflows use `actions/checkout@v4` and friends, which still work but show an "old version" warning. Newer versions exist.
- **App size.** The app is one file of about 800 KB (about 240 KB as sent). Splitting it would make the first load quicker on slow connections.
- **Sign-in limits.** Supabase limits sign-ups to about 30 every 5 minutes from one internet address. A room full of people on one Wi-Fi could hit that.
- **Parts and their licences.** Everything the app ships is open source and free for commercial use: React, React Router, i18next and zod (MIT), Dexie (Apache 2.0), Lucide icons (ISC), and the Atkinson Hyperlegible Next typeface (SIL Open Font Licence).

---

## Later, not built

You asked for these to be listed and not built: **wearables, voice mode, health check stations, and app store versions.**

Also worth doing later: text-message sign-in, reminders (if drivers want them, and only when parked), an Australian-hosted route for the AI coach, real exercise videos, more languages, and password reset.

Still to come in the plan: **Phase 2** (coach console, challenges, the optional social feed) and **Phase 3** (fleet portal with group totals only, rewards).
