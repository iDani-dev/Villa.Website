/* =====================================================================
   Vila Brezovica — tour.js
   Scroll-driven walk-through of the villa.

   The section is tall, and its inner stage sticks to the screen. As the
   visitor scrolls, each photo "opens" like a window: a rectangle that
   grows from the centre, then settles with a slow zoom. The previous
   photo dims, and the caption and progress bar follow along.

   Everything is driven by scroll position, so it works the same with a
   mouse wheel, a trackpad, or a finger on a phone.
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

  // Last values written, so we only touch the DOM when something changed.
  const cache = frames.map(() => ({ u: -1, dim: -1, on: null }));
  let active = -1;
  // Eased progress: the frames follow a smoothed value, not the raw scroll.
  // A trackpad sends many small, uneven scroll events; easing them removes
  // the jerk and keeps the walk-through gliding after the fingers lift.
  let target = 0;
  let cur = 0;
  let settling = false;
  const EASE = 0.1;

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

  function measure() {
    const range = tour.offsetHeight - sticky.offsetHeight;
    const rect = tour.getBoundingClientRect();
    target = range > 0 ? clamp01(-rect.top / range) : 0;
  }

  function step() {
    settling = false;
    cur += (target - cur) * EASE;
    if (Math.abs(target - cur) < 0.0005) cur = target;
    else settling = true;
    render(cur);
    if (settling) requestAnimationFrame(step);
  }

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

    sticky.style.setProperty("--p", p.toFixed(4));
  }

  function onScroll() {
    measure();
    if (!settling) {
      settling = true;
      requestAnimationFrame(step);
    }
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  measure();
  cur = target;
  render(cur);
})();
