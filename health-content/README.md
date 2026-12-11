# The health-content folder

Every health number, message, question and tip the app uses lives in this folder, in one place. The app is built to read its health content from here and nowhere else.

**Nothing in this folder has been clinically reviewed yet.** Every file is marked "needs clinical review". Parts of it are placeholders made up for the demo.

## The quick version

| I want to… | Do this |
| --- | --- |
| Check the content | Read [REVIEW.md](REVIEW.md). It lays everything out as tables and lists, with the sources. |
| Change a sentence or a number | Follow "How to change a sentence" or "How to change a number" below. |
| Sign off a file as clinically reviewed | Follow "How to mark a file as clinically reviewed" below. |
| Make sure nothing is broken | Run the three commands in "After any change". |

## After any change

Run these three commands in the project folder, in this order:

```
npm run review-doc
npm run content:sync
npm test
```

- The first one makes [REVIEW.md](REVIEW.md) again, so the review sheet matches the files.
- The second one refreshes the AI coach's server copy of its rules (the standing instructions, the red-flag words and the reply checks). The AI coach runs on a server, and the server keeps its own copy in `supabase/functions/_shared/generated/`. It only changes if you edited `ai-coach.ts`, `red-flags.ts` or a program name, but it is safe to run every time.
- The third one runs the safety checks (called tests). If one fails, it says which rule was broken. Nothing is harmed: fix the file and run it again.

If you forget one of the first two, a test fails and tells you which command to run.

**Editing on GitHub's website?** These commands cannot be run there. They need a computer with the project on it, so this part is a job for a developer, or for a Claude Code session. If you save a change to this folder on the website and stop there, nothing breaks: the checks fail, nothing is published, and the app stays as it was until the commands are run.

## What is in this folder

| File | What it holds |
| --- | --- |
| `REVIEW.md` | The review sheet for a clinician. Made by a script. Do not type in it. |
| `README.md` | This page. |
| `safety.ts` | The "call 000", "see your GP" and Lifeline messages, the support phone numbers, and the disclaimer. |
| `red-flags.ts` | Words in a chat that set off a safety card, and the checks on the AI coach's replies. |
| `thresholds/blood-pressure.ts` | Which light (green, amber, red) each blood pressure reading gets, and the message. |
| `thresholds/waist.ts` | The same for waist measurements. |
| `thresholds/weight.ts` | The same for weight (using BMI). |
| `thresholds/sleep.ts` | The same for sleep hours. |
| `ausdrisk.ts` | The diabetes risk questions (AUSDRISK), the points for each answer, and the result messages. |
| `ai-coach.ts` | The standing instructions sent to the AI coach, and the fixed messages around the AI chat. |
| `checkins.ts` | The five one-tap daily check-in questions. |
| `medical.ts` | The driver medical reminder and the get-ready checklist. |
| `shift-tips.ts` | Meal timing and sleep tips for each kind of shift. |
| `tasks.ts` | The small daily tasks. |
| `habits.ts` | The habits a driver can tick. With the three lights switched on a driver has one at a time, picked from the ones in `one-change.ts`. |
| `routines.ts` | The 5-minute routines, step by step. |
| `routine-pictures.ts` | The moving drawing for each routine step: what it shows, and the poses the stick person moves between. |
| `pit-stop.ts` | The guided stretch, step 2 of the day's list (it was called the pit stop when it was built): which routines it offers at each point in a shift, and when it goes gently. |
| `programs.ts` | The programs a driver can follow. |
| `food-guide.ts` | The roadhouse and fast-food guide. |
| `snore-check.ts` | The snore check: its five questions, the three results, and what it says about a sleep study, treatment and licences. |
| `follow-up.ts` | My GP list: what goes on it, how long each reminder stays quiet, the names of the four steps of a visit, and the questions a driver could ask. |
| `long-haul.ts` | Built for the long haul: the first-week goal, the welcome back, the monthly service and the yearly checks. Today offers the checks one at a time. Also how long "Not now" lasts. |
| `phone-coaching.ts` | The free phone coaching services: names, phone numbers and who each is for. |
| `evidence.ts` | The "Why it is built this way" page: what the studies found and what the app does about it. |
| `front-door.ts` | The front door: the three lights ("Sleep", "Diabetes risk" and "Blood pressure") and what is in each, the first checks, their order and the minutes each is said to take, the one-tap sleep question, the "Where you stand" screen, the rules for the first program, and the "Tired right now?" help. |
| `one-change.ts` | "Your one change this week": which habits are offered for each of the three lights, the one line under each that says why, and how many days a change runs before the app asks "keep going, or try a different one?". |
| `areas.ts` | The names of the five health areas. |
| `sources.ts` | Every source used, with its link, the date it was looked at, and how well it was checked. |
| `translations/` | Other languages, when they are added. |
| `schema.ts`, `index.ts`, `localise.ts` | The plumbing that holds it together. Leave these to a developer. |
| `content.test.ts`, `review-doc.test.ts` | The safety checks for this folder. |

## The words used for status

**For a whole file** (the `review` line near the top of each file):

