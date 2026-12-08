// settings.js: the settings page. Right now: the light/dark theme.
// The choice is saved in the normal save file (data.settings.theme) and applied by theme.js on every page.

const settingsData = loadData();
const themeButtons = document.querySelectorAll("[data-theme-choice]");

// Highlight the button for the theme that is on now.
function showTheme(theme) {
  themeButtons.forEach(function (button) {
    const chosen = button.dataset.themeChoice === theme;
    button.classList.toggle("selected", chosen);
    button.setAttribute("aria-pressed", chosen);
  });
}

themeButtons.forEach(function (button) {
  button.addEventListener("click", function () {
    const theme = button.dataset.themeChoice;
    settingsData.settings.theme = theme;
    saveData(settingsData);
    applyTheme(theme);
    showTheme(theme);
  });
});

showTheme(settingsData.settings.theme === "light" ? "light" : "dark");
