/* =====================================================================
   Vila Brezovica — availability.js
   A small calendar: pick a check-in and a check-out day, and see
   whether every night in between is free. Then send the dates to the
   reservation form with one click.

   DEMO MODE: the booked nights below are sample data. Replace them with
   your real bookings (or connect the calendar to your booking system).
   Each range is [first booked night, departure day). The departure day
   itself stays free for a new arrival, as in most hotels.
   ===================================================================== */
(function () {
  "use strict";

  const BOOKED = [
    ["2027-01-06", "2027-01-10"],
    ["2027-01-21", "2027-01-24"],
    ["2027-02-12", "2027-02-17"],
    ["2027-03-05", "2027-03-08"],
    ["2027-03-19", "2027-03-22"],
  ];
  const RATE = typeof NIGHTLY_RATE === "number" ? NIGHTLY_RATE : 180;

  const calEl = document.getElementById("avCal");
  const titleEl = document.getElementById("avTitle");
  const prevBtn = document.getElementById("avPrev");
  const nextBtn = document.getElementById("avNext");
  const result = document.getElementById("avResult");
  const bookBtn = document.getElementById("avBook");
  if (!calEl || !titleEl) return;

  const pad = (n) => (n < 10 ? "0" + n : "" + n);
  const key = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const parse = (s) => {
    const [y, m, d] = s.split("-").map(Number);
    return new Date(y, m - 1, d);
  };
  const isBooked = (s) => BOOKED.some(([a, b]) => s >= a && s < b);

  const today = new Date();
  const todayKey = key(today);
  const minView = new Date(today.getFullYear(), today.getMonth(), 1);
  let view = new Date(minView);
  let sel = { inDay: null, outDay: null };

  // Map the site language to a locale for month and weekday names.
  function locale() {
    const lang = typeof getCurrentLang === "function" ? getCurrentLang() : "sq";
    return { sq: "sq-AL", en: "en-GB", sr: "sr-Latn-RS" }[lang] || "en-GB";
  }

  function label(key2, fallback) {
    return typeof t === "function" ? t(key2) : fallback;
  }

  function nightsBetween(a, b) {
    return Math.round((parse(b) - parse(a)) / 86400000);
  }

  function evaluate() {
    if (!sel.inDay) {
      result.className = "avail__result";
      result.textContent = label("av_pick", "Choose a check-in day.");
      bookBtn.hidden = true;
      return;
    }
    if (!sel.outDay) {
      result.className = "avail__result";
      result.textContent = label("av_pick_out", "Now choose a check-out day.");
      bookBtn.hidden = true;
      return;
    }
    const n = nightsBetween(sel.inDay, sel.outDay);
    let free = true;
    for (let i = 0; i < n; i++) {
      const d = parse(sel.inDay);
      d.setDate(d.getDate() + i);
      if (isBooked(key(d))) {
        free = false;
        break;
      }
    }
    if (free) {
      const total = (n * RATE).toLocaleString(locale() === "en-GB" ? "en-GB" : "de-DE");
      result.className = "avail__result is-ok";
      result.textContent = label("av_ok", "Available: {n} nights · €{total}")
        .replace("{n}", n)
        .replace("{total}", total);
      bookBtn.hidden = false;
    } else {
      result.className = "avail__result is-busy";
      result.textContent = label("av_busy", "Not available: some nights are booked.");
      bookBtn.hidden = true;
    }
  }

  function render() {
    const loc = locale();
    titleEl.textContent = view.toLocaleDateString(loc, { month: "long", year: "numeric" });
    prevBtn.disabled = view <= minView;
    prevBtn.setAttribute("aria-label", label("av_prev", "Previous month"));
    nextBtn.setAttribute("aria-label", label("av_next", "Next month"));

    calEl.innerHTML = "";
    // Weekdays, starting on Monday (1 Jan 2024 was a Monday).
    for (let i = 0; i < 7; i++) {
      const w = document.createElement("div");
      w.className = "cal__wd";
      w.textContent = new Date(2024, 0, 1 + i).toLocaleDateString(loc, { weekday: "short" });
      calEl.appendChild(w);
    }

    const first = new Date(view.getFullYear(), view.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();

    for (let i = 0; i < offset; i++) {
      const b = document.createElement("div");
      b.className = "cal__day is-blank";
      calEl.appendChild(b);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(view.getFullYear(), view.getMonth(), day);
      const k = key(d);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cal__day";
      btn.textContent = String(day);
      btn.dataset.date = k;

      if (k < todayKey) {
        btn.classList.add("is-past");
        btn.disabled = true;
      } else if (isBooked(k)) {
        // Stays clickable so a guest can check out on the day another stay starts.
        // The nights in between are checked in evaluate(), so a real clash is still caught.
        btn.classList.add("is-booked");
        btn.setAttribute("aria-label", k + " — " + label("av_booked", "Booked"));
      }

      if (sel.inDay && sel.outDay && k > sel.inDay && k < sel.outDay) btn.classList.add("is-range");
      if (k === sel.inDay || k === sel.outDay) btn.classList.add("is-sel");

      calEl.appendChild(btn);
    }
  }

  calEl.addEventListener("click", (e) => {
    const btn = e.target.closest(".cal__day[data-date]");
    if (!btn || btn.disabled) return;
    const k = btn.dataset.date;
    // A booked day can only be a departure day, never an arrival.
    if (isBooked(k) && (!sel.inDay || sel.outDay || k <= sel.inDay)) return;
    if (!sel.inDay || sel.outDay) {
      sel = { inDay: k, outDay: null };
    } else if (k > sel.inDay) {
      sel.outDay = k;
    } else {
      sel = { inDay: k, outDay: null };
    }
    render();
    evaluate();
  });

  prevBtn.addEventListener("click", () => {
    view = new Date(view.getFullYear(), view.getMonth() - 1, 1);
    render();
  });
  nextBtn.addEventListener("click", () => {
    view = new Date(view.getFullYear(), view.getMonth() + 1, 1);
    render();
  });

  // Send the chosen dates to the reservation form.
  bookBtn.addEventListener("click", (e) => {
    e.preventDefault();
    const inEl = document.getElementById("checkIn");
    const outEl = document.getElementById("checkOut");
    if (inEl && outEl && sel.inDay && sel.outDay) {
      inEl.value = sel.inDay;
      outEl.value = sel.outDay;
      inEl.dispatchEvent(new Event("input", { bubbles: true }));
      inEl.dispatchEvent(new Event("change", { bubbles: true }));
      outEl.dispatchEvent(new Event("input", { bubbles: true }));
      outEl.dispatchEvent(new Event("change", { bubbles: true }));
    }
    document.getElementById("reserve").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  document.addEventListener("languagechange:vb", () => {
    render();
    evaluate();
  });

  render();
  evaluate();
})();
