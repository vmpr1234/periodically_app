// elements.js: periodic table data for all 118 elements.
// Each entry is { z, symbol, name, mass, category }.
// To keep the file short, the data is written as compact rows and turned into objects below.

// Category codes used in the rows below:
//   nm = nonmetal, ng = noble gas, ak = alkali metal, ae = alkaline earth, mt = metalloid,
//   hl = halogen, pt = post-transition metal, tm = transition metal,
//   la = lanthanide, ac = actinide, un = unknown (superheavy)
const CATEGORY_NAMES = {
  nm: "nonmetal", ng: "noble gas", ak: "alkali metal", ae: "alkaline earth metal",
  mt: "metalloid", hl: "halogen", pt: "post-transition metal", tm: "transition metal",
  la: "lanthanide", ac: "actinide", un: "unknown properties",
};

// symbol, name, mass, category (the atomic number is the row position + 1)
const ELEMENT_ROWS = [
  ["H", "Hydrogen", 1.008, "nm"], ["He", "Helium", 4.0026, "ng"],
  ["Li", "Lithium", 6.94, "ak"], ["Be", "Beryllium", 9.0122, "ae"], ["B", "Boron", 10.81, "mt"],
  ["C", "Carbon", 12.011, "nm"], ["N", "Nitrogen", 14.007, "nm"], ["O", "Oxygen", 15.999, "nm"],
  ["F", "Fluorine", 18.998, "hl"], ["Ne", "Neon", 20.180, "ng"],
  ["Na", "Sodium", 22.990, "ak"], ["Mg", "Magnesium", 24.305, "ae"], ["Al", "Aluminium", 26.982, "pt"],
  ["Si", "Silicon", 28.085, "mt"], ["P", "Phosphorus", 30.974, "nm"], ["S", "Sulfur", 32.06, "nm"],
  ["Cl", "Chlorine", 35.45, "hl"], ["Ar", "Argon", 39.948, "ng"],
  ["K", "Potassium", 39.098, "ak"], ["Ca", "Calcium", 40.078, "ae"], ["Sc", "Scandium", 44.956, "tm"],
  ["Ti", "Titanium", 47.867, "tm"], ["V", "Vanadium", 50.942, "tm"], ["Cr", "Chromium", 51.996, "tm"],
  ["Mn", "Manganese", 54.938, "tm"], ["Fe", "Iron", 55.845, "tm"], ["Co", "Cobalt", 58.933, "tm"],
  ["Ni", "Nickel", 58.693, "tm"], ["Cu", "Copper", 63.546, "tm"], ["Zn", "Zinc", 65.38, "tm"],
  ["Ga", "Gallium", 69.723, "pt"], ["Ge", "Germanium", 72.630, "mt"], ["As", "Arsenic", 74.922, "mt"],
  ["Se", "Selenium", 78.971, "nm"], ["Br", "Bromine", 79.904, "hl"], ["Kr", "Krypton", 83.798, "ng"],
  ["Rb", "Rubidium", 85.468, "ak"], ["Sr", "Strontium", 87.62, "ae"], ["Y", "Yttrium", 88.906, "tm"],
  ["Zr", "Zirconium", 91.224, "tm"], ["Nb", "Niobium", 92.906, "tm"], ["Mo", "Molybdenum", 95.95, "tm"],
  ["Tc", "Technetium", 98, "tm"], ["Ru", "Ruthenium", 101.07, "tm"], ["Rh", "Rhodium", 102.91, "tm"],
  ["Pd", "Palladium", 106.42, "tm"], ["Ag", "Silver", 107.87, "tm"], ["Cd", "Cadmium", 112.41, "tm"],
  ["In", "Indium", 114.82, "pt"], ["Sn", "Tin", 118.71, "pt"], ["Sb", "Antimony", 121.76, "mt"],
  ["Te", "Tellurium", 127.60, "mt"], ["I", "Iodine", 126.90, "hl"], ["Xe", "Xenon", 131.29, "ng"],
  ["Cs", "Caesium", 132.91, "ak"], ["Ba", "Barium", 137.33, "ae"],
  ["La", "Lanthanum", 138.91, "la"], ["Ce", "Cerium", 140.12, "la"], ["Pr", "Praseodymium", 140.91, "la"],
  ["Nd", "Neodymium", 144.24, "la"], ["Pm", "Promethium", 145, "la"], ["Sm", "Samarium", 150.36, "la"],
  ["Eu", "Europium", 151.96, "la"], ["Gd", "Gadolinium", 157.25, "la"], ["Tb", "Terbium", 158.93, "la"],
  ["Dy", "Dysprosium", 162.50, "la"], ["Ho", "Holmium", 164.93, "la"], ["Er", "Erbium", 167.26, "la"],
  ["Tm", "Thulium", 168.93, "la"], ["Yb", "Ytterbium", 173.05, "la"], ["Lu", "Lutetium", 174.97, "la"],
  ["Hf", "Hafnium", 178.49, "tm"], ["Ta", "Tantalum", 180.95, "tm"], ["W", "Tungsten", 183.84, "tm"],
  ["Re", "Rhenium", 186.21, "tm"], ["Os", "Osmium", 190.23, "tm"], ["Ir", "Iridium", 192.22, "tm"],
  ["Pt", "Platinum", 195.08, "tm"], ["Au", "Gold", 196.97, "tm"], ["Hg", "Mercury", 200.59, "tm"],
  ["Tl", "Thallium", 204.38, "pt"], ["Pb", "Lead", 207.2, "pt"], ["Bi", "Bismuth", 208.98, "pt"],
  ["Po", "Polonium", 209, "pt"], ["At", "Astatine", 210, "hl"], ["Rn", "Radon", 222, "ng"],
  ["Fr", "Francium", 223, "ak"], ["Ra", "Radium", 226, "ae"],
  ["Ac", "Actinium", 227, "ac"], ["Th", "Thorium", 232.04, "ac"], ["Pa", "Protactinium", 231.04, "ac"],
  ["U", "Uranium", 238.03, "ac"], ["Np", "Neptunium", 237, "ac"], ["Pu", "Plutonium", 244, "ac"],
  ["Am", "Americium", 243, "ac"], ["Cm", "Curium", 247, "ac"], ["Bk", "Berkelium", 247, "ac"],
  ["Cf", "Californium", 251, "ac"], ["Es", "Einsteinium", 252, "ac"], ["Fm", "Fermium", 257, "ac"],
  ["Md", "Mendelevium", 258, "ac"], ["No", "Nobelium", 259, "ac"], ["Lr", "Lawrencium", 266, "ac"],
  ["Rf", "Rutherfordium", 267, "tm"], ["Db", "Dubnium", 268, "tm"], ["Sg", "Seaborgium", 269, "tm"],
  ["Bh", "Bohrium", 270, "tm"], ["Hs", "Hassium", 277, "tm"], ["Mt", "Meitnerium", 278, "un"],
  ["Ds", "Darmstadtium", 281, "un"], ["Rg", "Roentgenium", 282, "un"], ["Cn", "Copernicium", 285, "un"],
  ["Nh", "Nihonium", 286, "un"], ["Fl", "Flerovium", 289, "un"], ["Mc", "Moscovium", 290, "un"],
  ["Lv", "Livermorium", 293, "un"], ["Ts", "Tennessine", 294, "un"], ["Og", "Oganesson", 294, "un"],
];

