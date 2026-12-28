# Journeyman Prep

An offline study app for the ICC G17 National Standard Journeyman Electrician exam, based on the 2017 NEC. Built for a friend who is getting ready to take it.

![Home, a question, an answer and the exam](docs/screens.png)

## What it does

- **Short rounds.** 7 questions in 20 minutes, close to the pace of the real exam. A hint names the article to look in and costs a point.
- **Picks what you need next.** Each round mixes new concepts, ones you missed (oldest first) and a review of something you already know. A concept is mastered after two clean rounds, and a miss takes that away.
- **A real final.** 80 questions in ICC's published mix, as 4 hours straight or 12 blocks with breaks.
- **Works offline.** It installs on a phone, keeps progress on the device and needs no account.
- **Built-in checking.** Every question starts as a draft, labeled Unchecked. A person compares it with the code book, then approves, edits or rejects it in the app and exports the updated file.

## How it is built

React, TypeScript, Vite, Dexie (IndexedDB), Zod, a Workbox service worker and Cloudflare Workers static assets. There is no backend.

- `src/round.ts` and `src/exam.ts` pick questions, score them and keep time. They are plain functions, tested without a browser.
- `src/store.ts` is one reducer that holds the whole app state.
- `src/bank/schema.ts` defines a question. The build stops if any question breaks it.
- `src/theme.ts` holds every color and `src/strings.ts` every word. Tests check contrast (WCAG AA) and unused words.
- Every calculation question is worked out again in `tests/calculations.test.ts` and compared with its marked answer.
- Phone tests run in Chromium and WebKit: full rounds, the exam, review, backups, largest text size, 44px tap areas and offline use (Chromium).

## Run it

    npm install
    npm run dev            # open the app
    npm test               # logic, questions, contrast
    npx playwright install # once, before the phone tests
    npm run test:phone
    npm run build
    npm run deploy         # build and send to Cloudflare

## Questions

147 so far, 21 per level, one JSON file per level in `src/questions`. The goal is 70 per level.

They are original questions that paraphrase the code and cite the section. They were drafted with AI help. Rules that changed in the 2017 edition were compared with published summaries, but **nobody has checked these drafts against the code book itself yet**. Only a person with the 2017 NEC can mark one verified, with a name and date.

To add checked questions: in the app, open Settings, then Review questions. Export, and replace the matching files in `src/questions`.

When a level reaches 70 usable questions, every fourth one is kept for the final.

## Notes

Independent study aid. Not affiliated with or endorsed by NFPA or ICC. Always follow the code adopted by your local authority.
