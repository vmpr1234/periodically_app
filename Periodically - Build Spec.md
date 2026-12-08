# Periodically: build spec

A focus timer web app. While you stay focused, the element in the middle of the screen "grows" through the periodic table, starting at Hydrogen every session. Heavier elements take longer to reach, so long sessions earn rarer elements. Elements you earn are collected in your **Testing Lab**.

This file is the brief for Claude Code. Build exactly what is here, keep it simple, and ask me before adding anything big.

---

## 1. Ground rules

- **Plain HTML, CSS and JavaScript only.** No frameworks, no build step, no npm. I should be able to open the folder in VS Code and run it with the Live Server extension (or by opening `index.html`).
- **Keep it simple.** This is a personal learning project. Prefer readable code over clever code. Small functions, clear names.
- **Comment the code so I can learn from it.** A short comment at the top of each file explaining what it does, and comments on anything non-obvious (the growth maths, how data is saved, how the timer survives a page refresh).
- **Original design.** Inspired by focus apps like Forest, but don't copy any other app's names, art, sounds or layout.
- Save everything in the browser with `localStorage`. No server for v1 (see Account, section 7).
- Work in the folder I give you. Make small, sensible commits if it's a git repo.

## 2. Suggested file layout

```
periodically/
├── index.html          ← Timer (main page)
├── lab.html            ← Testing Lab
├── achievements.html   ← Achievements
├── settings.html       ← Settings
├── account.html        ← Account / device key
├── css/
│   └── style.css       ← one shared stylesheet
└── js/
    ├── elements.js     ← periodic table data (all 118 elements)
    ├── storage.js      ← load/save helpers around localStorage
    ├── growth.js       ← the maths for how fast elements grow
    ├── timer.js        ← timer page logic
    ├── menu.js         ← the hamburger menu, shared by all pages
    ├── lab.js
    ├── achievements.js
    ├── settings.js
    └── account.js
```

Separate HTML pages are fine (and easier for me to follow) rather than a single-page app.

## 3. Timer page (`index.html`): the main screen

Layout, top to bottom:

| Position | What's there |
|---|---|
| Top left | **Menu button**: three horizontal bars stacked vertically, each one shorter than the one above. Opens the menu (section 4). |
| Below the menu button | **"– Choose a tag"**: a dropdown to categorise the session (e.g. Study, Work, Reading). Tags are editable in Settings. |
| Below that | **"Add session title..."**: a text input for an optional title for this session. |
| Top right | **Account** button that goes to `account.html`. |
| Centre | **The element** (section 5). |
| Bottom | **"Start Focus"** button: square corners, white text on a dark grey background, full width or wide and centred. |

Behaviour:

1. Before starting, the centre shows Hydrogen (H) at its smallest state.
2. Pressing **Start Focus** starts a count-up timer, and the element begins to grow. The button changes to **Stop** (same style).
3. While running, show the elapsed time (mm:ss or h:mm:ss) and a thin progress bar or ring for "progress to the next element".
4. When an element is reached, briefly animate the change (a short scale/fade, plus an optional soft sound if enabled in Settings).
5. Pressing **Stop** ends the session and asks "End session?" to confirm. The session is saved with the **highest element reached**. If they stop before reaching Helium, nothing is earned (the session is still logged as an attempt).
6. **The timer must survive a refresh or closed tab.** Store the session's start time in `localStorage` and calculate elapsed time from `Date.now()`, never by counting ticks.
7. The tag and title inputs are locked while a session is running.

> Open question for me (Vince): should leaving the app or giving up early "destroy" the element, like a tree dying? Default for v1: no penalty, you keep the highest element reached. Add a Settings toggle **"Strict mode"** that, when on, makes the element "decay" (earn nothing) if you leave the tab for more than 10 seconds.

## 4. Menu (three bars, top left)

Opens a simple slide-out panel or dropdown with three items in this order:

1. **Testing Lab** (top) → `lab.html`
2. **Achievements** (middle) → `achievements.html`
3. **Settings** (bottom) → `settings.html`

Disable the menu while a session is running, so you don't wander off mid-focus.

## 5. The element and growth rules

### How it looks

Draw the element as a big square tile, like a cell from a periodic table:

- Atomic number (top left), **symbol** (large, centre), name and atomic mass (below).
- Background colour by category (alkali metal, noble gas, halogen, transition metal and so on). Pick a clean, modern palette.
- Make the tile grow slightly in size as the session goes on, so it feels like it's "getting heavier". Cap the size so it always fits on a phone screen.

### How fast it grows

- Every session starts at **Hydrogen (Z = 1)**.
- **Hydrogen → Helium takes exactly 2 minutes.**
- Each next step takes longer. Use this formula in `growth.js`, with the constants at the top so I can tweak them:

```js
// Seconds needed to go from element Z to element Z + 1.
const BASE_SECONDS = 120;   // H -> He takes 2 minutes
const SLOWDOWN = 0.75;      // bigger = heavier elements take much longer

function secondsToNext(z) {
  return BASE_SECONDS * Math.pow(z, SLOWDOWN);
}
```

