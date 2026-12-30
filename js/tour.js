/* =====================================================================
   Vila Brezovica — tour.js
   Scroll-driven walk-through of the villa.

   The section is tall, and its inner stage sticks to the screen. As the
   visitor scrolls, each photo "opens" like a window: it grows from the
   centre, then settles with a slow zoom. The previous photo dims, and
   the caption and progress bar follow along.

   Performance: one frame loop, capped at 60 fps (30 on weaker devices).
   Every frame reads the layout first, then writes only what changed.
   The window opening uses transform and opacity only (no clip-path),
   which the graphics hardware handles without repainting the photo.
   Reduced motion: the stylesheet shows the photos as a static gallery.
   ===================================================================== */
(function () {
  "use strict";

  const M = window.VBMotion;
  const tour = document.querySelector("[data-tour]");
  if (!tour || !M || M.reduce.matches) return;

  const sticky = tour.querySelector(".tour__sticky");
  const frames = Array.from(tour.querySelectorAll(".tour__frame"));
  const captions = Array.from(tour.querySelectorAll(".tour__caption"));
  const N = frames.length;
  if (!sticky || N < 2) return;

  // Last values written, so only the changes reach the browser.
  const cache = frames.map(() => ({ u: -1, dim: -1, on: null }));
  let active = -1;
  let lastP = -1;
  let target = 0;
  let cur = 0;
  let top = 0, range = 1;
  function measure() {
    top = VBMotion.docTop(tour);
    range = Math.max(1, tour.offsetHeight - sticky.offsetHeight);
  }

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

  const engine = M.loop((now, dt) => {
    // READS: all layout values first.
    // Cached on resize. Only scrollY is read here, so no layout is forced.
    target = range > 0 ? clamp01((window.scrollY - top) / range) : 0;

    cur = M.ease(cur, target, dt, 9);
    if (Math.abs(target - cur) < 0.0004) cur = target;

    // WRITES
    render(cur);
    return cur !== target;
  });

  function render(p) {
    // x runs from 0 (first photo) to N-1 (last photo).
    const x = p * (N - 1);

    for (let i = 0; i < N; i++) {
      // u: 0 = not yet open, 1 = fully open.
      const u = clamp01(x - i + 1);
      // Photos already passed dim a little, so the eye follows the newest one.
      const dim = clamp01(x - i) * 0.6;
      const on = u > 0;
      const c = cache[i];
      const el = frames[i];

      if (Math.abs(c.u - u) > 0.001) {
        el.style.setProperty("--u", u.toFixed(3));
        c.u = u;
      }
      if (Math.abs(c.dim - dim) > 0.001) {
        el.style.setProperty("--dim", dim.toFixed(3));
        c.dim = dim;
      }
      if (c.on !== on) {
        if (on) el.setAttribute("data-on", "");
        else el.removeAttribute("data-on");
        c.on = on;
      }
    }

    const idx = Math.min(N - 1, Math.max(0, Math.round(x)));
    if (idx !== active) {
      captions.forEach((el, i) => el.classList.toggle("is-active", i === idx));
      active = idx;
    }

    if (Math.abs(p - lastP) > 0.0005) {
      sticky.style.setProperty("--p", p.toFixed(4));
      lastP = p;
    }
  }

  window.addEventListener("scroll", () => engine.start(), { passive: true });
  window.addEventListener("resize", () => {
    measure();
    engine.start();
  });
  if ("ResizeObserver" in window) new ResizeObserver(() => { measure(); engine.start(); }).observe(tour);
  measure();

  cur = 0;
  engine.start();
})();
