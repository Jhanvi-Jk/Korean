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

## Deploy on Netlify

The site is static. `netlify.toml` sets:

- Build command: `npm run build`
- Publish directory: `dist`
- An SPA fallback to `index.html`

Connect the repository in Netlify and use those settings (the file already has them). Production deploys come from the production branch.

A manual deploy of a folder you already built:

```bash
npm run build
npx netlify deploy --dir=dist --prod
```

`netlify deploy` uploads the files you point at. It does not run the build for you. Dragging the `dist` folder onto [Netlify Drop](https://app.netlify.com/drop) publishes those files as they are.

`.netlify/` is gitignored. Do not commit it.

The service worker and manifest are in `dist/` after the build, so the deployed site can be installed and used offline the same way as the local preview.
