// timer.js: the timer page logic (start/stop, which element to show, growth, coins).
//
// How the timer survives a refresh: when you press Start we save the session
// (start time, multiplier, etc.) in localStorage. Every tick we work out
// elapsed = now - start, so we never count ticks (ticks would be lost if the tab closed).
//
// Two kinds of time:
//   real seconds   = the clock time you actually focused (used for the display and coins)
//   growth seconds = real seconds x growth multiplier (counted from the starting element)
//                    (used only to decide which element to show)

const orbEl = document.getElementById("orb");
const atomEl = document.getElementById("atom");
const labelSymbolEl = document.getElementById("label-symbol");
const labelNameEl = document.getElementById("label-name");
const labelInfoEl = document.getElementById("label-info");
const timeEl = document.getElementById("time");
const spotEl = document.getElementById("spot");   // the lighter block of glow that orbits the circle
let lastProgress = 0;
const buttonEl = document.getElementById("start-stop");
const tagEl = document.getElementById("tag");
const titleEl = document.getElementById("title");
const coinCountEl = document.getElementById("coin-count");
const speedEl = document.getElementById("speed");
const toastEl = document.getElementById("toast");

let data = loadData();
let session = data.activeSession;   // null when idle, otherwise { start, tag, title, mult, startZ, strict }
let intervalId = null;
let shownZ = 0;                     // which element is currently drawn (to detect changes)
let hiddenAt = null;                // when the tab was hidden (strict mode only)

// ---------- small helpers ----------

// Format seconds as m:ss or h:mm:ss.
function formatTime(totalSeconds) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = Math.floor(totalSeconds % 60);
  const ss = String(s).padStart(2, "0");
  if (h > 0) return h + ":" + String(m).padStart(2, "0") + ":" + ss;
  return m + ":" + ss;
}

let toastTimer = null;
function toast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 3500);
}

// ---------- tags ----------

const NEW_TAG_VALUE = "__new";   // the value of the "+ New tag..." option at the bottom of the dropdown
const TAG_COLORS = ["#4a78b5", "#e08a3c", "#4f9d69", "#b5588c", "#8e6bbf", "#3f9aa8", "#c9a227"];
const newTagEl = document.getElementById("new-tag");

// Fill the tag dropdown from the saved tags. Keeps the first "– Choose a tag" option.
function fillTags() {
  tagEl.length = 1;
  data.tags.filter(function (t) { return !t.deleted; }).forEach(function (tag) {
    const option = document.createElement("option");
    option.value = tag.id;
    option.textContent = tag.name;
    tagEl.appendChild(option);
  });
  const addOption = document.createElement("option");
  addOption.value = NEW_TAG_VALUE;
  addOption.textContent = "+ New tag...";
  tagEl.appendChild(addOption);
}

// Choosing "+ New tag..." swaps the dropdown for a small text box.
tagEl.addEventListener("change", function () {
  if (tagEl.value !== NEW_TAG_VALUE) return;
  tagEl.hidden = true;
  newTagEl.hidden = false;
  newTagEl.value = "";
  newTagEl.focus();
});

// Save the typed name as a new tag (or just cancel), then show the dropdown again.
function finishNewTag(save) {
  if (newTagEl.hidden) return;   // already finished (Enter also triggers blur)
  const name = newTagEl.value.trim();
  newTagEl.hidden = true;
  tagEl.hidden = false;

  if (!save || name === "") {
    tagEl.value = "";
    return;
  }

  // If a tag with this name already exists, just select it instead of making a duplicate.
  let tag = data.tags.find(function (t) { return !t.deleted && t.name.toLowerCase() === name.toLowerCase(); });
  if (!tag) {
    tag = { id: "tag-" + Date.now(), name: name, color: TAG_COLORS[data.tags.length % TAG_COLORS.length], at: Date.now() };
    data.tags.push(tag);
    saveData(data);
    fillTags();
  }
  tagEl.value = tag.id;
}

newTagEl.addEventListener("keydown", function (event) {
  if (event.key === "Enter") finishNewTag(true);
  if (event.key === "Escape") finishNewTag(false);
});
newTagEl.addEventListener("blur", function () { finishNewTag(true); });

// ---------- alerts: sound, notifications, keeping the screen awake (all chosen in Settings) ----------

let audioContext = null;
// Play a few soft notes, e.g. beep([660, 880]). Does nothing unless Sound is on in Settings.
function beep(notes) {
  if (!readSetting("sound")) return;
  try {
    audioContext = audioContext || new (window.AudioContext || window.webkitAudioContext)();
    notes.forEach(function (freq, i) {
      const start = audioContext.currentTime + i * 0.16;
      const osc = audioContext.createOscillator();
      const gain = audioContext.createGain();
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
      osc.connect(gain).connect(audioContext.destination);
      osc.start(start);
      osc.stop(start + 0.4);
    });
  } catch (error) { /* no audio available */ }
}

