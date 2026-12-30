/* =====================================================================
   Vila Brezovica — showcase.js
   Right after the hero, the page falls back into a drawn mountain
   landscape. Then four photos of the villa open one after another, and
   the caption words appear as the visitor scrolls.

   Pinned and scroll-driven. The mountains are drawn once, in SVG.
   Reduced motion: the stylesheet shows the photos and text plainly.
   ===================================================================== */
(function () {
  "use strict";

  const M = window.VBMotion;
  const root = document.querySelector("[data-showcase]");
  if (!root) return;
  if (M && M.reduce && M.reduce.matches) return;

  const sticky = root.querySelector(".showcase__sticky");
  const frames = Array.from(root.querySelectorAll(".showcase__frame"));
  const caps = Array.from(root.querySelectorAll(".showcase__cap"));
  const mountains = root.querySelector("[data-mountains]");
  const depthLayers = Array.from(root.querySelectorAll(".layer"));
  const bar = root.querySelector(".showcase__bar");
  const N = frames.length;
  if (!sticky || N < 2) return;

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const smooth = (a, b, v) => {
    const t = clamp01((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };

  /* ---------- Mountains (drawn in SVG, deterministic) ---------- */
  function ridge(seed, base, amp, step) {
    let d = "M0 900 L0 " + base.toFixed(1);
    for (let x = 0; x <= 1600; x += step) {
      const y =
        base -
        amp * (0.55 * Math.sin(x * 0.0061 + seed) + 0.3 * Math.sin(x * 0.0173 + seed * 2.1) + 0.15 * Math.sin(x * 0.041 + seed * 3.3));
      d += " L" + x + " " + y.toFixed(1);
    }
    return d + " L1600 900 Z";
  }

  function pines(seed, base) {
    let d = "";
    let s = seed;
    const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    for (let x = -10; x < 1620; x += 18 + rnd() * 16) {
      const h = 70 + rnd() * 90;
      const w = 12 + rnd() * 8;
      d += "M" + x.toFixed(1) + " " + (base - h).toFixed(1) + " L" + (x - w).toFixed(1) + " " + base + " L" + (x + w).toFixed(1) + " " + base + " Z ";
    }
    return d;
  }

  if (mountains) {
    mountains.innerHTML =
      '<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">' +
      "<defs>" +
      '<linearGradient id="scSnow" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#f1f5f8"/><stop offset=".28" stop-color="#c3cfd8"/><stop offset=".55" stop-color="#5b6672"/><stop offset="1" stop-color="#2d343b"/>' +
      "</linearGradient>" +
      '<linearGradient id="scMid" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#4a5560"/><stop offset="1" stop-color="#262d33"/>' +
      "</linearGradient>" +
      "</defs>" +
      '<path class="layer" data-depth="1" fill="url(#scSnow)" d="' + ridge(0.7, 560, 230, 20) + '"/>' +
      '<path class="layer" data-depth="2" fill="url(#scMid)" d="' + ridge(2.4, 660, 170, 18) + '"/>' +
      '<path class="layer" data-depth="3" fill="#1d2429" d="' + ridge(4.1, 760, 90, 16) + '"/>' +
      '<path class="layer" data-depth="4" fill="#15191d" d="' + pines(7, 880) + '"/>' +
      "</svg>";
  }

  /* ---------- Caption words: each word fades in on its own ----------
     The word spans are rebuilt whenever the language changes, because
     the i18n engine rewrites the text of these elements. */
  const TEXT_SEL = "h3, p:not(.showcase__num)";
  const nums = caps.map((cap) => cap.querySelector(".showcase__num"));
  let words = [];

  function splitWords() {
    words = caps.map((cap) => {
      const list = [];
      cap.querySelectorAll(TEXT_SEL).forEach((el) => {
        const parts = el.textContent.trim().split(/\s+/);
        el.textContent = "";
        parts.forEach((w, i) => {
          const s = document.createElement("span");
          s.className = "sc-w";
          s.textContent = w;
          el.appendChild(s);
          if (i < parts.length - 1) el.appendChild(document.createTextNode(" "));
          list.push(s);
        });
      });
      return list;
    });
  }
  splitWords();
  document.addEventListener("languagechange:vb", () => {
    splitWords();
    render(cur);
  });

  /* ---------- Scroll-driven render ---------- */
  let target = 0, cur = 0, running = false;

  function measure() {
    const range = root.offsetHeight - sticky.offsetHeight;
    const rect = root.getBoundingClientRect();
    target = range > 0 ? clamp01(-rect.top / range) : 0;
  }

  function render(p) {
    const x = p * N; // runs from 0 to N across the whole section

    if (mountains) {
      mountains.style.opacity = smooth(0, 0.1, p).toFixed(3);
      depthLayers.forEach((el) => {
        const d = parseFloat(el.dataset.depth) || 1;
        el.style.transform = "translate3d(0," + (p * d * -18).toFixed(2) + "px,0)";
      });
    }

    for (let i = 0; i < N; i++) {
      const local = clamp01(x - i); // 0 = slide not started, 1 = slide finished
      const enter = smooth(0, 0.42, local);
      const exit = smooth(0.72, 1, local);
      const frame = frames[i];
      frame.style.opacity = (enter * (1 - exit * 0.9)).toFixed(3);
      frame.style.transform =
        "translate3d(0," + ((1 - enter) * 7).toFixed(2) + "%,0) scale(" + (1.06 - 0.06 * enter).toFixed(4) + ")";
      frame.style.zIndex = local > 0 && local < 1 ? "2" : "1";
      const img = frame.firstElementChild;
      if (img) img.style.transform = "scale(" + (1 + 0.04 * (1 - local)).toFixed(4) + ")";

      // The slide number belongs to its slide, so it fades with the caption.
      if (nums[i]) nums[i].style.opacity = (enter * (1 - smooth(0.8, 1, local))).toFixed(3);

      const ws = words[i] || [];
      const fadeOut = 1 - smooth(0.8, 1, local);
      const total = ws.length || 1;
      for (let k = 0; k < ws.length; k++) {
        const o = local <= 0 ? 0 : clamp01((local - (0.12 + 0.5 * (k / total))) / 0.12) * fadeOut;
        ws[k].style.opacity = o.toFixed(3);
        ws[k].style.transform = "translate3d(0," + ((1 - o) * 0.4).toFixed(3) + "em,0)";
      }
    }

    if (bar) bar.style.setProperty("--p", p.toFixed(4));
  }

  function frame() {
    cur += (target - cur) * 0.14;
    if (Math.abs(target - cur) < 0.0004) cur = target;
    render(cur);
    if (cur !== target) requestAnimationFrame(frame);
    else running = false;
  }

  function kick() {
    measure();
    if (!running) {
      running = true;
      requestAnimationFrame(frame);
    }
  }

  window.addEventListener("scroll", kick, { passive: true });
  window.addEventListener("resize", kick);

  measure();
  cur = target;
  render(cur);
})();
