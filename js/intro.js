/* =====================================================================
   Vila Brezovica — intro.js
   The intro is a night sky with snow falling. As the visitor scrolls,
   the snow builds up from the bottom of the screen, slowly, until the
   whole screen is white. Only then does the villa appear, rising out of
   the white, and the page carries on to the main content.

   Performance: the scroll position is read from window.scrollY. Layout
   is measured only on resize (never inside the frame loop), so the
   browser does not recalculate layout during each frame. One frame loop,
   capped at 60 fps (30 on weaker devices).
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
  const stageEl = sticky;
  const ctx = canvas.getContext("2d");

  const SNOW = "#f7f7f5"; // the white the snow builds up to
  const FULL = 1.12; // drift height at which the screen is fully white

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const smooth = (a, b, v) => {
    const t = clamp01((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };

  const coarse = !!(M && M.coarse);
  let W = 0, H = 0, dpr = 1;
  let flakes = [];
  let top = 0, range = 1; // measured on resize, not per frame
  let cur = 0, target = 0;
  let tmx = 0, tmy = 0, mx = 0, my = 0;
  let introDone = false;
  let visible = true;

  // Last values written, so the browser is only asked to change what moved.
  const last = {};
  function setIf(el, key, prop, text) {
    if (last[key] === text) return;
    last[key] = text;
    el.style[prop] = text;
  }

  /* ---------- Measuring (resize only) ---------- */
  function measure() {
    top = M.docTop(intro);
    range = Math.max(1, intro.offsetHeight - sticky.offsetHeight);
    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    if (cw !== W || ch !== H) sizeCanvas(cw, ch);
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

  // The snow pile: a white band that rises from the bottom edge, with a
  // soft, uneven top. h = 0 is no snow, h = FULL covers the whole screen.
  function drawDrift(h) {
    const base = H * (1 - h);
    const amp = H * 0.06 * Math.min(1, h);
    ctx.fillStyle = SNOW;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W + 12; x += 12) {
      const k = x / W;
      const bump =
        0.5 * Math.sin(k * 9.3 + 0.7) +
        0.3 * Math.sin(k * 23.1 + 2.1) +
        0.2 * Math.sin(k * 47 + 0.4);
      ctx.lineTo(x, base + amp * bump);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  }

  function drawSnow(dt, h) {
    ctx.clearRect(0, 0, W, H);
    if (h > 0) drawDrift(h);
    if (h >= FULL) return; // fully white: nothing else to draw
    const wind = 18; // px per second, a gentle sideways breeze
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      f.ph += dt * 0.9;
      f.ang += f.spin * dt;
      f.y += f.vy * dt;
      f.x += (Math.sin(f.ph) * f.sway * 0.4 + wind * f.drift) * dt;
      if (f.y > H + 30 || f.x > W + 30) {
        f.y = -30 - Math.random() * 80;
        f.x = Math.random() * W * 0.9 - W * 0.1;
      }
      const d = f.size;
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.ang);
      ctx.drawImage(M.flakeSprite(f.variant), -d / 2, -d / 2, d, d);
      ctx.restore();
    }
  }

  /* ---------- Scene ---------- */
  function render(p) {
    // Snow builds up from 3% to 60% of the scroll. Slow at the start and at
    // the end, so the white arrives gently.
    const h = smooth(0.03, 0.6, p) * FULL;

    // The villa stays hidden under the white until it is complete. Then it
    // rises up out of the white.
    const t = smooth(0.6, 0.9, p);
    const mxs = (mx * 14).toFixed(1);
    const mys = (my * 10).toFixed(2);
    setIf(
      photo,
      "photo",
      "transform",
      "translate3d(" + mxs + "px," + ((1 - t) * 100 + Number(mys)).toFixed(2) + "%,0) scale(" + (1.15 - 0.15 * t).toFixed(4) + ")"
    );
    setIf(veil, "veil", "opacity", (1 - smooth(0.05, 0.5, p)).toFixed(3));
    setIf(label, "label", "opacity", (1 - smooth(0.03, 0.2, p)).toFixed(3));

    // The white snow layer fades away only once the villa has risen, so the
    // picture is seen clearly before the page takes over.
    setIf(canvas, "canvas", "opacity", (1 - smooth(0.7, 0.9, p)).toFixed(3));

    // The whole stage dissolves into the page as it leaves the screen.
    setIf(stageEl, "stage", "opacity", (1 - smooth(0.92, 1, p)).toFixed(3));

    if (!introDone && p > 0.94) {
      introDone = true;
      document.body.classList.remove("intro-on");
    } else if (introDone && p < 0.88) {
      introDone = false;
      document.body.classList.add("intro-on");
    }
    return h;
  }

  /* ---------- Frame loop ---------- */
  const engine = M.loop((now, dt) => {
    // READS: only scrollY and values cached on resize. No layout here.
    target = clamp01((window.scrollY - top) / range);
    cur = M.ease(cur, target, dt, 9);
    if (Math.abs(target - cur) < 0.0004) cur = target;
    mx = M.ease(mx, tmx, dt, 6);
    my = M.ease(my, tmy, dt, 6);

    // WRITES
    const h = render(cur);
    if (visible && !introDone && cur < 0.95) drawSnow(dt, h);
    else if (!visible) ctx.clearRect(0, 0, W, H);

    // Keep running while the intro is on screen. Stop once it is finished.
    return visible && cur < 0.995;
  });

  /* ---------- Events ---------- */
  measure();
  window.addEventListener("scroll", () => engine.start(), { passive: true });
  window.addEventListener("resize", () => {
    measure();
    engine.start();
  });
  if ("ResizeObserver" in window) {
    new ResizeObserver(() => {
      measure();
      engine.start();
    }).observe(intro);
  }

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

  const skip = intro.querySelector(".intro__skip");
  if (skip) {
    skip.addEventListener("click", (e) => {
      e.preventDefault();
      window.scrollTo({
        top: top + intro.offsetHeight,
        behavior: M && M.reduce && M.reduce.matches ? "auto" : "smooth",
      });
    });
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) engine.start();
  });

  // The first frame draws the snow before the visitor scrolls.
  engine.start();
})();
