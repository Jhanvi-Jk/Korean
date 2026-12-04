# 한걸음

A phone-first study app for the paper TOPIK. It is built for a learner who already reads Hangul, is starting from beginner level in December 2026, and sits the paper test on **Sunday 11 July 2027**. The aim is level 4. Level 3 is the floor.

Everything stays on the phone. There is no account and no server. Progress is stored in IndexedDB, with a localStorage copy, and can be exported or imported as JSON.

## Run it

```bash
npm install
npm run dev
```

The dev server is http://localhost:47321.

Production build, which is the installable offline app:

```bash
npm run build
npm run preview
```

`npm run build` checks the content files, typechecks, and writes the static site to **`dist/`**. Preview serves that folder, including the service worker.

## What is in the app

| Section | What you can do |
| --- | --- |
| Today | The day's tasks, streak, and a study signal for each skill |
| Words | 557 TOPIK-leaning words, levels 1–4, SM-2 review |
| Grammar | 52 patterns with formation, examples, and the usual mistake |
| Audio | 10 Pimsleur-style lessons: English prompt, pause, Korean answer, hands-free |
| Reading | 10 original passages: messages, notices, ads, blanks, sentence order, a survey |
| Listening | 7 sets: pictures, place, next action, announcements, numbers |
| Writing | 14 sentence drills, plus Q51–Q54 with a character counter, patterns, models, and a rubric |
| Mocks | Timed TOPIK I listening and reading, TOPIK II listening, reading, and writing |
| Plan | Every day from 4 Dec 2026 through 10 July 2027 |
| Mistake log | Missed questions return until they are answered correctly twice |

Content is original. It is not copied from past papers. Question shapes follow the real test:

- TOPIK I: listening 1–30, reading 31–70
- TOPIK II: listening 1–50, writing 51–54 (sentence completion, a 200–300 character graph description, a 600–700 character opinion), reading 1–50

Dec–Feb is TOPIK I work toward a stable level 2. Mar–May moves into intermediate grammar, graphs, and opinions. June to 10 July is timed sections and essays.

Cards use SM-2. Again returns in about ten minutes. Good waits a day, then about six days, then the interval grows with the ease factor.

Audio uses the Web Speech API (`ko-KR`). If the phone has no Korean voice, the lesson still runs on a timer and shows the line to say aloud. iPhone: Settings → Accessibility → Spoken Content → Voices → Korean. Android: install Korean in the text-to-speech settings.

## Add to the home screen

The production build is a PWA: `manifest.webmanifest`, a service worker, and icons.

- Android: the browser install prompt, or the menu → Add to Home screen.
- iPhone: Share → Add to Home Screen.

After install, open 한걸음 from the icon. Downloaded pages and the study deck work without a connection. The header shows Offline when the network is gone.

## Add a word or a passage

Study material lives in `src/content/*.json`.

- `vocab.json` — word, romanization, English, level, topic, example
- `grammar.json` — pattern, formation, examples, common mistake
- `lessons.json` — audio lines
- `readings.json` and `listenings.json` — passages, glosses in `{{brackets}}`, questions
- `drills.json` and `prompts.json` — sentences and Q51–Q54
- `mocks.json` — timed sections
- `plan.json` — phases, weekly themes, and the weekday task rotation

Keep ids unique. Question `answer` is the index of the correct choice, starting at 0. For Q53 and Q54, the model answer must sit inside the character target (spaces count, line breaks do not).

Check, then rebuild:

```bash
npm run check
npm run build
```

`scripts/build-content.mjs` can regenerate the JSON from the authoring files in `scripts/`. Day-to-day edits belong in the JSON. Do not run the generator after you have edited the JSON by hand, or it will overwrite those edits.

## Full mocks and a paper you downloaded

Full exam mode follows the real order and clocks: TOPIK I is listening 40 minutes then reading 60. TOPIK II is listening 60, writing 50, a break, then reading 70. It asks for fullscreen, logs a strike if the tab blurs or fullscreen drops, blocks the in-app links, hides the key until the end, and submits when the clock hits zero. The browser still cannot lock the device. On iPhone use Guided Access. On Android pin the screen.

The report gives points per section, an estimated level from the official cutoffs, accuracy by question type, time on missed items, and the words that showed up on those misses. Missed objective items go into the mistake log, and tagged words are marked Again in the deck. Reports and imported papers sync with the account.

