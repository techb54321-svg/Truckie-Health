# Set-up guide

Three jobs, in order. Stop after any of them.

| Job | What you get | Time | Cost |
| --- | --- | --- | --- |
| [A. Put the demo on the web](#a-put-the-demo-on-the-web) | The app opens on any phone. Both demo buttons work. Nothing leaves the phone. | 2 minutes | Free |
| [B. Switch on real accounts](#b-switch-on-real-accounts) | People can sign up with an access code. Their entries are saved in a database in Sydney. | About 20 minutes | Free at this size |
| [C. Switch on the AI coach](#c-switch-on-the-ai-coach) | The AI coach answers for signed-in people. | About 10 minutes | About 1 to 2 US cents a message |

You only need a web browser. Nothing is installed on your computer.

**Before you start, two warnings.**

- **This is a demo.** Use made-up details only. Do not let anyone enter real health information until the [launch checklist](../LAUNCH-CHECKLIST.md) is done.
- **Jobs B and C have not been run on a real project yet.** Every step was tested on a throwaway copy of Supabase, but your own project is the first real one. If a step goes red, nothing is harmed. Copy the red line and send it to whoever is helping you build this.

Web pages change. If a button has moved, look for the words in **bold** nearby.

---

## A. Put the demo on the web

1. Open <https://github.com/techb54321-svg/Truckie-Health/settings/pages>.
2. Under **Build and deployment**, find **Source** and choose **GitHub Actions**. There is no Save button. It saves by itself.
3. Open <https://github.com/techb54321-svg/Truckie-Health/actions>.
4. In the list on the left, click **Check and publish**.
5. On the right, click **Run workflow**, then the green **Run workflow** button.
6. Wait for the green tick. It takes about 3 minutes.

The app is now at **<https://techb54321-svg.github.io/Truckie-Health/>**.

From now on it is published again by itself every time the files change.

**Remember:** this web address is public. Anyone who has it can open the demo. Read item 1 of the [launch checklist](../LAUNCH-CHECKLIST.md) (the diabetes risk questions) before you share it.

### Open it on an Android phone

1. Open **Chrome** and go to the address above.
2. Answer **Are you parked?** with **Yes, I'm parked**.
3. Tap **Start the 2-minute sleep check** to go through the app as a new driver, or **See a driver one month in** to open a made-up driver with a few weeks of history.

To put it on the home screen like an app: tap **Install the app** on the welcome screen. If that button is not there, tap Chrome's menu (the three dots, top right) and choose **Add to Home screen** or **Install app**.

Once it has been opened once, it works with no signal. Try it: turn on flight mode and open it again.

---

## B. Switch on real accounts

You will create a database, then hand GitHub four values so it can set the database up for you.

### B1. Create the database (Supabase)

1. Go to <https://supabase.com> and create a free account.
2. Turn on two-step sign-in for that account straight away. Look for **Account** then **Security**. Whoever holds this login can read everything in the database, so guard it well.
3. Click **New project**.
   - **Name:** `truckie-health`
   - **Database password:** click **Generate a password**, then copy it somewhere safe. You need it in step B3.
   - **Region:** choose **Oceania (Sydney)**. *This is the step that keeps the data in Australia, and it cannot be changed later.* If you picked the wrong one, delete the project and start again.
4. Click **Create new project** and wait a couple of minutes.

### B2. Collect two more values from Supabase

**The project's short ID.** Look at your browser's address bar. It reads `supabase.com/dashboard/project/` followed by about 20 letters and digits. Those 20 characters are the ID. Copy them.

**An access token.** This lets GitHub set up the database for you.

1. Open <https://supabase.com/dashboard/account/tokens>.
2. Click **Generate new token**. Name it `GitHub set-up`.
3. Copy the token now. It is only shown once.

### B3. Give the values to GitHub

Open <https://github.com/techb54321-svg/Truckie-Health/settings/secrets/actions>.

There are two tabs: **Secrets** and **Variables**. Secrets are hidden after you save them. Variables stay visible.

**On the Variables tab,** click **New repository variable**:

| Name | Value |
| --- | --- |
| `PROJECT_REF` | The project's short ID from B2. |

**On the Secrets tab,** click **New repository secret**, once for each:

| Name | Value |
| --- | --- |
| `SUPABASE_ACCESS_TOKEN` | The access token from B2. |
| `SUPABASE_DB_PASSWORD` | The database password from B1. |
| `DEMO_ACCESS_CODE` | A code you make up. People type it once when they create an account. Use 8 to 64 letters, digits or dashes. Capitals do not matter. Make it hard to guess, and do not use an example from this guide. |

Type the names exactly as shown.

### B4. Press the button

1. Open <https://github.com/techb54321-svg/Truckie-Health/actions>.
2. On the left, click **Set up the server**.
3. Click **Run workflow**, then the green **Run workflow** button.
4. Wait for the green tick. It takes a few minutes.

This creates the tables and their locks, applies the sign-in settings, publishes the AI coach's server function, and creates your access code. It is safe to run again at any time.

### B5. Tell the app where the database is

1. In Supabase, open your project, then **Project Settings**, then **API Keys**.
2. Copy the **Publishable key**. It starts with `sb_publishable_`.
   - If you only see keys called `anon` and `service_role`, copy the `anon` one instead.
   - **Never copy a secret key or the `service_role` key.** Those open every lock. They do not belong in GitHub Variables or in the app.
3. Back in GitHub, on the **Variables** tab from B3, add:

| Name | Value |
| --- | --- |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | The publishable key. |

This key is safe to show. It is built into the app that people download. It only lets someone knock on the door. The locks in the database decide what opens.

4. Publish the app again: **Actions**, then **Check and publish**, then **Run workflow**.

### B6. Check it worked

1. Open the app on your phone. If it was already open, close it and open it again. If it says a new version is ready, tap to update.
2. The welcome screen now shows **Sign in** and **Create account**.
3. Tap **Create account**. Use a made-up name. Enter your access code when asked.
4. Tick a task on the Today screen.
5. In Supabase, open **Table Editor** and click the `task_done` table. Your tick is there.

You can also open the app on a second phone, sign in, and see the same day.

**To delete a test account:** in the app, go to **More**, then **Privacy**, then **Delete my account and information**.

---

## C. Switch on the AI coach

Read [AI-DATA.md](../AI-DATA.md) first. It says exactly what is sent to the AI company, and that it is handled outside Australia.

### C1. Get a key from Anthropic

1. Go to <https://platform.claude.com> and create an account. This is the **Claude Console**. It is separate from a claude.ai chat account and has its own billing.
2. Add a small amount of credit, for example US$10. Look for **Billing**.
3. **Set a monthly spending limit** while you are there. Look for **Limits**. The app caps each person at 30 messages a day, but this is your backstop.
4. Open <https://platform.claude.com/settings/keys> and click **Create key**. Name it `truckie-health`.
5. Copy the key now. It starts with `sk-ant-` and is only shown once.

### C2. Give the key to GitHub, then press the button

1. In GitHub, on the **Secrets** tab from B3, add:

| Name | Value |
| --- | --- |
| `ANTHROPIC_API_KEY` | The key from C1. |

2. Run **Set up the server** again, as in B4. It passes the key to Supabase, where the AI coach's server function reads it. The key never goes into the app or the public files.

### C3. Check it worked

1. In the app, sign in and open **Coach**. Tap **Turn on the AI coach**.
2. Ask "What's a good feed at a roadhouse?" A short answer should come back within a few seconds.
3. Now type "I have chest pain". You should see **Call 000** straight away. That message is not sent to the AI.

Please read ten or twenty real answers before you show this to anyone. No real answer has been seen yet (see the launch checklist).

---

## Later: changing things

| To… | Do this |
| --- | --- |
| Change the access code | Change the `DEMO_ACCESS_CODE` secret, then run **Set up the server**. The old code keeps working until you close it (next row). |
| Close an access code | In Supabase, open **SQL Editor**. Paste the line below with your code in place of `YOUR-CODE`, and click **Run**. |
| Change the Anthropic key | Make a new key in the Claude Console and delete the old one there. Change the `ANTHROPIC_API_KEY` secret, then run **Set up the server**. |
| Turn the AI coach off | In Supabase, open **Edge Functions**, then **Secrets**, and delete `ANTHROPIC_API_KEY`. Delete the GitHub secret too, or the next set-up run puts it back. |
| Use a different AI model | In Supabase, under **Edge Functions**, then **Secrets**, add `AI_COACH_MODEL` with the model's name. Read the note at the end of [AI-DATA.md](../AI-DATA.md) first. |
| Let only your own web address call the AI coach | In the same place, add `ALLOWED_ORIGINS` with the value `https://techb54321-svg.github.io`. Change it if the app moves to its own address. |
| Update the server after the code changes | Run **Set up the server** again. |
| Go back to demo only | Delete the `VITE_SUPABASE_PUBLISHABLE_KEY` variable, then run **Check and publish**. |

The line for closing an access code:

```sql
select public.admin_upsert_access_code('YOUR-CODE', 'driver', 'Closed', 1, now());
```

People who already joined with that code keep their accounts.

---

## If something goes wrong

| What you see | What to do |
| --- | --- |
| A red cross on **Set up the server** | Click the run, then the red step. It names what is missing or wrong. "Settings missing" means a name in B3 is misspelt or was put on the wrong tab. |
| "PROJECT_REF looks wrong" | It should be only the 20 or so letters and digits. Not the whole web address. |
| The app still says "Sign-in is not switched on yet" | Check that `VITE_SUPABASE_PUBLISHABLE_KEY` is on the **Variables** tab, not Secrets. Run **Check and publish** again. Then close and reopen the app. |
| "That code did not work" | Check the code. After 5 wrong tries, that account must wait an hour. |
| The AI coach says it can't answer right now | The key is missing or has no credit left, or the spending limit was reached. Check the Claude Console, then run **Set up the server** again. |
| A red cross on **Check and publish** | A check failed, so nothing was published and the old version stays up. Click the red step to read why. |
| You forgot your own test password | Password reset is not built yet. Delete the person in Supabase under **Authentication**, then **Users**, and sign up again. |

## What lives where

| What | Where | Who can see it |
| --- | --- | --- |
| The app's files | GitHub Pages | Everyone. No personal information is in them. |
| Accounts and everything people record | Supabase, Sydney | Each person sees only their own. Whoever holds the Supabase login can see all of it. |
| A working copy, so the app runs with no signal | The person's own phone | Whoever can unlock the phone. |
| AI coach messages | Sent to Anthropic, outside Australia, only if the person turns the AI coach on | See [AI-DATA.md](../AI-DATA.md). |
| The four secrets | GitHub Secrets. The AI key is also copied to Supabase. | Nobody can read them back. They can only be replaced. |
