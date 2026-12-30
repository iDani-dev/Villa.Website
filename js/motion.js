/* =====================================================================
   Vila Brezovica — motion.js
   Shared helpers for every animated part of the page:
     - device settings (touch screens, weaker devices)
     - ONE frame limiter: every animation runs at 60 fps on normal
       devices and 30 fps on weaker ones. Nothing runs faster than that,
       so a 120 Hz laptop screen does not double the work.
     - a small loop helper that does the reading and the writing of
       scroll effects in the right order (see the notes on `loop`)
     - scroll speed, so scenes can react to scrolling
     - cached sprites (glow, snowflakes, pine needles), drawn once and
       reused, much cheaper than drawing each particle from scratch
     - the Šar Mountains ridge profile, shared by the hero and the
       showcase so the drawn mountains follow the real skyline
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

  // Weaker devices and phones get fewer particles and a lower pixel density.
  const lowPower = coarse || memory <= 4 || cores <= 4;
  const maxDpr = lowPower ? 1 : 1.25;

  // The frame cap: 60 fps normally, 30 fps on weaker devices.
  const fpsCap = lowPower ? 30 : 60;
  const frameInterval = 1000 / fpsCap;

  const TAU = Math.PI * 2;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  // Frame-rate independent easing: the same feel at 60 and at 120 Hz.
  const ease = (cur, target, dt, rate) => cur + (target - cur) * (1 - Math.exp(-rate * dt));

  /* ---------- Frame loop ----------
     `step(now, dt)` runs at most `fpsCap` times per second. Return false
     from step to stop the loop. Inside step, do ALL reads first (sizes,
     positions), then ALL writes (styles). Mixing them forces the browser
     to recalculate layout again and again, which is what makes scrolling
     stutter. */
  function loop(step) {
    let on = false;
    let prev = null;
    function tick(now) {
      if (!on) return;
      if (prev !== null && now - prev < frameInterval - 2) {
        requestAnimationFrame(tick);
        return;
      }
      const dt = prev === null ? 1 / 60 : Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const keep = step(now, dt);
      if (keep === false) {
        on = false;
        prev = null;
      } else {
        requestAnimationFrame(tick);
      }
    }
    return {
      start() {
        if (on) return;
        on = true;
        prev = null;
        requestAnimationFrame(tick);
      },
      stop() {
        on = false;
      },
      get running() {
        return on;
      },
    };
  }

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

  /* ---------- Cached sprites ---------- */

  const sprites = new Map();
  const cached = (key, make) => {
    if (!sprites.has(key)) sprites.set(key, make());
    return sprites.get(key);
  };

  // Soft radial glow. rgb is a string like "232,140,80".
  function glowSprite(rgb, size) {
    const n = size || 128;
    return cached("glow|" + rgb + "|" + n, () => {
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
      return c;
    });
  }

  // A six-armed snowflake crystal, with two small branches on each arm.
  // variant 0..2 gives three different shapes.
  function flakeSprite(variant) {
    return cached("flake|" + variant, () => {
      const n = 96;
      const c = document.createElement("canvas");
      c.width = n;
      c.height = n;
      const g = c.getContext("2d");
      const mid = n / 2;
      const len = 40;
      g.strokeStyle = "#f4f1ea";
      g.fillStyle = "#f4f1ea";
      g.lineCap = "round";
      g.shadowColor = "rgba(210,226,240,0.9)";
      g.shadowBlur = 6;
      g.lineWidth = variant === 2 ? 2.2 : 3;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + (variant === 1 ? 0.2 : 0);
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        g.beginPath();
        g.moveTo(mid, mid);
        g.lineTo(mid + ca * len, mid + sa * len);
        g.stroke();
        const branches = variant === 0 ? [0.45, 0.75] : [0.6];
        for (const f of branches) {
          const bx = mid + ca * len * f;
          const by = mid + sa * len * f;
          const bl = len * (variant === 0 ? 0.32 : 0.26);
          for (const side of [-1, 1]) {
            const ba = a + side * 0.6;
            g.beginPath();
            g.moveTo(bx, by);
            g.lineTo(bx + Math.cos(ba) * bl, by + Math.sin(ba) * bl);
            g.stroke();
          }
        }
      }
      g.beginPath();
      g.arc(mid, mid, 3.5, 0, TAU);
      g.fill();
      return c;
    });
  }

  // A single pine needle (variant 0) or a small sprig of three (variant 1),
  // tinted with rgb. The needle is slender, curved, and pointed at both ends.
  function needleSprite(rgb, variant) {
    return cached("needle|" + rgb + "|" + variant, () => {
      const w = 56;
      const h = 22;
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const g = c.getContext("2d");
      const fill = "rgba(" + rgb + ",1)";
      const blade = (x0, y0, bend, tilt, width) => {
        const x1 = x0 + 46 * Math.cos(tilt);
        const y1 = y0 + 46 * Math.sin(tilt);
        const cx = (x0 + x1) / 2;
        const cy = (y0 + y1) / 2 + bend;
        g.beginPath();
        g.moveTo(x0, y0);
        g.quadraticCurveTo(cx - width, cy, x1, y1);
        g.quadraticCurveTo(cx + width * 0.4, cy + width * 0.6, x0, y0 + 0.6);
        g.closePath();
        g.fillStyle = fill;
        g.fill();
      };
      if (variant === 1) {
        blade(6, 11, -4, -0.12, 2.2);
        blade(6, 11, 3, 0.02, 2.2);
        blade(6, 11, -1, 0.16, 2.2);
      } else {
        blade(6, 11, -3, 0.0, 2.4);
      }
      return c;
    });
  }

  /* ---------- Šar Mountains ridge profile ----------
     A stylised skyline based on the real range: a long north-east to
     south-west ridge, with Ljuboten (2,499 m) as a sharp pyramid at one
     end, Titov Vrv (2,748 m, the highest peak) and its neighbours Mal
     Turčin (2,702 m), Bakardan (2,700 m), Čaušica (2,640 m) and Golema
     Rudoka (2,660 m) along the middle, and glacial cirques (flat floors
     with steep walls) between them. Heights are in metres. */
  const SAR_POINTS = [
    [0.0, 1900], [0.06, 2180], [0.12, 2499], [0.16, 2260], [0.19, 2360],
    [0.23, 2340], [0.27, 2345], [0.29, 2702], [0.32, 2440], [0.37, 2748],
    [0.41, 2600], [0.43, 2700], [0.47, 2420], [0.53, 2640], [0.58, 2350],
    [0.62, 2420], [0.66, 2660], [0.7, 2650], [0.74, 2640], [0.78, 2300],
    [0.84, 2580], [0.9, 2180], [0.95, 1980], [1.0, 1820],
  ];
  const SAR_FLOOR = 1750; // valley floor, metres
  const SAR_TOP = 2750; // highest summit, metres

  // Height in metres along the ridge, u from 0 (left) to 1 (right).
  function sarHeight(u) {
    const x = clamp(u, 0, 1);
    for (let i = 0; i < SAR_POINTS.length - 1; i++) {
      const [x0, h0] = SAR_POINTS[i];
      const [x1, h1] = SAR_POINTS[i + 1];
      if (x <= x1) {
        const t = (x - x0) / (x1 - x0 || 1);
        return h0 + (h1 - h0) * t;
      }
    }
    return SAR_POINTS[SAR_POINTS.length - 1][1];
  }

  // Normalised ridge height, 0 = valley floor, 1 = Titov Vrv.
  // shift moves the ridge sideways, scale lowers it (for nearer ridges).
  function sarRidge(u, shift, scale) {
    const h = sarHeight(clamp(u + (shift || 0), 0, 1));
    const v = clamp((h - SAR_FLOOR) / (SAR_TOP - SAR_FLOOR), 0, 1);
    // A little rock texture, so the ridge is not perfectly straight between points.
    const rock = 0.012 * Math.sin(u * 410 + (shift || 0) * 31) + 0.006 * Math.sin(u * 1130);
    return clamp(v * (scale == null ? 1 : scale) + rock, 0, 1);
  }

  /* Document position from offsetTop/offsetLeft. These ignore transforms,
     so they are safe to cache: a scroll loop can then read scrollY alone and
     never ask the browser to recalculate layout in the middle of a frame. */
  function docTop(el) {
    let y = 0;
    for (let n = el; n; n = n.offsetParent) y += n.offsetTop;
    return y;
  }
  function docLeft(el) {
    let x = 0;
    for (let n = el; n; n = n.offsetParent) x += n.offsetLeft;
    return x;
  }

  window.VBMotion = {
    docTop,
    docLeft,
    reduce,
    coarse,
    lowPower,
    maxDpr,
    fpsCap,
    frameInterval,
    TAU,
    clamp,
    ease,
    loop,
    scrollVelocity,
    glowSprite,
    flakeSprite,
    needleSprite,
    sarRidge,
    sarHeight,
    autoPointer: autoPointer,
  };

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
})();
