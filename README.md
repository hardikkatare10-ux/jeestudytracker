<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/83d99428-4a70-44d4-b38b-706cc58ec715

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Question bank exports

CSV and JSON exports for JEE Main, JEE Advanced, and the combined question bank are available in [public/data/question-bank](public/data/question-bank). Each question includes its subject, chapter, four options, correct answer, and solution. The data README documents the schema and source provenance. Regenerate the exports from the root CSV files with `npm run build:question-bank`.

## Timed mock exams

The Mock Tests page links to a timed 75-question exam experience at `/mock-exam`. It samples without replacement from the combined bank, saves active answers and used question IDs in browser storage, and records submitted scores in the existing Mock Tests tracker. Scoring rules are configured per exam and question type in `src/utils/mockExam.ts`; the supplied bank currently contains single-correct MCQs only. JEE Main uses +4/-1; JEE Advanced uses a clearly labelled +3/-1 practice profile because Advanced marking varies by paper.
