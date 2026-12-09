# 한걸음

A phone-first study app for the paper TOPIK. It is built for a learner who already reads Hangul, is starting from beginner level in December 2026, and sits the paper test on **Sunday 11 July 2027**. The aim is level 4. Level 3 is the floor.

The live app is https://hangeoreum-topik.netlify.app.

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

## Syllabus and gating

The course is 20 units in TOPIK order: units 1–6 are level 1, 7–12 are level 2 (TOPIK I), 13–16 are level 3, and 17–20 are level 4 (TOPIK II). Each unit has words, grammar, and the lessons, readings, listenings, and drills that go with them. **Course** (`#/syllabus`) shows what is done, the unit you are on now, how much is left, and a target date for each unit.

- A word or pattern counts as taught after the unit's learn step gives it a card.
- A unit is done when all its steps are done, or when its unit test scores 80% or more. A failed test teaches nothing.
- Flashcards, quizzes, speaking practice, and mini mocks use only taught material.
- Lessons from units you have not reached are locked. Full papers open only when every unit at their levels is done. Until then, each mock slot is a mini mock on taught units only.
- The daily plan follows the current unit.

Units are built by `node scripts/data-syllabus.mjs`, which writes `src/content/syllabus.json`. Edit the unit list in that script, then run it again.

## Speaking check

In Chrome and Edge, **Say it** records and listens at the same time. The take is scored when you stop. The score accepts sound changes (감사합니다 heard as 감사함니다), numbers written as digits, and romanized text. When nothing usable comes back, no score is saved, and the app shows what it heard. In other browsers, record the line and press **Check pronunciation**. The server returns a transcript. It does not fill in syllables it did not hear.

## What is in the app

| Section | What you can do |
| --- | --- |
| Today | Your current unit and its next step, the day's tasks, streak, and skill signals |
| Course | 20 units by TOPIK level, with progress bars, milestones, and a unit test for each |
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

Signing in is email and password, handled by `/.netlify/functions/auth`. Passwords are hashed with scrypt and a per-user salt. The session token is an HMAC. If `AUTH_SECRET` is not set, the function generates one on first use and stores it in Netlify Blobs. Accounts and progress live in the same Blobs store, read with strong consistency. Creating an account shows a recovery code once. There is no email reset. Nothing has to be switched on in the Netlify dashboard.

## Deploy on Netlify

Connect the Git repository, or upload with the Netlify MCP deploy. `netlify.toml` sets the build command to `npm run build`, the publish directory to `dist`, and the functions directory to `netlify/functions`.

Dragging the `dist` folder onto Netlify Drop publishes the pages only. Sign-in and sync need the functions.

Nothing in this repo needs a hand-written environment variable. An optional `AUTH_SECRET` overrides the generated signing key. Do not commit that value. `.netlify/` is gitignored.

After deploy, open https://hangeoreum-topik.netlify.app, choose **More → Settings**, and create the account. Write down the recovery code. Then open the same site on the other device and log in with that email. The deck merges.