// A browser notification, only while the tab is in the background and you allowed it in Settings.
function notifyElement(element) {
  if (!readSetting("notifications") || !document.hidden) return;
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  try { new Notification("You reached " + element.name + " (" + element.symbol + ")"); } catch (error) { /* ignore */ }
}

// Keep the screen awake during a session (Wake Lock API). The browser drops the lock whenever the
// tab is hidden, so we ask again when it comes back.
let wakeLock = null;
async function holdScreenAwake() {
  if (!session || !readSetting("keepAwake") || !("wakeLock" in navigator) || wakeLock) return;
  try {
    wakeLock = await navigator.wakeLock.request("screen");
    wakeLock.addEventListener("release", function () { wakeLock = null; });
  } catch (error) { /* not allowed right now (e.g. low battery): the session still works */ }
}
function releaseScreen() {
  if (wakeLock) wakeLock.release();
  wakeLock = null;
}
document.addEventListener("visibilitychange", function () {
  if (!document.hidden) holdScreenAwake();
});

// ---------- drawing ----------

// Show the given element: the label above the atom, and the 3D atom itself.
function drawElement(element) {
  labelSymbolEl.textContent = element.symbol;
  labelNameEl.textContent = element.name;
  labelInfoEl.textContent = "No. " + element.z + "  ·  " + element.mass + "  ·  " + CATEGORY_NAMES[element.category];
  orbEl.dataset.category = element.category;   // the colour (and glow) come from CSS
  Atom.setElement(element);                    // js/atom.js builds the 3D atom (reads the colour above)

  // Brief pop animation when the element changes.
  atomEl.classList.remove("pop");
  void atomEl.offsetWidth;   // forces the browser to restart the animation
  atomEl.classList.add("pop");
}

// Refresh the page state when a session starts or ends.
function refreshLoadout() {
  const running = session !== null;
  tagEl.disabled = running;
  titleEl.disabled = running;
  setMenuEnabled(!running);
  refreshSpeed();
}

// Growth speed for a new session: upgrades, then the testing speed from Settings (x1 normally).
function nextMultiplier(useBooster) {
  return growthMultiplier(data.upgrades.catalyst, useBooster) * readSetting("speed");
}

// Put the "Growth speed" text exactly halfway between the bottom of the time and the top of the Start button.
// CSS can't know those two heights, so measure them (again whenever the layout changes).
function placeSpeed() {
  const stage = speedEl.parentElement.getBoundingClientRect();
  const gapTop = timeEl.getBoundingClientRect().bottom;
  const gapBottom = buttonEl.getBoundingClientRect().top;
  const middle = (gapTop + gapBottom) / 2;
  speedEl.style.top = (middle - stage.top - speedEl.offsetHeight / 2) + "px";
}
window.addEventListener("resize", placeSpeed);
if (typeof ResizeObserver !== "undefined") new ResizeObserver(placeSpeed).observe(document.querySelector(".app"));
if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeSpeed);

// Show the growth speed ("Speed x1.50"): the running session's, or a preview of the next one.
function refreshSpeed() {
  const mult = session ? session.mult : nextMultiplier(Loadout.get().booster && data.upgrades.booster > 0);
  speedEl.textContent = "Growth speed x" + mult.toFixed(2);
}

// Runs every 250ms while a session is active (and once on page load).
function update() {
  const realSeconds = session ? (Date.now() - session.start) / 1000 : 0;
  const growthSeconds = session ? realSeconds * session.mult : 0;
  const result = elementAt(growthSeconds, session ? session.startZ : 1);

  if (result.element.z !== shownZ) {
    if (session && realSeconds > 1 && shownZ !== 0 && result.element.z > shownZ) {   // grew into a new element (not a page load or Skip-ahead)
      beep([660, 880]);
      notifyElement(result.element);
    }
    shownZ = result.element.z;
    drawElement(result.element);
  }

  timeEl.textContent = formatTime(realSeconds);

  // Move the glowing block once around the circle as progress goes 0 -> 1. When it resets
  // for a new element, jump back to the top instantly instead of spinning backwards.
  spotEl.classList.toggle("no-transition", result.progress < lastProgress);
  spotEl.style.transform = "rotate(" + (result.progress * 360).toFixed(2) + "deg)";
  lastProgress = result.progress;
}

// ---------- starting and ending sessions ----------

function startSession() {
  const loadout = Loadout.get();
  const useBooster = loadout.booster && data.upgrades.booster > 0;
  const useSkip = loadout.skip && data.upgrades.skip > 0;

  // Boosters and Skip-aheads are used up when the session starts.
  if (useBooster) addEvent(data, { owned: { booster: -1 }, note: "booster used" });
  if (useSkip) addEvent(data, { owned: { skip: -1 }, note: "skip-ahead used" });

  session = {
    start: Date.now(),
    tag: tagEl.value,
    title: titleEl.value.trim(),
    mult: nextMultiplier(useBooster),
    startZ: useSkip ? SKIP_START_Z : 1,
    strict: loadout.strict,
  };
  data.activeSession = session;
  saveData(data);
  beginRunning();
}

