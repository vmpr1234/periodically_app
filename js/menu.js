// menu.js: the three-bar menu button and its slide-out panel.
// timer.js calls setMenuEnabled(false) while a session is running so you can't wander off.

const menuButton = document.getElementById("menu-button");
const menuPanel = document.getElementById("menu-panel");

function setMenuOpen(open) {
  menuPanel.classList.toggle("open", open);
}

function setMenuEnabled(enabled) {
  menuButton.disabled = !enabled;
  if (!enabled) setMenuOpen(false);
}

menuButton.addEventListener("click", function () {
  setMenuOpen(!menuPanel.classList.contains("open"));
});

// Clicking anywhere outside the open menu closes it.
document.addEventListener("click", function (event) {
  if (!menuPanel.classList.contains("open")) return;
  if (menuPanel.contains(event.target) || menuButton.contains(event.target)) return;
  setMenuOpen(false);
});
