// upgrades.js: the coin economy. All the numbers live at the top so you can tweak them.
//
// Coins are earned from real focused time only (see timer.js), never from starting a session.
// Upgrades make the element grow faster or protect a session, but they can't replace focus time.

const COIN_PER_MINUTE = 3;       // coins earned per full minute of focus
const BOOSTER_MULT = 1.25;       // one Growth Booster: elements grow 25% faster for one session
const CATALYST_STEP = 0.05;      // each Catalyst level: +5% growth speed, permanently
const CATALYST_MAX_LEVEL = 10;   // so at most +50%
const MAX_MULTIPLIER = 2;        // safety cap on the total speed-up
const SKIP_START_Z = 6;          // "Skip-ahead start" begins the session at Carbon
const STRICT_GRACE_SECONDS = 10; // strict mode: leaving the tab longer than this decays the element

// The four upgrades shown in the shop.
// cost(owned) returns the price of the next purchase; status(owned) is the line shown on the card.
const UPGRADES = [
  {
    id: "booster",
    name: "Growth Booster",
    description: "Tick it before a session: elements grow " + BOOSTER_MULT + "x faster for that one session.",
    cost: function () { return 15; },
    status: function (n) { return "Owned: " + n; },
  },
  {
    id: "catalyst",
    name: "Catalyst",
    description: "A permanent upgrade. Every level makes all your sessions grow " + Math.round(CATALYST_STEP * 100) + "% faster.",
    maxLevel: CATALYST_MAX_LEVEL,
    cost: function (level) { return Math.round(20 * Math.pow(1.6, level)); },   // 20, 32, 51, 82, ...
    status: function (n) {
      return "Level " + n + " of " + CATALYST_MAX_LEVEL + " (+" + Math.round(n * CATALYST_STEP * 100) + "% speed)";
    },
  },
  {
    id: "stabiliser",
    name: "Stabiliser",
    description: "Strict mode safety net: if you leave the tab for more than " + STRICT_GRACE_SECONDS +
      " seconds, one Stabiliser is used up instead of your element decaying.",
    cost: function () { return 10; },
    status: function (n) { return "Owned: " + n; },
  },
  {
    id: "skip",
    name: "Skip-ahead Start",
    description: "Tick it before a session to start at " + ELEMENTS[SKIP_START_Z - 1].name +
      " instead of Hydrogen. Skipped elements don't count as earned.",
    cost: function () { return 30; },
    status: function (n) { return "Owned: " + n; },
  },
];

// Total growth speed for a session: Catalyst level and an optional Booster, capped.
function growthMultiplier(catalystLevel, useBooster) {
  let multiplier = 1 + catalystLevel * CATALYST_STEP;
  if (useBooster) multiplier *= BOOSTER_MULT;
  return Math.min(multiplier, MAX_MULTIPLIER);
}

// The loadout (which upgrades to use on the next session). Chosen in the shop, read by the timer.
// Kept per device in localStorage, separate from the synced data.
const Loadout = {
  get: function () {
    try { return Object.assign({ booster: false, skip: false, strict: false }, JSON.parse(localStorage.getItem("periodically.loadout"))); }
    catch (e) { return { booster: false, skip: false, strict: false }; }
  },
  set: function (key, value) {
    const l = Loadout.get();
    l[key] = value;
    localStorage.setItem("periodically.loadout", JSON.stringify(l));
  },
};
