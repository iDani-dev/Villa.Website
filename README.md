# Vila Brezovica — Reservation Website

A small, fast, hand-built website for taking reservations at a mountain villa in
Brezovica (Šar Mountains). It is a **static site** (plain HTML, CSS, and
JavaScript) — no frameworks, no build step. That makes it cheap to host, easy
to deploy on Vercel, and simple to push to GitHub.

This README explains, in plain language, everything you need to:

1. Run the site on your own computer.
2. Change the text, photos, and colors.
3. Make the reservation form actually send bookings somewhere.
4. Put the site online with Vercel (for free).
5. Upload the code to GitHub.
6. Hand the whole thing over to the person you are selling it to.

---

## 1. What is in the folder

```
vila-brezovica/
├─ index.html            # the main page (home + all sections + FAQ)
├─ terms.html            # separate Terms & Conditions page
├─ css/
│  └─ styles.css         # all the styling, animations, colors
├─ js/
│  └─ main.js            # scroll animations, menu, FAQ, reservation form
├─ images/               # placeholder photos + wood/brick textures + favicon
├─ api/
│  └─ reservations.js    # the backend that receives reservation requests
├─ package.json          # small helper so "npm start" runs a local server
└─ README.md             # this file
```

The photos are **placeholders** (simple SVG artwork with a label). You swap them
for real photos by replacing the files in `images/` (keep the same file names),
or by editing the `src="..."` paths in `index.html`.

---

## 2. Running it on your computer

You have two options.

### Option A — just open the file (quickest)
Double-click `index.html`. It opens in your browser. Everything works except
the reservation form's internet sending (browsers block some requests from
`file://` pages). Fine for looking at the design.

### Option B — run a tiny local server (recommended)
Open a terminal **in this folder** and run:

```bash
python3 -m http.server 3000
```

Then visit **http://localhost:3000** in your browser. (If you have Node, you can
also run `npx serve` instead.) A local server makes the reservation form and
all features behave exactly like they will online.

To stop the server, press `Ctrl + C` in the terminal.

---

## 3. Customizing the site

### Text and sections
All the words live in `index.html` and `terms.html`. Open the file in any text
editor (even Notepad) and change the text between the tags. The headings,
prices, FAQ questions, and contact details are all plain text.

### Photos
Replace the SVG files in `images/` with your own photos. Use `.jpg` or `.png`
and keep the same file name (e.g. `hero.svg` → save your photo as `hero.jpg`,
then change `src="images/hero.svg"` to `src="images/hero.jpg"` in `index.html`).
Wide photos (landscape) work best for the hero and gallery.

### Colors (wood & brick palette)
Open `css/styles.css` and look at the very top — the `:root { ... }` block.
Those are all the colors in one place. For example:

```css
--brick:   #A6442C;   /* terracotta / brick accent */
--walnut:  #6F4429;   /* wood brown */
--bark:    #2E2620;   /* dark wood (footer, reserve section) */
--bone:    #ECE3D4;   /* warm cream background */
```

Change a value there and the whole site updates. You can also swap the
`images/wood.svg` and `images/brick.svg` textures for different ones.

### Prices and nightly rate
In `js/main.js`, near the top, there is:

```js
const NIGHTLY_RATE = 180; // euros per night
```

Change that number; the reservation form calculates the estimate automatically.

---

## 4. Making the reservation form actually work

Right now the form shows a friendly confirmation on screen. To receive the
booking requests by email (or store them), choose **one** of these:

### A) Formspree (easiest, no code) — recommended
1. Go to https://formspree.io and make a free account.
2. Create a form; it gives you a URL like `https://formspree.io/f/abcdwxyz`.
3. Open `js/main.js`, find `RESERVATION_CONFIG`, and set:
   ```js
   endpoint: "https://formspree.io/f/abcdwxyz",
   ```
4. Save. Every reservation now arrives in your email.

### B) Use the included Vercel function + email
If you deploy on Vercel (see below), the file `api/reservations.js` already
exists. In your Vercel project settings, add an environment variable:

```
FORMSPREE_ENDPOINT = https://formspree.io/f/abcdwxyz
```

Then set `endpoint: "/api/reservations"` in `js/main.js`. The function will
validate and forward each booking to your email. This keeps your Formspree
address hidden from visitors.

### C) Store in a database (most advanced)
Replace the forwarding block in `api/reservations.js` with a call to a database
such as Supabase or PlanetScale. Only needed if you want a full booking
dashboard with availability checking.

> Note: "reservations for each date" — the form already collects check-in and
> check-out dates per request. True *availability locking* (stopping two people
> booking the same night) needs option C (a database). The form as shipped
> collects requests; you confirm availability by reply email.

---

## 5. Putting it online with Vercel (free)

Vercel is a hosting service that serves static sites from a global CDN for free.

### Method 1 — Deploy from GitHub (best, recommended)
Do section 6 first (upload to GitHub), then:

1. Sign up at https://vercel.com (you can use your GitHub account).
2. Click **Add New → Project**.
3. Connect GitHub and pick this repository.
4. Vercel auto-detects a static site. Framework Preset: **Other** (or it may
   say "No framework"). Build Command: leave blank. Output Directory: `.` (root).
