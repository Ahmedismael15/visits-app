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
| `app.css` | Styling (dark theme, mobile first, amber accent) |
| `app.js` | All the logic: doctors, visits, maths, backup |
| `manifest.webmanifest` | Install metadata (name, icons, colours) |
| `sw.js` | Service worker: caches every file so it opens offline |
| `icon-*.png` | Icons |

## Colours
Amber is the accent: numbers, rings, bars, buttons. Green is a status colour only — a metric turns green when it reaches 90% or above. Red marks doctors not visited yet.

## Privacy
No personal data lives in this repo: no doctor names, no numbers, no work content. The app stores everything in `localStorage` on the user's own device. The doctor list is loaded in the browser from a one-time seed link and is not stored here.

## Updating
Edit the files here and commit; GitHub Pages publishes automatically. Bump the `CACHE` number in `sw.js` on any meaningful change so old copies are dropped from users' devices.
