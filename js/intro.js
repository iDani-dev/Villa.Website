/* =====================================================================
   Vila Brezovica — intro.js
   The first thing a visitor sees is a black night screen with snowflakes
   falling. As they scroll, the snow melts and drifts sideways, the dark
   veil lifts, and the villa rises out of the night. Then the page
   carries on.

   Performance: one frame loop, capped at 60 fps (30 on weaker devices).
   All reads of layout happen first in each frame, then all writes.
   Reduced motion: the intro is removed and the page shows at once.
   ===================================================================== */
(function () {
  "use strict";

  const M = window.VBMotion;
  const intro = document.querySelector("[data-intro]");
  if (!intro) return;

  if (M && M.reduce && M.reduce.matches) {
    intro.remove();
    document.body.classList.remove("intro-on");
    return;
  }

  const sticky = intro.querySelector(".intro__sticky");
  const canvas = intro.querySelector(".intro__snow");
  const photo = intro.querySelector(".intro__photo img");
  const veil = intro.querySelector(".intro__veil");
  const label = intro.querySelector(".intro__label");
  const langs = intro.querySelector(".intro__lang");
  const skip = intro.querySelector(".intro__skip");
  const ctx = canvas.getContext("2d");

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const smooth = (a, b, v) => {
    const t = clamp01((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };

  const coarse = !!(M && M.coarse);
  let W = 0, H = 0, dpr = 1;
  let flakes = [];
  let target = 0, cur = 0;
  let tmx = 0, tmy = 0, mx = 0, my = 0;
  let introDone = false;
  let visible = true;
  let melt = 0;
  let lastW = -1, lastH = -1;

  // Last values written, so the browser is only asked to change what moved.
  const last = {};
  function setIf(el, key, value, text) {
    if (last[key] === text) return;
    last[key] = text;
    el.style[value] = text;
  }

  /* ---------- Snow ---------- */
  function sizeCanvas(w, h) {
    dpr = Math.min(window.devicePixelRatio || 1, (M && M.maxDpr) || 1.25);
    W = w;
    H = h;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const base = Math.min(170, Math.max(70, (W * H) / 11000));
    const count = Math.round(base * (M && M.lowPower ? 0.5 : 1));
    flakes = [];
    for (let i = 0; i < count; i++) {
      flakes.push({
        x: Math.random() * W,
        y: Math.random() * H,
        size: 9 + Math.random() * 20,
        vy: 14 + Math.random() * 26,
        sway: 10 + Math.random() * 16,
        ph: Math.random() * 6.28,
        spin: (Math.random() - 0.5) * 0.6,
        ang: Math.random() * 6.28,
        variant: Math.floor(Math.random() * 3),
        drift: 0.55 + Math.random() * 0.9,
      });
    }
  }

  function drawSnow(dt, m) {
    ctx.clearRect(0, 0, W, H);
    const wind = m * 240 + 6; // px per second, sideways, grows as the snow melts
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      f.ph += dt * 0.9;
      f.ang += f.spin * dt;
      f.y += f.vy * dt * (1 - m * 0.4);
      f.x += (Math.sin(f.ph) * f.sway * 0.4 + wind * f.drift) * dt;
      if (f.y > H + 30 || f.x > W + 30) {
        f.y = -30 - Math.random() * 80;
        f.x = Math.random() * W * 0.9 - W * 0.1;
      }
      const alpha = 0.9 * (1 - m * 0.95);
      if (alpha < 0.02) continue;
      const d = f.size * (1 - m * 0.5);
      ctx.globalAlpha = alpha;
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.ang);
      ctx.drawImage(M.flakeSprite(f.variant), -d / 2, -d / 2, d, d);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- Scene ---------- */
  function render(p) {
    const m = smooth(0.08, 0.66, p);
    melt = m;

    // The villa rises out of the night; the dark veil lifts.
    const t = smooth(0.22, 0.8, p);
    const mxs = (mx * 14).toFixed(1);
    const mys = (my * 10).toFixed(2);
    setIf(
      photo,
      "photo",
      "transform",
      "translate3d(" + mxs + "px," + ((1 - t) * 100 + Number(mys)).toFixed(2) + "%,0) scale(" + (1.15 - 0.15 * t).toFixed(4) + ")"
    );
    setIf(veil, "veil", "opacity", (1 - smooth(0.1, 0.55, p)).toFixed(3));
    setIf(label, "label", "opacity", (1 - smooth(0.03, 0.2, p)).toFixed(3));
    setIf(label, "labelT", "transform", "translate3d(0," + (-50 - p * 12).toFixed(2) + "%,0)");
    if (langs) setIf(langs, "langs", "opacity", (1 - smooth(0.3, 0.5, p)).toFixed(3));
    if (skip) setIf(skip, "skip", "opacity", (1 - smooth(0.12, 0.3, p)).toFixed(3));

    // The whole stage dissolves into the page as it leaves the screen.
    setIf(sticky, "stage", "opacity", (1 - smooth(0.84, 1, p)).toFixed(3));

    if (!introDone && p > 0.9) {
      introDone = true;
      document.body.classList.remove("intro-on");
    } else if (introDone && p < 0.85) {
      introDone = false;
      document.body.classList.add("intro-on");
    }
  }

  /* ---------- Frame loop: reads first, then writes ---------- */
  const engine = M.loop((now, dt) => {
    // READS
    const rect = intro.getBoundingClientRect();
    const sh = sticky.offsetHeight;
    const range = intro.offsetHeight - sh;
    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    if (cw !== lastW || ch !== lastH) {
      lastW = cw;
      lastH = ch;
      sizeCanvas(cw, ch);
    }
    target = range > 0 ? clamp01(-rect.top / range) : 0;
    cur = M.ease(cur, target, dt, 9);
    if (Math.abs(target - cur) < 0.0004) cur = target;
    mx = M.ease(mx, tmx, dt, 6);
    my = M.ease(my, tmy, dt, 6);

    // WRITES
    render(cur);
    if (visible && !introDone) drawSnow(dt, melt);
    else if (!visible) ctx.clearRect(0, 0, W, H);

    // Keep running while the intro is on screen. Once it has finished,
    // stop, and start again when the visitor scrolls back up.
    return visible && cur < 0.995;
  });

  /* ---------- Events ---------- */
  window.addEventListener("scroll", () => engine.start(), { passive: true });
  window.addEventListener("resize", () => engine.start());

  if (!coarse) {
    window.addEventListener(
      "pointermove",
      (e) => {
        tmx = e.clientX / window.innerWidth - 0.5;
        tmy = e.clientY / window.innerHeight - 0.5;
        engine.start();
      },
      { passive: true }
    );
  }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
      if (visible) engine.start();
    }).observe(intro);
  }

  if (skip) {
    skip.addEventListener("click", (e) => {
      e.preventDefault();
      window.scrollTo({
        top: intro.offsetTop + intro.offsetHeight,
        behavior: M && M.reduce && M.reduce.matches ? "auto" : "smooth",
      });
    });
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) engine.start();
  });

  // Start: first frame draws the snow even before the visitor scrolls.
  cur = 0;
  engine.start();
})();