- `needs-clinical-review`: no clinician has signed this off.
- `clinically-reviewed`: a clinician has checked exactly this content. The file says who and when.

**For each source** (the `checked` line in `sources.ts`):

- `opened`: the page itself was read on the date shown.
- `search-only`: the website blocked automated reading, so only a search-result summary was seen. Treat it as unconfirmed.
- `not-opened`: written from general knowledge. The page was not read. Treat it as unconfirmed.
- `placeholder`: made up for the demo. Not from a source.

**In the review notes**, some points start with a label in capitals. The review sheet gathers these into one list of questions for the reviewer:

- `DECIDE`: a judgement call that needs a clinician.
- `CONFLICT`: two sources disagree.
- `ABOUT TO CHANGE`: a guideline is being revised.
- `PERMISSION`: someone's permission is needed before launch.
- `CHECK WORD FOR WORD`: the wording could not be confirmed against the official source.

**For a band** (one row of a threshold table):

- `light`: `green` (good), `amber` (keep an eye on it) or `red` (act on this).
- `action`: what else the driver sees. `none` and `mention` show only the band's own message. `gp` shows the "See your GP" card, `gp-soon` the "See your GP soon" card, and `urgent` the "See a doctor today" card.

## How to change a sentence

1. Find the sentence in [REVIEW.md](REVIEW.md). The top of its section names the file it lives in.
2. Open that file and search for the sentence.
3. Change only the words between the quote marks. Leave the quote marks, commas and brackets as they are.

   ```
   { id: 'eat-water-bottle', area: 'eat', text: 'Fill your water bottle before you roll.', shifts: WORK, when: 'start' },
   ```

   Here you would change only `Fill your water bottle before you roll.`

4. If your sentence has an apostrophe (as in "don't"), wrap the whole sentence in double quote marks: `"If something doesn't feel right, don't sit on it."`
5. Do not change the short codes: `id`, `key`, `area`, `shift`, `light`, `action`, `tel` and the like. The app uses them to find things, and saved records point to them.
6. Keep it plain. Short sentences. Everyday words. A daily task must fit in 75 characters.
7. Do not type the app's name. It comes from the settings file (`app.settings.ts`), so it can be changed in one place. Where a sentence needs the name, the file says `${appSettings.name}`, and the sentence sits inside backtick quote marks (`` ` ``). Leave that code as it is.
8. Run the three commands in "After any change".

Three files keep a version label that is saved with each driver's record. If you change them, change the label too:

- `ausdrisk.ts`: change `version` whenever a question, an answer or a point value changes.
- `snore-check.ts`: change `version` whenever a question changes, or what leads to each result.
- `ai-coach.ts`: change `version` whenever the standing instructions change.

## If you change the app's name

The name is set once, in `app.settings.ts`. Three places in this folder use it: the long disclaimer, the first line of the AI coach's standing instructions, and the label on placeholder content.

After changing the name:

1. Run the three commands in "After any change". The review sheet shows the name, so it needs making again.
2. If the safety messages or the AI coach rules were already marked as clinically reviewed, their fingerprints will have changed, because the name is part of their wording. Copy the new fingerprints in (see "How to mark a file as clinically reviewed").
3. Change `version` in `ai-coach.ts`, because the standing instructions now read differently.

## How to change a number

The numbers that decide a light are written as ranges:

```
{
  id: 'bp-high',
  light: 'red',
  title: 'High',
  advice: 'This reading is in the high range. ...',
  action: 'gp',
  systolic: { from: 140 },
  diastolic: { from: 90 },
},
```

- `from` is included. `{ from: 140 }` means 140 or more.
- `below` is not included. `{ below: 90 }` means anything under 90, but not 90 itself.
- `{ from: 94, below: 102 }` means 94 up to, but not including, 102.
- Bands are checked from the top of the list down, and the first one that fits is used. Keep the most serious band at the top.
- For blood pressure, a band fits when EITHER number is in its range.
- The last blood pressure band has no numbers. It is the "healthy range" band, used when no band above it fits. Keep it last.

Then:

1. Change the number.
2. Check the message (`advice`) still matches the number.
3. Say where the new number came from: add or update the source in `sources.ts`, and update the file's review note.
4. Run the three commands in "After any change". Then open [REVIEW.md](REVIEW.md) and look at that section. The table shows what each band now covers, and for blood pressure there is a list of sample readings to check.

## How to add or change a source

Every source lives in `sources.ts`. Each one has:

- `title` and `publisher`
- `url`: the web address
- `accessed`: the date it was looked at, written as year-month-day, like `2026-12-09`
- `checked`: one of the four words above. Be honest. If you did not read the page itself, it is not `opened`.
- `pageDate`: the page's own "reviewed" or "updated" date, if it shows one
- `note`: anything the reviewer should know

A file lists the sources it relies on near its top, like `sources: [S.healthdirectSleep, S.lifeline]`.

Write the content in our own plain words. Never copy sentences from a source.

## How to mark a file as clinically reviewed

