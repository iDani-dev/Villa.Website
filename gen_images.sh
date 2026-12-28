#!/usr/bin/env bash
# Generates self-contained SVG placeholder images, textures, and a favicon.
# These are intentionally "placeholder" artwork so you can swap in real photos later.
set -euo pipefail
mkdir -p images

make_img () {
  f="$1"; w="$2"; h="$3"; t="$4"; s="$5"; c1="$6"; c2="$7"
  cat > "images/$f" <<SVG
<svg xmlns="http://www.w3.org/2000/svg" width="$w" height="$h" viewBox="0 0 1000 625" preserveAspectRatio="xMidYMid slice" role="img" aria-label="$t">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0.35" y2="1">
      <stop offset="0" stop-color="$c2"/>
      <stop offset="1" stop-color="$c1"/>
    </linearGradient>
  </defs>
  <rect width="1000" height="625" fill="url(#bg)"/>
  <circle cx="772" cy="148" r="82" fill="#F6F0E4" opacity="0.10"/>
  <path d="M0 387 L200 312 L400 375 L650 281 L850 362 L1000 312 L1000 625 L0 625 Z" fill="$c1" opacity="0.38"/>
  <path d="M0 452 L300 387 L550 450 L800 375 L1000 438 L1000 625 L0 625 Z" fill="$c2" opacity="0.30"/>
  <rect x="18" y="18" width="964" height="589" fill="none" stroke="#F6F0E4" stroke-opacity="0.45" stroke-width="2"/>
  <text x="500" y="300" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="52" fill="#F6F0E4" letter-spacing="2">$t</text>
  <text x="500" y="344" text-anchor="middle" font-family="Georgia, serif" font-size="22" fill="#F6F0E4" fill-opacity="0.8" letter-spacing="5">$s</text>
  <text x="500" y="582" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="15" fill="#F6F0E4" fill-opacity="0.6" letter-spacing="3">PLACEHOLDER — REPLACE WITH PHOTO</text>
</svg>
SVG
}

make_img hero.svg     2000 1250 "Vila Brezovica"   "Šar Mountains · Brezovica"  "#2E2620" "#6F4429"
make_img villa.svg    1600 1000 "The Villa"        "Mountain Retreat"          "#5C6B4A" "#8A9A7B"
make_img living.svg   1600 1000 "Living Room"      "Warm · Wood · Light"       "#7A4F33" "#B98A5E"
make_img bedroom.svg  1600 1000 "Bedroom Suite"    "Rest · Quiet · Calm"       "#6F4429" "#A86F47"
make_img kitchen.svg  1600 1000 "Kitchen"          "Gather · Cook · Share"     "#8B5E3C" "#C19A6B"
make_img terrace.svg  1600 1000 "Terrace"          "Views · Air · Stillness"   "#A6442C" "#D08A5E"
make_img bath.svg     1600 1000 "Bath"             "Stone · Steam · Warmth"    "#4A5340" "#7E8A6B"

# Brick texture (seamless running-bond tile)
cat > images/brick.svg <<'SVG'
<svg xmlns="http://www.w3.org/2000/svg" width="120" height="60" viewBox="0 0 120 60">
  <rect width="120" height="60" fill="#d8c7a8"/>
  <g fill="#a6442c">
    <rect x="2" y="2" width="56" height="26" rx="2"/>
    <rect x="62" y="2" width="56" height="26" rx="2"/>
    <rect x="-28" y="32" width="56" height="26" rx="2"/>
    <rect x="32" y="32" width="56" height="26" rx="2"/>
    <rect x="92" y="32" width="56" height="26" rx="2"/>
  </g>
  <g fill="#8f3a24" opacity="0.25">
    <rect x="2" y="24" width="56" height="4"/>
    <rect x="62" y="24" width="56" height="4"/>
    <rect x="-28" y="54" width="56" height="4"/>
    <rect x="32" y="54" width="56" height="4"/>
    <rect x="92" y="54" width="56" height="4"/>
  </g>
</svg>
SVG

# Wood grain texture (seamless tile)
cat > images/wood.svg <<'SVG'
<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
  <defs>
    <linearGradient id="w" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#7a4f33"/>
      <stop offset="0.5" stop-color="#8a5a3a"/>
      <stop offset="1" stop-color="#6f4429"/>
    </linearGradient>
  </defs>
  <rect width="200" height="200" fill="url(#w)"/>
  <g stroke="#5a3823" stroke-opacity="0.25" fill="none" stroke-width="2">
    <path d="M0 20 Q100 10 200 22"/>
    <path d="M0 55 Q100 48 200 60"/>
    <path d="M0 95 Q100 105 200 92"/>
    <path d="M0 135 Q100 128 200 140"/>
    <path d="M0 175 Q100 182 200 170"/>
  </g>
  <g stroke="#a06b44" stroke-opacity="0.22" fill="none" stroke-width="1.5">
    <path d="M0 38 Q100 30 200 40"/>
    <path d="M0 75 Q100 82 200 72"/>
    <path d="M0 115 Q100 108 200 118"/>
    <path d="M0 155 Q100 162 200 150"/>
  </g>
  <ellipse cx="150" cy="100" rx="10" ry="5" fill="#5a3823" fill-opacity="0.18"/>
</svg>
SVG

# Favicon / brand mark
cat > images/favicon.svg <<'SVG'
<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#2E2620"/>
  <path d="M14 41 L32 18 L50 41 Z" fill="#A6442C"/>
  <rect x="26" y="41" width="12" height="11" fill="#C19A6B"/>
  <path d="M14 41 L32 18 L50 41 Z" fill="none" stroke="#F6F0E4" stroke-opacity="0.5" stroke-width="1.5"/>
</svg>
SVG

echo "Generated:"
ls -1 images
