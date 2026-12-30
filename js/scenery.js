/* =====================================================================
   Vila Brezovica — scenery.js
   Hero scene: layered mountains with a pine forest, a moon, snow that is
   pushed by the cursor, a lantern glow and a sparkle trail on fast moves.

   - Mouse: the snow reacts to the cursor.
   - Touch: a virtual cursor drifts through the scene, and scrolling
     gusts the snow, so phone visitors see the same motion.
   - Pauses when the hero is off screen or the tab is hidden.
   - Reduced motion: a single still frame is drawn.
   ===================================================================== */
(function () {
  "use strict";

  const M = window.VBMotion;
  const hero = document.getElementById("hero");
  const canvas = document.getElementById("sceneCanvas");
  if (!M || !hero || !canvas || !canvas.getContext) return;

  const ctx = canvas.getContext("2d");
  const TAU = M.TAU;
  const clamp = M.clamp;
  const rand = (a, b) => a + Math.random() * (b - a);
  // Deterministic hash, so the pine trees look the same on every resize.
  const hash = (n) => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  // Mountain layers, far to near.
  const LAYERS = [
    { depth: 0.02, base: 0.6, amp: 0.13, sar: { shift: 0, scale: 1 }, fill: "rgba(246,240,228,0.10)", rim: null, f: [1.7, 4.1, 9.3], p: [0.7, 2.9, 4.4] },
    { depth: 0.05, base: 0.72, amp: 0.1, sar: { shift: 0.09, scale: 0.7 }, fill: "rgba(46,38,32,0.45)", rim: "rgba(190,96,62,0.55)", f: [1.2, 3.3, 7.7], p: [2.2, 0.3, 5.1] },
    { depth: 0.1, base: 0.86, amp: 0.07, fill: "rgba(31,24,20,0.78)", rim: null, f: [0.9, 2.6, 6.1], p: [4.0, 1.1, 2.6], pines: true },
  ];
  const NEAR = LAYERS[LAYERS.length - 1];

  // Pine tiers: [top fraction, height fraction, half-width fraction].
  const PINE_TIERS = [
    [0.0, 0.5, 0.2],
    [0.25, 0.5, 0.3],
    [0.5, 0.5, 0.4],
  ];

  const s = {
    w: 1,
    h: 1,
    dpr: 1,
    t: 0,
    flakes: [],
    trail: [],
    pines: [],
    acc: 0,
    camX: 0,
    camY: 0,
    mx: 0,
    my: 0,
    gx: 0,
    gy: 0,
    glow: 0,
    pointerIn: false,
    lastReal: -1e9,
    speedX: 0,
    speedY: 0,
    gust: 0,
    moonHalo: null,
    moonD: 0,
    moonR: 0,
    visible: true,
    running: false,
    last: 0,
  };

  /* ---------- Geometry ---------- */

  // Height of a ridge at horizontal position x (unshifted px).
  function ridgeY(L, x) {
    const u = x / s.w;
    let v;
    if (L.sar) {
      // Far and middle ridges follow the real Šar Mountains skyline.
      v = M.sarRidge(u, L.sar.shift, L.sar.scale);
    } else {
      const a = 1 - Math.abs(Math.sin(TAU * L.f[0] * u + L.p[0]));
      const b = 1 - Math.abs(Math.sin(TAU * L.f[1] * u + L.p[1]));
      const c = 1 - Math.abs(Math.sin(TAU * L.f[2] * u + L.p[2]));
      v = 0.55 * a + 0.3 * b + 0.15 * c;
    }
    return s.h * L.base - s.h * L.amp * v;
  }

  function buildPines() {
    const n = Math.max(6, Math.ceil(s.w / 48));
    s.pines = [];
    for (let i = 0; i <= n; i++) {
      const x = (-0.1 + ((i + hash(i)) / n) * 1.2) * s.w;
      const ht = s.h * (0.045 + hash(i + 300) * 0.05);
      s.pines.push({ x, ht, y: ridgeY(NEAR, x) + s.h * 0.015 });
    }
  }

  function traceRidge(L, ox, oy, close) {
    const x0 = -s.w * 0.12;
    const x1 = s.w * 1.12;
    ctx.beginPath();
    if (close) ctx.moveTo(x0 + ox, s.h + 2);
    ctx.lineTo(x0 + ox, ridgeY(L, x0) + oy);
    for (let x = x0 + 6; x <= x1; x += 6) {
      ctx.lineTo(x + ox, ridgeY(L, x) + oy);
    }
    if (close) {
      ctx.lineTo(x1 + ox, s.h + 2);
      ctx.closePath();
    }
  }

  function drawPines(ox, oy) {
    ctx.fillStyle = "rgba(14,11,9,0.88)";
    ctx.beginPath();
    for (const p of s.pines) {
      const x = p.x + ox;
      const base = p.y + oy;
      for (const [tf, hf, hw] of PINE_TIERS) {
        const top = base - p.ht + p.ht * tf;
        const bot = top + p.ht * hf;
        const half = p.ht * hw;
        ctx.moveTo(x, top);
        ctx.lineTo(x + half, bot);
        ctx.lineTo(x - half, bot);
        ctx.closePath();
      }
    }
    ctx.fill();
  }

  function drawLayer(L) {
    const ox = s.camX * L.depth * s.w;
    const oy = s.camY * L.depth * s.h * 0.6;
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
    const base = clamp(Math.round((s.w * s.h) / 9000), 40, 170);
    return M.lowPower ? Math.round(base * 0.6) : base;
  }

  function makeFlake(anywhere) {
    const z = Math.random();
    return {
      x: rand(0, s.w),
      y: anywhere ? rand(0, s.h) : rand(-s.h * 0.2, 0),
      vx: 0,
      vy: 0,
      z,
      r: 0.6 + z * 2.2,
      a: 0.3 + z * 0.55,
      sway: rand(0, TAU),
    };
  }

  // Relax toward the natural drift, then react to the cursor.
  function stepParticle(p, dt, wind, hs) {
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
    s.t += dt;
    const hs = clamp(s.h / 700, 0.7, 1.5);

    // Decay first, so a virtual cursor can set fresh speeds after this.
    const decay = Math.exp(-dt * 5);
    s.speedX *= decay;
    s.speedY *= decay;
    s.gust *= Math.exp(-dt * 1.2);

    // Touch screens: no mouse, so a virtual cursor drifts when the user is idle.
    if (M.coarse && performance.now() - s.lastReal > 2500) {
      s.pointerIn = true;
      M.autoPointer(s, dt, s.w, s.h);
    }

    // Ease the camera toward the cursor.
    const k = 1 - Math.exp(-dt * 2.2);
    const tx = s.pointerIn ? (s.mx / s.w) * 2 - 1 : 0;
    const ty = s.pointerIn ? (s.my / s.h) * 2 - 1 : 0;
    s.camX += (tx - s.camX) * k;
    s.camY += (ty - s.camY) * k;

    // Lantern glow follows the cursor and fades out when it leaves.
    const g = 1 - Math.exp(-dt * 5);
    s.gx += (s.mx - s.gx) * g;
    s.gy += (s.my - s.gy) * g;
    s.glow += ((s.pointerIn ? 1 : 0) - s.glow) * (1 - Math.exp(-dt * 4));

    // Scrolling also gusts the snow.
    const scrollGust = clamp(M.scrollVelocity() / 1800, -1, 1);
    const wind = (Math.sin(s.t * 0.35) * 8 + 12) * hs + (s.gust + scrollGust) * 180 * hs;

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

  function moonPos() {
    return {
      x: s.w * 0.78 - s.camX * s.w * 0.035,
      y: s.h * 0.2 - s.camY * s.h * 0.025,
    };
  }

  function draw() {
    ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
    ctx.clearRect(0, 0, s.w, s.h);

    // Moon, with its halo drawn once in buildMoon().
    const m = moonPos();
    if (s.moonHalo) {
      ctx.drawImage(s.moonHalo, m.x - s.moonD / 2, m.y - s.moonD / 2, s.moonD, s.moonD);
    }
    ctx.fillStyle = "rgba(246,240,228,0.18)";
    ctx.beginPath();
    ctx.arc(m.x, m.y, s.moonR, 0, TAU);
    ctx.fill();

    // Lantern glow that follows the cursor.
    if (s.glow > 0.01) {
      const R = Math.max(s.w, s.h) * 0.32;
      ctx.globalAlpha = 0.24 * s.glow;
      ctx.drawImage(M.glowSprite("232,150,96", 256), s.gx - R, s.gy - R, 2 * R, 2 * R);
      ctx.globalAlpha = 1;
    }

    LAYERS.forEach(drawLayer);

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

  function loop(now) {
    if (!s.visible || document.hidden) {
      s.running = false;
      return;
    }
    if (M.frameInterval && now - s.last < M.frameInterval - 2) {
      requestAnimationFrame(loop);
      return;
    }
    const dt = clamp((now - s.last) / 1000, 0, 0.05);
    s.last = now;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  function ensureRunning() {
    if (s.running || !s.visible || document.hidden || M.reduce.matches) return;
    s.running = true;
    s.last = performance.now();
    requestAnimationFrame(loop);
  }

  /* ---------- Sizing ---------- */

  function buildMoon() {
    const mr = Math.min(s.w, s.h) * 0.085;
    s.moonR = mr;
    s.moonD = mr * 9;
    const px = Math.max(2, Math.ceil(s.moonD * s.dpr));
    const c = document.createElement("canvas");
    c.width = px;
    c.height = px;
    const g = c.getContext("2d");
    const half = px / 2;
    const grad = g.createRadialGradient(half, half, px / 18, half, half, half);
    grad.addColorStop(0, "rgba(246,240,228,0.22)");
    grad.addColorStop(1, "rgba(246,240,228,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, px, px);
    s.moonHalo = c;
  }

  function resize() {
    const r = hero.getBoundingClientRect();
    s.w = Math.max(1, r.width);
    s.h = Math.max(1, r.height);
    // Document position, cached here so pointer moves need no layout read.
    s.ox = M.docLeft(hero);
    s.oy = M.docTop(hero);
    s.dpr = Math.min(window.devicePixelRatio || 1, M.maxDpr);
    canvas.width = Math.round(s.w * s.dpr);
    canvas.height = Math.round(s.h * s.dpr);

    if (!s.pointerIn) {
      s.mx = s.w / 2;
      s.my = s.h / 2;
      s.gx = s.mx;
      s.gy = s.my;
    }

    buildPines();
    buildMoon();

    const target = targetFlakeCount();
    while (s.flakes.length < target) s.flakes.push(makeFlake(true));
    if (s.flakes.length > target) s.flakes.length = target;

    if (M.reduce.matches) draw();
  }

  let resizeFrame = 0;
  function scheduleResize() {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(resize);
  }

  /* ---------- Pointer input ---------- */

  function onPointerMove(e) {
    if (M.reduce.matches) return;
    const x = e.clientX + window.scrollX - s.ox;
    const y = e.clientY + window.scrollY - s.oy;
    const now = performance.now();

    if (s.pointerIn) {
      const dt = Math.max(0.008, (now - s.lastReal) / 1000);
      const vx = clamp((x - s.mx) / dt, -3000, 3000);
      const vy = clamp((y - s.my) / dt, -3000, 3000);
      s.speedX += (vx - s.speedX) * 0.4;
      s.speedY += (vy - s.speedY) * 0.4;
      s.gust = clamp(s.gust + (vx / 2500) * 0.5, -1, 1);
    } else {
      s.gx = x;
      s.gy = y;
      s.speedX = 0;
      s.speedY = 0;
    }

    s.mx = x;
    s.my = y;
    s.pointerIn = true;
    s.lastReal = now;
    ensureRunning();
  }

  function onPointerLeave() {
    s.pointerIn = false;
    s.speedX = 0;
    s.speedY = 0;
  }

  /* ---------- Init ---------- */

  function init() {
    resize();

    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(scheduleResize).observe(hero);
    } else {
      window.addEventListener("resize", scheduleResize);
    }

    if (M.reduce.matches) return; // one still frame, no animation

    hero.addEventListener("pointermove", onPointerMove, { passive: true });
    hero.addEventListener("pointerleave", onPointerLeave);
    hero.addEventListener("pointercancel", onPointerLeave);

    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        s.visible = entries[0].isIntersecting;
        if (s.visible) ensureRunning();
      }).observe(hero);
    }

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) ensureRunning();
    });

    ensureRunning();
  }

  init();
})();
