# Exactly what is sent to the AI coach

This note answers one question in plain words: **when a driver uses the AI coach, what information goes to the AI company, and what never does?**

Give this note to your privacy lawyer. It was written on 9 December 2026 for the Phase 1 build, and updated on 10 December 2026 when the Stops map, the pit stop and the lap of Australia were added. None of those changed what is sent to the AI. Nor did the step-by-step layout that came later the same day. An automated test (`tests/docs.test.ts`) fails if this note and the code stop agreeing, so it cannot quietly go out of date.

## The short version

- The AI coach is **off** until a driver turns it on. In the demo, nothing is sent anywhere.
- When it is on, each question sends four things: **the message the driver typed, the recent chat, the shift type, and the time of day.** The app never adds the driver's name.
- A driver can turn on two extras, each with its own switch. Both start off: **activity** (program, streak, how the last 7 days went) and **body check numbers** (latest blood pressure, waist, weight, average sleep).
- The AI is **Claude**, made by a company called **Anthropic**. The message goes from the phone to our own server function, and from there to Anthropic. **Anthropic handles it outside Australia.** It does not offer an Australian option today.
- A message that looks like an emergency, a mental health crisis or a medicine question is **never sent to the AI**. The driver sees a fixed safety message instead.
- Everything else in the app (check-ins, body check history, roster, points) stays in the Australian database.
- **Nothing about where the driver is ever goes to the AI.** Not their location, not the stops they looked at, not the town they searched for, and not how far they are around the lap of Australia.

## 1. When is anything sent at all?

Only when all of these are true:

1. The driver has a real account. The demo never sends anything.
2. The driver has turned on "Use the AI coach". Wherever that switch appears, the app says what is sent and that it goes to an AI service outside Australia. The yes is saved in the database with its date.
3. The driver types a message and taps Send. Nothing is ever sent in the background.
4. The message passes the red-flag check (see section 7).
5. The driver has sent fewer than 30 messages that day.

The server looks up the driver's choices in the database every time. It does not trust what the phone says. So when a driver turns a switch off, it takes effect on the very next message.

## 2. What is sent every time

| What | Detail |
| --- | --- |
| The message the driver typed | Cut off at 500 letters. |
| The recent chat | Up to the last 10 messages: the driver's earlier questions and the AI's earlier answers. A question that ended in a safety message is left out. |
| Shift type today | One of four: day off, day shift, night shift, long-haul trip. |
| Time of day | One of five: early morning, morning, afternoon, evening, night. Not the clock time, the date or the place. |
| Our standing instructions | The rules we give the AI. They are the same for every driver and say nothing about any driver. Section 8 of the [review sheet](health-content/REVIEW.md) prints them in full. |

With no extras switched on, this is **everything** the AI is told about the driver:

<!-- check:context-basic -->
```text
Driver context
- Shift today: night shift
- Time of day for the driver: evening
```

**One thing to know:** the typed message is free text. Whatever a driver chooses to type is sent, including a name or a health worry if they type one. The AI is told not to ask for personal details.

## 3. Extra 1: activity (off unless the driver turns it on)

The switch reads "Also tell the AI about my activity". With it on, these lines are added:

<!-- check:context-activity -->
```text
- Program: Kickstart (day 5)
- Check-in streak: 6 days
- Daily check-ins, last 7 days: Eat 3 good, 2 OK, 1 rough; Sleep 1 good, 3 OK, 2 rough; Mind 0 good, 1 OK, 2 rough
- Daily tasks done, last 7 days: 12
- Habits ticked, last 7 days: 9
```

These are counts only. Which tasks or habits they were is not sent.

## 4. Extra 2: body check numbers (off unless the driver turns it on)

The switch reads "Also tell the AI my body check numbers". With it on, these lines are added:

<!-- check:context-body -->
```text
- Latest blood pressure: 138/86 (3 days ago)
- Latest waist: 104 cm (10 days ago)
- Latest weight: 98.4 kg (2 days ago)
- Average sleep, last 7 days: 6.2 hours
```

Only the latest reading of each kind is sent, not the history. A line is left out if the driver has no reading of that kind.

All the numbers above are made up for this example.

## 5. What is never sent

The app never adds any of these to what goes to the AI:

- the driver's name, email address or account number
- their employer or company code
- their location, or the phone's internet address (Anthropic sees our server's address, not the phone's)
- anything from the Stops map: the stops they opened, the town they searched for, or what they chose to show
- where they are on the lap of Australia, or their points
- their roster, beyond today's shift type
- the diabetes risk (AUSDRISK) answers or score
- the snore check: the answers are never saved at all, and the result is never sent
- the GP list: what is on it, and whether a visit is booked or done
- the driver medical due date
- their chat with a human coach
- the history of body check readings (only the latest of each kind, and only with extra 2 on)
- which tasks, habits or routines they did (only counts, and only with extra 1 on)
- anything about the phone itself

