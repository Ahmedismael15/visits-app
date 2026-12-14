# My KPIs — monthly doctor visits

A small installable web app (PWA) that tracks monthly doctor visits: one tap logs a visit, it works out coverage against the target, and it runs offline after the first load.

## Install
Open the GitHub Pages link in a browser, then:
- **iPhone (Safari):** Share button → "Add to Home Screen".
- **Android (Chrome):** ⋮ menu → "Install app".

## Files
| File | What it does |
| --- | --- |
| `index.html` | Page structure |
| `app.css` | Styling (dark theme, mobile first, light yellow accent) |
| `app.js` | All the logic: doctors, visits, maths, backup |
| `manifest.webmanifest` | Install metadata (name, icons, colours) |
| `sw.js` | Service worker: caches every file so it opens offline |
| `xlsx.full.min.js` | Bundled spreadsheet reader (SheetJS, Apache-2.0) so Excel files can be imported; licence text in `xlsx-LICENSE.txt` |
| `icon-*.png` | Icons |

## Colours
Light yellow (`#FFE066`) is the accent: numbers, rings, bars, buttons, the active tab and the month label. Green (`#34d399`) is a status colour only, and each metric has its own threshold: coverage turns green at 95% or above, frequency (visits against target) at 90% or above. On the doctor list a yellow left border and a pale yellow name mark doctors already visited; red marks doctors not visited yet.

## Privacy
No personal data lives in this repo: no doctor names, no numbers, no work content. The app stores everything in `localStorage` on the user's own device. The doctor list is loaded in the browser from a one-time seed link and is not stored here.

## Updating
Edit the files here and commit; GitHub Pages publishes automatically. On any meaningful change, bump the `?v=` number on the `app.css` and `app.js` links in `index.html`, the matching two lines in `sw.js`, and the `CACHE` number in `sw.js`, so a stale cached copy can never be served to an installed app.
