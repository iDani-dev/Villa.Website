/* =====================================================================
   Vila Brezovica — main.js
   Animations, navigation, FAQ, and the reservation form.
   ===================================================================== */

/* ---------- Configuration ---------- */
const RESERVATION_CONFIG = {
  // OPTION A (no code): paste your Formspree form URL here, e.g.
  //   "https://formspree.io/f/abcdwxyz"
  // Bookings will arrive in your email. See README section 4.
  endpoint: "https://formspree.io/f/REPLACE_WITH_YOUR_FORM_ID",

  // OPTION B (Vercel): set the above to "/api/reservations" and add the
  // FORMSPREE_ENDPOINT env var in Vercel. See README section 4.
  //
  // If the endpoint is still the placeholder, the form runs in demo mode:
  // it validates and shows a confirmation on screen but sends nothing.
  demoMode: true,
};

const NIGHTLY_RATE = 180; // euros per night (edit in README section 3)

/* ---------- Helpers ---------- */
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

/* ---------- Scroll reveal (Intersection Observer) ---------- */
const revealEls = $$(".reveal, .reveal-scale");
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.15, rootMargin: "0px 0px -8% 0px" }
  );
  revealEls.forEach((el) => io.observe(el));
} else {
  revealEls.forEach((el) => el.classList.add("in"));
}

/* ---------- Header scroll state + progress bar ---------- */
const header = $("#siteHeader");
const progress = $("#progress");
let docH = 0;
const measureDoc = () => {
  docH = document.documentElement.scrollHeight - window.innerHeight;
};
const onScroll = () => {
  // Reads first, then writes, so the browser lays out once per frame.
  const y = window.scrollY || document.documentElement.scrollTop;
  const pct = docH > 0 ? (y / docH) * 100 : 0;
  header.classList.toggle("scrolled", y > 60);
  if (progress) progress.style.width = pct + "%";
};
window.addEventListener("resize", measureDoc);
window.addEventListener("load", measureDoc);
measureDoc();
// Batch the header and progress-bar update into one frame per scroll burst.
let headerTick = false;
window.addEventListener(
  "scroll",
  () => {
    if (headerTick) return;
    headerTick = true;
    requestAnimationFrame(() => {
      headerTick = false;
      onScroll();
    });
  },
  { passive: true }
);
onScroll();

/* ---------- Hero parallax ---------- */
const heroMedia = $("#heroMedia");
const heroSection = $("#hero");
let ticking = false;
let heroTop = 0;
const measureHero = () => {
  heroTop = window.VBMotion ? VBMotion.docTop(heroSection) : heroSection.getBoundingClientRect().top + window.scrollY;
};
const parallax = () => {
  if (!heroMedia || !heroSection) return;
  const top = heroTop - window.scrollY; // viewport top of the hero, no layout read
  const bottom = top + heroSection.offsetHeight;
  if (bottom > 0 && top < window.innerHeight) {
    const offset = top * 0.18;
    heroMedia.style.transform = `scale(1.12) translateY(${offset}px)`;
  }
  ticking = false;
};
window.addEventListener("resize", measureHero);
window.addEventListener("load", measureHero);
window.addEventListener(
  "scroll",
  () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(parallax);
    }
  },
  { passive: true }
);
measureHero();
parallax();

/* ---------- Mobile navigation ---------- */
const navToggle = $("#navToggle");
const nav = $("#nav");
if (navToggle && nav) {
  navToggle.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    navToggle.setAttribute("aria-expanded", String(open));
    document.body.style.overflow = open ? "hidden" : "";
  });
  $$("a", nav).forEach((a) =>
    a.addEventListener("click", () => {
      nav.classList.remove("open");
      navToggle.setAttribute("aria-expanded", "false");
      document.body.style.overflow = "";
    })
  );
}

/* ---------- Smooth anchor scroll with header offset ---------- */
$$('a[href^="#"]').forEach((link) => {
  link.addEventListener("click", (e) => {
    const id = link.getAttribute("href");
    if (id.length < 2) return;
    const target = document.querySelector(id);
    if (!target) return;
    e.preventDefault();
    const top = target.getBoundingClientRect().top + window.scrollY - 70;
    window.scrollTo({ top, behavior: "smooth" });
  });
});

/* ---------- FAQ accordion ---------- */
$$(".faq__item").forEach((item) => {
  const q = $(".faq__q", item);
  const a = $(".faq__a", item);
  q.addEventListener("click", () => {
    const isOpen = item.classList.contains("open");
    // close others (optional — comment out for multi-open)
    $$(".faq__item.open").forEach((other) => {
      if (other !== item) {
        other.classList.remove("open");
        $(".faq__a", other).style.maxHeight = null;
        $(".faq__q", other).setAttribute("aria-expanded", "false");
      }
    });
    if (isOpen) {
      item.classList.remove("open");
      a.style.maxHeight = null;
      q.setAttribute("aria-expanded", "false");
    } else {
      item.classList.add("open");
      a.style.maxHeight = a.scrollHeight + "px";
      q.setAttribute("aria-expanded", "true");
    }
  });
});

