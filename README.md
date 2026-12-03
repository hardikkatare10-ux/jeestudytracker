<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/83d99428-4a70-44d4-b38b-706cc58ec715

## Run Locally

**Prerequisites:** Node.js and Bun (the repository's `bun.lock` is the canonical dependency lockfile).


1. Install dependencies:
   `bun install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Question bank exports

CSV and JSON exports for JEE Main, JEE Advanced, and the combined question bank are available in [public/data/question-bank](public/data/question-bank). Each question includes its subject, chapter, four options, correct answer, and solution. The data README documents the schema and source provenance. Regenerate the exports from the root CSV files with `npm run build:question-bank`.

## Timed mock exams

The Mock Tests page links to a timed 75-question exam experience at `/mock-exam`. It samples without replacement from the combined bank, saves active answers and used question IDs in browser storage, and records submitted scores in the existing Mock Tests tracker. Scoring rules are configured per exam and question type in `src/utils/mockExam.ts`; the supplied bank currently contains single-correct MCQs only. JEE Main uses +4/-1; JEE Advanced uses a clearly labelled +3/-1 practice profile because Advanced marking varies by paper.

## Installable app and browser extension

The production site is a Progressive Web App with a web manifest, branded PNG icons, and a service worker. It caches the application shell and static assets only; it does not cache `/api` requests or student records. Install from the browser menu on supported browsers, or use the install prompt in Settings when the browser provides one. The service worker does not clear or migrate LocalStorage during updates.

The optional Chromium Manifest V3 extension is maintained separately in [extension](extension/README.md). Clicking its toolbar icon opens a Chrome side panel beside the current tab. The panel includes a persistent study timer, analytics, Pomodoro timer, notes, settings, and optional sync with an already-open tracker website.

## Daily Parent Report

The Daily Parent Report is client-side only. Parent number, consent, schedule, selected weekdays, report sections, pending report dates, and last sharing attempt are stored in this browser's LocalStorage. No backend, cloud database, cron service, paid API, or WhatsApp Business API is used.

The 1080 × 1350 PNG is generated from saved stopwatch durations, date-matched tasks, recorded Pomodoro history, and the configured daily target. Preview and download are available at any time. WhatsApp sharing uses the browser's native file-share sheet when supported; otherwise the PNG downloads and a WhatsApp link opens with the parent's number and report message pre-filled. Pending scheduled reports also have a direct "Download PNG & open WhatsApp" action, and a timed-out or failed PNG can be retried. The student confirms the final send in WhatsApp and marks it sent in the app.

Scheduled sharing is checked while the website is open, using the Asia/Kolkata timezone. When the scheduled time passes, the report is queued locally and can be shared from the pending-report prompt. If the device is offline, the pending report remains saved and the WhatsApp action becomes available when the connection returns. Reopening the site also checks for missed reports. Because browsers and WhatsApp require user interaction, the website cannot open WhatsApp or send a report unattended; keep it open and confirm each send. Pending scheduled reports are deduplicated by report date and remain pending until sent or shared.

### Tests

Run the frontend type-check/build with `npm run lint` and `npm run build`. The report scheduling/data utility tests can be run with:

```sh
npm run test:parent-report
```
