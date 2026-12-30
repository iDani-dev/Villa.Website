/* =====================================================================
   Vila Brezovica — showcase.js
   Right after the hero, the page falls back into a drawn landscape of
   the Šar Mountains: the real ridge profile, with Titov Vrv and its
   neighbours, sharp Ljuboten, and the forest below. Then four photos of
   the villa open one after another, and the caption words appear as the
   visitor scrolls.

   Performance: one frame loop, capped at 60 fps (30 on weaker devices).
   Each frame reads the layout first, then writes only the values that
   changed.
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

  /* ---------- Mountains: the Šar ridge, drawn in SVG ---------- */
  // Each ridge is a path along the real profile (M.sarRidge). Higher
  // values are closer to the summits. The three layers sit at different
  // depths and move at different speeds as you scroll.
  function ridgePath(shift, scale, baseY, topY) {
    const W = 1600;
    const yOf = (u) => baseY - M.sarRidge(u, shift, scale) * (baseY - topY);
    let d = "M0 900 L0 " + yOf(0).toFixed(1);
    const steps = 320;
    for (let i = 1; i <= steps; i++) {
      const u = i / steps;
      d += " L" + (u * W).toFixed(1) + " " + yOf(u).toFixed(1);
    }
    return d + " L1600 900 Z";
  }

  // Forest band along the foot of the ridge: a row of pine silhouettes.
  function pineBand(baseY) {
    let d = "";
    let s = 7;
    const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    for (let x = -10; x < 1620; x += 16 + rnd() * 14) {
      const h = 60 + rnd() * 80;
      const w = 11 + rnd() * 7;
      d += "M" + x.toFixed(1) + " " + (baseY - h).toFixed(1) + " L" + (x - w).toFixed(1) + " " + baseY + " L" + (x + w).toFixed(1) + " " + baseY + " Z ";
    }
    return d;
  }

  if (mountains) {
    mountains.innerHTML =
      '<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">' +
      "<defs>" +
      '<linearGradient id="scSnow" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#f1f5f8"/><stop offset=".3" stop-color="#c3cfd8"/><stop offset=".6" stop-color="#5b6672"/><stop offset="1" stop-color="#2d343b"/>' +
      "</linearGradient>" +
      '<linearGradient id="scMid" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#4a5560"/><stop offset="1" stop-color="#252c32"/>' +
      "</linearGradient>" +
      "</defs>" +
      '<path class="layer" data-depth="1" fill="url(#scSnow)" d="' + ridgePath(0, 1, 560, 110) + '"/>' +
      '<path class="layer" data-depth="2" fill="url(#scMid)" d="' + ridgePath(0.09, 0.72, 660, 330) + '"/>' +
      '<path class="layer" data-depth="3" fill="#1c2327" d="' + ridgePath(0.2, 0.36, 760, 560) + '"/>' +
      '<path class="layer" data-depth="4" fill="#12161a" d="' + pineBand(860) + '"/>' +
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
    // Remember the last values, so unchanged words are not written again.
    wordLast = words.map((list) => list.map(() => -1));
  }

  let wordLast = [];
  const frameLast = frames.map(() => ({ op: -1, t: "", z: "" }));
  const numLast = nums.map(() => -1);
  let barLast = -1;
  let mountLast = -1;
  splitWords();

  document.addEventListener("languagechange:vb", () => {
    splitWords();
    engine.start();
  });

  /* ---------- Frame loop ---------- */
  let target = 0, cur = 0;
  let top = 0, range = 1;
  function measure() {
    top = VBMotion.docTop(root);
    range = Math.max(1, root.offsetHeight - sticky.offsetHeight);
  }

  const engine = M.loop((now, dt) => {
    // READS: layout values first, once per frame.
    // Cached on resize. Only scrollY is read here, so no layout is forced.
    target = range > 0 ? clamp01((window.scrollY - top) / range) : 0;

    // Ease toward the scroll position, frame-rate independent.
    cur = M.ease(cur, target, dt, 10);
    if (Math.abs(target - cur) < 0.0004) cur = target;

    // WRITES
    render(cur);
    return cur !== target;
  });

  function render(p) {
    const x = p * N; // runs from 0 to N across the whole section

    if (mountains) {
      const op = smooth(0, 0.1, p);
      if (Math.abs(op - mountLast) > 0.002) {
        mountains.style.opacity = op.toFixed(3);
        mountLast = op;
      }
      depthLayers.forEach((el) => {
        const d = parseFloat(el.dataset.depth) || 1;
        el.style.transform = "translate3d(0," + (p * d * -18).toFixed(1) + "px,0)";
      });
    }

    for (let i = 0; i < N; i++) {
      const local = clamp01(x - i); // 0 = slide not started, 1 = slide finished
      const enter = smooth(0, 0.42, local);
      const exit = smooth(0.72, 1, local);
      const frame = frames[i];
      const fl = frameLast[i];

      const op = enter * (1 - exit * 0.9);
      if (Math.abs(op - fl.op) > 0.002) {
        frame.style.opacity = op.toFixed(3);
        fl.op = op;
      }
      const t = "translate3d(0," + ((1 - enter) * 7).toFixed(2) + "%,0) scale(" + (1.06 - 0.06 * enter).toFixed(4) + ")";
      if (t !== fl.t) {
        frame.style.transform = t;
        fl.t = t;
      }
      const z = local > 0 && local < 1 ? "2" : "1";
      if (z !== fl.z) {
        frame.style.zIndex = z;
        fl.z = z;
      }

      // The slide number fades in with its own slide.
      const numOp = enter * (1 - smooth(0.8, 1, local));
      if (nums[i] && Math.abs(numOp - numLast[i]) > 0.002) {
        nums[i].style.opacity = numOp.toFixed(3);
        numLast[i] = numOp;
      }

      // Caption words, one by one. Only words whose value changed are written.
      const ws = words[i] || [];
      if (!ws.length) continue;
      const fadeOut = 1 - smooth(0.8, 1, local);
      const total = ws.length;
      for (let k = 0; k < total; k++) {
        const o = local <= 0 ? 0 : clamp01((local - (0.12 + 0.5 * (k / total))) / 0.12) * fadeOut;
        if (Math.abs(o - wordLast[i][k]) > 0.01 || (o === 0 && wordLast[i][k] !== 0)) {
          ws[k].style.opacity = o.toFixed(3);
          ws[k].style.transform = "translate3d(0," + ((1 - o) * 0.4).toFixed(3) + "em,0)";
          wordLast[i][k] = o;
        }
      }
    }

    if (bar && Math.abs(p - barLast) > 0.001) {
      bar.style.setProperty("--p", p.toFixed(4));
      barLast = p;
    }
  }

  window.addEventListener("scroll", () => engine.start(), { passive: true });
  window.addEventListener("resize", () => {
    measure();
    engine.start();
  });
  if ("ResizeObserver" in window) new ResizeObserver(() => { measure(); engine.start(); }).observe(root);
  measure();

  cur = 0;
  engine.start();
})();
