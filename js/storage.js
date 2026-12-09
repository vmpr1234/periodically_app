// storage.js: load/save helpers around localStorage.
// Everything is saved under ONE key as a single object, so changing how we store data later is easy.
// All pages should read and write through loadData() and saveData(), never localStorage directly.
//
// COINS AND UPGRADES ARE A LEDGER. Instead of saving "coins = 85", we save a list of things that
// happened (earned 12 coins, bought a Booster, used a Booster...). Coins and the upgrades you own are
// worked out from that list by recompute(). This is what lets two devices sync without conflicts:
// they just combine their lists. Change coins or upgrades only with addEvent(), never directly.

const SAVE_KEY = "periodically.v1";

// A fresh save file. Used for new users and to fill in anything missing from an older save.
function defaultData() {
  return {
    settings: {},          // this device only (like the theme), never synced. Defaults: SETTING_DEFAULTS in theme.js
    lab: { clearedAt: 0 },  // Testing Lab: when "Reset" was last pressed (sessions are never deleted)
    tags: [
      { id: "study", name: "Study", color: "#4a78b5" },
      { id: "work", name: "Work", color: "#e08a3c" },
      { id: "reading", name: "Reading", color: "#4f9d69" },
    ],
    sessions: [],          // finished sessions, newest last
    achievements: {},
    activeSession: null,   // set while a session is running (this is how it survives a refresh)
    account: { key: null, lastSynced: null, version: null },   // the sync key (see js/sync.js)
    ledger: [],            // every coin and upgrade change, see above
    coins: 0,              // worked out from the ledger (do not change directly)
    upgrades: { booster: 0, catalyst: 0, stabiliser: 0, skip: 0 },   // worked out from the ledger too
  };
}

// Add one thing that happened. event = { coins: +12 or -15, owned: { booster: +1 }, id?, note? }.
// Pass an id only when the same thing must never be counted twice (like the coins for one session).
function addEvent(data, event) {
  const id = event.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  if (data.ledger.some(function (e) { return e.id === id; })) return;
  data.ledger.push({ id: id, at: Date.now(), coins: event.coins || 0, owned: event.owned || {}, note: event.note || "" });
  recompute(data);
}

// Work out data.coins and data.upgrades from the ledger.
function recompute(data) {
  data.coins = 0;
  data.upgrades = defaultData().upgrades;
  data.ledger.forEach(function (event) {
    data.coins += event.coins || 0;
    Object.keys(event.owned || {}).forEach(function (id) {
      if (id in data.upgrades) data.upgrades[id] += event.owned[id];
    });
  });
}

function loadData() {
  const data = defaultData();
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (saved) {
      Object.assign(data, saved);
      data.account = Object.assign(defaultData().account, saved.account);
      data.lab = Object.assign(defaultData().lab, saved.lab);

      // A save from before the ledger existed: turn the old coins and upgrades into one starting entry.
      if (!Array.isArray(saved.ledger)) {
        data.ledger = [];
        const owned = Object.assign(defaultData().upgrades, saved.upgrades);
        data.ledger.push({ id: "start-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
          at: Date.now(), coins: saved.coins || 0, owned: owned, note: "balance from before sync existed" });
      }
    }
  } catch (error) {
    console.warn("Could not read saved data, starting fresh.", error);
  }
  recompute(data);
  return data;
}

function saveData(data) {
  localStorage.setItem(SAVE_KEY, JSON.stringify(data));
}

// For testing: run giveCoins(500) in the browser console (F12), then reload the page.
function giveCoins(amount) {
  const data = loadData();
  addEvent(data, { coins: amount, note: "gift from the console" });
  saveData(data);
  return data.coins;
}
