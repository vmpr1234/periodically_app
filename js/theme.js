// theme.js: applies the saved light/dark theme. Loaded in the <head> of every page, before the
// page is drawn, so there is no flash of the wrong colours. It reads the same save file as
// storage.js (key "periodically.v1"), but only the theme setting.
// The colours themselves live at the top of css/style.css (the :root and html[data-theme="light"] blocks).

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme === "light" ? "light" : "dark";
}

(function () {
  let theme = "dark";
  try {
    const saved = JSON.parse(localStorage.getItem("periodically.v1"));
    if (saved && saved.settings && saved.settings.theme === "light") theme = "light";
  } catch (error) { /* no saved data yet: stay dark */ }
  applyTheme(theme);
})();