Two original samples are built in, one for each paper. They are not past papers. To load a paper you downloaded yourself, convert it to JSON and use More → Import a paper. Shape:

- `id`, `title`, `paper` (`"I"` or `"II"`), `sections` in test order
- each section: `skill` (`listening`, `writing`, or `reading`), `minutes`, `title`, `items`
- each item: `id`, `number`, `type`, `stem`, `choices`, `answer` (choice index, or `-1` for writing)
- optional: `stemKo`, `passage`, `passageTitle`, `why`, `points`, `task`, `targetMin`, `targetMax`, `model`, `vocabIds`
- `audio.url` for a file you host, `audio.file` as the filename note, `audio.lines` so the app can still speak a transcript
- `images`: picture URLs, or scene names such as `umbrella`, `bus`, `library`

Do not commit copyrighted TOPIK papers. Audio files chosen on the import screen stay on that device. They are not part of the synced progress JSON.

A short quiz follows each audio lesson, reading, listening set, and vocab or grammar session, and a finished plan day. It mixes meaning, listening, a blank, and word order. The score is saved, misses go into the mistake log, and tagged cards are marked Again. Pace shows accuracy by skill for the last ten quizzes. Quiz history syncs with the account.

Sunday at 9:00 is a full timed mock (TOPIK I until March, then the longer TOPIK II). Thursday at 16:00 is one section, and the skill rotates. From June, Wednesday at 9:00 adds a second full paper. Today and the plan list what is coming, mark a missed one, and can move it to the next day. That move syncs too.

## Same progress on a phone and a laptop

Sign-in is optional. With no account, the deck stays on that device. With an account, each change is merged onto the copy stored for that person:

- Vocabulary and grammar cards: the newer review wins, one card at a time.
- Mistake log and study activity: both devices' items are kept. If the same mistake was updated on both, the later update wins.
- A finished plan task stays finished even if the other device has not checked it yet.
- Drafts keep the newer text. Audio lessons keep the further step.

Sync runs after you log in, when the app opens or the window is focused, and about a second after a change. Offline, the device copy is the one you study from. The next time you are online and signed in, that copy is merged.

Signing in uses Netlify Identity. The progress row is in Netlify Database, written by a function at `/.netlify/functions/progress`. Identity sets a secure cookie, so login works on the HTTPS site, not on a plain `http://localhost` preview.

## Deploy on Netlify

Connect the Git repository. `netlify.toml` already sets the build command to `npm run build`, the publish directory to `dist`, and the functions directory to `netlify/functions`. A Git deploy is the one that publishes the static app, the progress function, and the database migration together.

Dragging the `dist` folder onto Netlify Drop publishes the pages only. Sign-in and sync need the Git deploy.

Nothing in this repo needs a hand-written environment variable. Do not commit `NETLIFY_DB_URL` or any token. `.netlify/` is gitignored.

### Turn these on

1. **Identity.** Open `https://app.netlify.com/projects/<your-site>/identity` and choose **Enable Identity**. This is dashboard-only. There is no API to switch it on from the repo.
   - Registration: **Open**, so she can create her own account. Invite-only means the sign-up form cannot create one.
   - Email confirmation is on unless you check **autoconfirm** under Identity → Emails. With confirmation on, she opens the link in the message, which returns to this site and finishes the account. With autoconfirm, she is signed in as soon as she submits the form.
   - Google, GitHub, GitLab, and Bitbucket are optional. Enable one under Identity → Registration → External providers. The app shows a button only for providers that are turned on. Put any client id and secret in that settings screen, not in the code.
   - Identity sends mail from `no-reply@netlify.com` unless the site is on a Pro plan with custom SMTP.
2. **Database.** `@netlify/database` is installed, which is what tells Netlify to provision Postgres on deploy. The account needs a **credit-based plan**. The table is created by `netlify/database/migrations/20261204120000_create_progress.sql`, applied before the deploy is published. You do not create the table by hand, and you do not set the connection string. Netlify injects `NETLIFY_DB_URL` for the function.
3. **HTTPS.** Identity cookies are secure cookies. Use the `https://….netlify.app` address (or a custom domain with SSL). A local `http://` preview can study offline, but it cannot complete login.

After the first successful production deploy, open the site, choose **More → Settings**, and create the account. Then open the same site on the other device and log in with that email. The deck merges.

If the function answers that the database is not ready, the plan does not include Netlify Database yet. The app still studies on one device. The Identity page is the place to confirm registration and email confirmation if the sign-up form itself fails.