The app does not collect a phone number or a date of birth at all.

**About location.** A driver can let the Stops map use the phone's location, so the closest stops come first. That is a separate yes, and it starts off. The location is worked out and used on the phone only. It is not saved, it is not sent to our server, and no part of the app can pass it to the AI. The Privacy screen has the switch to take the yes back.

**How this is enforced.** One file decides what is sent: `src/domain/ai-payload.ts`. The server runs a copy of it. It keeps only known words (such as "night") and numbers inside sensible limits, and throws away everything else the phone hands it. No free text gets through except the typed message itself. Tests feed it a name, an email, an employer, a location and hidden instructions, and check that none of it comes out the other side.

## 6. The whole request, for a technical reader

This is the full request for a driver with no extras on, asking a follow-up question. The settings at the top are the same for every driver.

<!-- check:request -->
```json
{
  "model": "claude-opus-5-5",
  "max_tokens": 4000,
  "output_config": { "effort": "low" },
  "fallbacks": "default",
  "system": [
    { "type": "text", "text": "(our standing instructions)" },
    { "type": "text", "text": "Driver context\n- Shift today: night shift\n- Time of day for the driver: evening" }
  ],
  "messages": [
    { "role": "user", "content": "What's a good feed at a roadhouse?" },
    { "role": "assistant", "content": "Go for something grilled with salad." },
    { "role": "user", "content": "And for breakfast?" }
  ]
}
```

| Setting | Value | What it means |
| --- | --- | --- |
| `model` | `claude-opus-5-5` | Which AI model answers. |
| `max_tokens` | `4000` | The most the AI may write for one answer, including its own working-out. It also caps the cost of one answer. |
| `output_config` | effort `low` | A quick answer. Right for a short tip. |
| `fallbacks` | `default` | See "The back-up model" in section 9. |

The request goes to `https://api.anthropic.com/v1/messages` over an encrypted connection. It carries these labels (called headers) and no others:

- our secret key for the AI service. It identifies your Anthropic account, not the driver
- `anthropic-version` and `anthropic-beta: server-side-fallback-2026-07-01`. These pick the version of the service and switch on the back-up model
- `user-agent` and `x-stainless-…` labels. These describe our server program (its name, version and system). Nothing about the driver or the phone
- standard web labels such as `content-type` and `content-length`

**Not sent:** no user ID, no session ID, no tracking label. Anthropic cannot tell from the request which driver a message came from, or that two messages came from the same driver, except by reading the chat itself.

A test sends a real request to a stand-in for the AI service and checks the request and its labels item by item (`tests/server/ai-coach-live.test.ts`).

## 7. The safety steps around the AI

A message only reaches the AI if it gets through each step, in this order:

1. **Right shape.** It must be a short piece of text.
2. **Who is asking.** The database confirms the driver is signed in, agreed to the main consent, and turned the AI coach on. If not, the message stops here.
3. **Red-flag words.** The message is checked for words about an emergency (such as "chest pain"), a mental health crisis (such as "hopeless") or medicines. If one is found, the driver sees "Call 000", Lifeline 13 11 14, or "that's one for your GP or pharmacist". **The message is not sent to the AI, and it is not saved on the server.**
4. **Daily limit.** 30 messages a day for each driver.
5. **Only what was agreed.** Everything except the items in sections 2 to 4 is thrown away.
6. **Ask the AI,** with our standing instructions in front of the message.
7. **Check the answer.** If the answer gives a dose, names a medicine or reads like a diagnosis, the driver never sees it. They see the fixed "talk to your GP or pharmacist" message instead.
8. **Save and show.** The question and the answer are saved in the Australian database, then shown on the phone.

The red-flag check runs twice. The phone checks first, so the safety message shows at once, even with no signal, and the flagged message normally never leaves the phone. The server checks again, in case the phone's check was skipped.

**Limits to be honest about.** The red-flag words are English only, and the list is a first draft that needs a clinician's eye. The check on the AI's answers is a safety net, not a guarantee: it catches common wording. The standing instructions do most of the work. All three are in the `health-content` folder, marked "needs clinical review" (sections 2 and 8 of the review sheet).

## 8. Where it goes, and where it is handled

1. **Phone to our server function.** The function is called `ai-coach` and runs in the Supabase project. The app asks for it to run in Supabase's Sydney data centre on every call. The connection is encrypted and carries the driver's sign-in.
2. **Our server function to Anthropic.** The function adds our secret key and sends the request in section 6. The phone never talks to Anthropic, and the secret key never reaches the phone. The key is read from a server setting (an environment variable called `ANTHROPIC_API_KEY`). It is not in the code or in GitHub's public files.
3. **Anthropic handles the request outside Australia.** Anthropic offers two choices for where a request is handled: anywhere it operates (the default, used here) or the United States only. Neither is Australia.

