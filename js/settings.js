// settings.js: the settings page.
// Every choice is saved in the normal save file (data.settings) and read back by readSetting() in theme.js.
// Settings stay on this device. The exceptions are tags and the backup/reset buttons, which are about your data.
// Needs theme.js (SETTING_DEFAULTS, applyTheme...), upgrades.js (Loadout), storage.js and sync.js.

const settingsData = loadData();

function save(key, value) {
  settingsData.settings[key] = value;
  saveData(settingsData);
}

// ---------- on/off switches ----------

function setSwitch(button, on) {
  button.setAttribute("aria-checked", on ? "true" : "false");
}

// Wire up a switch. onChange(on) can return false to refuse the change (e.g. permission denied).
function bindSwitch(id, getValue, setValue) {
  const button = document.getElementById(id);
  setSwitch(button, getValue());
  button.addEventListener("click", async function () {
    const wanted = button.getAttribute("aria-checked") !== "true";
    const allowed = await setValue(wanted);
    setSwitch(button, allowed === false ? !wanted : wanted);
  });
  return button;
}

function plainSwitch(key, after) {
  return bindSwitch("set-" + key, function () { return !!readSetting(key); }, function (on) {
    save(key, on);
    if (after) after(on);
  });
}

plainSwitch("sound", function (on) { if (on) playTestTone(); });
plainSwitch("tableBackground");
plainSwitch("reduceMotion", applyMotion);

// Strict mode lives in the per-device loadout (the shop has the same switch).
bindSwitch("set-strict", function () { return Loadout.get().strict; }, function (on) { Loadout.set("strict", on); });

// Keep screen awake: only where the browser has the Wake Lock API.
const awakeButton = plainSwitch("keepAwake");
if (!("wakeLock" in navigator)) {
  awakeButton.disabled = true;
  setSwitch(awakeButton, false);
  document.getElementById("awake-hint").textContent = "Your browser can't keep the screen awake.";
}

// Notifications: the browser's permission question only appears when you turn this on.
const notifyHint = document.getElementById("notify-hint");
const notifyButton = bindSwitch("set-notifications", function () {
  return !!readSetting("notifications") && "Notification" in window && Notification.permission === "granted";
}, async function (on) {
  if (!on) { save("notifications", false); return true; }
  if (!("Notification" in window)) { notifyHint.textContent = "Your browser doesn't support notifications."; return false; }
  const answer = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
  if (answer !== "granted") {
    notifyHint.textContent = "Notifications are blocked. Allow them for this site in your browser's settings, then try again.";
    save("notifications", false);
    return false;
  }
  save("notifications", true);
  return true;
});
if (!("Notification" in window)) notifyButton.disabled = true;

// A short tone so you can hear what "sound" means as soon as you turn it on.
function playTestTone() {
  try {
    const audio = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = 660;
    gain.gain.setValueAtTime(0.0001, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.12, audio.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.4);
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + 0.45);
  } catch (error) { /* no audio available: nothing to play */ }
}

// ---------- segmented choices (theme, atom quality, growth speed) ----------

const groups = {};
document.querySelectorAll("[data-choice]").forEach(function (button) {
  const key = button.dataset.choice;
  (groups[key] = groups[key] || []).push(button);

  button.addEventListener("click", function () {
    const value = key === "speed" ? Number(button.dataset.value) : button.dataset.value;
    save(key, value);
    if (key === "theme") applyTheme(value);
    showChoice(key);
  });
});

function showChoice(key) {
  const current = String(readSetting(key));
  groups[key].forEach(function (button) {
    const chosen = button.dataset.value === current;
    button.classList.toggle("selected", chosen);
    button.setAttribute("aria-pressed", chosen);
  });
}
Object.keys(groups).forEach(showChoice);

// ---------- tags ----------
// Tags are synced between devices, so edits carry a time stamp (`at`) and deleting just marks the tag
// (`deleted`): the newest version wins when devices merge (see mergeTags in sync.js).

const tagListEl = document.getElementById("tag-list");
const newTagName = document.getElementById("new-tag-name");
const newTagColor = document.getElementById("new-tag-color");
const NEW_TAG_COLORS = ["#4a78b5", "#e08a3c", "#4f9d69", "#b5588c", "#8e6bbf", "#3f9aa8", "#c9a227"];

