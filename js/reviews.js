/* =====================================================================
   Vila Brezovica — reviews.js
   Guests can leave a review right on the page. The review appears as a
   new floating bubble straight away.

   DEMO MODE: reviews are stored in this browser only (localStorage).
   Real, shared reviews need a database and an approval step. The
   sample reviews in the HTML are placeholders — replace them with real
   guest reviews before launch.
   ===================================================================== */
(function () {
  "use strict";

  const KEY = "vila_brezovica_reviews";
  const list = document.getElementById("bubbles");
  const form = document.getElementById("reviewForm");
  const status = document.getElementById("reviewStatus");
  if (!list || !form) return;

  const M = window.VBMotion;
  const reduce = !!(M && M.reduce && M.reduce.matches);

  function load() {
    try {
      const data = JSON.parse(localStorage.getItem(KEY) || "[]");
      return Array.isArray(data) ? data : [];
    } catch (_) {
      return [];
    }
  }

  function save(items) {
    try {
      localStorage.setItem(KEY, JSON.stringify(items));
    } catch (_) {}
  }

  // Build a bubble with textContent only, so visitor text can never inject markup.
  function bubble(r) {
    const el = document.createElement("article");
    el.className = "bubble bubble--mine";
    const rating = Math.min(5, Math.max(1, parseInt(r.rating, 10) || 5));
    el.style.setProperty("--dur", (9 + Math.random() * 6).toFixed(1) + "s");
    el.style.setProperty("--dx", (Math.random() * 16 - 8).toFixed(1) + "px");
    el.style.setProperty("--dy", (-10 - Math.random() * 12).toFixed(1) + "px");
    el.style.setProperty("--d", (Math.random() * -6).toFixed(1) + "s");

    const stars = document.createElement("p");
    stars.className = "bubble__stars";
    stars.setAttribute("aria-label", rating + " / 5");
    stars.textContent = "★".repeat(rating) + "☆".repeat(5 - rating);

    const text = document.createElement("p");
    text.className = "bubble__text";
    text.textContent = "“" + String(r.text || "") + "”";

    const name = document.createElement("p");
    name.className = "bubble__name";
    name.textContent = String(r.name || "");
    if (r.stay) {
      const small = document.createElement("small");
      small.textContent = String(r.stay);
      name.appendChild(small);
    }

    el.appendChild(stars);
    el.appendChild(text);
    el.appendChild(name);
    if (reduce) el.style.animation = "none";
    return el;
  }

  // Show saved reviews after the sample ones.
  load().forEach((r) => list.appendChild(bubble(r)));

  function setStatus(key, ok) {
    if (!status) return;
    status.textContent = typeof t === "function" ? t(key) : key;
    status.className = "form-status " + (ok ? "ok" : "err");
    status.hidden = false;
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const name = String(data.get("name") || "").trim();
    const text = String(data.get("text") || "").trim();
    const stay = String(data.get("stay") || "").trim();
    const rating = String(data.get("rating") || "5");

    if (name.length < 2 || text.length < 10) {
      setStatus("rv_err", false);
      return;
    }

    const review = { name: name.slice(0, 60), text: text.slice(0, 600), stay: stay.slice(0, 40), rating };
    const items = load();
    items.push(review);
    save(items);

    const el = bubble(review);
    list.appendChild(el);
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" });

    form.reset();
    setStatus("rv_ok", true);
  });
})();
