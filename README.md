# Overlap: Meeting Time Zone Finder

A responsive web tool that helps distributed teams find meeting times that fit everyone's working hours across cities and time zones.

Built for the **Intern Dep Solutions, Web Development, Week 1** project: *Interactive Meeting Timezone Overlap Finder*.

![Three cities with a one-hour overlap](docs/screenshots/overlap-desktop.png)

## Purpose

Remote teams lose time working out "what time is it there?" This app lets you add the cities your team works from, set each city's working hours, and see on one 24-hour timeline when everyone is available. It then suggests meeting slots and shows each slot in every city's local time.

## Features

- **Add and remove cities.** Type a city (60+ common cities have suggestions) or any IANA time zone such as `America/Denver` or `Asia/Kathmandu`. You can compare up to 6 at a time.
- **Live local clocks.** Each city card shows the current local time, date, UTC offset and a *Daylight time* tag when DST is in effect. Clocks tick every second and line up with the system clock, so they don't drift.
- **Working hours per city.** Set separate start and end times for each city. Overnight shifts (for example 22:00 to 06:00) are supported.
- **24-hour visual timeline.** Shows a full day in the time zone you choose ("Show timeline in"). It includes working-hour bars for every city, the local hour under each bar, a striped green band where everyone overlaps, and a red "now" line.
- **Overlap and meeting suggestions.** Shows the total shared time, each overlapping range, and up to four suggested slots of the chosen length. If no time works, it says so clearly.
- **Meeting length:** 30, 45 or 60 minutes. If the overlap is shorter than the meeting, the app tells you.
- **Pick a date.** Check any day, which is useful around daylight-saving changes. The date follows "today" automatically, including at midnight.
- **Validation.** Empty or identical start and end times are flagged on the card, and that city is left out of the results until fixed.
- **Copy a meeting summary** for any slot, ready to paste into chat or email.
- **Copy a share link** that rebuilds the same setup (cities, hours, length, date) in another browser.
- **Saved automatically** in LocalStorage, so your cities and hours are still there when you come back.
- **Responsive and accessible.** Works from phones (390 px) to desktops. Every input has a label, focus is visible, and results are announced through an `aria-live` region. The timeline has a text summary for screen readers, and overlap is shown with a stripe pattern as well as colour.

## How time zones are handled

There are **no hard-coded UTC offsets**. Every conversion uses the browser's `Intl.DateTimeFormat` with IANA time-zone identifiers:

- `js/timezone.js` reads the wall-clock parts of any instant in any zone (`formatToParts`) and works out the zone's offset at that moment.
- To turn a local time such as "09:00 in New York on 8 March" into a real instant, it guesses, checks the offset, and corrects once. This gives the right answer on daylight-saving days:
  - a time that doesn't exist (inside the "spring forward" gap) moves to the later offset
  - a time that happens twice (the "fall back" hour) uses the first occurrence
- The timeline's "day" is midnight to midnight in the viewing zone, so on DST days it is 23 or 25 hours long, and the bars stay correct.

## Run it

No build step or install needed.

**Option 1: open the file.** Double-click `index.html` (works in Chrome, Edge, Firefox and Safari).

**Option 2: local server** (recommended, so the clipboard API works without a fallback):

```bash
# from the project folder
npx serve .
# or
python -m http.server 8000
```

Then open the address it prints (for example http://localhost:8000).

### Tests

The time-zone and overlap logic has unit tests that use Node's built-in test runner (Node 18+):

```bash
npm test
# or
node --test tests/
```

They cover fixed and half-hour offsets, New York and Sydney DST, the spring-forward gap and fall-back repeat, 23- and 25-hour days, overnight shifts, no overlap, overlap shorter than the meeting, invalid hours, and slot suggestions.

## Folder structure

```
.
├── index.html            Page markup and the city card template
├── css/
│   └── styles.css        All styles (design tokens at the top, responsive rules at the end)
├── js/
│   ├── timezone.js       Intl-based time-zone helpers (no DOM; works in browser and Node)
│   ├── overlap.js        Working-hour intervals, intersection and slot suggestions (no DOM)
│   ├── cities.js         Common city to IANA zone list plus all browser-supported zones
│   ├── storage.js        LocalStorage save/restore and share-link encoding
│   └── app.js            UI state, rendering, events and live clocks
├── tests/
│   └── overlap.test.js   Unit tests for timezone.js and overlap.js
├── assets/
│   └── favicon.svg
└── docs/
    └── screenshots/      Screenshots for the submission
```

## Screenshots

| Overlap found (desktop) | No common time (desktop) | Mobile (390 px) |
| --- | --- | --- |
| ![Overlap](docs/screenshots/overlap-desktop.png) | ![No overlap](docs/screenshots/no-overlap-desktop.png) | ![Mobile](docs/screenshots/overlap-mobile.png) |

- **Overlap:** Manila 09:00–18:00, Dubai 09:00–18:00 and London 09:00–17:00 share one hour: 9:00–10:00 AM in London, 1:00–2:00 PM in Dubai and 5:00–6:00 PM in Manila.
- **No overlap:** Manila, New York and London, all on 09:00–17:00, never line up, and the app says so.

## Demo flow

1. Open the app. It starts with a sample (Manila, Dubai, London) and a one-hour overlap.
2. Type **Tokyo** and press **Add**. The overlap disappears and the app says no common time is available.
3. Remove Tokyo with the **×** button. The overlap comes back.
4. Change London's start time to **09:30**. The overlap shrinks to 30 minutes and the app warns that a 60-minute meeting won't fit. Choose **30 min** to get a suggestion.
5. Switch **Show timeline in** to London to read the timeline in London time.
6. Pick a date in July. London moves to BST (UTC+1) and the overlap with Manila grows.
7. Click **Copy summary** on a slot and paste it somewhere.
8. Reload the page. Your setup is still there.

## Known limitations

- **Weekends and public holidays are ignored.** Every day is treated as a working day.
- **One day at a time.** The overlap is calculated for the selected date in the viewing time zone. The app doesn't search across several days for the best option.
- **One working block per city.** A split day (for example with a lunch break) can't be entered.
- **City search is local.** Suggestions cover about 60 common cities plus every IANA zone the browser supports, but not every town. For an unlisted town, enter its IANA zone (for example `Europe/Vilnius`).
- **Time-zone data comes from the browser.** If a country changes its rules, an outdated browser may show old offsets until it updates.
- **DST edge times.** A working hour that starts inside a DST gap moves to the next valid time, and a repeated hour uses its first occurrence.
- **The clipboard** may fall back to an older copy method when the page is opened as a `file://` URL.

## Tech

HTML5, CSS3 (Grid and Flexbox, no framework), vanilla JavaScript (ES2020), `Intl.DateTimeFormat`, LocalStorage, and Node's test runner for unit tests. No dependencies and no API keys.
# Intern1Project