function changeTag(tag, changes) {
  Object.assign(tag, changes, { at: Date.now() });
  saveData(settingsData);
}

function drawTags() {
  tagListEl.textContent = "";
  const live = settingsData.tags.filter(function (t) { return !t.deleted; });
  if (live.length === 0) {
    const none = document.createElement("p");
    none.className = "hint";
    none.textContent = "No tags yet.";
    tagListEl.appendChild(none);
  }
  live.forEach(function (tag) {
    const row = document.createElement("div");
    row.className = "tag-row";

    const color = document.createElement("input");
    color.type = "color";
    color.value = tag.color || "#4a78b5";
    color.setAttribute("aria-label", "Colour for " + tag.name);
    color.addEventListener("change", function () { changeTag(tag, { color: color.value }); });

    const name = document.createElement("input");
    name.type = "text";
    name.className = "key-input";
    name.maxLength = 20;
    name.value = tag.name;
    name.setAttribute("aria-label", "Name of tag " + tag.name);
    name.addEventListener("change", function () {
      const wanted = name.value.trim();
      const clash = live.some(function (t) { return t !== tag && t.name.toLowerCase() === wanted.toLowerCase(); });
      if (wanted === "" || clash) { name.value = tag.name; return; }   // keep the old name
      changeTag(tag, { name: wanted });
    });

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "buy-button";
    remove.textContent = "Delete";
    remove.addEventListener("click", function () {
      changeTag(tag, { deleted: true });
      drawTags();
    });

    row.append(color, name, remove);
    tagListEl.appendChild(row);
  });
  newTagColor.value = NEW_TAG_COLORS[live.length % NEW_TAG_COLORS.length];
}

function addTag() {
  const name = newTagName.value.trim();
  if (name === "") return;
  const existing = settingsData.tags.find(function (t) { return t.name.toLowerCase() === name.toLowerCase(); });
  if (existing && !existing.deleted) { newTagName.select(); return; }
  if (existing) {
    changeTag(existing, { deleted: false, name: name, color: newTagColor.value });   // bring a deleted tag back
  } else {
    settingsData.tags.push({ id: "tag-" + Date.now(), name: name, color: newTagColor.value, at: Date.now() });
    saveData(settingsData);
  }
  newTagName.value = "";
  drawTags();
}
document.getElementById("add-tag").addEventListener("click", addTag);
newTagName.addEventListener("keydown", function (event) { if (event.key === "Enter") addTag(); });
drawTags();

// ---------- backup and reset ----------

const dataNote = document.getElementById("data-note");
const importFile = document.getElementById("import-file");

document.getElementById("export-backup").addEventListener("click", function () {
  const file = new Blob([Sync.exportBackup(settingsData)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = "periodically-backup-" + new Date().toISOString().slice(0, 10) + ".json";
  link.click();
  URL.revokeObjectURL(link.href);
  dataNote.textContent = "Backup downloaded.";
});

document.getElementById("import-backup").addEventListener("click", function () { importFile.click(); });
importFile.addEventListener("change", async function () {
  const file = importFile.files[0];
  importFile.value = "";
  if (!file) return;
  try {
    const added = Sync.importBackup(settingsData, await file.text());
    dataNote.textContent = "Imported " + added.sessions + " new sessions and " + added.ledger + " coin and upgrade entries.";
    drawTags();
  } catch (error) {
    dataNote.textContent = error.message;
  }
});

// Two taps: the first one only asks, so a stray tap can't wipe everything.
const resetButton = document.getElementById("reset-data");
let resetTimer = null;
resetButton.addEventListener("click", function () {
  if (resetTimer === null) {
    resetButton.textContent = "Tap again to delete everything";
    resetTimer = setTimeout(function () {
      resetButton.textContent = "Reset all data";
      resetTimer = null;
    }, 4000);
    return;
  }
  clearTimeout(resetTimer);
  localStorage.removeItem(SAVE_KEY);
  localStorage.removeItem("periodically.loadout");
  location.href = "index.html";
});
