/* =====================================================================
   Vila Brezovica — scenery.js
   Interactive mountain scene drawn on a canvas over the hero image.

   - Three mountain layers drift with the cursor (closer = moves more).
   - A pine forest on the nearest ridge, with a brick-coloured rim on
     the middle ridge.
   - A moon that glides slightly opposite the cursor.
   - Snow that is pushed, swirled and carried along by cursor movement.
   - A warm lantern glow that follows the cursor.
   - Fast movement leaves a short trail of sparkling snow.

   Respects prefers-reduced-motion (draws one still frame instead),
   pauses when the hero is off screen, and works with touch (drag).
   ===================================================================== */
(function () {
  "use strict";

  const hero = document.getElementById("hero");
  const canvas = document.getElementById("sceneCanvas");
  if (!hero || !canvas || !canvas.getContext) return;

  const ctx = canvas.getContext("2d");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const TAU = Math.PI * 2;

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  // Deterministic hash, so the pine trees look the same on every resize.
  const hash = (n) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  };

  const state = {
    w: 1,
    h: 1,
    dpr: 1,
    t: 0,
    flakes: [],
    trail: [],
    pines: [],
    acc: 0,
    // Camera (-1..1), eased toward the cursor position.
    camX: 0,
    camY: 0,
    // Cursor state, in px relative to the hero.
    mx: 0,
    my: 0,
    gx: 0,
    gy: 0,
    glow: 0,
    pointerIn: false,
    lastMoveT: 0,
    speedX: 0,
    speedY: 0,
    gust: 0,
    // Loop state.
    visible: true,
    running: false,
    last: 0,
  };

  // Mountain layers, far to near. f = frequencies, p = phases (fixed look).
  const LAYERS = [
    {
      depth: 0.02,
      base: 0.6,
      amp: 0.12,
      fill: "rgba(246,240,228,0.10)",
      rim: null,
      f: [1.7, 4.1, 9.3],
      p: [0.7, 2.9, 4.4],
    },
    {
      depth: 0.05,
      base: 0.72,
      amp: 0.1,
      fill: "rgba(46,38,32,0.45)",
      rim: "rgba(190,96,62,0.55)",
      f: [1.2, 3.3, 7.7],
      p: [2.2, 0.3, 5.1],
    },
    {
      depth: 0.1,
      base: 0.86,
      amp: 0.07,
      fill: "rgba(31,24,20,0.78)",
      rim: null,
      f: [0.9, 2.6, 6.1],
      p: [4.0, 1.1, 2.6],
      pines: true,
    },
  ];
  const NEAR = LAYERS[LAYERS.length - 1];

  // Pine tiers: [top fraction, height fraction, half-width fraction].
  const PINE_TIERS = [
    [0.0, 0.5, 0.2],
    [0.25, 0.5, 0.3],
    [0.5, 0.5, 0.4],
  ];

  /* ---------- Geometry ---------- */

  // Height of a mountain ridge at horizontal position x (unshifted px).
  function ridgeY(L, x) {
    const u = x / state.w;
    const a = 1 - Math.abs(Math.sin(TAU * L.f[0] * u + L.p[0]));
    const b = 1 - Math.abs(Math.sin(TAU * L.f[1] * u + L.p[1]));
    const c = 1 - Math.abs(Math.sin(TAU * L.f[2] * u + L.p[2]));
    const s = 0.55 * a + 0.3 * b + 0.15 * c;
    return state.h * L.base - state.h * L.amp * s;
  }

  function buildPines() {
    const { w, h } = state;
    const n = Math.max(6, Math.ceil(w / 48));
    state.pines = [];
    for (let i = 0; i <= n; i++) {
      const x = (-0.1 + ((i + hash(i)) / n) * 1.2) * w;
      const ht = h * (0.045 + hash(i + 300) * 0.05);
      state.pines.push({ x, ht, y: ridgeY(NEAR, x) + h * 0.015 });
    }
  }

  function traceRidge(L, ox, oy, close) {
    const { w, h } = state;
    const x0 = -w * 0.12;
    const x1 = w * 1.12;
    ctx.beginPath();
    if (close) ctx.moveTo(x0 + ox, h + 2);
    ctx.lineTo(x0 + ox, ridgeY(L, x0) + oy);
    for (let x = x0 + 6; x <= x1; x += 6) {
      ctx.lineTo(x + ox, ridgeY(L, x) + oy);
    }
    if (close) {
      ctx.lineTo(x1 + ox, h + 2);
      ctx.closePath();
    }
  }

  function drawPines(ox, oy) {
    ctx.fillStyle = "rgba(14,11,9,0.88)";
    ctx.beginPath();
    for (const p of state.pines) {
      const x = p.x + ox;
      const base = p.y + oy;
      const ht = p.ht;
      for (const [tf, hf, hw] of PINE_TIERS) {
        const top = base - ht + ht * tf;
        const bot = top + ht * hf;
        const half = ht * hw;
        ctx.moveTo(x, top);
        ctx.lineTo(x + half, bot);
        ctx.lineTo(x - half, bot);
        ctx.closePath();
      }
    }
    ctx.fill();
  }

  function drawLayer(L) {
    const ox = state.camX * L.depth * state.w;
    const oy = state.camY * L.depth * state.h * 0.6;

    traceRidge(L, ox, oy, true);
    ctx.fillStyle = L.fill;
    ctx.fill();

    if (L.rim) {
      traceRidge(L, ox, oy, false);
      ctx.strokeStyle = L.rim;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    if (L.pines) drawPines(ox, oy);
  }

  /* ---------- Snow ---------- */

  function targetFlakeCount() {
    return clamp(Math.round((state.w * state.h) / 9000), 40, 170);
  }

  function makeFlake(anywhere) {
    const z = Math.random();
    return {
      x: rand(0, state.w),
      y: anywhere ? rand(0, state.h) : rand(-state.h * 0.2, 0),
      vx: 0,
      vy: 0,
      z,
      r: 0.6 + z * 2.2,
      a: 0.3 + z * 0.55,
      sway: rand(0, TAU),
      life: 0,
      maxLife: 0,
    };
  }

  // Moves one particle: relaxes toward its natural drift, then reacts to the cursor.
  function stepParticle(p, dt, wind, hs) {
    const s = state;
    const natX = wind * (0.35 + p.z * 0.65) + Math.sin(s.t * 1.1 + p.sway) * 6 * hs;
    const natY = (16 + p.z * 46) * hs;
    const relax = Math.min(1, dt * 1.6);
    p.vx += (natX - p.vx) * relax;
    p.vy += (natY - p.vy) * relax;

    if (s.pointerIn) {
      const R = 150 * hs;
      const dx = p.x - s.mx;
      const dy = p.y - s.my;
      const d2 = dx * dx + dy * dy;
      if (d2 < R * R && d2 > 0.01) {
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        const k = 1 - d / R;
        const f = k * k;
        // Push away from the cursor, carried along by its movement, plus a swirl.
        p.vx += (nx * 700 + s.speedX * 1.1 - ny * 420) * f * dt;
        p.vy += (ny * 700 + s.speedY * 1.1 + nx * 420) * f * dt;
      }
    }

    const sp = Math.hypot(p.vx, p.vy);
    if (sp > 900) {
      p.vx *= 900 / sp;
      p.vy *= 900 / sp;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }

  /* ---------- Frame update ---------- */

  function update(dt) {
    const s = state;
    s.t += dt;
    const hs = clamp(s.h / 700, 0.7, 1.5);

    // Ease the camera toward the cursor.
    const k = 1 - Math.exp(-dt * 2.2);
    const tx = s.pointerIn ? (s.mx / s.w) * 2 - 1 : 0;
    const ty = s.pointerIn ? (s.my / s.h) * 2 - 1 : 0;
    s.camX += (tx - s.camX) * k;
    s.camY += (ty - s.camY) * k;

    // Lantern glow follows the cursor and fades when it leaves the hero.
    const g = 1 - Math.exp(-dt * 5);
    s.gx += (s.mx - s.gx) * g;
    s.gy += (s.my - s.gy) * g;
    s.glow += ((s.pointerIn ? 1 : 0) - s.glow) * (1 - Math.exp(-dt * 4));

    const decay = Math.exp(-dt * 5);
    s.speedX *= decay;
    s.speedY *= decay;
    s.gust *= Math.exp(-dt * 1.2);

    const wind = (Math.sin(s.t * 0.35) * 8 + 12) * hs + s.gust * 180 * hs;

    for (const p of s.flakes) {
      stepParticle(p, dt, wind, hs);
      if (p.y > s.h + 20 || p.y < -s.h * 0.5) {
        p.y = -10 - rand(0, s.h * 0.15);
        p.x = rand(0, s.w);
        p.vx = 0;
        p.vy = 0;
      }
      if (p.x < -20) p.x += s.w + 40;
      else if (p.x > s.w + 20) p.x -= s.w + 40;
    }

    // Sparkle trail when the cursor moves quickly.
    const sp = Math.hypot(s.speedX, s.speedY);
    if (s.pointerIn && sp > 260) {
      s.acc = Math.min(4, s.acc + Math.min(2.5, sp / 600) * dt * 60);
      while (s.acc >= 1 && s.trail.length < 140) {
        s.acc -= 1;
        const z = Math.random();
        const life = rand(0.7, 1.3);
        s.trail.push({
          x: s.mx + rand(-8, 8),
          y: s.my + rand(-8, 8),
          vx: s.speedX * 0.25 + rand(-50, 50),
          vy: s.speedY * 0.25 + rand(-50, 50),
          z,
          r: 0.7 + z * 1.8,
          a: 0.9,
          sway: rand(0, TAU),
          life,
          maxLife: life,
        });
      }
    } else {
      s.acc = 0;
    }

    for (let i = s.trail.length - 1; i >= 0; i--) {
      const p = s.trail[i];
      p.life -= dt;
      if (p.life <= 0) {
        s.trail.splice(i, 1);
        continue;
      }
      stepParticle(p, dt, wind, hs);
    }
  }

  /* ---------- Drawing ---------- */

  function draw() {
    const s = state;
    ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
    ctx.clearRect(0, 0, s.w, s.h);

    // Moon: drifts slightly opposite to the cursor, like a distant light.
    const mr = Math.min(s.w, s.h) * 0.085;
    const mx = s.w * 0.78 - s.camX * s.w * 0.035;
    const my = s.h * 0.2 - s.camY * s.h * 0.025;
    let grad = ctx.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 4.5);
    grad.addColorStop(0, "rgba(246,240,228,0.22)");
    grad.addColorStop(1, "rgba(246,240,228,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(mx, my, mr * 4.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "rgba(246,240,228,0.18)";
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, TAU);
    ctx.fill();

    // Lantern glow that follows the cursor.
    if (s.glow > 0.01) {
      const R = Math.max(s.w, s.h) * 0.32;
      grad = ctx.createRadialGradient(s.gx, s.gy, 0, s.gx, s.gy, R);
      grad.addColorStop(0, `rgba(232,150,96,${(0.24 * s.glow).toFixed(3)})`);
      grad.addColorStop(1, "rgba(232,150,96,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, s.w, s.h);
    }

    LAYERS.forEach((L) => drawLayer(L));

    // Snow.
    ctx.fillStyle = "#F6F0E4";
    for (const p of s.flakes) {
      ctx.globalAlpha = p.a;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, TAU);
      ctx.fill();
    }
    for (const p of s.trail) {
      ctx.globalAlpha = p.a * Math.max(0, p.life / p.maxLife);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- Loop ---------- */

  function frame(now) {
    if (!state.visible || reduceMotion.matches) {
      state.running = false;
      if (reduceMotion.matches) draw();
      return;
    }
    const dt = clamp((now - state.last) / 1000, 0, 0.05);
    state.last = now;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  function ensureRunning() {
    if (state.running || !state.visible || reduceMotion.matches) return;
    state.running = true;
    state.last = performance.now();
    requestAnimationFrame(frame);
  }

  /* ---------- Sizing ---------- */

  function resize() {
    const r = hero.getBoundingClientRect();
    state.w = Math.max(1, r.width);
    state.h = Math.max(1, r.height);
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(state.w * state.dpr);
    canvas.height = Math.round(state.h * state.dpr);

    if (!state.pointerIn) {
      state.mx = state.w / 2;
      state.my = state.h / 2;
      state.gx = state.mx;
      state.gy = state.my;
    }

    buildPines();

    const target = targetFlakeCount();
    while (state.flakes.length < target) state.flakes.push(makeFlake(true));
    if (state.flakes.length > target) state.flakes.length = target;

    if (reduceMotion.matches) draw();
  }

  /* ---------- Pointer input ---------- */

  function onPointerMove(e) {
    if (reduceMotion.matches) return;
    const r = hero.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const now = performance.now();

    if (state.pointerIn) {
      const dt = Math.max(0.008, (now - state.lastMoveT) / 1000);
      const vx = clamp((x - state.mx) / dt, -3000, 3000);
      const vy = clamp((y - state.my) / dt, -3000, 3000);
      state.speedX += (vx - state.speedX) * 0.4;
      state.speedY += (vy - state.speedY) * 0.4;
      state.gust = clamp(state.gust + (vx / 2500) * 0.5, -1, 1);
    } else {
      state.gx = x;
      state.gy = y;
      state.speedX = 0;
      state.speedY = 0;
    }

    state.mx = x;
    state.my = y;
    state.pointerIn = true;
    state.lastMoveT = now;
    ensureRunning();
  }

  function onPointerLeave() {
    state.pointerIn = false;
    state.speedX = 0;
    state.speedY = 0;
  }

  /* ---------- Init ---------- */

  function init() {
    resize();

    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(resize).observe(hero);
    } else {
      window.addEventListener("resize", resize);
    }

    if (!reduceMotion.matches) {
      hero.addEventListener("pointermove", onPointerMove, { passive: true });
      hero.addEventListener("pointerleave", onPointerLeave);
      hero.addEventListener("pointercancel", onPointerLeave);

      if ("IntersectionObserver" in window) {
        new IntersectionObserver((entries) => {
          state.visible = entries[0].isIntersecting;
          if (state.visible) ensureRunning();
        }).observe(hero);
      }

      ensureRunning();
    }
  }

  init();
})();
