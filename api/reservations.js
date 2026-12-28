// Vercel Serverless Function — receives villa reservation requests.
//
// This is the backend the reservation form on index.html talks to.
// It works two ways:
//   1. DEMO MODE (default): it validates the request and returns success.
//      Nothing is stored or emailed — good for testing the site.
//   2. EMAIL MODE: set the FORMSPREE_ENDPOINT environment variable in your
//      Vercel project and every reservation is forwarded to your inbox.
//
// To persist bookings in a real database instead, replace the forwarding
// block below with a call to Supabase / PlanetScale / etc.

module.exports = async (req, res) => {
  // Allow the browser form to call this function (CORS).
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();

  if (req.method === "GET") {
    return res
      .status(200)
      .json({ ok: true, message: "Vila Brezovica reservation endpoint ready." });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  let data = {};
  try {
    data =
      typeof req.body === "string"
        ? JSON.parse(req.body)
        : req.body || {};
  } catch (e) {
    return res.status(400).json({ ok: false, error: "Invalid JSON" });
  }

  // Basic validation.
  const required = ["name", "email", "checkIn", "checkOut"];
  const missing = required.filter((k) => !data[k]);
  if (missing.length) {
    return res
      .status(400)
      .json({ ok: false, error: "Missing fields: " + missing.join(", ") });
  }

  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email);
  if (!emailOk) {
    return res.status(400).json({ ok: false, error: "Invalid email address" });
  }

  const endpoint = process.env.FORMSPREE_ENDPOINT;
  if (endpoint) {
    try {
      const r = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          ...data,
          _subject: "New Vila Brezovica reservation request",
        }),
      });
      if (!r.ok) throw new Error("Forward failed");
    } catch (e) {
      return res
        .status(502)
        .json({ ok: false, error: "Could not deliver reservation" });
    }
  }

  return res.status(200).json({
    ok: true,
    message: "Reservation received. We will confirm by email shortly.",
  });
};
