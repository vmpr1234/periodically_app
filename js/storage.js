// storage.js: load/save helpers around localStorage.
// Everything is saved under ONE key as a single object, so changing how we store data later is easy.
// All pages should read and write through loadData() and saveData(), never localStorage directly.

const SAVE_KEY = "periodically.v1";

// A fresh save file. Used for new users and to fill in anything missing from an older save.
function defaultData() {
  return {
    settings: {},
    lab: { clearedAt: 0 },  // Testing Lab: when "Reset" was last pressed (sessions are never deleted)
    tags: [
      { id: "study", name: "Study", color: "#4a78b5" },
      { id: "work", name: "Work", color: "#e08a3c" },
      { id: "reading", name: "Reading", color: "#4f9d69" },
    ],
    sessions: [],          // finished sessions, newest last
    achievements: {},
    activeSession: null,   // set while a session is running (this is how it survives a refresh)
    account: { key: null },
    coins: 0,
    upgrades: { booster: 0, catalyst: 0, stabiliser: 0, skip: 0 },   // how many owned / catalyst level
  };
}

function loadData() {
  const data = defaultData();
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (saved) {
      Object.assign(data, saved);
      // Merge upgrades separately so a new upgrade type still gets its 0 default.
      data.upgrades = Object.assign(defaultData().upgrades, saved.upgrades);
    }
  } catch (error) {
    console.warn("Could not read saved data, starting fresh.", error);
  }
  return data;
}

function saveData(data) {
  localStorage.setItem(SAVE_KEY, JSON.stringify(data));
}
