/* =====================================================================
   Vila Brezovica — sections.js
   A different living scene for each part of the page. Any section with
   a data-scene attribute gets its own canvas behind its content:

     about          -> embers        (sparks rising from the hearth)
     amenities      -> needles       (green pine needles on the wind)
     stay           -> mist          (soft fog bands that drift)
     gallery        -> bokeh         (soft light that sharpens near the cursor)
     location       -> ripples       (rings spreading like water)
     reserve        -> constellation (stars that link up around the cursor)
     faq            -> dust          (motes lit by a warm torch)
     cta-band       -> sparks        (sparks that burst where you tap or click)

   Performance:
   - A section's canvas is only created when a visitor scrolls near it.
   - A section only animates while it is on screen and the tab is visible.
   - Glows are drawn from cached images, not rebuilt every frame.
   - Weaker devices and phones get fewer particles and a 30 fps cap.
   - Touch screens get a gentle virtual cursor, so the scenes stay alive.
   - Reduced motion: no scenes at all.
   ===================================================================== */
(function () {
  "use strict";

  const M = window.VBMotion;
  if (!M || M.reduce.matches) return;
  if (!document.querySelector("[data-scene]")) return;

  const TAU = M.TAU;
  const clamp = M.clamp;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const rgba = (c, a) => `rgba(${c},${clamp(a, 0, 1).toFixed(3)})`;

  // Site palette as RGB triplets.
  const C = {
    ember: "232,140,80",
    brick: "166,68,44",
    oak: "193,154,107",
    sand: "216,199,168",
    walnut: "111,68,41",
    fir: "47,79,58",
    sage: "154,175,140",
    cream: "246,240,228",
  };

  // Particle counts scale with the section size and device strength.
  const LOW = M.lowPower ? 0.6 : 1;
  const density = (s, base) =>
    Math.max(4, Math.round(base * LOW * clamp(Math.sqrt(s.w * s.h) / 800, 0.5, 1.25)));
  const hsOf = (s) => clamp(s.h / 700, 0.7, 1.5);

  // Wrap a particle around the edges with a margin.
  function wrapXY(p, s, m) {
    if (p.x < -m) p.x += s.w + 2 * m;
    else if (p.x > s.w + m) p.x -= s.w + 2 * m;
    if (p.y < -m) p.y += s.h + 2 * m;
    else if (p.y > s.h + m) p.y -= s.h + 2 * m;
  }

  // Push a particle away from the cursor, carried by its movement, with a swirl.
  function cursorForce(p, s, dt, R, push, swirl) {
    if (!s.pointerIn) return;
    const dx = p.x - s.mx;
    const dy = p.y - s.my;
    const d2 = dx * dx + dy * dy;
    if (d2 >= R * R || d2 < 0.01) return;
    const d = Math.sqrt(d2);
    const nx = dx / d;
    const ny = dy / d;
    const k = 1 - d / R;
    const f = k * k;
    p.vx += (nx * push + s.speedX * 0.9 - ny * swirl) * f * dt;
    p.vy += (ny * push + s.speedY * 0.9 + nx * swirl) * f * dt;
  }

  /* ---------- Embers / sparks (about, cta-band) ---------- */

  function embersFx(opts) {
    const glow = M.glowSprite(opts.glowCol, 256);

    function make(s, anywhere) {
      const z = Math.random();
      return {
        burst: false,
        bx: rand(0, s.w),
        x: 0,
        y: anywhere ? rand(0, s.h) : s.h + rand(4, 30),
        vx: 0,
        vy: (26 + z * 56) * hsOf(s),
        sw: rand(5, 16),
        f: rand(0.4, 1.1),
        fl: rand(2, 6),
        ph: rand(0, TAU),
        r: 0.7 + z * 1.7,
        a: 0.35 + z * 0.5,
        col: pick(opts.col),
        heat: 0,
        life: 0,
        maxLife: 0,
      };
    }

    function burst(x, y, power) {
      const life = rand(0.7, 1.4) * (0.5 + 0.5 * power);
      return {
        burst: true,
        bx: x,
        x,
        y,
        vx: rand(-1, 1) * 200 * power,
        vy: rand(-1.1, 0.25) * 280 * power,
        sw: 0,
        f: 0,
        fl: rand(3, 7),
        ph: rand(0, TAU),
        r: 0.7 + Math.random() * 1.7,
        a: 0.95,
        col: pick(opts.col),
        heat: 0,
        life,
        maxLife: life,
      };
    }

    return {
      seed(s) {
        s.items = [];
        const n = density(s, opts.count);
        for (let i = 0; i < n; i++) s.items.push(make(s, true));
      },

      update(s, dt) {
        const hs = hsOf(s);
        const wind = Math.sin(s.t * 0.25) * 6 * hs;
        // Scrolling lifts the embers a little.
        const lift = clamp((s.scrollV || 0) / 1500, -1, 1) * 30 * hs;

        for (let i = s.items.length - 1; i >= 0; i--) {
          const p = s.items[i];

          if (p.burst) {
            p.life -= dt;
            if (p.life <= 0) {
              s.items.splice(i, 1);
              continue;
            }
            const drag = Math.exp(-2.2 * dt);
            p.vx *= drag;
            p.vy = p.vy * drag + 220 * dt; // gravity
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            continue;
          }

          p.heat = Math.max(0, p.heat - dt * 0.5);
          p.y -= (p.vy + lift) * dt;
          p.bx += wind * dt * p.f;

          // The cursor (or virtual cursor) warms nearby embers and lifts them.
          if (s.pointerIn) {
            const dx = p.x - s.mx;
            const dy = p.y - s.my;
            const d2 = dx * dx + dy * dy;
            const R = 140 * hs;
            if (d2 < R * R && d2 > 0.01) {
              const d = Math.sqrt(d2);
              const k = 1 - d / R;
              const f = k * k;
              p.heat = Math.min(1, p.heat + f * dt * 6);
              p.bx += (dx / d) * 50 * f * dt;
              p.y -= 40 * f * dt;
            }
          }

          p.x = p.bx + Math.sin(s.t * p.f + p.ph) * p.sw;
          if (p.y < -14 || p.bx < -40 || p.bx > s.w + 40) {
            Object.assign(p, make(s, false));
          }
        }

        // Fast cursor movement leaves a trail of sparks (sparks scene only).
        if (opts.trail && s.pointerIn) {
          const sp = Math.hypot(s.speedX, s.speedY);
          if (sp > 260) {
            s.acc = Math.min(4, s.acc + Math.min(1.5, sp / 700) * dt * 60);
            while (s.acc >= 1 && s.items.length < 220) {
              s.acc -= 1;
              s.items.push(burst(s.mx + rand(-6, 6), s.my + rand(-6, 6), 0.6));
            }
          } else {
            s.acc = 0;
          }
        }
      },

      draw(s, ctx) {
        const D = Math.max(s.w, s.h) * 1.4;
        ctx.globalAlpha = opts.glowA;
        ctx.drawImage(glow, s.w * 0.5 - D / 2, s.h * 1.02 - D / 2, D, D);
        ctx.globalAlpha = 1;

        for (const p of s.items) {
          let a;
          let r;
          if (p.burst) {
            a = p.a * Math.max(0, p.life / p.maxLife);
            r = p.r;
          } else {
            const flick = 0.7 + 0.3 * Math.sin(s.t * p.fl + p.ph);
            a = p.a * flick * (1 + p.heat * 0.8);
            r = p.r * (1 + p.heat * 0.5);
          }
          ctx.fillStyle = rgba(p.col, a);
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, TAU);
          ctx.fill();
        }
      },

      press(s, x, y) {
        for (let i = 0; i < opts.pressN; i++) s.items.push(burst(x, y, 1));
      },
    };
  }

  /* ---------- Pine needles (amenities, green) ---------- */

  const needlesFx = {
    seed(s) {
      s.items = [];
      const n = density(s, 46);
      for (let i = 0; i < n; i++) {
        const z = Math.random();
        s.items.push({
          x: rand(0, s.w),
          y: rand(0, s.h),
          vx: 0,
          vy: 0,
          z,
          len: 9 + z * 9,
          ang: rand(0, TAU),
          spin: rand(-2.2, 2.2),
          flip: rand(0, TAU),
          flipSpd: rand(1.5, 3.2),
          ph: rand(0, TAU),
          a: 0.55 + z * 0.4,
          col: Math.random() < 0.55 ? C.fir : C.sage,
          sprig: Math.random() < 0.35 ? 1 : 0,
        });
      }
    },

    update(s, dt) {
      const hs = hsOf(s);
      const wind = Math.sin(s.t * 0.3) * 14 * hs + clamp((s.scrollV || 0) / 1500, -1, 1) * 120 * hs;
      for (const p of s.items) {
        const natX = wind * (0.5 + p.z * 0.5) + Math.sin(s.t * 0.9 + p.ph) * 10 * hs;
        const natY = (18 + p.z * 34) * hs;
        const relax = Math.min(1, dt * 1.6);
        p.vx += (natX - p.vx) * relax;
        p.vy += (natY - p.vy) * relax;
        cursorForce(p, s, dt, 170 * hs, 620, 380);

        const sp = Math.hypot(p.vx, p.vy);
        if (sp > 700) {
          p.vx *= 700 / sp;
          p.vy *= 700 / sp;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.ang += (p.spin + Math.sin(s.t * 2 + p.ph) * 0.8) * dt;
        p.flip += p.flipSpd * dt;

        if (p.y > s.h + 20 || p.y < -s.h * 0.5) {
          p.y = -10 - rand(0, s.h * 0.15);
          p.x = rand(0, s.w);
          p.vx = 0;
          p.vy = 0;
        }
        if (p.x < -20) p.x += s.w + 40;
        else if (p.x > s.w + 20) p.x -= s.w + 40;
      }
    },

    draw(s, ctx) {
      // Each needle is a pre-drawn sprite. It tumbles as it falls: the
      // width squeezes in and out, which reads as turning in the air.
      for (const p of s.items) {
        const img = M.needleSprite(p.col, p.sprig);
        const w = p.len * 2.6;
        const h = w * (22 / 56);
        const squeeze = 0.35 + 0.65 * Math.abs(Math.cos(p.flip));
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.ang);
        ctx.scale(squeeze, 1);
        ctx.globalAlpha = p.a;
        ctx.drawImage(img, -w / 2, -h / 2, w, h);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    },
  };

  /* ---------- Fog bands (stay) ---------- */

  const mistFx = {
    seed(s) {
      s.items = [];
      for (let i = 0; i < 5; i++) {
        s.items.push({
          x: rand(-0.2, 1.2) * s.w,
          y: rand(0.12, 0.92) * s.h,
          rx: rand(0.3, 0.55) * s.w,
          ry: rand(0.07, 0.13) * s.h,
          sp: pick([-1, 1]) * rand(5, 16),
          depth: rand(0.03, 0.12),
          col: i % 2 ? C.sage : C.sand,
          a: rand(0.16, 0.26),
        });
      }
    },

    update(s, dt) {
      for (const p of s.items) {
        p.x += (p.sp + clamp(s.speedX, -600, 600) * 0.03 + clamp((s.scrollV || 0) / 1500, -1, 1) * 20) * dt;
        const m = p.rx * 1.4;
        if (p.x > s.w + m) p.x = -m;
        else if (p.x < -m) p.x = s.w + m;
      }
    },

    draw(s, ctx) {
      for (const p of s.items) {
        const cx = p.x + s.camX * p.depth * s.w;
        const cy = p.y + s.camY * p.depth * s.h * 0.5;
        ctx.globalAlpha = p.a;
        ctx.drawImage(M.glowSprite(p.col, 256), cx - p.rx, cy - p.ry, p.rx * 2, p.ry * 2);
      }
      if (s.pointerIn) {
        const R = 200;
        ctx.globalAlpha = 0.28;
        ctx.drawImage(M.glowSprite(C.cream, 256), s.mx - R, s.my - R, 2 * R, 2 * R);
      }
      ctx.globalAlpha = 1;
    },
  };

  /* ---------- Bokeh (gallery) ---------- */

  const bokehFx = {
    seed(s) {
      s.items = [];
      const n = density(s, 20);
      const hs = hsOf(s);
      for (let i = 0; i < n; i++) {
        s.items.push({
          x: rand(0, s.w),
          y: rand(0, s.h),
          vx: rand(-10, 10),
          vy: rand(-8, 8),
          r: rand(16, 64) * hs,
          a: rand(0.08, 0.2),
          col: pick([C.sage, C.oak, C.sand, C.brick]),
          fs: 0,
        });
      }
    },

    update(s, dt) {
      for (const p of s.items) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        wrapXY(p, s, p.r * 1.5);
        let target = 0;
        if (s.pointerIn) {
          const d = Math.hypot(p.x - s.mx, p.y - s.my);
          const f = clamp(1 - d / 260, 0, 1);
          target = f * f;
        }
        p.fs += (target - p.fs) * Math.min(1, dt * 6);
      }
    },

    draw(s, ctx) {
      for (const p of s.items) {
        const r = p.r * (1 + 0.5 * p.fs);
        ctx.globalAlpha = clamp(p.a * (1 + 2.2 * p.fs), 0, 0.55);
        ctx.drawImage(M.glowSprite(p.col, 128), p.x - r, p.y - r, 2 * r, 2 * r);
      }
      ctx.globalAlpha = 1;
    },
  };

  /* ---------- Ripples (location) ---------- */

  function ring(s, x, y, k) {
    s.items.push({
      x,
      y,
      age: 0,
      life: rand(1.8, 2.6),
      maxR: rand(60, 100) * k,
      col: pick([C.fir, C.sage, C.walnut]),
    });
    if (s.items.length > 40) s.items.shift();
  }

  const rippleFx = {
    seed(s) {
      s.items = [];
      s.emitAcc = 0;
      s.idle = rand(0.6, 1.5);
    },

    update(s, dt) {
      if (s.pointerIn) {
        const sp = Math.hypot(s.speedX, s.speedY);
        if (sp > 120) s.emitAcc += dt * clamp(sp / 400, 0.6, 3);
      }
      while (s.emitAcc >= 0.5) {
        s.emitAcc -= 0.5;
        ring(s, s.mx, s.my, 1);
      }
      // A stone dropped now and then, so the surface never goes flat.
      s.idle -= dt;
      if (s.idle <= 0) {
        s.idle = rand(2.5, 4.5);
        ring(s, rand(0.1, 0.9) * s.w, rand(0.1, 0.9) * s.h, 0.8);
      }
      for (let i = s.items.length - 1; i >= 0; i--) {
        s.items[i].age += dt;
        if (s.items[i].age >= s.items[i].life) s.items.splice(i, 1);
      }
    },

    draw(s, ctx) {
      ctx.lineWidth = 1.2;
      for (const p of s.items) {
        const t = p.age / p.life;
        const e = 1 - (1 - t) * (1 - t);
        const r = p.maxR * e;
        const a = (1 - t) * 0.55;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, TAU);
        ctx.fillStyle = rgba(p.col, a * 0.06);
        ctx.fill();
        ctx.strokeStyle = rgba(p.col, a);
        ctx.stroke();
      }
    },

    press(s, x, y) {
      ring(s, x, y, 1.8);
    },
  };

  /* ---------- Constellation (reserve, dark) ---------- */

  const constellationFx = {
    seed(s) {
      s.items = [];
      const n = density(s, 90);
      for (let i = 0; i < n; i++) {
        s.items.push({
          x: rand(0, s.w),
          y: rand(0, s.h),
          vx: rand(-7, 7),
          vy: rand(-5, 5),
          r: rand(0.6, 1.9),
          a: rand(0.35, 0.9),
          ph: rand(0, TAU),
        });
      }
    },

    update(s, dt) {
      for (const p of s.items) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        wrapXY(p, s, 4);
      }
    },

    draw(s, ctx) {
      ctx.fillStyle = "rgb(" + C.cream + ")";
      for (const p of s.items) {
        ctx.globalAlpha = p.a * (0.55 + 0.45 * Math.sin(s.t * 1.4 + p.ph));
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (!s.pointerIn) return;

      // Stars near the cursor link up into a constellation.
      const R = 240;
      const near = [];
      for (const p of s.items) {
        const d = Math.hypot(p.x - s.mx, p.y - s.my);
        if (d < R) near.push({ p, d });
      }
      near.sort((a, b) => a.d - b.d);
      near.length = Math.min(near.length, 24);

      ctx.lineWidth = 0.8;
      for (let i = 0; i < near.length; i++) {
        for (let j = i + 1; j < near.length; j++) {
          const a = near[i].p;
          const b = near[j].p;
          const dd = Math.hypot(a.x - b.x, a.y - b.y);
          if (dd < 120) {
            ctx.strokeStyle = rgba(C.oak, (1 - dd / 120) * (1 - near[i].d / R) * 0.7);
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }
      for (let i = 0; i < Math.min(3, near.length); i++) {
        const a = near[i].p;
        ctx.strokeStyle = rgba(C.oak, (1 - near[i].d / R) * 0.8);
        ctx.beginPath();
        ctx.moveTo(s.mx, s.my);
        ctx.lineTo(a.x, a.y);
        ctx.stroke();
      }
      ctx.fillStyle = rgba(C.oak, 0.95);
      ctx.beginPath();
      ctx.arc(s.mx, s.my, 2.4, 0, TAU);
      ctx.fill();
    },
  };

  /* ---------- Dust in torchlight (faq) ---------- */

  const dustFx = {
    seed(s) {
      s.items = [];
      const n = density(s, 46);
      for (let i = 0; i < n; i++) {
        s.items.push({
          x: rand(0, s.w),
          y: rand(0, s.h),
          vx: rand(-6, 6),
          vy: rand(-8, 4),
          r: rand(0.8, 2.2),
          base: rand(0.08, 0.18),
          col: Math.random() < 0.6 ? C.walnut : C.oak,
          fs: 0,
        });
      }
    },

    update(s, dt) {
      for (const p of s.items) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        wrapXY(p, s, 4);
        let target = 0;
        if (s.pointerIn) {
          const d = Math.hypot(p.x - s.mx, p.y - s.my);
          const f = clamp(1 - d / 220, 0, 1);
          target = f * f;
        }
        p.fs += (target - p.fs) * Math.min(1, dt * 5);
      }
    },

    draw(s, ctx) {
      if (s.pointerIn) {
        const R = 220;
        ctx.globalAlpha = 0.14;
        ctx.drawImage(M.glowSprite(C.ember, 256), s.mx - R, s.my - R, 2 * R, 2 * R);
        ctx.globalAlpha = 1;
      }
      for (const p of s.items) {
        ctx.fillStyle = rgba(p.col, p.base + p.fs * 0.7);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (1 + p.fs * 0.6), 0, TAU);
        ctx.fill();
      }
    },
  };

  /* ---------- Registry ---------- */

  const EFFECTS = {
    embers: embersFx({
      count: 64,
      col: [C.ember, C.oak],
      glowCol: C.ember,
      glowA: 0.12,
      pressN: 18,
      trail: false,
    }),
    sparks: embersFx({
      count: 30,
      col: [C.cream, C.sand, C.oak],
      glowCol: C.cream,
      glowA: 0.1,
      pressN: 22,
      trail: true,
    }),
    needles: needlesFx,
    mist: mistFx,
    bokeh: bokehFx,
    ripples: rippleFx,
    constellation: constellationFx,
    dust: dustFx,
  };

  /* ---------- Engine (one canvas per section, created on demand) ---------- */

  function mount(section) {
    const fx = EFFECTS[section.dataset.scene];
    if (!fx) return;

    const canvas = document.createElement("canvas");
    canvas.className = "section-scene";
    canvas.setAttribute("aria-hidden", "true");
    section.insertBefore(canvas, section.firstChild);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const s = {
      w: 1,
      h: 1,
      dpr: 1,
      t: 0,
      mx: 0,
      my: 0,
      camX: 0,
      camY: 0,
      pointerIn: false,
      lastReal: -1e9,
      speedX: 0,
      speedY: 0,
      scrollV: 0,
      acc: 0,
      items: [],
      seedArea: 0,
      emitAcc: 0,
      idle: 0,
      visible: true,
      running: false,
      last: 0,
    };

    function paint() {
      ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
      ctx.clearRect(0, 0, s.w, s.h);
      fx.draw(s, ctx);
    }

    function step(dt) {
      s.t += dt;
      const decay = Math.exp(-dt * 5);
      s.speedX *= decay;
      s.speedY *= decay;

      // Touch screens: no mouse, so a virtual cursor drifts when the user is idle.
      if (M.coarse && performance.now() - s.lastReal > 2500) {
        s.pointerIn = true;
        M.autoPointer(s, dt, s.w, s.h);
      }

      const k = 1 - Math.exp(-dt * 2.2);
      const tx = s.pointerIn ? (s.mx / s.w) * 2 - 1 : 0;
      const ty = s.pointerIn ? (s.my / s.h) * 2 - 1 : 0;
      s.camX += (tx - s.camX) * k;
      s.camY += (ty - s.camY) * k;

      s.scrollV = M.scrollVelocity();
      fx.update(s, dt);
    }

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
      step(dt);
      paint();
      requestAnimationFrame(loop);
    }

    function ensureRunning() {
      if (s.running || !s.visible || document.hidden) return;
      s.running = true;
      s.last = performance.now();
      requestAnimationFrame(loop);
    }

    function resize() {
      const r = section.getBoundingClientRect();
      s.w = Math.max(1, r.width);
      s.h = Math.max(1, r.height);
      s.ox = M.docLeft(section);
      s.oy = M.docTop(section);
      s.dpr = Math.min(window.devicePixelRatio || 1, M.maxDpr);
      canvas.width = Math.round(s.w * s.dpr);
      canvas.height = Math.round(s.h * s.dpr);
      if (!s.pointerIn) {
        s.mx = s.w / 2;
        s.my = s.h / 2;
      }
      const area = s.w * s.h;
      if (!s.items.length || Math.abs(area - s.seedArea) / s.seedArea > 0.5) {
        s.seedArea = area;
        fx.seed(s);
      }
      paint();
    }

    let resizeFrame = 0;
    const scheduleResize = () => {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(resize);
    };

    // Uses the cached document position from resize; no layout read per move.
    const localPoint = (e) => ({
      x: e.clientX + window.scrollX - (s.ox || 0),
      y: e.clientY + window.scrollY - (s.oy || 0),
    });

    section.addEventListener(
      "pointermove",
      (e) => {
        const { x, y } = localPoint(e);
        const now = performance.now();
        if (s.pointerIn) {
          const dt = Math.max(0.008, (now - s.lastReal) / 1000);
          const vx = clamp((x - s.mx) / dt, -3000, 3000);
          const vy = clamp((y - s.my) / dt, -3000, 3000);
          s.speedX += (vx - s.speedX) * 0.4;
          s.speedY += (vy - s.speedY) * 0.4;
        } else {
          s.speedX = 0;
          s.speedY = 0;
        }
        s.mx = x;
        s.my = y;
        s.pointerIn = true;
        s.lastReal = now;
        ensureRunning();
      },
      { passive: true }
    );

    const leave = () => {
      s.pointerIn = false;
      s.speedX = 0;
      s.speedY = 0;
    };
    section.addEventListener("pointerleave", leave);
    section.addEventListener("pointercancel", leave);

    section.addEventListener(
      "pointerdown",
      (e) => {
        if (!fx.press) return;
        const { x, y } = localPoint(e);
        s.lastReal = performance.now();
        fx.press(s, x, y);
        ensureRunning();
      },
      { passive: true }
    );

    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(scheduleResize).observe(section);
    } else {
      window.addEventListener("resize", scheduleResize);
    }

    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        s.visible = entries[0].isIntersecting;
        if (s.visible) ensureRunning();
      }).observe(section);
    }

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) ensureRunning();
    });

    resize();
    ensureRunning();
  }

  // Create each canvas only when its section is about to scroll into view.
  const sections = Array.from(document.querySelectorAll("[data-scene]"));
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          io.unobserve(entry.target);
          mount(entry.target);
        });
      },
      { rootMargin: "250px 0px" }
    );
    sections.forEach((el) => io.observe(el));
  } else {
    sections.forEach(mount);
  }
})();