/* ---------- Reservation form ---------- */
const form = $("#reservationForm");
if (form) {
  const checkIn = $("#checkIn");
  const checkOut = $("#checkOut");
  const guests = $("#guests");
  const summary = $("#resSummary");
  const status = $("#formStatus");

  // Prevent past dates.
  const today = new Date().toISOString().split("T")[0];
  if (checkIn) checkIn.min = today;
  if (checkOut) checkOut.min = today;

  const fmt = (iso) => {
    const locale = typeof t === "function" ? t("_locale") : "en-GB";
    return new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });
  };
  const nights = () => {
    if (!checkIn.value || !checkOut.value) return 0;
    const ms = new Date(checkOut.value) - new Date(checkIn.value);
    return Math.max(0, Math.round(ms / 86400000));
  };
  const renderSummary = () => {
    const n = nights();
    if (n > 0) {
      summary.hidden = false;
      const nLabel = n > 1 ? t("msg_nights") : t("msg_night");
      const gLabel = guests.value > 1 ? t("msg_guests") : t("msg_guest");
      summary.innerHTML = `<span>${n} ${nLabel} · ${guests.value} ${gLabel}</span><strong>€${(n * NIGHTLY_RATE).toLocaleString()}</strong>`;
    } else {
      summary.hidden = true;
    }
  };
  [checkIn, checkOut, guests].forEach((el) => el && el.addEventListener("input", renderSummary));
  document.addEventListener("languagechange:vb", renderSummary);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    status.className = "form-status";
    status.hidden = true;

    const n = nights();
    if (n <= 0) {
      status.className = "form-status err";
      status.textContent = t("msg_bad_dates");
      status.hidden = false;
      return;
    }

    const data = {
      name: $("#name").value.trim(),
      email: $("#email").value.trim(),
      phone: $("#phone").value.trim(),
      checkIn: checkIn.value,
      checkOut: checkOut.value,
      nights: n,
      guests: guests.value,
      room: $("#room").value,
      message: $("#message").value.trim(),
      totalEstimate: n * NIGHTLY_RATE,
      submittedAt: new Date().toISOString(),
    };

    if (!data.name || !data.email) {
      status.className = "form-status err";
      status.textContent = t("msg_missing");
      status.hidden = false;
      return;
    }

    // Demo mode: no real endpoint configured yet.
    const isPlaceholder = RESERVATION_CONFIG.endpoint.includes("REPLACE_WITH_YOUR_FORM_ID");
    if (isPlaceholder) {
      // Save locally so you can see it works; show confirmation.
      try {
        const store = JSON.parse(localStorage.getItem("vila_brezovica_reservations") || "[]");
        store.push(data);
        localStorage.setItem("vila_brezovica_reservations", JSON.stringify(store));
      } catch (_) {}
      const range = `${fmt(data.checkIn)} → ${fmt(data.checkOut)}`;
      status.className = "form-status ok";
      status.innerHTML = t("msg_demo")(data.name.split(" ")[0], range);
      status.hidden = false;
      form.reset();
      summary.hidden = true;
      return;
    }

    // Real submission.
    try {
      const res = await fetch(RESERVATION_CONFIG.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Network response was not ok");
      const range = `${fmt(data.checkIn)} → ${fmt(data.checkOut)}`;
      status.className = "form-status ok";
      status.innerHTML = t("msg_ok")(data.name.split(" ")[0], range);
      status.hidden = false;
      form.reset();
      summary.hidden = true;
    } catch (err) {
      status.className = "form-status err";
      status.textContent = t("msg_err");
      status.hidden = false;
    }
  });
}

/* ---------- Footer year ---------- */
const yearEl = $("#year");
if (yearEl) yearEl.textContent = new Date().getFullYear();

/* ---------- Scroll parallax on photos (data-parallax) ---------- */
// Each photo drifts gently against the scroll. The photo is scaled up in
// CSS, so its edges never show, and the drift is capped to stay inside.
const reduceMotionPref = window.matchMedia("(prefers-reduced-motion: reduce)");
const parallaxEls = reduceMotionPref.matches ? [] : $$("[data-parallax]");
let parallaxTick = false;
// Positions are measured on resize, not on every frame. A frame then only
// reads scrollY, so nothing forces a layout pass while the page scrolls.
let parallaxCache = [];
const measureParallax = () => {
  parallaxCache = parallaxEls.map((el) => ({
    el,
    top: window.VBMotion ? VBMotion.docTop(el) : el.getBoundingClientRect().top + window.scrollY,
    h: el.offsetHeight,
    speed: parseFloat(el.dataset.parallax) || 0.06,
  }));
};
const updateParallax = () => {
  parallaxTick = false;
  const vh = window.innerHeight;
  const sy = window.scrollY;
  for (const c of parallaxCache) {
    const top = c.top - sy; // viewport position, no layout read
    if (top + c.h < -120 || top > vh + 120) continue; // off screen: skip
    const offset = top + c.h / 2 - vh / 2;
    const max = c.h * 0.05;
    const y = Math.max(-max, Math.min(max, -offset * c.speed));
    c.el.style.translate = `0 ${y.toFixed(1)}px`;
  }
};
if (parallaxEls.length) {
  window.addEventListener(
    "scroll",
    () => {
      if (!parallaxTick) {
        parallaxTick = true;
        requestAnimationFrame(updateParallax);
      }
    },
    { passive: true }
  );
  const remeasure = () => {
    measureParallax();
    if (!parallaxTick) {
      parallaxTick = true;
      requestAnimationFrame(updateParallax);
    }
  };
  window.addEventListener("resize", remeasure);
  window.addEventListener("load", remeasure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);
  measureParallax();
  updateParallax();
}

/* ---------- Count-up numbers in the stats bar ---------- */
// Each number counts up once when it scrolls into view. Numbers are read
// from the first text node, so "220 m²" still works.
if (!reduceMotionPref.matches && "IntersectionObserver" in window) {
  const countIO = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        countIO.unobserve(entry.target);
        const node = entry.target.firstChild;
        if (!node || node.nodeType !== Node.TEXT_NODE) return;
        const target = parseInt(node.textContent, 10);
        if (Number.isNaN(target)) return;
        const start = performance.now();
        const duration = 1400;
        const step = (now) => {
          const p = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - p, 3);
          node.textContent = String(Math.round(target * eased));
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    },
    { threshold: 0.6 }
  );
  $$(".stat__num").forEach((el) => countIO.observe(el));
}