- Write a helper `elementAt(elapsedSeconds)` that returns the current element and the progress (0–1) toward the next one.
- With these defaults (cumulative time to reach each element): Helium 2 min, Carbon 22 min, Oxygen 38 min, Neon 58 min, Silicon 1h 48m, Iron about 5h 30m. Put a comment with a small table like this in `growth.js`, so I can see the effect when I change the numbers.
- Stop at Oganesson (118). In practice nobody will get there.

### Element data

`js/elements.js` holds all 118 elements as a plain array:
`{ z, symbol, name, mass, category }`. Use accurate standard data.

## 6. Testing Lab (`lab.html`)

- A large **white square** in the middle of the page (the "lab bench").
- Inside it, show every element earned from focus sessions **this week** (Monday to Sunday, local time) as small element tiles, placed in a loose grid or scattered.
- Hover or tap on a tile shows: element name, date, duration, tag and session title.
- Above the square: a line like "This week: 7 sessions · 4h 35m focused · heaviest: Silicon".
- Simple "← Previous week / Next week →" buttons to browse past weeks.
- A back button to the timer.

## 7. Account (`account.html`): connect devices with a key

The idea: no email or password. Like a browser's sync chain, one device creates a **sync key** and other devices join by entering it.

**v1 (no server, keep it simple):**

- "Create sync key": generates a random, readable key (e.g. 12 random words or a 24-character code) and saves it locally.
- "Join with a key": paste a key on another device.
- **"Export to another device"** creates a code (the saved data as JSON, encoded as base64) that you copy and paste into **"Import from another device"**. Merge sessions without making duplicates (match on session start time).
- Show clearly on the page: "Live sync is not set up yet. Use export/import to move your data."

**Later (don't build yet):** real automatic sync needs a small backend that stores data under the key, ideally encrypted with the key so the server can't read it. Leave a `// TODO: live sync` note where it would plug in.

## 8. Achievements (`achievements.html`)

A grid of badges, greyed out until unlocked, each with a name, short description and unlock date. Start with these, and keep them in one easy-to-edit list in `achievements.js`:

| Name | Unlock when |
|---|---|
| First Reaction | Finish your first session that reaches Helium |
| Noble Start | Reach Neon (10) in one session |
| Carbon Based | Reach Carbon (6) |
| Breathe In | Reach Oxygen (8) |
| Iron Will | Reach Iron (26) in one session |
| Chain Reaction | Focus at least once on 3 days in a row |
| Full Week | Focus every day for 7 days |
| Lab Rat | Earn 25 elements in total |
| Collector | Earn 10 *different* elements |
| Ten Hours | 10 hours of total focus |
| Night Shift | Finish a session after 10 pm |
| Early Bird | Finish a session before 7 am |

Check achievements whenever a session ends, and show a small toast message when one unlocks.

## 9. Settings (`settings.html`)

Usual settings, all saved to `localStorage`:

- **Tags**: add, rename, delete. Defaults: Study, Work, Reading. Each tag gets a colour.
- **Sound** on element change and session end: on/off.
- **Browser notification** when a new element is reached while the tab is in the background: on/off. Ask for permission only when turned on.
- **Strict mode**: on/off (see section 3).
- **Theme**: Light / Dark / System.
- **Keep screen awake** during focus (Wake Lock API, where supported): on/off.
- **Growth speed** (for testing): normal / 10× / 60×. Make this clearly labelled as a testing option.
- **Data**: export backup (download JSON), import backup, and "Reset all data" with a confirm.

## 10. Data model (`localStorage`)

Keep it in one key, e.g. `periodically.v1`:

```js
{
  settings: { theme, sound, notifications, strict, keepAwake, speed },
  tags: [{ id, name, color }],
  sessions: [{
    id, start, end,            // timestamps (ms)
    seconds,                   // focused duration
    tag, title,
    elementZ,                  // highest element reached (0 if none)
    completed                  // false if it decayed in strict mode
  }],
  achievements: { [id]: unlockedTimestamp },
  activeSession: null | { start, tag, title },
  account: { key: null | "..." }
}
```

All reads and writes go through `storage.js` so it's easy to change later.

## 11. Style

- Clean, minimal, plenty of space. Dark grey (#2b2b2b-ish) and white as the main colours, with the element's category colour as the accent.
- Squared corners on buttons, as described for Start Focus.
- Works well on both phone and laptop (responsive, centred column, max width about 600px).
- System font stack. No external libraries or CDN fonts needed.

## 12. Build order

Build and check each step before moving on, and tell me what to test after each one:

1. `elements.js` + `growth.js`, with the timing table printed to the console so I can check it.
2. Timer page: layout, start/stop, element tile, growth, refresh-safe timer, saving sessions.
3. Menu + Settings (tags, speed setting so I can test growth quickly).
4. Testing Lab.
5. Achievements.
6. Account (key + export/import).
7. Polish: animations, sound, notifications, dark mode.

## 13. Done means

- I can open the folder in VS Code, start Live Server, and use every page.
- A focus session started on the timer page survives a refresh and is saved when stopped.
- With the speed set to 60×, I can watch Hydrogen turn into Helium in 2 seconds and keep going.
- Earned elements show up in the Testing Lab for the current week.
- Achievements unlock and show a toast.
- Export from one browser and import into another moves my sessions over.
- A short `README.md` explains how to run it and where to tweak the growth speed and achievements.