Under Australian privacy law, sending personal information overseas has its own rule. Ask your privacy lawyer how it applies. The app tells the driver that the message is handled outside Australia before they turn the AI coach on.

## 9. What Anthropic does with it

This is what Anthropic's own privacy pages said when they were read on 9 December 2026. **Check them against the terms of your own Anthropic account before launch.**

- **Training.** Anthropic says that by default it does not use what is sent through its API to train its AI models.
- **How long it is kept.** Anthropic says it deletes what is sent, and the answers, within 30 days. The exceptions: a message flagged for breaking its usage rules can be kept for up to 2 years, safety scores for up to 7 years, and anything the law requires it to keep.
- **Keeping nothing at all** ("zero data retention") is only available by special agreement with Anthropic's sales team.
- **The back-up model.** If the main AI model wrongly declines a harmless question, Anthropic may pass the same request to another of its own models. It is the same company and the same request. Nothing extra is sent. For about an hour afterwards, Anthropic remembers that the chat was passed on. It says that note is a fingerprint of the chat, not the words.

Pages read:

- <https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data>
- <https://privacy.claude.com/en/articles/7996868-is-my-data-used-for-model-training>
- <https://platform.claude.com/docs/en/manage-claude/data-residency>
- <https://platform.claude.com/docs/en/manage-claude/api-and-data-retention>

## 10. What we keep ourselves

| What | Where | For how long |
| --- | --- | --- |
| The AI chat (questions and answers) | The Australian database, and a copy on the driver's phone | Until the driver taps "Delete this chat" or deletes their account. Both remove it from the server. |
| A count of AI messages for each driver for each day | The Australian database | Removed when the account is deleted. |
| Each yes or no to the three AI switches, with its date | The Australian database | Removed when the account is deleted. |
| The server log | Supabase's log store. Where Supabase keeps logs is not confirmed (see the launch checklist). | Set by Supabase. |

**The server log never holds the driver's words, the AI's answer, or which driver it was.** Each line is a short code: what happened (for example "answered" or "safety card"), which version of our rules was used, which AI model, and whether the answer was shown or blocked. A test checks that typed words and keys never appear in it.

A message that set off a safety card stays on the phone. It is not saved on the server.

## 11. What it costs

- Anthropic charges by the amount of text. For the model used here that is US$4 for each million "tokens" sent and US$20 for each million written back. A token is roughly four letters.
- A usual question and answer costs about **1 to 2 US cents**. The most one answer can cost is under 10 US cents, because of the `4000` cap above.
- Each driver can send **30 messages a day**. A try that fails still counts, so a fault cannot run up a bill.
- **Set a monthly spending limit** in your Anthropic account as well. [docs/SETUP.md](docs/SETUP.md) shows where.

## 12. What has and has not been tested

**Tested:**

- Every rule in this note, against a stand-in for the AI service, on the same kind of server program that Supabase uses.
- On a real (throwaway) Supabase on GitHub's machines: sign-in, the consent switches, the red-flag card, the daily count, and the app showing "can't answer right now" when the AI service cannot be reached.

**Not tested yet, because it needs your Supabase project and your Anthropic key:**

- A real answer from the real AI. So the quality and tone of real answers has not been checked.
- That the function really runs in Sydney on your project.

Both are on the [launch checklist](LAUNCH-CHECKLIST.md).

## 13. How to change things

| To… | Change this | Then |
| --- | --- | --- |
| Change the AI's rules or its tone | `systemPrompt` in `health-content/ai-coach.ts`, and its `version` | Run the three commands in [health-content/README.md](health-content/README.md), then run "Set up the server" again. |
| Change the limits (500 letters, 10 messages, 30 a day) | `limits` in `health-content/ai-coach.ts` | The same. |
| Use a cheaper or different AI model | Add a server setting called `AI_COACH_MODEL` in Supabase (see [docs/SETUP.md](docs/SETUP.md)) | Nothing else. Read the note below first. |
| Change what is sent | `src/domain/ai-payload.ts` | Update this note. The test fails until the two agree. Update the consent wording too. |
| Turn the AI coach off for everyone | Remove the `ANTHROPIC_API_KEY` secret in Supabase | The app says the AI coach can't answer right now. Nothing is sent. |

**Before changing the AI model:** the settings in section 6 were chosen for `claude-opus-5-5`. Other models may not accept every setting. For example the smallest model, `claude-haiku-5-5`, costs about one fortieth as much, but it does not accept the back-up model setting, so the request needs a small code change first. Ask a developer, and test the safety behaviour again with the new model.
