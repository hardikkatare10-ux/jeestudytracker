# JEE Study Tracker side panel extension

The Chrome Manifest V3 extension opens as a side panel beside the current tab. It does not open a popup, dashboard tab, or separate window. Chrome 114+ is required for the Side Panel API; current Brave and Edge releases support the Chromium side panel API.

## Load locally

1. Open `chrome://extensions`, `brave://extensions`, or `edge://extensions`.
2. Enable **Developer mode**.
3. Choose **Load unpacked** and select this `extension` directory.
4. Click the extension toolbar icon. Chrome opens `sidepanel.html` in the side panel without navigating the active tab.
5. To use the keyboard shortcut, visit the browser's extension shortcuts page and configure **Open the JEE Study Tracker side panel**.

## Features and storage

- Stopwatch state, saved study sessions, notes, Pomodoro state, and preferences are stored in `chrome.storage.local`.
- Timestamp-based timer checkpoints continue while the panel is closed. A running stopwatch is paused at its last saved checkpoint after browser restart so closed-browser time is never added.
- Sessions save only when the student stops the timer and are deduplicated by ID when synchronized with the website.
- Website synchronization is limited to `https://jeestudytracker.vercel.app/`. When enabled, it merges sessions in both directions while the site is open. Manual sync never opens a tab.
- The extension uses the Chrome Side Panel, Storage, Alarms, and Notifications APIs. No browsing history or unrelated page contents are read.

## Firefox package

Firefox uses the separate `manifest.firefox.json` manifest with its native `sidebar_action` key. For testing or signing, make a staging copy of the extension directory and use that file as its `manifest.json`; do not replace the Chromium manifest in the source directory.

## Tests and publishing

Run extension tests with `node --test extension/core.test.js extension/background.test.js extension/website-bridge.test.js`. Before Chrome Web Store submission, increment the Chromium manifest version, package the `extension` directory, and complete the store's listing and privacy requirements. Firefox distribution requires a separate signed submission.
