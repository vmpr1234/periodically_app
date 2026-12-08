// lab.js: the Testing Lab page.
//
// The list shows every element earned from a finished session THIS WEEK (weeks run Monday to Sunday,
// in your local time). It clears itself every week because it only looks at the current week.
// "Reset list" hides what is shown so far this week. It never deletes any sessions, so the time
// spent focusing and the Past weeks below stay correct.

const labData = loadData();
const listEl = document.getElementById("lab-list");
const summaryEl = document.getElementById("lab-summary");
const weeksEl = document.getElementById("lab-weeks");
const resetEl = document.getElementById("lab-reset");

// ---------- helpers ----------

// Midnight at the start of the Monday of the week that contains the given time.
function weekStart(time) {
  const d = new Date(time);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)).getTime();
}

// "1h 25m", "25m" or "45s".
function formatDuration(totalSeconds) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  if (hours > 0) return hours + "h " + minutes + "m";
  if (minutes > 0) return minutes + "m";
  return Math.round(totalSeconds) + "s";
}

function formatDay(time) {
  return new Date(time).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function formatWhen(time) {
  return new Date(time).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }) +
    ", " + new Date(time).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

function plural(count, word) {
  return count + " " + word + (count === 1 ? "" : "s");
}

// Make an element with some text, without ever treating the text as HTML (session titles are typed by the user).
function make(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

// ---------- this week ----------

function drawThisWeek() {
  const thisWeek = weekStart(Date.now());
  const shownFrom = Math.max(thisWeek, labData.lab.clearedAt || 0);   // Reset hides everything before this moment

  const done = labData.sessions.filter(function (s) { return s.completed && s.start >= thisWeek; });
  const seconds = done.reduce(function (sum, s) { return sum + s.seconds; }, 0);
  const earned = done.filter(function (s) { return s.elementZ > 0; });
  summaryEl.textContent = "This week: " + formatDuration(seconds) + " focused \u00b7 " +
    plural(done.length, "session") + " \u00b7 " + plural(earned.length, "element");

  const items = labData.sessions
    .filter(function (s) { return s.completed && s.elementZ > 0 && s.start >= shownFrom; })
    .sort(function (a, b) { return b.start - a.start; });   // newest first

  listEl.textContent = "";
  if (items.length === 0) {
    listEl.appendChild(make("p", "hint", "No elements yet. Finish a focus session to earn one."));
  }
  items.forEach(function (s) {
    const element = ELEMENTS[s.elementZ - 1];
    const tag = labData.tags.find(function (t) { return t.id === s.tag; });

    const badge = make("div", "lab-badge");
    badge.dataset.category = element.category;                 // the colour comes from CSS
    badge.appendChild(make("span", "lab-badge-number", element.z));
    badge.appendChild(make("span", "lab-badge-symbol", element.symbol));

    const details = [formatWhen(s.start), formatDuration(s.seconds)];
    if (tag) details.push(tag.name);
    if (s.title) details.push(s.title);

    const text = make("div", "lab-text");
    text.appendChild(make("div", "lab-name", element.name));
    text.appendChild(make("div", "lab-meta", details.join(" \u00b7 ")));

    const row = make("div", "lab-item");
    row.title = CATEGORY_NAMES[element.category];
    row.appendChild(badge);
    row.appendChild(text);
    listEl.appendChild(row);
  });

  resetEl.disabled = items.length === 0;
}

resetEl.addEventListener("click", function () {
  labData.lab.clearedAt = Date.now();
  saveData(labData);
  drawThisWeek();
});

// ---------- past weeks ----------

function drawPastWeeks() {
  const thisWeek = weekStart(Date.now());
  const weeks = {};   // Monday's time -> totals for that week

  labData.sessions.forEach(function (s) {
    if (!s.completed) return;                 // a decayed session isn't focus time
    const key = weekStart(s.start);
    if (key >= thisWeek) return;
    if (!weeks[key]) weeks[key] = { start: key, seconds: 0, sessions: 0, elements: [] };
    weeks[key].seconds += s.seconds;
    weeks[key].sessions += 1;
    if (s.elementZ > 0) weeks[key].elements.push({ z: s.elementZ, start: s.start });
  });

  const list = Object.values(weeks).sort(function (a, b) { return b.start - a.start; });   // newest first

  weeksEl.textContent = "";
  if (list.length === 0) {
    weeksEl.appendChild(make("p", "hint", "Your finished weeks will show up here."));
    return;
  }
  list.forEach(function (week) {
    const end = new Date(week.start);
    end.setDate(end.getDate() + 6);

    const card = make("div", "shop-card");
    card.appendChild(make("h3", "week-title", formatDay(week.start) + " \u2013 " + formatDay(end.getTime())));
    card.appendChild(make("p", "", formatDuration(week.seconds) + " focused \u00b7 " +
      plural(week.sessions, "session") + " \u00b7 " + plural(week.elements.length, "element")));

    const chips = make("div", "week-chips");
    week.elements.sort(function (a, b) { return a.start - b.start; }).forEach(function (e) {
      const element = ELEMENTS[e.z - 1];
      const chip = make("span", "week-chip", element.symbol);
      chip.dataset.category = element.category;
      chip.title = element.name;
      chips.appendChild(chip);
    });
    card.appendChild(chips);
    weeksEl.appendChild(card);
  });
}

drawThisWeek();
drawPastWeeks();