1. The clinician reads that file's section in [REVIEW.md](REVIEW.md) and is happy with it. Any changes they ask for are made first (and the three commands run), because a change gives the section a new fingerprint.
2. Copy the **Fingerprint** shown at the top of that section in REVIEW.md. It is a short code like `07db366e`.
3. Open the file. Near the top, change the `review` line and add a `reviewed` line under it:

   ```
   review: 'clinically-reviewed',
   reviewed: { by: 'Dr Example Name, GP', on: '2027-02-14', fingerprint: '07db366e' },
   ```

   Use the reviewer's real name and role, the date of the review, and the fingerprint you copied.

4. Run the three commands in "After any change".

**If the file is changed later**, even by one word, its fingerprint changes and a test fails with the message "was changed after it was reviewed". That is on purpose: "clinically reviewed" must always mean "this exact content was reviewed". Then either:

- ask the reviewer to check the change, and update `on` and `fingerprint`; or
- set `review` back to `'needs-clinical-review'` and delete the `reviewed` line.

**Food guide picks** each carry their own `needsChecking: true` label. A pick can only be changed to `needsChecking: false` once a dietitian has checked it and the whole food guide file is marked clinically reviewed.

## What the tests check for you

You cannot break these by accident. A test fails if:

- a file has no sources or no review status, or uses a source that is not in `sources.ts`
- a source is called `opened` without a link and a date, or was not read in full and has no note saying so
- 000 or Lifeline 13 11 14 is missing, or Lifeline is not the first support line
- TIACS is listed first, or is not described as "not a crisis line"
- a blood pressure message tells the driver to call 000 because of a number alone
- a safety card mentions aspirin, tablets, doses or medication
- a band's message and its `action` disagree (for example it asks for "see your GP" but the message never mentions a GP)
- a blood pressure reading, a waist size or a diabetes risk score could fall through a gap between bands
- the diabetes risk points no longer add up to a top score of 38
- a daily task is longer than 75 characters, or a shift has too few tasks for an area
- a routine's steps do not add up to about 5 minutes (between 4 and 5 and a half)
- the food guide mentions calories or kilojoules
- a file is called clinically reviewed without saying who checked it and when, or was changed afterwards
- the app's name is typed into a file in this folder, instead of coming from the settings file
- REVIEW.md does not match the files

## How to add another language

All the text here is written in Australian English. Another language is added as a list of translated sentences, each with its address. Numbers and thresholds are never translated, so they cannot drift between languages.

This is a job for a developer and a translator together, and the translated safety messages need a clinician who reads that language.

1. Make the starting file. This lists every sentence that can be translated, with its address (use the language's code in place of `vi`):

   ```
   npx tsx scripts/translation-template.ts > health-content/translations/vi.json
   ```

2. In the new file, replace each English sentence with its translation. Leave the address on the left alone. Delete any line you are not translating: the app shows the English for those. A translation file holds plain text, so the app's name is typed in wherever a sentence uses it. If the name ever changes, change it in the translation files too.
3. Register the language in `translations/index.ts`:

   ```
   import vi from './vi.json'
   export const overlays: Readonly<Record<string, Overlay>> = { vi }
   ```

   The code (`vi`) must be the same one used for the screen text in `src/i18n/index.ts`.

4. Run the three commands in "After any change". A test checks that every address in the translation is real wording, so a translation cannot change a code, a phone number or a threshold.

**Three things are NOT covered by a translation file. Each needs its own work before a new language goes live:**

- **The red-flag words** (`red-flags.ts`). The app only knows the English words for an emergency or a crisis. A driver who types "chest pain" in another language would not get the 000 card. Words for the new language must be added to the lists and checked by a clinician. The matching only works for languages written in the Latin alphabet (a to z): a developer must extend it for other scripts.
- **The checks on the AI coach's replies** (`red-flags.ts`). They look for English wording about doses and diagnoses.
- **The AI coach's standing instructions** (`ai-coach.ts`). They tell the AI to write in Australian English and name Australian services.

The words on buttons and screens are translated separately, in `src/locales`.

## Notes for a developer

- The shape of every file is set in `schema.ts` and checked by the tests. `index.ts` gathers the files, and the app reads them through `getContent(language)`.
- Ids and keys are saved in the database with each driver's records. Add new ones freely. Never rename or reuse an old one.
- `red-flags.ts`: each pattern in `replyMustNotMatch` has a plain-words line in `replyMustNotMatchPlain`, in the same order. Keep the two in step, so the reviewer can read what each check does.
- `safety.ts`: `actionCards` says which card goes with each band `action`.
- Review notes are written one point per line. A point that starts with a label in capitals and a colon is gathered into the questions list on the review sheet.
- The review sheet is made by `scripts/build-review-doc.ts`. Anything it has no layout for is still printed, under "Other items in this file", so nothing can be left off by accident. A new kind of content deserves its own layout there.
- `npm run review-doc -- --check` only checks that REVIEW.md is up to date, and fails if it is not. Use it in automated checks.

## If something goes wrong

- **A test fails after your change.** Read the message. It names the file and the rule. Undo your change, or fix it, and run the commands again.
- **"REVIEW.md is out of date."** Run `npm run review-doc`.
- **"was changed after it was reviewed."** See "How to mark a file as clinically reviewed" above.
- **Not sure?** Put the file back as it was and ask a developer.
