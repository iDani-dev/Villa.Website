/* =====================================================================
   Vila Brezovica — intro.js
   The first thing a visitor sees is a white screen with falling snow.
   As they scroll, the snow melts and drifts sideways, the white veil
   thins, and the villa rises out of it. Then the page carries on.

   Scroll-driven and eased, so a trackpad or a finger both stay smooth.
   Reduced motion: the intro is removed and the page shows at once.
   ===================================================================== */
(function () {
  "use strict";

  const M = window.VBMotion;
  const intro = document.querySelector("[data-intro]");
  if (!intro) return;

  const reduce = !!(M && M.reduce && M.reduce.matches);
  if (reduce) {
    intro.remove();
    document.body.classList.remove("intro-on");
    return;
  }

  const sticky = intro.querySelector(".intro__sticky");
  const canvas = intro.querySelector(".intro__snow");
  const photo = intro.querySelector(".intro__photo img");
  const veil = intro.querySelector(".intro__veil");
  const label = intro.querySelector(".intro__label");
  const skip = intro.querySelector(".intro__skip");
  const ctx = canvas.getContext("2d");

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const smooth = (a, b, v) => {
    const t = clamp01((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };

  let W = 0, H = 0, dpr = 1;
  let flakes = [];
  let target = 0, cur = 0;
  let mx = 0, my = 0, tmx = 0, tmy = 0;
  let running = false, visible = true, last = 0;
  let introDone = false;

  /* ---------- Snow ---------- */
  function sizeCanvas() {
    dpr = Math.min(window.devicePixelRatio || 1, (M && M.maxDpr) || 1.25);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const base = Math.min(200, Math.max(70, (W * H) / 9000));
    const count = Math.round(base * (M && M.lowPower ? 0.5 : 1));
    flakes = [];
    for (let i = 0; i < count; i++) {
      flakes.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 0.9 + Math.random() * 2.6,
        vy: 0.35 + Math.random() * 0.8,
        sw: 0.3 + Math.random() * 0.7,
        ph: Math.random() * 6.28,
      });
    }
  }

  // melt: 0 = fresh snow, 1 = fully melted and blown away to the right.
  function drawSnow(melt, k) {
    ctx.clearRect(0, 0, W, H);
    const wind = melt * 10 + 0.25;
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      f.ph += 0.012 * k;
      f.y += f.vy * k * (1 - melt * 0.45);
      f.x += (Math.sin(f.ph) * f.sw * 0.6 + wind * (0.6 + f.r * 0.18)) * k;
      if (f.y > H + 12 || f.x > W + 12) {
        f.y = -12 - Math.random() * 60;
        f.x = Math.random() * W * 0.8 - W * 0.1;
      }
      const alpha = (0.5 + f.r * 0.12) * (1 - melt * 0.95);
      if (alpha < 0.01) continue;
      const r = f.r * (1 - melt * 0.55);
      ctx.beginPath();
      ctx.fillStyle = "rgba(104,126,146," + alpha.toFixed(3) + ")";
      ctx.arc(f.x, f.y, r, 0, 6.2832);
      ctx.fill();
    }
  }

  /* ---------- Scene ---------- */
  function measure() {
    const range = intro.offsetHeight - sticky.offsetHeight;
    const rect = intro.getBoundingClientRect();
    target = range > 0 ? clamp01(-rect.top / range) : 0;
  }

  function render(p) {
    const melt = smooth(0.08, 0.66, p);

    // Villa rises from below as the snow goes; the veil thins out.
    const t = smooth(0.22, 0.8, p);
    photo.style.transform =
      "translate3d(" + (mx * 14).toFixed(1) + "px," + ((1 - t) * 100 + my * 10).toFixed(2) + "%,0) scale(" + (1.15 - 0.15 * t).toFixed(4) + ")";

    veil.style.opacity = (1 - smooth(0.1, 0.55, p)).toFixed(3);
    label.style.opacity = (1 - smooth(0.03, 0.2, p)).toFixed(3);
    label.style.transform = "translate3d(0," + (-50 - p * 12).toFixed(2) + "%,0)";
    if (skip) skip.style.opacity = (1 - smooth(0.12, 0.3, p)).toFixed(3);

    // The whole stage dissolves into the page as it leaves the screen.
    sticky.style.opacity = (1 - smooth(0.84, 1, p)).toFixed(3);

    if (!introDone && p > 0.9) {
      introDone = true;
      document.body.classList.remove("intro-on");
    } else if (introDone && p < 0.85) {
      introDone = false;
      document.body.classList.add("intro-on");
    }

    return melt;
  }

  function frame(ts) {
    const k = Math.min(3, Math.max(0.5, (ts - last) / 16.67)) || 1;
    last = ts;

    cur += (target - cur) * 0.12;
    if (Math.abs(target - cur) < 0.0004) cur = target;
    mx += (tmx - mx) * 0.08;
    my += (tmy - my) * 0.08;

    const melt = render(cur);
    if (visible && cur < 0.995) drawSnow(melt, k);
    else ctx.clearRect(0, 0, W, H);

    // Keep running while the intro is on screen and still moving.
    const moving = Math.abs(target - cur) > 0.0004 || Math.abs(tmx - mx) > 0.001 || Math.abs(tmy - my) > 0.001;
    if (visible && (moving || cur < 0.995)) {
      requestAnimationFrame(frame);
    } else {
      running = false;
    }
  }

  function kick() {
    measure();
    if (!running && visible) {
      running = true;
      last = performance.now();
      requestAnimationFrame(frame);
    }
  }

  /* ---------- Events ---------- */
  window.addEventListener("scroll", kick, { passive: true });
  window.addEventListener("resize", () => {
    sizeCanvas();
    kick();
  });

  if (!(M && M.coarse)) {
    window.addEventListener(
      "pointermove",
      (e) => {
        tmx = e.clientX / window.innerWidth - 0.5;
        tmy = e.clientY / window.innerHeight - 0.5;
        kick();
      },
      { passive: true }
    );
  }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
      if (visible) kick();
    }).observe(intro);
  }

  if (skip) {
    skip.addEventListener("click", (e) => {
      e.preventDefault();
      window.scrollTo({ top: intro.offsetTop + intro.offsetHeight, behavior: reduce ? "auto" : "smooth" });
    });
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) kick();
  });

  sizeCanvas();
  measure();
  cur = target;
  render(cur);
  if (photo.complete) kick();
  else photo.addEventListener("load", kick, { once: true });
  kick();
})();
