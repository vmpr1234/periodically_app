// growth.js: the maths for how fast the element grows.
// Tweak the two constants below to change how long each element takes.

// Seconds needed to go from element Z to element Z + 1.
const BASE_SECONDS = 20;    // H -> He takes 30 seconds (it was 120 in the first version)
const SLOWDOWN = 0.25;      // bigger = heavier elements take much longer

// With the defaults, total time to reach each element:
//   Helium (2)     30 s
//   Carbon (6)     5.6 min
//   Oxygen (8)     9.6 min
//   Neon (10)      14.6 min
//   Silicon (14)   27 min
//   Iron (26)      about 1h 22m
// (Multiply by 4 to get the old BASE_SECONDS = 120 numbers.)

// startZ is the element the session began at. That element is treated as Hydrogen, so
// the first step always takes BASE_SECONDS and later steps slow down from there.
function secondsToNext(z, startZ = 1) {
  return BASE_SECONDS * Math.pow(z - startZ + 1, SLOWDOWN);
}

// Total seconds of "growth" needed to reach element z when the session starts at startZ.
function secondsToReach(z, startZ = 1) {
  let total = 0;
  for (let k = startZ; k < z; k++) total += secondsToNext(k, startZ);
  return total;
}

// Given how many seconds of growth have passed, return the element reached so far
// and how far (0 to 1) we are toward the next one. startZ is where the session began.
function elementAt(growthSeconds, startZ = 1) {
  let z = startZ;
  let remaining = growthSeconds;    // seconds not yet "spent" on earlier elements

  // Spend the time step by step: H->He, then He->Li, and so on.
  while (z < ELEMENTS.length && remaining >= secondsToNext(z, startZ)) {
    remaining -= secondsToNext(z, startZ);
    z += 1;
  }

  // At Oganesson there is no next element, so progress stays at 0.
  const progress = z >= ELEMENTS.length ? 0 : remaining / secondsToNext(z, startZ);
  return { element: ELEMENTS[z - 1], progress: progress };
}

// Print the timing table to the console so you can check it.
function printTimingTable() {
  const rows = [];
  for (let z = 2; z <= ELEMENTS.length; z++) {
    rows.push({ element: ELEMENTS[z - 1].name, minutes: Math.round(secondsToReach(z) / 60 * 10) / 10 });
  }
  console.table(rows);
}
