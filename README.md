# Journeyman Prep

Offline study app for the ICC G17 journeyman electrician exam, based on the 2017 NEC.

    npm install
    npm run dev            # open the app
    npm test               # question format, calculations, exam split
    npm run test:phone     # taps through the app in phone-size Chrome and Safari (first: npx playwright install)
    npm run build          # stops if any question file is not valid
    npm run build:preview  # one HTML file, for a quick look on a phone

## Questions

One file per level in `src/questions`. The format is in `src/bank/schema.ts` and the concepts in `src/bank/levels.ts`.

- `answer` is the position of the right option, 0 to 3.
- `necSection` is a 2017 NEC section or table, or `Theory: ...` where no section applies.
- `steps` holds the worked steps, required for calculations.
- `reviewNote` (optional) tells the checker what to look at most closely.
- Every new question is a `draft`. Only a person with the 2017 code book can mark it `verified`, with a name and date.
- Every calculation needs a matching entry in `tests/calculations.test.ts`.

## Interface

Phone only for now. Colors live in `src/theme.ts`, words in `src/strings.ts`. Unit tests check contrast and unused words.
Progress is kept in localStorage in this preview and moves to Dexie later.

## Decisions

- A round is 7 questions. Timer mode gives it 20 minutes; the real exam allows 3 minutes a question.
- The round clock stops while an explanation is on screen, on pause, and when the app is left.
- If time runs out, the round can still be finished and is marked as over time.
- The final is 80 questions in 4 hours. Timer mode splits it into 12 blocks of 20 minutes, 8 with 7 questions and 4 with 6.
- Final by level: 5, 9, 18, 21, 13, 5, 9.
- The first round of any level is 7 untested concepts. The usual mix starts with the second round.
- Approved questions work right away on the device where they were approved. Exporting updates everyone else.
- The final may reuse practice questions until each level has 70. Then some are held back for the final.
