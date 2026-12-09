// table-bg.js: draws a blurred periodic table behind the element in the middle of the timer page.
// Every cell uses its category colour (see the data-category rules in style.css). The symbol and
// name are just soft white blobs (drawn in CSS), so nothing is readable, it's only a texture.
// Needs elements.js first (for ELEMENTS and each element's category).

(function () {
  const holder = document.getElementById("table-bg");
  if (!holder || typeof ELEMENTS === "undefined") return;
  if (!readSetting("tableBackground")) { holder.hidden = true; return; }   // Settings > Appearance

  // Works out [column, row] (both start at 1) for an atomic number in the usual table layout.
  // The lanthanides and actinides sit in two extra rows underneath, like in a printed table.
  function position(z) {
    if (z === 1) return [1, 1];
    if (z === 2) return [18, 1];
    if (z <= 4) return [z - 2, 2];                 // Li, Be
    if (z <= 10) return [z + 8, 2];                // B to Ne
    if (z <= 12) return [z - 10, 3];               // Na, Mg
    if (z <= 18) return [z, 3];                    // Al to Ar
    if (z <= 36) return [z - 18, 4];               // K to Kr
    if (z <= 54) return [z - 36, 5];               // Rb to Xe
    if (z <= 56) return [z - 54, 6];               // Cs, Ba
    if (z <= 71) return [z - 54, 9];               // lanthanides (La to Lu), bottom row
    if (z <= 86) return [z - 68, 6];               // Hf to Rn
    if (z <= 88) return [z - 86, 7];               // Fr, Ra
    if (z <= 103) return [z - 86, 10];             // actinides (Ac to Lr), bottom row
    return [z - 100, 7];                           // Rf to Og
  }

  const fragment = document.createDocumentFragment();
  ELEMENTS.forEach(function (el) {
    const cell = document.createElement("div");
    const pos = position(el.z);
    cell.className = "tb-cell";
    cell.dataset.category = el.category;
    cell.style.gridColumn = pos[0];
    cell.style.gridRow = pos[1];
    fragment.appendChild(cell);
  });
  holder.appendChild(fragment);
})();
