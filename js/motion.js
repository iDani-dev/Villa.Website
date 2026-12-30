/* =====================================================================
   Vila Brezovica — motion.js
   Shared helpers for every animated scene on the page:
     - device settings (touch screens, weaker devices)
     - scroll speed, so scenes can react to scrolling
     - cached soft-glow images, drawn once and reused (much cheaper
       than creating a new gradient for every particle every frame)
     - a gentle "virtual cursor" for phones, where there is no mouse
   Loaded first; the scene scripts read window.VBMotion.
   ===================================================================== */
(function () {
  "use strict";

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const coarse =
    window.matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0;
  const memory = navigator.deviceMemory || 8;
  const cores = navigator.hardwareConcurrency || 8;

  // Weaker devices and phones get fewer particles, a lower pixel density
  // and a 30 fps cap. They still animate.
  const lowPower = coarse || memory <= 4 || cores <= 4;
  const maxDpr = lowPower ? 1 : 1.25;
  const frameInterval = lowPower ? 1000 / 30 : 0;

  const TAU = Math.PI * 2;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  /* ---------- Scroll speed (px per second) ---------- */

  let sv = 0;
  let svAt = 0;
  let lastY = window.scrollY || 0;
  let lastT = performance.now();

  window.addEventListener(
    "scroll",
    () => {
      const now = performance.now();
      const y = window.scrollY || 0;
      const dt = Math.max(0.008, (now - lastT) / 1000);
      sv = clamp((y - lastY) / dt, -3000, 3000);
      lastY = y;
      lastT = now;
      svAt = now;
    },
    { passive: true }
  );

  // Fades to zero when the page stops moving.
  function scrollVelocity() {
    const age = (performance.now() - svAt) / 1000;
    return sv * Math.exp(-age * 6);
  }

  /* ---------- Cached soft glow (radial) ---------- */

  const sprites = new Map();

  // rgb is a string like "232,140,80". Returns a square canvas.
  function glowSprite(rgb, size) {
    const n = size || 128;
    const key = rgb + "|" + n;
    if (sprites.has(key)) return sprites.get(key);
    const c = document.createElement("canvas");
    c.width = n;
    c.height = n;
    const g = c.getContext("2d");
    const r = n / 2;
    const grad = g.createRadialGradient(r, r, 0, r, r, r);
    grad.addColorStop(0, "rgba(" + rgb + ",1)");
    grad.addColorStop(0.35, "rgba(" + rgb + ",0.55)");
    grad.addColorStop(1, "rgba(" + rgb + ",0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, n, n);
    sprites.set(key, c);
    return c;
  }

  /* ---------- Virtual cursor for touch screens ---------- */

  // Drifts a soft cursor through the scene in a slow figure-eight, so
  // phone visitors see the same living motion as desktop visitors.
  // Writes into s.mx / s.my / s.speedX / s.speedY.
  function autoPointer(s, dt, w, h) {
    s.autoT = (s.autoT || 0) + dt;
    const t = s.autoT;
    const tx = w * (0.5 + 0.34 * Math.sin(t * 0.37 + 0.6));
    const ty = h * (0.5 + 0.3 * Math.sin(t * 0.61));
    const k = 1 - Math.exp(-dt * 2.5);
    const px = s.mx;
    const py = s.my;
    s.mx += (tx - s.mx) * k;
    s.my += (ty - s.my) * k;
    const d = Math.max(dt, 0.008);
    s.speedX = clamp((s.mx - px) / d, -1500, 1500);
    s.speedY = clamp((s.my - py) / d, -1500, 1500);
  }

  window.VBMotion = {
    reduce,
    coarse,
    lowPower,
    maxDpr,
    frameInterval,
    TAU,
    clamp,
    scrollVelocity,
    glowSprite,
    autoPointer,
  };
})();
