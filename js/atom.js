// atom.js: the 3D Bohr-style atom in the middle of the screen (uses Three.js).
//
// The nucleus is a ball of protons (the category colour) and neutrons (a paler version of it).
// The electrons orbit on rings, one ring per shell. Drag (or swipe) to turn the atom.
// The atom stays the same overall size for every element: more shells just means the rings
// sit closer together, and more particles means a tighter nucleus.
//
// Battery saving: it draws at most 24 frames per second (pixel ratio capped at 1.5, low-poly shapes)
// and stops completely while the tab is hidden or the atom is scrolled off screen.
// If Three.js or WebGL isn't available, Atom.setElement() quietly does nothing and the page still works.

const Atom = (function () {
  const container = document.getElementById("atom");
  const orb = document.getElementById("orb");
  const noAtom = { setElement: function () {} };
  if (!container || typeof THREE === "undefined") return noAtom;

  // Settings > Performance and Accessibility (read once, when the page loads).
  const quality = readSetting("atomQuality");
  const REDUCED = !!readSetting("reduceMotion");
  if (quality === "off") { container.hidden = true; return noAtom; }
  const SAVER = quality === "saver";

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: !SAVER && (window.devicePixelRatio || 1) < 1.5, alpha: true, powerPreference: "low-power" });
  } catch (error) {
    return noAtom;
  }

  // ---------- settings you can tweak ----------
  const OUTER = 0.92;            // radius of the outermost ring (the circle's edge is about 1.18)
  const NUCLEUS = 0.2;           // radius of the nucleus
  const ELECTRON_SIZE = 0.036;
  const MAX_NUCLEONS = 300;      // protons + neutrons (Oganesson has 294)
  const MAX_ELECTRONS = 118;
  const MAX_FPS = SAVER ? 12 : 24;            // lower = less battery used
  const AUTO_SPIN = REDUCED ? 0 : 0.3;         // radians per second when you aren't touching it
  const BASE_TILT = 0.35;        // the tilt it settles back to after you let go

  // ---------- scene ----------
  renderer.setPixelRatio(SAVER ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x000000, 0);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
  camera.position.z = 4.4;

  scene.add(new THREE.AmbientLight(0xffffff, 1.1));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(2, 3, 4);
  scene.add(sun);

  const atom = new THREE.Group();        // everything that turns when you drag
  atom.rotation.x = BASE_TILT;
  scene.add(atom);

  // Nucleus: one InstancedMesh draws every proton and neutron in a single go.
  const ballGeometry = new THREE.SphereGeometry(1, 10, 8);
  const nucleons = new THREE.InstancedMesh(ballGeometry, new THREE.MeshLambertMaterial({ color: 0xffffff }), MAX_NUCLEONS);
  nucleons.frustumCulled = false;
  nucleons.count = 0;
  atom.add(nucleons);

  // Electrons: bright, so they don't need lighting.
  const electrons = new THREE.InstancedMesh(
    new THREE.SphereGeometry(ELECTRON_SIZE, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    MAX_ELECTRONS
  );
  electrons.frustumCulled = false;
  electrons.count = 0;
  atom.add(electrons);

  const ringMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false });
  const ringGroup = new THREE.Group();
  atom.add(ringGroup);

  // What the current element looks like (filled in by setElement).
  let electronCount = 0;
  let electronShell = [];     // which shell each electron is in
  let electronPhase = [];     // where on its ring each electron starts
  let shellRadius = [];
  let shellSpeed = [];
  let shellTilt = [];         // a rotation (quaternion) that tilts each ring differently

  const dummy = new THREE.Object3D();
  const spot = new THREE.Vector3();

  // ---------- building the atom for an element ----------

  let dirty = true;       // something changed that needs drawing (only matters with reduced motion)

  function setElement(element) {
    dirty = true;
    const accent = new THREE.Color(getComputedStyle(orb).getPropertyValue("--accent").trim() || "#9aa5b1");
    const protonColor = accent;
    // On the dark theme the neutrons and electrons are paler than the protons; on the light theme
    // pale would disappear into the background, so they are darker instead.
    const light = document.documentElement.dataset.theme === "light";
    const neutronColor = accent.clone().lerp(new THREE.Color(light ? 0x3a3a3a : 0xc8c8c8), light ? 0.5 : 0.6);
    const electronColor = accent.clone().lerp(new THREE.Color(light ? 0x000000 : 0xffffff), light ? 0.35 : 0.6);

    // Nucleus: spread the particles evenly through a ball. The ball is always the same size,
    // so the particles get smaller as there are more of them.
    const protons = element.z;
    const total = protons + neutronsFor(element);
    const size = 0.72 * NUCLEUS / Math.cbrt(total);
    for (let i = 0; i < total; i++) {
      let x = 0, y = 0, z = 0;
      if (total > 1) {
        const height = 1 - 2 * (i + 0.5) / total;                // spread directions over a sphere
        const ringSize = Math.sqrt(1 - height * height);
        const angle = i * 2.399963;                              // the "golden angle"
        const distance = NUCLEUS * Math.cbrt((i * 0.7548776662) % 1);   // a different spread for how far out
        x = Math.cos(angle) * ringSize * distance;
        y = height * distance;
        z = Math.sin(angle) * ringSize * distance;
      }
      dummy.position.set(x, y, z);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      nucleons.setMatrixAt(i, dummy.matrix);

      const isProton = Math.floor((i + 1) * protons / total) > Math.floor(i * protons / total);   // mixes them evenly
      nucleons.setColorAt(i, isProton ? protonColor : neutronColor);
    }
    nucleons.count = total;
    nucleons.instanceMatrix.needsUpdate = true;
    nucleons.instanceColor.needsUpdate = true;

    // Rings and electrons.
    const shells = shellsFor(element.z);
    ringMaterial.color.copy(accent);
    electrons.material.color.copy(electronColor);

    while (ringGroup.children.length) {
      const old = ringGroup.children.pop();
      old.geometry.dispose();
    }
    electronShell = [];
    electronPhase = [];
    shellRadius = [];
    shellSpeed = [];
    shellTilt = [];

    const innerRing = NUCLEUS + 0.16;
    shells.forEach(function (count, s) {
      const radius = innerRing + (OUTER - innerRing) * (s + 1) / shells.length;
      shellRadius.push(radius);
      shellSpeed.push(1.1 / (1 + s * 0.45));                      // outer shells move slower
      shellTilt.push(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5 + s * 0.8, s * 1.3, s * 0.5)));

      const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.007, 4, 64), ringMaterial);
      ring.quaternion.copy(shellTilt[s]);
      ringGroup.add(ring);

      for (let j = 0; j < count; j++) {
        electronShell.push(s);
        electronPhase.push(j * 2 * Math.PI / count + s * 0.7);
      }
    });
    electronCount = electronShell.length;
    electrons.count = electronCount;
    placeElectrons(0);
  }

  // Put every electron at its spot on its ring. t = seconds since the page opened.
  function placeElectrons(t) {
    dummy.scale.setScalar(1);
    for (let e = 0; e < electronCount; e++) {
      const s = electronShell[e];
      const angle = electronPhase[e] + t * shellSpeed[s];
      spot.set(Math.cos(angle) * shellRadius[s], Math.sin(angle) * shellRadius[s], 0);
      spot.applyQuaternion(shellTilt[s]);
      dummy.position.copy(spot);
      dummy.updateMatrix();
      electrons.setMatrixAt(e, dummy.matrix);
    }
    electrons.instanceMatrix.needsUpdate = true;
  }

  // ---------- touch / mouse rotation ----------

  const canvas = renderer.domElement;
  let dragging = false;
  let lastX = 0, lastY = 0, lastMoveTime = 0;
  let spinSpeed = AUTO_SPIN;           // how fast it is turning around the vertical axis right now

  canvas.addEventListener("pointerdown", function (event) {
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    lastMoveTime = performance.now();
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", function (event) {
    if (!dragging) return;
    const now = performance.now();
    const turnY = (event.clientX - lastX) * 0.012;
    const turnX = (event.clientY - lastY) * 0.012;
    dirty = true;
    atom.rotation.y += turnY;
    atom.rotation.x = Math.max(-1.4, Math.min(1.4, atom.rotation.x + turnX));
    const seconds = Math.max((now - lastMoveTime) / 1000, 0.008);
    spinSpeed = REDUCED ? 0 : Math.max(-8, Math.min(8, turnY / seconds));      // keep spinning a bit after you let go
    lastX = event.clientX;
    lastY = event.clientY;
    lastMoveTime = now;
  });
  function stopDragging() { dragging = false; }
  canvas.addEventListener("pointerup", stopDragging);
  canvas.addEventListener("pointercancel", stopDragging);

  // ---------- size ----------

  let lastWidth = 0, lastHeight = 0;
  function resize() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    if (width === lastWidth && height === lastHeight) return;   // nothing changed: never loop
    lastWidth = width;
    lastHeight = height;
    renderer.setSize(width, height, false);   // false: CSS controls the canvas size
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(resize).observe(container);
  else window.addEventListener("resize", resize);

  // ---------- the animation loop ----------

  let frameId = null;
  let lastFrame = 0;
  let clock = 0;

  function frame(now) {
    frameId = requestAnimationFrame(frame);
    if (now - lastFrame < 1000 / MAX_FPS - 3) return;     // skip frames to save battery
    const dt = Math.min((now - lastFrame) / 1000, 0.1);
    lastFrame = now;
    if (REDUCED) {                                        // nothing moves by itself: only draw after a change
      if (!dirty) return;
      dirty = false;
      renderer.render(scene, camera);
      return;
    }
    clock += dt;

    if (!dragging) {
      atom.rotation.y += spinSpeed * dt;
      spinSpeed += (AUTO_SPIN - spinSpeed) * Math.min(1, dt * 1.2);               // slow back down to a gentle spin
      atom.rotation.x += (BASE_TILT - atom.rotation.x) * Math.min(1, dt * 0.8);   // and drift back to the usual tilt
    }
    placeElectrons(clock);
    renderer.render(scene, camera);
  }

  function start() {
    if (frameId === null) {
      lastFrame = performance.now();
      frameId = requestAnimationFrame(frame);
    }
  }
  function stop() {
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = null;
  }
  document.addEventListener("visibilitychange", function () {
    if (document.hidden || !onScreen) stop(); else start();
  });
  let onScreen = true;
  if (typeof IntersectionObserver !== "undefined") {
    new IntersectionObserver(function (entries) {
      onScreen = entries[entries.length - 1].isIntersecting;
      if (onScreen && !document.hidden) start(); else stop();
    }).observe(container);
  }
  if (!document.hidden) start();

  return { setElement: setElement };
})();
