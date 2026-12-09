// theme.js: reads the saved settings and applies the visual ones (theme, reduced motion).
// Loaded in the <head> of every page, before the page is drawn, so there is no flash of the wrong colours.
// It reads the same save file as storage.js (key "periodically.v1"), but only data.settings.
// readSetting(key) is also used by timer.js, atom.js and table-bg.js to find out what you chose.
// The colours themselves live at the top of css/style.css (the :root and html[data-theme="light"] blocks).

// Every setting and its default. Settings are saved per device and never synced.
const SETTING_DEFAULTS = {
  theme: "dark",          // "dark", "light" or "system" (follows the device)
  sound: false,           // a soft tone when a new element is reached and when a session ends
  notifications: false,   // a browser notification when a new element is reached while the tab is hidden
  keepAwake: false,       // stop the screen from sleeping during a session (where the browser supports it)
  speed: 1,               // growth speed for testing: 1, 10 or 60
  atomQuality: "standard",// the 3D atom: "standard", "saver" (lighter) or "off"
  tableBackground: true,  // the blurred periodic table behind the atom
  reduceMotion: false,    // no pop animations or automatic spinning
};

function readSetting(key) {
  try {
    const saved = JSON.parse(localStorage.getItem("periodically.v1"));
    if (saved && saved.settings && key in saved.settings) return saved.settings[key];
  } catch (error) { /* no saved data yet: use the default */ }
  return SETTING_DEFAULTS[key];
}

const systemLight = window.matchMedia ? window.matchMedia("(prefers-color-scheme: light)") : null;

// "system" is turned into dark or light here, so the rest of the app only ever sees those two.
function applyTheme(theme) {
  const light = theme === "light" || (theme === "system" && systemLight && systemLight.matches);
  document.documentElement.dataset.theme = light ? "light" : "dark";
}

function applyMotion(reduce) {
  document.documentElement.dataset.motion = reduce ? "reduced" : "full";
}

applyTheme(readSetting("theme"));
applyMotion(readSetting("reduceMotion"));
if (systemLight && systemLight.addEventListener) {
  systemLight.addEventListener("change", function () {
    if (readSetting("theme") === "system") applyTheme("system");
  });
}