5. Click **Deploy**. In about a minute you get a URL like
   `vila-brezovica.vercel.app`.

Every time you push changes to GitHub, Vercel republishes automatically.

### Method 2 — Drag-and-drop (no GitHub needed)
1. Go to https://vercel.com/new.
2. Drag the whole `vila-brezovica` folder onto the page.
3. Click **Deploy**. Done — you get a live URL immediately.

### Adding a custom domain (optional)
In the Vercel project, go to **Settings → Domains**, type your domain
(e.g. `vilabrezovica.rs`), and follow the steps to point your domain's DNS at
Vercel. A domain costs roughly €10–15/year from any registrar.

---

## 6. Uploading to GitHub

GitHub stores your code online and connects to Vercel. You only do this setup
once.

### First-time setup
1. Make an account at https://github.com.
2. Click **New** to create a repository named `vila-brezovica` (leave it empty,
   no README).
3. On your computer, open a terminal **in this folder** and run:

```bash
git init
git add .
git commit -m "Initial Vila Brezovica website"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/vila-brezovica.git
git push -u origin main
```

> If Git asks for a password, use a **GitHub Personal Access Token** (Settings →
> Developer settings → Tokens) instead of your account password. Or install the
> GitHub CLI (`gh auth login`) which is simpler.

### Updating the site later
Edit your files, then:

```bash
git add .
git commit -m "Updated photos and prices"
git push
```

If you deployed from GitHub, Vercel republishes within a minute.

---

## 7. Keeping it up and running

- **Cost:** Vercel's free "Hobby" plan is enough for a site like this and has no
  monthly fee. You only pay if you buy a custom domain (~€10–15/year).
- **Uptime:** Static sites on Vercel stay online as long as your account is
  active. There is no server for you to keep alive.
- **Updates:** Edit files → commit → push → Vercel redeploys. No maintenance.
- **Backups:** GitHub *is* your backup. The code is safe there.
- **Emails:** If you used Formspree's free tier, check their limits; paid plans
  remove them. The Vercel function itself has generous free limits.

---

## 8. Handing it over to the buyer

When you sell the site, you are handing over three things: the **code**, the
**live website**, and the **booking inbox**. Do this:

1. **Code:** On GitHub, go to the repository → **Settings → Manage access** and
   add the buyer as a collaborator, *or* transfer ownership
   (**Settings → Transfer**). Give them the repository link.
2. **Live site:** On Vercel, open the project → **Settings → Transfer** to move
   it to the buyer's Vercel account, *or* invite them to your Vercel team.
3. **Bookings:** Change the Formspree destination (or `FORMSPREE_ENDPOINT` env
   var) to the buyer's email so reservations go to them, not you.
4. **Domain (if any):** Either transfer the domain registrar account or update
   its DNS to the buyer's Vercel project.
5. **Credentials:** Share the GitHub, Vercel, Formspree, and domain logins (or
   transfer ownership). Write it down in a secure message.
6. Send them this README — it tells them how to run, update, and re-deploy.

A clean handoff = give them the GitHub repo, the Vercel URL, the booking email,
and this README. That is everything they need.

---

## 9. Good to know

- **No "AI slop" look:** the design uses a warm earthy palette (cream, walnut,
  terracotta/brick, moss) with real wood and brick textures and editorial
  typography — not the usual blue/purple gradients.
- **Animations:** scroll-reveal, parallax hero, a brick marquee, sticky header,
  and a scroll-progress bar. They respect `prefers-reduced-motion`.
- **Fonts:** loaded from Google Fonts (Fraunces + Manrope). They need internet
  to show; offline the site falls back to system serif/sans fonts gracefully.
- **Performance:** the whole site is a few hundred KB; it loads instantly.

---

## 10. Quick command reference

```bash
# Run locally
python3 -m http.server 3000

# Save changes to GitHub
git add .
git commit -m "Your message"
git push

# Deploy (after connecting GitHub to Vercel, just push — it auto-deploys)
```

---

Built as a static site so it is easy to own, easy to hand over, and free to
keep online.

## Version 3 features (intro, showcase, reviews, availability)

- **Intro** (`js/intro.js`): a white screen with falling snow. Scrolling melts and blows the snow away while the villa rises out of it. Skip button included. Turned off automatically for visitors who prefer reduced motion.
- **Showcase** (`js/showcase.js`): after the hero, the page falls back into drawn mountains; four villa photos open one by one, with caption words appearing as you scroll.
- **Reviews** (`js/reviews.js`): floating review bubbles plus a form. The four bubbles in `index.html` are **sample reviews** — replace them with real guest reviews before launch. Reviews typed by visitors are stored only in that visitor's browser (demo mode). Real shared reviews need a database and an approval step.
- **Availability** (`js/availability.js`): calendar where guests pick check-in and check-out days. The booked nights are **sample data** in the `BOOKED` list at the top of the file — replace them with your real bookings. The chosen dates are sent to the reservation form.
- **Fonts**: headings use Cormorant Garamond, hosted in `fonts/` (no Google requests).
- **Styles**: `css/features.css` holds everything for these sections.
