# Essentials 5x tracker

A workout log for a 12-week, 5-day program (3 blocks of 4 weeks). It is a single-file web app that works offline and can be installed on an iPhone from Safari (Share → Add to Home Screen).

- `index.html` holds the whole app: the program, the screens and the logic.
- `sw.js` is the service worker. It fetches the newest page when online and falls back to the cached copy when offline.
- Data stays on the phone in `localStorage`. Use **History → Save backup** regularly. **Restore** asks before it replaces anything and keeps a copy of the old data under `e5-entries-before-restore`.

## Test

```bash
node tests/smoke.mjs
```

The test needs Playwright with Chromium. It starts a local server, opens the app as an iPhone 13 and checks logging, saving, the rest timer, all three views and backup restore.
