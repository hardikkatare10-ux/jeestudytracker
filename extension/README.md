# JEE Study Tracker browser extension

The extension is a separate Manifest V3 project for Chrome, Brave, and Edge. It only uses the `storage` permission to remember the selected tracker page; it does not read page contents, browsing history, or study data.

## Load locally

1. Open `chrome://extensions`, `brave://extensions`, or `edge://extensions`.
2. Turn on **Developer mode**.
3. Choose **Load unpacked** and select this `extension` directory.
4. Open the extension popup to select a page and use **Open Study Tracker**.

The optional shortcut is `Ctrl+Shift+Y` (or `Command+Shift+Y` on macOS). It can be changed at `chrome://extensions/shortcuts`.

## Firefox

Build a separate Firefox package by copying `manifest.firefox.json` to `manifest.json` in a staging copy of this directory. The Firefox manifest uses its supported background-script format and Gecko extension ID; do not replace the Chromium `manifest.json` in the source directory.

## Store publishing

Before submitting, increment `version`, package the Chromium directory with its `manifest.json`, and complete the Chrome Web Store developer account, privacy, and listing requirements. Firefox distribution requires a separate signed submission. The extension opens `https://jeestudytracker.vercel.app/`; update that origin in `popup.js` and `background.js` only when the production site domain changes.