// The final list: ELEMENTS[0] is Hydrogen (z = 1), ELEMENTS[117] is Oganesson (z = 118).
const ELEMENTS = ELEMENT_ROWS.map(function (row, index) {
  return { z: index + 1, symbol: row[0], name: row[1], mass: row[2], category: row[3] };
});

// ---------- atom data for the 3D model ----------

// Electrons in each shell (2, 8, 18, ...), worked out by filling subshells in the usual
// order (1s 2s 2p 3s 3p 4s 3d ...). A few elements break that order in real life, so they are
// listed in SHELL_EXCEPTIONS instead.
const SHELL_EXCEPTIONS = {
  24: [2, 8, 13, 1],             // Chromium
  29: [2, 8, 18, 1],             // Copper
  41: [2, 8, 18, 12, 1],         // Niobium
  42: [2, 8, 18, 13, 1],         // Molybdenum
  44: [2, 8, 18, 15, 1],         // Ruthenium
  45: [2, 8, 18, 16, 1],         // Rhodium
  46: [2, 8, 18, 18],            // Palladium
  47: [2, 8, 18, 18, 1],         // Silver
  57: [2, 8, 18, 18, 9, 2],      // Lanthanum
  58: [2, 8, 18, 19, 9, 2],      // Cerium
  64: [2, 8, 18, 25, 9, 2],      // Gadolinium
  78: [2, 8, 18, 32, 17, 1],     // Platinum
  79: [2, 8, 18, 32, 18, 1],     // Gold
  89: [2, 8, 18, 32, 18, 9, 2],  // Actinium
  90: [2, 8, 18, 32, 18, 10, 2], // Thorium
  91: [2, 8, 18, 32, 20, 9, 2],  // Protactinium
  92: [2, 8, 18, 32, 21, 9, 2],  // Uranium
  93: [2, 8, 18, 32, 22, 9, 2],  // Neptunium
  96: [2, 8, 18, 32, 25, 9, 2],  // Curium
  103: [2, 8, 18, 32, 32, 8, 3], // Lawrencium
};

// Subshells in filling order: [shell number n, letter l (0 = s, 1 = p, 2 = d, 3 = f)].
// Sorted by n + l, then by n (the "Madelung rule").
const SUBSHELL_ORDER = (function () {
  const list = [];
  for (let n = 1; n <= 7; n++) {
    for (let l = 0; l <= 3 && l < n; l++) list.push([n, l]);
  }
  return list.sort(function (a, b) { return (a[0] + a[1]) - (b[0] + b[1]) || a[0] - b[0]; });
})();

// Returns e.g. [2, 8, 4] for Silicon: how many electrons sit in each shell.
function shellsFor(z) {
  if (SHELL_EXCEPTIONS[z]) return SHELL_EXCEPTIONS[z].slice();
  const shells = [];
  let left = z;
  for (let i = 0; i < SUBSHELL_ORDER.length && left > 0; i++) {
    const n = SUBSHELL_ORDER[i][0];
    const take = Math.min(left, 2 * (2 * SUBSHELL_ORDER[i][1] + 1));
    shells[n - 1] = (shells[n - 1] || 0) + take;
    left -= take;
  }
  return shells;
}

// Neutrons in the most common form of the atom: the rounded mass minus the protons.
function neutronsFor(element) {
  return Math.max(0, Math.round(element.mass) - element.z);
}
