# Essentials 5x tracker

A workout log for a 12-week, 5-day program (3 blocks of 4 weeks). It is a single-file web app that works offline and can be installed on an iPhone from Safari (Share → Add to Home Screen).

- `index.html` holds the whole app: the program, the screens and the logic.
- `sw.js` is the service worker. It fetches the newest page when online and falls back to the cached copy when offline.
- Data stays on the phone in `localStorage`. Use **History → Save backup** regularly. **Restore** asks before it replaces anything and keeps a copy of the old data under `e5-entries-before-restore`.

## Run it locally

```bash
npm run serve
```

Then open http://127.0.0.1:4173/.

## Tests

The tests use Playwright. They open the app as an iPhone 13, with the clock fixed at 13 Dec 2026 so dates and the rest timer give the same result on every run.

```bash
npm install
npx playwright install chromium
npm test
```

| File | What it covers |
| --- | --- |
| `tests/startup.spec.js` | First run, "up next", progress bar, program complete, light/dark theme, home-screen install tags |
| `tests/log.spec.js` | Week/session chips, exercise cards, last time and new bests, session totals, saving, dates, adding rows |
| `tests/timer.spec.js` | Rest lengths, countdown, +30s, the end-of-rest beep, Done, not covering cards |
| `tests/progress.spec.js` | Totals, block tables, best and gain, the per-exercise detail |
| `tests/history.spec.js` | Session list, backup reminder, save backup (download and share sheet), restore checks, CSV |
| `tests/layout.spec.js` | Every screen fits at 320, 375, 393, 402 and 440 points wide (all iPhones, with and without Display Zoom) |
| `tests/resilience.spec.js` | Storage blocked or damaged, working offline, picking up a new version |

GitHub Actions runs the tests on every push (`.github/workflows/test.yml`).