// Switch the page into "running" mode (also used when resuming after a refresh).
function beginRunning() {
  buttonEl.textContent = "Stop";
  refreshLoadout();
  intervalId = setInterval(update, 250);
  update();
  holdScreenAwake();
}

// End the session. completed = false means it decayed in strict mode (no coins, nothing earned).
function endSession(completed) {
  clearInterval(intervalId);
  releaseScreen();
  closeEndDialog();                 // in case strict mode ends the session while the message is open

  const end = Date.now();
  const realSeconds = (end - session.start) / 1000;
  const growthSeconds = realSeconds * session.mult;
  const reachedZ = elementAt(growthSeconds, session.startZ).element.z;

  // An element only counts as earned if you actually grew past where you started.
  // (Reaching Helium or better from Hydrogen; skipped elements are not earned.)
  const earnedZ = completed && reachedZ > session.startZ ? reachedZ : 0;

  // Coins come from real focused minutes only, so boosters can't be used to farm them.
  const coins = completed ? Math.floor(realSeconds / 60) * COIN_PER_MINUTE : 0;
  if (coins > 0) addEvent(data, { id: "earn-" + session.start, coins: coins, note: "focus session" });

  data.sessions.push({
    id: session.start, start: session.start, end: end, seconds: Math.round(realSeconds),
    tag: session.tag, title: session.title, elementZ: earnedZ, completed: completed,
  });
  data.activeSession = null;
  saveData(data);

  session = null;
  shownZ = 0;                       // reset the atom back to Hydrogen
  buttonEl.textContent = "Start Focus";
  coinCountEl.textContent = data.coins;
  refreshLoadout();
  update();

  if (completed) beep([880, 660, 523]);
  if (!completed) toast("Your element decayed. Nothing earned.");
  else if (earnedZ > 0) toast("You reached " + ELEMENTS[earnedZ - 1].name + "! +" + coins + " coins");
  else toast("Session ended. Reach Helium to earn an element. +" + coins + " coins");
  syncQuietly();
}

// ---------- syncing with the account (see js/sync.js) ----------

// Quietly sync if this device is linked to an account. Never interrupts you; problems just go to the console.
let syncing = false;
function syncQuietly() {
  if (syncing || !data.account.key || !Sync.configured()) return;
  syncing = true;
  Sync.run(data).then(function () {
    coinCountEl.textContent = data.coins;     // the merge may have changed your coins and upgrades
    refreshLoadout();
  }).catch(function (error) {
    console.warn("Sync:", error.message);
  }).then(function () { syncing = false; });
}

buttonEl.addEventListener("click", function () {
  if (session === null) {
    startSession();
  } else {
    openEndDialog();
  }
});

// The "End session?" message. It's part of the page (see #end-dialog in index.html).
const endDialog = document.getElementById("end-dialog");
const endCancel = document.getElementById("end-cancel");
const endConfirm = document.getElementById("end-confirm");

function openEndDialog() {
  endDialog.hidden = false;
  endCancel.focus();                // the safe choice is selected, so a stray Enter keeps focusing
}
function closeEndDialog() {
  endDialog.hidden = true;
}

endCancel.addEventListener("click", closeEndDialog);
endConfirm.addEventListener("click", function () {
  closeEndDialog();
  if (session) endSession(true);
});
endDialog.addEventListener("click", function (e) {
  if (e.target === endDialog) closeEndDialog();    // clicking the dark area outside cancels
});
document.addEventListener("keydown", function (e) {
  if (e.key === "Escape" && !endDialog.hidden) closeEndDialog();
});

// Strict mode: if the tab is hidden for longer than the grace period, the element decays,
// unless you own a Stabiliser, which is used up instead.
// (This only catches leaving the tab while the page stays open. It can't see time with the tab closed.)
document.addEventListener("visibilitychange", function () {
  if (!session || !session.strict) return;
  if (document.hidden) {
    hiddenAt = Date.now();
  } else if (hiddenAt !== null) {
    const awaySeconds = (Date.now() - hiddenAt) / 1000;
    hiddenAt = null;
    if (awaySeconds > STRICT_GRACE_SECONDS) {
      if (data.upgrades.stabiliser > 0) {
        addEvent(data, { owned: { stabiliser: -1 }, note: "stabiliser used" });
        saveData(data);
        refreshLoadout();
        toast("Stabiliser used. Your element survived.");
      } else {
        endSession(false);
      }
    }
  }
});

// ---------- page load ----------

fillTags();
coinCountEl.textContent = data.coins;
placeSpeed();

if (session) {
  // Resume a session that was running before the refresh.
  tagEl.value = session.tag;
  titleEl.value = session.title;
  beginRunning();
} else {
  refreshLoadout();
  update();
}

printTimingTable();
syncQuietly();                                   // pick up changes made on your other devices
document.addEventListener("visibilitychange", function () {
  if (!document.hidden && !session) syncQuietly();   // (not mid-session: it can wait until you finish)
});
