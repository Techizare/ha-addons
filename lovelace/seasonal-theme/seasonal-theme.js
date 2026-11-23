/* seasonal-theme  (v4, 24 November 2026)
 *
 * v4: Crate Day, for New Zealand's first Saturday of December. Brown 745 ml
 * bottles and crown caps on the wallpaper, CRATE DAY bunting under the
 * header, rising fizz with the odd tumbling bottle cap, and a banner with a
 * crate of twelve, jandals and pohutukawa. On the day the banner keeps a
 * gentle pace (bottle N of 12, have a water too). No brands anywhere.
 *
 * v3: Speakeasy, a prohibition-era bar theme: black lacquer and brass, Art
 * Deco fan wallpaper, Edison bulbs under the header, rising bubbles and
 * smoke. It is never picked by the calendar. Entering and leaving it goes
 * through the PIN door in speakeasy.js (window.__speakeasy); without that
 * module the tile behaves like any other theme.
 *
 * House-wide seasonal themes: Christmas, Halloween, Easter and Birthday,
 * driven by one helper, input_select.seasonal_theme. Every browser and phone
 * follows that helper, so flipping it on the wall panel changes the house.
 * "Normal" removes everything this module adds and the stock look comes back
 * exactly: nothing here is written into the dashboard config.
 *
 * What a theme changes, on every dashboard:
 *  - HA's colour variables (primary/accent, page and card surfaces, card
 *    border and glow, header, sidebar, section headings), injected as one
 *    <style> in <head> with !important so it beats the default theme's own
 *    inline variables, in light and dark mode alike. Text colours and the
 *    status colours (error/warning/success) are deliberately untouched, so
 *    alarms, tank levels and every data colour keep their meaning.
 *  - A patterned wallpaper behind every view (--lovelace-background).
 *  - A decoration strip hanging from the dashboard header: fairy lights,
 *    jack-o'-lantern bunting, pastel bunting, HAPPY BIRTHDAY flags.
 *  - Gentle ambient animation (snow; bats, a spider and fireflies; drifting
 *    eggs; confetti and balloons) on a canvas that never takes a tap.
 *    Off with input_boolean.seasonal_theme_effects, off when the device asks
 *    for reduced motion, paused while the tab is hidden, capped at ~30 fps.
 *
 * Also defines two cards:
 *  - custom:seasonal-theme-card   the theme buttons (Misc page)
 *  - custom:seasonal-banner-card  greeting and countdown (Overview)
 *
 * Removing this resource reverts everything on the next page load.
 */
const STV = "v4";
const SELECT = "input_select.seasonal_theme";
const EFFECTS = "input_boolean.seasonal_theme_effects";
const BDAY_NAME = "input_text.seasonal_birthday_name";
const AUTO = "input_boolean.seasonal_theme_auto";
const SE_SESSION = "input_text.speakeasy_session";
const SE_LAST = "input_datetime.speakeasy_last_orders";
const ORDER = ["Normal", "Christmas", "Halloween", "Easter", "Birthday", "Crate Day", "Speakeasy"];
const FONTS_URL = "https://fonts.googleapis.com/css2?family=Alfa+Slab+One&family=Creepster&family=Fredoka:wght@500;700&family=Limelight&family=Mountains+of+Christmas:wght@700&family=Pacifico&display=swap";

// ---------------------------------------------------------------- helpers
const enc = (svg) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
const rgbOf = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
};
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
const reducedMotion = () =>
  !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// Six-armed snowflake, centred on x,y.
function flakePath(x, y, r) {
  let d = "";
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    const ex = x + r * Math.cos(a), ey = y + r * Math.sin(a);
    d += `M${x.toFixed(1)},${y.toFixed(1)}L${ex.toFixed(1)},${ey.toFixed(1)}`;
    const bx = x + r * 0.55 * Math.cos(a), by = y + r * 0.55 * Math.sin(a);
    for (const s of [-1, 1]) {
      const b = a + s * 0.7;
      d += `M${bx.toFixed(1)},${by.toFixed(1)}L${(bx + r * 0.32 * Math.cos(b)).toFixed(1)},${(by + r * 0.32 * Math.sin(b)).toFixed(1)}`;
    }
  }
  return d;
}
// Bat silhouette, 40 wide, centred on 20,0 before the transform.
const BAT = "M0,0C4,-6 10,-8 14,-4C15,-8 18,-9 19,-6L20,-8L21,-6C22,-9 25,-8 26,-4C30,-8 36,-6 40,0C36,-2 33,0 31,4C28,1 25,2 23,5L20,2L17,5C15,2 12,1 9,4C7,0 4,-2 0,0Z";
const EGG = "M0,-13C8,-13 11,2 11,5C11,11 6,14 0,14C-6,14 -11,11 -11,5C-11,2 -8,-13 0,-13Z";
// A 745 ml "longneck": base at 0,0, lip at y=-60, 14 wide.
const BOTTLE = "M-7,-2Q-7,0 -5,0L5,0Q7,0 7,-2L7,-30C7,-36 3,-38 3,-44L3,-55.5L3.8,-56.5L3.8,-60L-3.8,-60L-3.8,-56.5L-3,-55.5L-3,-44C-3,-38 -7,-36 -7,-30Z";
// Crown cap: a disc with 21 crimped teeth, radius r, centred on 0,0.
function capPath(r) {
  let d = "";
  for (let i = 0; i < 42; i++) {
    const a = (i * Math.PI) / 21, rr = i % 2 ? r * 0.86 : r;
    d += `${i ? "L" : "M"}${(rr * Math.cos(a)).toFixed(2)},${(rr * Math.sin(a)).toFixed(2)}`;
  }
  return d + "Z";
}
const sparkle = (x, y, r) =>
  `M${x},${y - r}Q${x},${y} ${x + r},${y}Q${x},${y} ${x},${y + r}Q${x},${y} ${x - r},${y}Q${x},${y} ${x},${y - r}Z`;

// ---------------------------------------------------------------- wallpapers
function wallChristmas(dark) {
  const r = rng(25), c = dark ? "#ffffff" : "#1f5130";
  let flakes = "", dots = "";
  for (let i = 0; i < 9; i++) flakes += flakePath(16 + r() * 248, 16 + r() * 248, 5 + r() * 7);
  for (let i = 0; i < 18; i++) dots += `<circle cx="${(r() * 280).toFixed(0)}" cy="${(r() * 280).toFixed(0)}" r="${(1 + r() * 1.6).toFixed(1)}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="280" height="280"><g fill="none" stroke="${c}" stroke-width="1.3" stroke-linecap="round" opacity="${dark ? 0.09 : 0.08}"><path d="${flakes}"/></g><g fill="${c}" opacity="${dark ? 0.1 : 0.06}">${dots}</g></svg>`;
  const glow = dark
    ? "radial-gradient(110% 60% at 50% -8%, rgba(242,193,78,.12), transparent 62%), radial-gradient(80% 50% at 100% 100%, rgba(239,83,80,.08), transparent 60%)"
    : "radial-gradient(110% 60% at 50% -8%, rgba(198,40,40,.08), transparent 62%), radial-gradient(80% 50% at 0% 100%, rgba(46,125,50,.07), transparent 60%)";
  return `${enc(svg)} 0 0 / 280px 280px repeat, ${glow}, linear-gradient(180deg, ${dark ? "#0f1c15, #0a130e" : "#fcf8f1, #f3ede3"})`;
}
function wallHalloween(dark) {
  const r = rng(31), c = dark ? "#ff9100" : "#4a148c";
  let bats = "", stars = "";
  for (let i = 0; i < 4; i++) {
    const s = 0.45 + r() * 0.4;
    bats += `<path transform="translate(${(r() * 260).toFixed(0)},${(r() * 260).toFixed(0)}) rotate(${(r() * 30 - 15).toFixed(0)}) scale(${s.toFixed(2)})" d="${BAT}"/>`;
  }
  for (let i = 0; i < 10; i++) stars += `<path d="${sparkle(+(r() * 290).toFixed(0), +(r() * 290).toFixed(0), +(2 + r() * 3).toFixed(1))}"/>`;
  const moon = `<path d="M232,52a20,20 0 1 0 14,34a16,16 0 1 1 -14,-34z"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><g fill="${c}" opacity="${dark ? 0.11 : 0.07}">${bats}${moon}</g><g fill="${dark ? "#b388ff" : "#e65100"}" opacity="${dark ? 0.14 : 0.08}">${stars}</g></svg>`;
  const web = `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220"><g fill="none" stroke="${dark ? "#d7c4f0" : "#4a148c"}" stroke-width="1" opacity="${dark ? 0.14 : 0.1}">${[0, 15, 30, 45, 60, 75, 90].map((a) => `<path d="M0,0L${(220 * Math.cos((a * Math.PI) / 180)).toFixed(0)},${(220 * Math.sin((a * Math.PI) / 180)).toFixed(0)}"/>`).join("")}${[40, 75, 112, 152, 196].map((rad) => { let d = ""; for (let a = 0; a < 90; a += 15) { const a1 = (a * Math.PI) / 180, a2 = ((a + 15) * Math.PI) / 180, am = (a1 + a2) / 2, k = rad * 0.86; d += `M${(rad * Math.cos(a1)).toFixed(1)},${(rad * Math.sin(a1)).toFixed(1)}Q${(k * Math.cos(am)).toFixed(1)},${(k * Math.sin(am)).toFixed(1)} ${(rad * Math.cos(a2)).toFixed(1)},${(rad * Math.sin(a2)).toFixed(1)}`; } return `<path d="${d}"/>`; }).join("")}</g></svg>`;
  const glow = dark
    ? "radial-gradient(90% 55% at 50% 110%, rgba(255,111,0,.16), transparent 65%), radial-gradient(70% 50% at 100% 0%, rgba(124,77,255,.12), transparent 60%)"
    : "radial-gradient(90% 55% at 50% 110%, rgba(255,145,0,.12), transparent 65%), radial-gradient(70% 50% at 100% 0%, rgba(106,27,154,.07), transparent 60%)";
  return `${enc(web)} 0 0 / 220px 220px no-repeat, ${enc(svg)} 0 0 / 300px 300px repeat, ${glow}, linear-gradient(180deg, ${dark ? "#120c18, #0b0710" : "#f7f1e9, #efe5d8"})`;
}
const PASTELS = ["#f8bbd0", "#b3e5fc", "#c8e6c9", "#fff59d", "#d1c4e9", "#ffccbc"];
function wallEaster(dark) {
  const r = rng(47);
  let eggs = "", dots = "";
  for (let i = 0; i < 7; i++) {
    const col = PASTELS[i % PASTELS.length];
    eggs += `<path transform="translate(${(r() * 250).toFixed(0)},${(r() * 250).toFixed(0)}) rotate(${(r() * 50 - 25).toFixed(0)}) scale(${(0.6 + r() * 0.45).toFixed(2)})" d="${EGG}" fill="${col}"/>`;
  }
  for (let i = 0; i < 22; i++) dots += `<circle cx="${(r() * 260).toFixed(0)}" cy="${(r() * 260).toFixed(0)}" r="${(1.2 + r() * 2).toFixed(1)}" fill="${PASTELS[i % PASTELS.length]}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="260"><g opacity="${dark ? 0.3 : 0.32}">${eggs}</g><g opacity="${dark ? 0.32 : 0.4}">${dots}</g></svg>`;
  const glow = dark
    ? "radial-gradient(90% 60% at 0% 0%, rgba(179,157,219,.12), transparent 60%), radial-gradient(80% 50% at 100% 100%, rgba(128,203,196,.09), transparent 60%)"
    : "radial-gradient(90% 60% at 0% 0%, rgba(209,196,233,.45), transparent 60%), radial-gradient(80% 50% at 100% 100%, rgba(178,235,242,.4), transparent 60%)";
  return `${enc(svg)} 0 0 / 260px 260px repeat, ${glow}, linear-gradient(180deg, ${dark ? "#16121c, #110e16" : "#fcfaff, #f5f0fb"})`;
}
const PARTY = ["#e53935", "#fb8c00", "#fdd835", "#43a047", "#1e88e5", "#8e24aa", "#ec407a", "#00acc1"];
function wallBirthday(dark) {
  const r = rng(53);
  let bits = "";
  for (let i = 0; i < 34; i++) {
    const x = (r() * 260).toFixed(0), y = (r() * 260).toFixed(0), col = PARTY[i % PARTY.length], k = r();
    if (k < 0.45) bits += `<rect x="${x}" y="${y}" width="7" height="3.2" rx="1" fill="${col}" transform="rotate(${(r() * 180).toFixed(0)} ${x} ${y})"/>`;
    else if (k < 0.75) bits += `<circle cx="${x}" cy="${y}" r="2.2" fill="${col}"/>`;
    else bits += `<path d="M${x},${y}q3,-4 6,0t6,0" fill="none" stroke="${col}" stroke-width="1.6" stroke-linecap="round"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="260"><g opacity="${dark ? 0.17 : 0.22}">${bits}</g></svg>`;
  const glow = dark
    ? "radial-gradient(90% 60% at 50% -10%, rgba(255,92,147,.13), transparent 62%), radial-gradient(70% 50% at 0% 100%, rgba(38,198,218,.09), transparent 60%)"
    : "radial-gradient(90% 60% at 50% -10%, rgba(236,64,122,.10), transparent 62%), radial-gradient(70% 50% at 100% 100%, rgba(0,172,193,.08), transparent 60%)";
  return `${enc(svg)} 0 0 / 260px 260px repeat, ${glow}, linear-gradient(180deg, ${dark ? "#170f1a, #110b14" : "#fff9fb, #fbeff4"})`;
}

// Crate Day: longnecks leaning at easy angles, crown caps, a little fizz.
function wallCrate(dark) {
  const r = rng(745), glass = dark ? "#e0a54a" : "#5a3410", capC = dark ? "#ffd77a" : "#8d5a1c";
  let bottles = "", caps = "", fizz = "";
  for (let i = 0; i < 5; i++) {
    const x = (20 + r() * 220).toFixed(0), y = (70 + r() * 180).toFixed(0);
    bottles += `<path transform="translate(${x},${y}) rotate(${(r() * 70 - 35).toFixed(0)}) scale(${(0.55 + r() * 0.3).toFixed(2)})" d="${BOTTLE}"/>`;
  }
  for (let i = 0; i < 6; i++)
    caps += `<path transform="translate(${(r() * 250).toFixed(0)},${(r() * 250).toFixed(0)}) rotate(${(r() * 40).toFixed(0)})" d="${capPath(4.5 + r() * 2)}"/>`;
  for (let i = 0; i < 20; i++) fizz += `<circle cx="${(r() * 260).toFixed(0)}" cy="${(r() * 260).toFixed(0)}" r="${(1 + r() * 2).toFixed(1)}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="260"><g fill="${glass}" opacity="${dark ? 0.1 : 0.08}">${bottles}</g><g fill="none" stroke="${capC}" stroke-width="1.3" opacity="${dark ? 0.16 : 0.13}">${caps}</g><g fill="none" stroke="${dark ? "#ffe2a0" : "#b8862a"}" stroke-width=".9" opacity="${dark ? 0.16 : 0.14}">${fizz}</g></svg>`;
  const glow = dark
    ? "radial-gradient(100% 60% at 50% -8%, rgba(255,181,46,.15), transparent 62%), radial-gradient(70% 50% at 100% 100%, rgba(211,47,47,.08), transparent 60%)"
    : "radial-gradient(100% 60% at 50% -8%, rgba(255,193,7,.16), transparent 62%), radial-gradient(70% 50% at 0% 100%, rgba(179,38,30,.06), transparent 60%)";
  return `${enc(svg)} 0 0 / 260px 260px repeat, ${glow}, linear-gradient(180deg, ${dark ? "#140d06, #0d0804" : "#fdf7ea, #f5ead3"})`;
}

// Art Deco fans: rows of tangent half-discs, each with rings and rays.
function wallSpeakeasy(dark) {
  const c = dark ? "#d4af37" : "#6b5317";
  const fan = (x, y) => {
    let d = "";
    for (const r of [30, 22, 14]) d += `M${x - r},${y}A${r},${r} 0 0 1 ${x + r},${y}`;
    for (let k = 1; k < 6; k++) {
      const a = (Math.PI * k) / 6;
      d += `M${(x - 14 * Math.cos(a)).toFixed(1)},${(y - 14 * Math.sin(a)).toFixed(1)}L${(x - 30 * Math.cos(a)).toFixed(1)},${(y - 30 * Math.sin(a)).toFixed(1)}`;
    }
    return d + `M${x - 5},${y}A5,5 0 0 1 ${x + 5},${y}`;
  };
  const d = fan(30, 30) + fan(0, 60) + fan(60, 60);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60"><path d="${d}" fill="none" stroke="${c}" stroke-width=".8" opacity="${dark ? 0.13 : 0.11}"/></svg>`;
  const glow = dark
    ? "radial-gradient(80% 55% at 50% -6%, rgba(232,199,102,.16), transparent 62%), radial-gradient(70% 50% at 100% 100%, rgba(176,65,62,.10), transparent 60%)"
    : "radial-gradient(80% 55% at 50% -6%, rgba(212,175,55,.18), transparent 62%), radial-gradient(70% 50% at 0% 100%, rgba(123,30,34,.07), transparent 60%)";
  return `${enc(svg)} 0 0 / 60px 60px repeat, ${glow}, linear-gradient(180deg, ${dark ? "#0e0c09, #080706" : "#f6efdf, #ebe0c8"})`;
}

// ---------------------------------------------------------------- themes
const THEMES = {
  Normal: {
    icon: "mdi:palette-outline", blurb: "The everyday look",
    swatch: "linear-gradient(135deg,#e1f5fe 0%,#4fc3f7 55%,#0288d1 100%)",
  },
  Christmas: {
    icon: "mdi:pine-tree", blurb: "Fairy lights and snow", fx: "snow",
    font: "'Mountains of Christmas', Georgia, serif", weight: 700,
    swatch: "linear-gradient(135deg,#14361f 0%,#2e7d32 50%,#c62828 100%)",
    wall: wallChristmas,
    light: { primary: "#c62828", accent: "#2e7d32", bg: "#fbf7f0", bg2: "#f2ebdf", card: "#fffdf9", border: "#ead9b8", glow: "rgba(198,40,40,.30)", header: "#1f5130", headerText: "#fff6e0", select: "#f2c14e", sidebar: "#fbf5ea", heading: "#1f5130" },
    dark: { primary: "#ef5350", accent: "#66bb6a", bg: "#0d1712", bg2: "#14221a", card: "#16231c", border: "rgba(242,193,78,.24)", glow: "rgba(242,193,78,.22)", header: "#10281b", headerText: "#fbecc8", select: "#f2c14e", sidebar: "#0f1c15", heading: "#f2c14e" },
  },
  Halloween: {
    icon: "mdi:halloween", blurb: "Bats, cobwebs, pumpkins", fx: "spooky",
    font: "Creepster, 'Trebuchet MS', fantasy", weight: 400,
    swatch: "linear-gradient(135deg,#1a0f24 0%,#4a148c 50%,#ff8f00 100%)",
    wall: wallHalloween,
    light: { primary: "#e65100", accent: "#6a1b9a", bg: "#f6f0e8", bg2: "#ece3d6", card: "#fffcf7", border: "#e9cfb0", glow: "rgba(230,81,0,.30)", header: "#24142f", headerText: "#ffb74d", select: "#ff9800", sidebar: "#f3ece3", heading: "#6a1b9a" },
    dark: { primary: "#ff9100", accent: "#b388ff", bg: "#0e0a12", bg2: "#18111e", card: "#1a1320", border: "rgba(255,145,0,.26)", glow: "rgba(255,120,0,.30)", header: "#160d1d", headerText: "#ffab40", select: "#ff9100", sidebar: "#120c17", heading: "#ff9100" },
  },
  Easter: {
    icon: "mdi:egg-easter", blurb: "Pastels and painted eggs", fx: "eggs",
    font: "Pacifico, 'Brush Script MT', cursive", weight: 400,
    swatch: "linear-gradient(135deg,#d1c4e9 0%,#f8bbd0 50%,#b2ebf2 100%)",
    wall: wallEaster,
    light: { primary: "#7e57c2", accent: "#26a69a", bg: "#fbf8fe", bg2: "#f2edf8", card: "#ffffff", border: "#e6dcf5", glow: "rgba(126,87,194,.26)", header: "#3f2d63", headerText: "#f3ecff", select: "#ffd54f", sidebar: "#f8f4fd", heading: "#7e57c2" },
    dark: { primary: "#b39ddb", accent: "#80cbc4", bg: "#141119", bg2: "#1d1924", card: "#1e1a26", border: "rgba(179,157,219,.26)", glow: "rgba(179,157,219,.24)", header: "#241d31", headerText: "#e8dcff", select: "#ffe082", sidebar: "#17131d", heading: "#c5b3ea" },
  },
  Birthday: {
    icon: "mdi:cake-variant", blurb: "Bunting, confetti, balloons", fx: "party",
    font: "Fredoka, 'Arial Rounded MT Bold', system-ui, sans-serif", weight: 700,
    swatch: "linear-gradient(135deg,#ad1457 0%,#ec407a 45%,#ffb300 100%)",
    wall: wallBirthday,
    light: { primary: "#d81b60", accent: "#00acc1", bg: "#fff7fa", bg2: "#fbeaf1", card: "#ffffff", border: "#f6cfe0", glow: "rgba(216,27,96,.26)", header: "#4a1440", headerText: "#ffe3ef", select: "#ffd740", sidebar: "#fff3f8", heading: "#ad1457" },
    dark: { primary: "#ff5c93", accent: "#26c6da", bg: "#150e18", bg2: "#1f1523", card: "#201724", border: "rgba(255,92,147,.26)", glow: "rgba(255,92,147,.26)", header: "#2a1230", headerText: "#ffd1e2", select: "#ffd740", sidebar: "#170f1a", heading: "#ff8ab3" },
  },
  "Crate Day": {
    icon: "mdi:bottle-wine", blurb: "Twelve 745s, one glorious day", fx: "fizz",
    font: "'Alfa Slab One', Rockwell, 'Arial Black', serif", weight: 400,
    swatch: "linear-gradient(135deg,#2a1606 0%,#6b3d12 45%,#f2b233 100%)",
    wall: wallCrate,
    light: { primary: "#a8620f", accent: "#b3261e", bg: "#fcf6e8", bg2: "#f3e7cc", card: "#fffcf5", border: "#e6cf9e", glow: "rgba(168,98,15,.30)", header: "#2e1a08", headerText: "#ffd77a", select: "#f2b233", sidebar: "#faf2e0", heading: "#6b3d12" },
    dark: { primary: "#f2b233", accent: "#ff6f61", bg: "#110b05", bg2: "#1b130a", card: "#1c140b", border: "rgba(242,178,51,.28)", glow: "rgba(242,178,51,.26)", header: "#1a0f05", headerText: "#ffd77a", select: "#f2b233", sidebar: "#140d06", heading: "#f2b233" },
  },
  Speakeasy: {
    icon: "mdi:glass-cocktail", blurb: "Prohibition bar · PIN to enter", fx: "smoke",
    font: "Limelight, Didot, 'Bodoni MT', serif", weight: 400,
    swatch: "linear-gradient(135deg,#0b0a08 0%,#2a2010 45%,#d4af37 100%)",
    wall: wallSpeakeasy, gated: true,
    light: { primary: "#8a6d1e", accent: "#7b1e22", bg: "#f4ecdb", bg2: "#eadfc6", card: "#fffaf0", border: "#d8c08a", glow: "rgba(138,109,30,.30)", header: "#14110c", headerText: "#e6c46a", select: "#d4af37", sidebar: "#efe6d2", heading: "#7a5c12" },
    dark: { primary: "#d4af37", accent: "#c0504d", bg: "#0c0b09", bg2: "#16130e", card: "#17140f", border: "rgba(212,175,55,.30)", glow: "rgba(212,175,55,.26)", header: "#0a0907", headerText: "#e8c766", select: "#d4af37", sidebar: "#0e0c09", heading: "#d4af37" },
  },
};

function themeVars(name, dark) {
  const t = THEMES[name], p = t[dark ? "dark" : "light"];
  const v = {
    "primary-color": p.primary,
    "rgb-primary-color": rgbOf(p.primary),
    "dark-primary-color": `color-mix(in srgb, ${p.primary} 80%, black)`,
    "light-primary-color": `color-mix(in srgb, ${p.primary} 35%, white)`,
    "accent-color": p.accent,
    "rgb-accent-color": rgbOf(p.accent),
    "mdc-theme-primary": p.primary,
    "mdc-theme-secondary": p.accent,
    "primary-background-color": p.bg,
    "secondary-background-color": p.bg2,
    "lovelace-background": t.wall(dark),
    "card-background-color": p.card,
    "ha-card-background": p.card,
    "ha-card-border-color": p.border,
    "ha-card-box-shadow": `0 0 0 1px ${p.border}, 0 12px 28px -18px ${p.glow}`,
    "app-header-background-color": p.header,
    "app-header-text-color": p.headerText,
    "app-header-selection-bar-color": p.select,
    "app-header-border-bottom": `2px solid ${p.select}`,
    "sidebar-background-color": p.sidebar,
    "sidebar-selected-icon-color": p.primary,
    "sidebar-selected-text-color": p.primary,
    "sidebar-menu-button-background-color": p.sidebar,
    "ha-heading-card-title-color": p.heading,
    "switch-checked-color": p.primary,
    "switch-checked-button-color": p.primary,
    "switch-checked-track-color": p.primary,
    "slider-color": p.primary,
    "paper-slider-knob-color": p.primary,
    "paper-slider-active-color": p.primary,
  };
  // HA's newer design tokens: a primary ramp, 05 darkest to 95 lightest,
  // anchored so that 40 (light) / 60 (dark) is this theme's primary.
  const anchor = dark ? 60 : 40;
  for (const n of [5, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95]) {
    const k = n < 10 ? "0" + n : "" + n;
    if (n === anchor) v[`ha-color-primary-${k}`] = p.primary;
    else if (n < anchor) v[`ha-color-primary-${k}`] = `color-mix(in srgb, ${p.primary} ${Math.round(100 - ((anchor - n) / anchor) * 82)}%, black)`;
    else v[`ha-color-primary-${k}`] = `color-mix(in srgb, ${p.primary} ${Math.round(100 - ((n - anchor) / (100 - anchor)) * 90)}%, white)`;
  }
  return v;
}

// ---------------------------------------------------------------- page CSS
const STRIP_CSS = `
#seasonal-strip{position:fixed;left:0;top:0;height:30px;pointer-events:none;z-index:5;overflow:visible;transition:opacity .4s}
#seasonal-strip svg{display:block;overflow:visible}
#seasonal-strip .bulb{animation:ss-twinkle 2.8s ease-in-out infinite}
#seasonal-strip .flag{transform-box:fill-box;transform-origin:50% 0;animation:ss-sway 5s ease-in-out infinite}
@keyframes ss-twinkle{0%,100%{opacity:1}50%{opacity:.28}}
@keyframes ss-sway{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}
#seasonal-strip .edison{animation:ss-flicker 6s linear infinite}
#seasonal-strip .edison .halo{animation:ss-halo 3.4s ease-in-out infinite}
@keyframes ss-flicker{0%,100%{opacity:1}91%{opacity:1}92%{opacity:.55}93%{opacity:1}95%{opacity:.7}96%{opacity:1}}
@keyframes ss-halo{0%,100%{opacity:.32}50%{opacity:.18}}
html[data-seasonal-fx="off"] #seasonal-strip *{animation:none!important}
@media (prefers-reduced-motion: reduce){#seasonal-strip *{animation:none!important}}
#seasonal-fx{position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:3}
`;

function pageCSS(name, dark) {
  const v = themeVars(name, dark);
  const decl = Object.entries(v).map(([k, val]) => `  --${k}: ${val} !important;`).join("\n");
  return `html {\n${decl}\n}\n${STRIP_CSS}`;
}

// ---------------------------------------------------------------- header strip
function stripSVG(name, w, dark) {
  if (name === "Speakeasy") return edisonSVG(w, dark);
  const seg = name === "Christmas" ? 156 : 120;
  const n = Math.ceil(w / seg) + 1;
  const sag = name === "Christmas" ? 10 : 7;
  const y = (u) => 3 + 4 * u * (1 - u) * sag;
  const wire = dark ? "rgba(255,255,255,.42)" : "rgba(0,0,0,.38)";
  let wires = "", items = "", k = 0;
  for (let i = 0; i < n; i++) {
    const x0 = i * seg;
    wires += `M${x0},3Q${x0 + seg / 2},${3 + 2 * sag} ${x0 + seg},3`;
    if (name === "Christmas") {
      const cols = ["#ff3b3b", "#ffd54a", "#3ddc84", "#4fc3f7", "#ff8a3d", "#e040fb"];
      for (const u of [0.125, 0.375, 0.625, 0.875]) {
        const cx = x0 + u * seg, cy = y(u), c = cols[k % cols.length];
        const delay = ((k * 0.61) % 2.8).toFixed(2);
        items += `<g class="bulb" style="animation-delay:-${delay}s"><circle cx="${cx}" cy="${cy + 11}" r="10" fill="${c}" opacity=".2"/><path d="M${cx},${cy + 4}c3.2,0 5,3.6 5,7.4c0,3.6 -2.4,6.4 -5,6.4s-5,-2.8 -5,-6.4c0,-3.8 1.8,-7.4 5,-7.4z" fill="${c}"/><ellipse cx="${cx - 1.6}" cy="${cy + 9.5}" rx="1.2" ry="2.4" fill="#fff" opacity=".65"/></g><rect x="${cx - 2.2}" y="${cy}" width="4.4" height="4.6" rx="1" fill="${dark ? "#8d8d8d" : "#5d5d5d"}"/>`;
        k++;
      }
    } else {
      for (const u of [0.125, 0.375, 0.625, 0.875]) {
        const cx = x0 + u * seg, cy = y(u);
        const delay = ((k * 0.73) % 5).toFixed(2);
        items += `<g class="flag" style="animation-delay:-${delay}s">${flag(name, k, cx, cy, dark)}</g>`;
        k++;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="34" viewBox="0 0 ${w} 34"><path d="${wires}" fill="none" stroke="${wire}" stroke-width="1.3"/>${items}</svg>`;
}
// Speakeasy: Edison filament bulbs on cords of three lengths from a brass
// rail, each with a soft amber halo.
function edisonSVG(w, dark) {
  const gap = 92, n = Math.ceil(w / gap) + 1, drops = [10, 20, 14, 24, 12, 18];
  let items = "";
  for (let i = 0; i < n; i++) {
    const cx = 46 + i * gap, L = drops[i % drops.length], cy = L + 13;
    const delay = ((i * 1.37) % 6).toFixed(2);
    items += `<g class="edison" style="animation-delay:-${delay}s">
      <path d="M${cx},2V${L}" stroke="${dark ? "rgba(232,199,102,.55)" : "rgba(30,24,14,.7)"}" stroke-width="1.1"/>
      <circle class="halo" cx="${cx}" cy="${cy}" r="15" fill="#ffb347"/>
      <rect x="${cx - 3.2}" y="${L}" width="6.4" height="5.5" rx="1" fill="#b8962e"/>
      <path d="M${cx - 3.2},${L + 5.5}C${cx - 8},${L + 9} ${cx - 8.5},${L + 19} ${cx},${L + 21}C${cx + 8.5},${L + 19} ${cx + 8},${L + 9} ${cx + 3.2},${L + 5.5}Z" fill="rgba(255,200,110,.42)" stroke="rgba(255,226,170,.7)" stroke-width=".6"/>
      <path d="M${cx - 2.4},${L + 7}L${cx - 2.4},${L + 12}l1.2,1.6l1.2,-1.6l1.2,1.6l1.2,-1.6L${cx + 2.4},${L + 7}" fill="none" stroke="#fff1c9" stroke-width=".9" stroke-linejoin="round"/>
      <ellipse cx="${cx - 2.8}" cy="${L + 12}" rx="1" ry="3" fill="#fff" opacity=".45"/></g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="50" viewBox="0 0 ${w} 50"><rect x="0" y="0" width="${w}" height="2.6" fill="#b8962e"/><rect x="0" y="2.6" width="${w}" height=".8" fill="rgba(0,0,0,.35)"/>${items}</svg>`;
}
const BDAY_LETTERS = "HAPPY★BIRTHDAY★";
const CRATE_LETTERS = "CRATE★DAY★";
const CRATE_FLAGS = ["#6b3d12", "#e0a12a", "#b3261e", "#2e1a08", "#f2b233"];
function flag(name, k, cx, cy, dark) {
  const tri = (fill, extra = "") =>
    `<path d="M${cx - 11},${cy}L${cx + 11},${cy}L${cx},${cy + 22}Z" fill="${fill}" stroke="rgba(0,0,0,.12)" stroke-width=".6"/>${extra}`;
  if (name === "Halloween") {
    const kind = k % 3;
    if (kind === 0)
      return tri("#ff8f00", `<path d="M${cx - 6},${cy + 4}l3,-0.2l-1.4,3.2zM${cx + 6},${cy + 4}l-3,-0.2l1.4,3.2zM${cx - 4.5},${cy + 10}l1.5,1.4l1.5,-1.4l1.5,1.4l1.5,-1.4l1.5,1.4l1.5,-1.4l-1,2.6l-6,0z" fill="#3e1a00"/>`);
    if (kind === 1)
      return tri("#6a1b9a", `<path d="${sparkle(cx, cy + 7, 3.4)}" fill="#ffe0b2"/>`);
    return tri(dark ? "#2e2e33" : "#263238", `<path d="M${cx + 2.5},${cy + 3.5}a4.5,4.5 0 1 0 0,8a3.6,3.6 0 1 1 0,-8z" fill="#ffb74d"/>`);
  }
  if (name === "Crate Day") {
    const ch = CRATE_LETTERS[k % CRATE_LETTERS.length];
    const col = CRATE_FLAGS[k % CRATE_FLAGS.length], light = col === "#e0a12a" || col === "#f2b233";
    return tri(col, `<text x="${cx}" y="${cy + 10.5}" font-family="'Alfa Slab One', Rockwell, 'Arial Black', serif" font-size="${ch === "★" ? 9 : 9.5}" fill="${light ? "#2e1a08" : "#fff1d0"}" text-anchor="middle">${ch}</text>`);
  }
  if (name === "Easter") {
    const col = PASTELS[k % PASTELS.length];
    return tri(col, `<circle cx="${cx - 4}" cy="${cy + 4}" r="1.4" fill="#fff" opacity=".85"/><circle cx="${cx + 4}" cy="${cy + 4}" r="1.4" fill="#fff" opacity=".85"/><circle cx="${cx}" cy="${cy + 10}" r="1.4" fill="#fff" opacity=".85"/>`);
  }
  // Birthday: a repeating HAPPY ★ BIRTHDAY ★ in rainbow flags.
  const ch = BDAY_LETTERS[k % BDAY_LETTERS.length];
  const col = PARTY[k % PARTY.length];
  return tri(col, `<text x="${cx}" y="${cy + 10.5}" font-family="Fredoka, 'Arial Rounded MT Bold', system-ui, sans-serif" font-weight="700" font-size="${ch === "★" ? 9 : 10}" fill="#fff" text-anchor="middle">${ch}</text>`);
}

// ---------------------------------------------------------------- ambient FX
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[(Math.random() * a.length) | 0];

class Ambient {
  constructor() {
    this.cv = null; this.ctx = null; this.raf = 0; this.last = 0;
    this.parts = []; this.extra = []; this.kind = null; this.dark = false;
    this.nextSpawn = 0; this.active = true;
    this.frame = this.frame.bind(this);
    this.onResize = () => this.resize();
  }
  start(kind, dark) {
    const same = this.cv && this.kind === kind && this.dark === dark;
    this.kind = kind; this.dark = dark;
    if (!this.cv) {
      this.cv = document.createElement("canvas");
      this.cv.id = "seasonal-fx";
      this.cv.setAttribute("aria-hidden", "true");
      document.body.appendChild(this.cv);
      this.ctx = this.cv.getContext("2d");
      window.addEventListener("resize", this.onResize, { passive: true });
    }
    this.resize();
    if (!same) { this.parts = []; this.extra = []; this.seed(); }
    if (!this.raf) this.raf = requestAnimationFrame(this.frame);
  }
  stop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    window.removeEventListener("resize", this.onResize);
    this.cv?.remove();
    this.cv = this.ctx = null; this.parts = []; this.extra = []; this.kind = null;
  }
  setActive(on) {
    if (on === this.active) return;
    this.active = on;
    if (this.cv) this.cv.style.display = on ? "" : "none";
  }
  resize() {
    if (!this.cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = window.innerWidth; this.h = window.innerHeight;
    this.cv.width = Math.round(this.w * dpr); this.cv.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  count(per, lo, hi) { return Math.max(lo, Math.min(hi, Math.round((this.w * this.h) / per))); }
  seed() {
    const S = FX[this.kind];
    const n = S.count(this);
    for (let i = 0; i < n; i++) this.parts.push(S.make(this, true));
  }
  frame(ms) {
    this.raf = requestAnimationFrame(this.frame);
    if (!this.active || document.hidden) return;
    if (ms - this.last < 32) return;
    const dt = Math.min(0.1, (ms - this.last) / 1000 || 0.033);
    this.last = ms;
    const S = FX[this.kind], c = this.ctx, t = ms / 1000;
    c.clearRect(0, 0, this.w, this.h);
    for (let i = 0; i < this.parts.length; i++) {
      const p = this.parts[i];
      if (S.step(this, p, dt, t) === false) this.parts[i] = S.make(this, false);
      S.draw(this, c, p, t);
    }
    if (S.extra) S.extra(this, c, dt, t);
  }
}

const FX = {
  snow: {
    count: (a) => a.count(36000, 16, 55),
    make: (a, init) => {
      const flake = Math.random() < 0.16, r = flake ? rnd(4, 7) : rnd(1, 3.4);
      return { x: rnd(0, a.w), y: init ? rnd(-a.h * 0.1, a.h) : rnd(-30, -8), r, flake,
        vy: flake ? rnd(16, 26) : 12 + r * rnd(5, 9), sw: rnd(0.4, 1.1), ph: rnd(0, 6.3), rot: rnd(0, 6.3), vr: rnd(-0.6, 0.6) };
    },
    step: (a, p, dt, t) => {
      p.y += p.vy * dt; p.x += Math.sin(t * p.sw + p.ph) * 14 * dt; p.rot += p.vr * dt;
      return p.y < a.h + 12;
    },
    draw: (a, c, p) => {
      if (p.flake) {
        c.save(); c.translate(p.x, p.y); c.rotate(p.rot);
        c.strokeStyle = a.dark ? "rgba(255,255,255,.8)" : "rgba(120,160,200,.75)";
        c.lineWidth = 1.2; c.lineCap = "round";
        c.stroke(new Path2D(flakePath(0, 0, p.r))); c.restore();
      } else {
        c.fillStyle = a.dark ? `rgba(255,255,255,${0.45 + p.r * 0.12})` : `rgba(140,175,210,${0.45 + p.r * 0.1})`;
        c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.283); c.fill();
      }
    },
  },
  spooky: {
    // Fireflies wander; bats and a spider are the "extra" layer.
    count: (a) => a.count(90000, 10, 22),
    make: (a) => ({ x: rnd(0, a.w), y: rnd(a.h * 0.25, a.h), vx: rnd(-10, 10), vy: rnd(-8, 8), ph: rnd(0, 6.3), green: Math.random() < 0.35 }),
    step: (a, p, dt) => {
      p.vx += rnd(-18, 18) * dt; p.vy += rnd(-18, 18) * dt;
      const s = Math.hypot(p.vx, p.vy); if (s > 16) { p.vx *= 16 / s; p.vy *= 16 / s; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.x < -10) p.x = a.w + 10; if (p.x > a.w + 10) p.x = -10;
      if (p.y < a.h * 0.15) p.vy = Math.abs(p.vy); if (p.y > a.h + 10) p.y = a.h * 0.5;
      return true;
    },
    draw: (a, c, p, t) => {
      const k = 0.5 + 0.5 * Math.sin(t * 1.6 + p.ph);
      const col = p.green ? "170,255,120" : "255,170,60";
      const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, 9);
      g.addColorStop(0, `rgba(${col},${(a.dark ? 0.85 : 0.6) * k})`);
      g.addColorStop(1, `rgba(${col},0)`);
      c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, 9, 0, 6.283); c.fill();
    },
    extra: (a, c, dt, t) => {
      // Bats: up to three at a time, crossing on a wavy line.
      if (t > a.nextSpawn && a.extra.filter((e) => e.bat).length < 3) {
        const ltr = Math.random() < 0.5;
        a.extra.push({ bat: true, x: ltr ? -40 : a.w + 40, y0: rnd(a.h * 0.12, a.h * 0.5), vx: (ltr ? 1 : -1) * rnd(70, 130), s: rnd(0.6, 1.25), ph: rnd(0, 6.3), amp: rnd(10, 30) });
        a.nextSpawn = t + rnd(2.5, 7);
      }
      const bat = new Path2D(BAT);
      for (const b of a.extra) {
        if (!b.bat) continue;
        b.x += b.vx * dt;
        const y = b.y0 + Math.sin(t * 1.8 + b.ph) * b.amp, flap = 0.35 + 0.65 * Math.abs(Math.sin(t * 11 + b.ph));
        c.save(); c.translate(b.x, y); c.scale(b.s * (b.vx < 0 ? -1 : 1), b.s * flap); c.translate(-20, 0);
        c.fillStyle = a.dark ? "rgba(8,4,12,.92)" : "rgba(38,20,50,.78)"; c.fill(bat);
        if (a.dark) { c.strokeStyle = "rgba(255,150,40,.55)"; c.lineWidth = 1.1 / b.s; c.stroke(bat); }
        c.restore();
      }
      a.extra = a.extra.filter((b) => !b.bat || (b.x > -60 && b.x < a.w + 60));
      // The spider: drops from the top right every 25 s, hangs, climbs back.
      const cyc = t % 25, sx = a.w - (a.w < 600 ? 34 : 70);
      let drop = 0;
      if (cyc < 3) drop = cyc / 3; else if (cyc < 13) drop = 1; else if (cyc < 16) drop = 1 - (cyc - 13) / 3;
      if (drop > 0) {
        const ease = drop * drop * (3 - 2 * drop), sy = 60 + ease * (a.h < 700 ? 90 : 150) + (cyc > 3 && cyc < 13 ? Math.sin(t * 2) * 4 : 0);
        const col = a.dark ? "rgba(215,200,235,.9)" : "rgba(40,24,52,.9)";
        c.strokeStyle = a.dark ? "rgba(215,200,235,.45)" : "rgba(40,24,52,.4)"; c.lineWidth = 1;
        c.beginPath(); c.moveTo(sx, 0); c.lineTo(sx, sy - 6); c.stroke();
        c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 1.4;
        for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
          const wig = Math.sin(t * 6 + i) * 1.5;
          c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo(sx + s * (8 + i), sy - 6 + i * 4 + wig, sx + s * (13 + i * 1.5), sy - 2 + i * 5); c.stroke();
        }
        c.beginPath(); c.ellipse(sx, sy + 2, 6, 7.5, 0, 0, 6.283); c.fill();
        c.beginPath(); c.arc(sx, sy - 6, 4, 0, 6.283); c.fill();
        c.fillStyle = "#ff9100"; c.beginPath(); c.arc(sx - 1.6, sy - 6.5, 0.9, 0, 6.283); c.arc(sx + 1.6, sy - 6.5, 0.9, 0, 6.283); c.fill();
      }
    },
  },
  eggs: {
    count: (a) => a.count(80000, 8, 22),
    make: (a, init) => ({ x: rnd(0, a.w), y: init ? rnd(-a.h * 0.1, a.h) : rnd(-40, -16), s: rnd(0.55, 1.05), vy: rnd(12, 24),
      sw: rnd(0.3, 0.8), ph: rnd(0, 6.3), rot: rnd(-0.5, 0.5), vr: rnd(-0.5, 0.5), col: pick(PASTELS), band: pick(PASTELS), pat: (Math.random() * 3) | 0 }),
    step: (a, p, dt, t) => { p.y += p.vy * dt; p.x += Math.sin(t * p.sw + p.ph) * 16 * dt; p.rot += p.vr * dt; return p.y < a.h + 24; },
    draw: (a, c, p) => {
      const egg = new Path2D(EGG);
      c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(p.s, p.s);
      c.globalAlpha = a.dark ? 0.7 : 0.85;
      c.fillStyle = p.col; c.fill(egg); c.save(); c.clip(egg);
      c.fillStyle = p.band === p.col ? "#ffffff" : p.band;
      if (p.pat === 0) c.fillRect(-12, -1, 24, 5);
      else if (p.pat === 1) { for (const [x, y] of [[-5, -5], [4, -3], [-3, 4], [5, 7], [0, -9]]) { c.beginPath(); c.arc(x, y, 1.7, 0, 6.283); c.fill(); } }
      else { c.beginPath(); c.moveTo(-12, 2); for (let x = -12; x <= 12; x += 4) c.lineTo(x + 2, x % 8 ? 6 : 0); c.lineTo(12, 9); c.lineTo(-12, 9); c.fill(); }
      c.restore();
      c.strokeStyle = a.dark ? "rgba(255,255,255,.18)" : "rgba(0,0,0,.08)"; c.lineWidth = 1; c.stroke(egg);
      c.restore(); c.globalAlpha = 1;
    },
  },
  party: {
    count: (a) => a.count(42000, 18, 52),
    make: (a, init) => ({ x: rnd(0, a.w), y: init ? rnd(-a.h * 0.1, a.h) : rnd(-30, -8), w: rnd(5, 9), h: rnd(3, 5), vy: rnd(30, 62),
      vx: rnd(-12, 12), rot: rnd(0, 6.3), vr: rnd(-3, 3), fl: rnd(3, 7), ph: rnd(0, 6.3), col: pick(PARTY), round: Math.random() < 0.28 }),
    step: (a, p, dt, t) => { p.y += p.vy * dt; p.x += (p.vx + Math.sin(t * 1.3 + p.ph) * 18) * dt; p.rot += p.vr * dt; return p.y < a.h + 12; },
    draw: (a, c, p, t) => {
      c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, Math.cos(t * p.fl + p.ph));
      c.fillStyle = p.col; c.globalAlpha = a.dark ? 0.85 : 0.9;
      if (p.round) { c.beginPath(); c.arc(0, 0, p.h * 0.8, 0, 6.283); c.fill(); }
      else c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      c.restore(); c.globalAlpha = 1;
    },
    extra: (a, c, dt, t) => {
      // A balloon floats up every so often; never more than two.
      if (t > a.nextSpawn && a.extra.length < 2) {
        a.extra.push({ x: rnd(a.w * 0.08, a.w * 0.92), y: a.h + 60, vy: rnd(28, 46), ph: rnd(0, 6.3), r: rnd(15, 22), col: pick(PARTY) });
        a.nextSpawn = t + rnd(6, 13);
      }
      for (const b of a.extra) {
        b.y -= b.vy * dt;
        const x = b.x + Math.sin(t * 0.9 + b.ph) * 14, y = b.y;
        c.globalAlpha = a.dark ? 0.8 : 0.88;
        c.strokeStyle = a.dark ? "rgba(255,255,255,.45)" : "rgba(0,0,0,.3)"; c.lineWidth = 1;
        c.beginPath(); c.moveTo(x, y + b.r * 1.2 + 3);
        c.bezierCurveTo(x - 8, y + b.r * 1.2 + 22, x + 8, y + b.r * 1.2 + 36, x - 2, y + b.r * 1.2 + 52); c.stroke();
        c.fillStyle = b.col;
        c.beginPath(); c.ellipse(x, y, b.r, b.r * 1.2, 0, 0, 6.283); c.fill();
        c.beginPath(); c.moveTo(x, y + b.r * 1.2 - 1); c.lineTo(x - 3.5, y + b.r * 1.2 + 4); c.lineTo(x + 3.5, y + b.r * 1.2 + 4); c.fill();
        c.fillStyle = "rgba(255,255,255,.45)";
        c.beginPath(); c.ellipse(x - b.r * 0.38, y - b.r * 0.45, b.r * 0.22, b.r * 0.36, -0.5, 0, 6.283); c.fill();
        c.globalAlpha = 1;
      }
      a.extra = a.extra.filter((b) => b.y > -120);
    },
  },
  fizz: {
    // Carbonation: small golden bubbles rising in loose streams, quickening
    // as they go. Now and then a crown cap tumbles down, flipping as it falls.
    count: (a) => a.count(26000, 24, 70),
    make: (a, init) => {
      if (!a.streams || a.streams.w !== a.w) a.streams = Object.assign([...Array(Math.max(6, Math.round(a.w / 110)))].map(() => rnd(0, a.w)), { w: a.w });
      return { x: pick(a.streams) + rnd(-10, 10), y: init ? rnd(0, a.h + 10) : a.h + rnd(2, 40), r: rnd(1.2, 3.2), vy: rnd(28, 52),
        sw: rnd(1.5, 3), ph: rnd(0, 6.3), top: rnd(0.0, 0.45) };
    },
    step: (a, p, dt, t) => { p.vy += 6 * dt; p.y -= p.vy * dt; p.x += Math.sin(t * p.sw + p.ph) * 6 * dt; return p.y > a.h * p.top; },
    draw: (a, c, p) => {
      const fade = Math.min(1, (p.y - a.h * p.top) / 90);
      c.globalAlpha = (a.dark ? 0.8 : 0.75) * fade;
      c.fillStyle = a.dark ? "rgba(255,201,90,.35)" : "rgba(214,150,30,.22)";
      c.strokeStyle = a.dark ? "#ffd77a" : "#b8862a"; c.lineWidth = 0.8;
      c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.283); c.fill(); c.stroke();
      c.fillStyle = "#fff"; c.beginPath(); c.arc(p.x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.3, 0, 6.283); c.fill();
      c.globalAlpha = 1;
    },
    extra: (a, c, dt, t) => {
      if (t > a.nextSpawn && a.extra.length < 3) {
        a.extra.push({ x: rnd(a.w * 0.06, a.w * 0.94), y: -20, vy: rnd(40, 70), vx: rnd(-14, 14), rot: rnd(0, 6.3), vr: rnd(-2.5, 2.5),
          fl: rnd(2, 4.5), ph: rnd(0, 6.3), s: rnd(0.9, 1.35), col: pick(["#d4a017", "#c0c4c8", "#b3261e", "#d4a017", "#2f6b4f"]) });
        a.nextSpawn = t + rnd(5, 11);
      }
      const cap = new Path2D(capPath(9));
      for (const b of a.extra) {
        b.y += b.vy * dt; b.x += b.vx * dt; b.rot += b.vr * dt;
        const flip = Math.cos(t * b.fl + b.ph);
        c.save(); c.translate(b.x, b.y); c.rotate(b.rot); c.scale(b.s * flip, b.s);
        c.globalAlpha = a.dark ? 0.85 : 0.9;
        c.fillStyle = flip > 0 ? b.col : (a.dark ? "#8b8f94" : "#a7abb0");
        c.fill(cap);
        c.strokeStyle = "rgba(0,0,0,.25)"; c.lineWidth = 0.8; c.stroke(cap);
        if (flip > 0) { c.strokeStyle = "rgba(255,255,255,.45)"; c.lineWidth = 1.2; c.beginPath(); c.arc(0, 0, 5.2, 0, 6.283); c.stroke(); }
        c.restore(); c.globalAlpha = 1;
      }
      a.extra = a.extra.filter((b) => b.y < a.h + 30);
    },
  },
  smoke: {
    // Champagne bubbles rise from the bottom; slow smoke drifts over them.
    count: (a) => a.count(60000, 12, 34),
    make: (a, init) => ({ x: rnd(0, a.w), y: init ? rnd(a.h * 0.2, a.h + 10) : a.h + rnd(4, 30), r: rnd(1.2, 3.6),
      vy: rnd(16, 38), sw: rnd(0.8, 2), ph: rnd(0, 6.3), top: rnd(0.05, 0.55) }),
    step: (a, p, dt, t) => { p.y -= p.vy * dt; p.x += Math.sin(t * p.sw + p.ph) * 9 * dt; return p.y > a.h * p.top; },
    draw: (a, c, p) => {
      const fade = Math.min(1, (p.y - a.h * p.top) / 80);
      c.globalAlpha = (a.dark ? 0.55 : 0.5) * fade;
      c.strokeStyle = a.dark ? "#e8c766" : "#9a7a24"; c.lineWidth = 0.9;
      c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.283); c.stroke();
      c.fillStyle = a.dark ? "#fff3cf" : "#ffffff";
      c.beginPath(); c.arc(p.x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.3, 0, 6.283); c.fill();
      c.globalAlpha = 1;
    },
    extra: (a, c, dt, t) => {
      if (a.extra.length < 3 && t > a.nextSpawn) {
        a.extra.push({ x: rnd(0, a.w), y: a.h + 120, r: rnd(110, 210), vy: rnd(8, 15), vx: rnd(-6, 6), ph: rnd(0, 6.3), life: 0 });
        a.nextSpawn = t + rnd(5, 11);
      }
      for (const s of a.extra) {
        s.life += dt; s.y -= s.vy * dt; s.x += (s.vx + Math.sin(t * 0.25 + s.ph) * 6) * dt; s.r += 2.2 * dt;
        const k = Math.min(1, s.life / 6) * Math.max(0, Math.min(1, (s.y + s.r) / (a.h * 0.6)));
        const g = c.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r);
        const col = a.dark ? "205,195,175" : "110,95,70";
        g.addColorStop(0, `rgba(${col},${(a.dark ? 0.07 : 0.05) * k})`);
        g.addColorStop(0.6, `rgba(${col},${(a.dark ? 0.035 : 0.025) * k})`);
        g.addColorStop(1, `rgba(${col},0)`);
        c.fillStyle = g; c.beginPath(); c.arc(s.x, s.y, s.r, 0, 6.283); c.fill();
      }
      a.extra = a.extra.filter((s) => s.y + s.r > -40);
    },
  },
};

// ---------------------------------------------------------------- engine
const ST = (window.__seasonalTheme = window.__seasonalTheme || {});

function haEl() { return document.querySelector("home-assistant"); }

let rootCache = null;
function findHuiRoot() {
  if (rootCache && rootCache.isConnected) return rootCache;
  rootCache = null;
  const queue = [document];
  for (let i = 0; i < queue.length && i < 4000; i++) {
    const node = queue[i];
    const hit = node.querySelector?.("hui-root");
    if (hit) return (rootCache = hit);
    for (const el of node.querySelectorAll?.("*") ?? []) if (el.shadowRoot) queue.push(el.shadowRoot);
  }
  return null;
}

function currentTheme(hass) {
  const s = hass?.states?.[SELECT]?.state;
  return THEMES[s] && s !== "Normal" ? s : "Normal";
}

function ensureFonts() {
  if (document.getElementById("seasonal-fonts")) return;
  const l = document.createElement("link");
  l.id = "seasonal-fonts"; l.rel = "stylesheet"; l.href = FONTS_URL;
  document.head.appendChild(l);
}

function apply(name, dark, fxOn) {
  const html = document.documentElement;
  let style = document.getElementById("seasonal-theme");
  if (name === "Normal") {
    style?.remove();
    document.getElementById("seasonal-strip")?.remove();
    document.getElementById("seasonal-fonts")?.remove();
    ST.fx?.stop();
    html.removeAttribute("data-seasonal-theme");
    html.removeAttribute("data-seasonal-fx");
    ST.stripKey = "";
    return;
  }
  ensureFonts();
  if (!style) {
    style = document.createElement("style");
    style.id = "seasonal-theme";
    document.head.appendChild(style);
  }
  style.textContent = pageCSS(name, dark);
  html.setAttribute("data-seasonal-theme", name.toLowerCase());
  const motion = fxOn && !reducedMotion();
  html.setAttribute("data-seasonal-fx", motion ? "on" : "off");
  ST.stripKey = "";
  if (motion) (ST.fx ||= new Ambient()).start(THEMES[name].fx, dark);
  else ST.fx?.stop();
}

// The strip hangs from the bottom edge of the dashboard header and follows
// it (sidebar open or closed, header hidden by kiosk mode).
function placeStrip(name, dark) {
  let el = document.getElementById("seasonal-strip");
  const root = name !== "Normal" ? findHuiRoot() : null;
  const header = root?.shadowRoot?.querySelector(".header, app-header, .toolbar");
  const r = header?.getBoundingClientRect();
  const show = !!(r && r.height > 0 && r.width > 0);
  ST.fx?.setActive(!!root);
  if (!show) { el?.remove(); ST.stripKey = ""; return; }
  if (!el) {
    el = document.createElement("div");
    el.id = "seasonal-strip"; el.setAttribute("aria-hidden", "true");
    document.body.appendChild(el);
  }
  const w = Math.ceil(r.width);
  const key = `${name}|${dark}|${w}`;
  if (ST.stripKey !== key) { ST.stripKey = key; el.innerHTML = stripSVG(name, w, dark); }
  el.style.left = `${r.left}px`;
  el.style.width = `${w}px`;
  el.style.top = `${r.bottom - 3}px`;
}

function tick() {
  const hass = haEl()?.hass;
  if (!hass) return;
  const name = currentTheme(hass);
  const dark = !!hass.themes?.darkMode;
  const fxOn = hass.states?.[EFFECTS]?.state !== "off";
  const key = `${name}|${dark}|${fxOn}`;
  if (key !== ST.key) { ST.key = key; apply(name, dark, fxOn); }
  if (name !== "Normal") placeStrip(name, dark);
}

if (!ST.timer) {
  ST.timer = setInterval(tick, 1000);
  const fast = () => { if (ST.key && !ST.key.startsWith("Normal")) { const [n, d] = ST.key.split("|"); placeStrip(n, d === "true"); } };
  window.addEventListener("resize", fast, { passive: true });
  window.addEventListener("location-changed", () => setTimeout(fast, 50));
  matchMedia?.("(prefers-reduced-motion: reduce)").addEventListener?.("change", () => { ST.key = ""; tick(); });
  tick();
}

// ---------------------------------------------------------------- date maths
const dayNo = (y, m, d) => Date.UTC(y, m - 1, d) / 864e5;
function easter(Y) {
  const a = Y % 19, b = Math.floor(Y / 100), c = Y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return dayNo(Y, month, day);
}
// First Saturday of December.
function crateDay(Y) {
  const wd = new Date(Date.UTC(Y, 11, 1)).getUTCDay();
  return dayNo(Y, 12, 1) + ((6 - wd + 7) % 7);
}
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
function greeting(name, who, now = new Date()) {
  const Y = now.getFullYear(), today = dayNo(Y, now.getMonth() + 1, now.getDate());
  if (name === "Christmas") {
    const xmas = dayNo(Y, 12, 25), n = today <= xmas ? xmas - today : dayNo(Y + 1, 12, 25) - today;
    const sub = n === 0 ? "It's Christmas Day!" : n === 1 ? "Christmas Eve. One more sleep!"
      : today > xmas ? "Hope Santa found the chimney" : `${plural(n, "sleep", "sleeps")} till Christmas`;
    return { title: "Merry Christmas", sub };
  }
  if (name === "Halloween") {
    const hw = dayNo(Y, 10, 31), n = hw - today;
    const sub = n === 0 ? "Tonight's the night. Trick or treat!" : n === 1 ? "One more night till Halloween"
      : n > 1 ? `${plural(n, "night", "nights")} till Halloween` : "Hope the trick-or-treaters were kind";
    return { title: "Happy Halloween", sub };
  }
  if (name === "Easter") {
    let e = easter(Y); if (today > e + 1) e = easter(Y + 1);
    const n = e - today;
    const sub = n === 2 ? "Good Friday" : n === 1 ? "Easter Saturday. The bunny's on the way"
      : n === 0 ? "Easter Sunday. Happy egg hunting!" : n === -1 ? "Easter Monday"
      : `${plural(n, "day", "days")} till Easter Sunday`;
    return { title: "Happy Easter", sub };
  }
  if (name === "Birthday") {
    const nm = (who || "").trim();
    return { title: nm ? `Happy Birthday, ${nm}!` : "Happy Birthday!", sub: "Hope it's a wonderful day" };
  }
  if (name === "Crate Day") {
    let cd = crateDay(Y); if (today > cd) cd = crateDay(Y + 1);
    const n = cd - today, h = now.getHours();
    let sub;
    if (n === 0) {
      if (h < 10) sub = "It's Crate Day! Twelve 745s and the whole day ahead";
      else if (h < 22) sub = `Steady pace: about bottle ${Math.min(12, h - 9)} of 12 · Have a water too`;
      else sub = "That's the crate. A big glass of water, then bed";
    } else sub = n === 1 ? "Crate Day's tomorrow. Is the crate in the fridge?" : `${plural(n, "sleep", "sleeps")} till Crate Day`;
    return { title: "Happy Crate Day", sub };
  }
  if (name === "Speakeasy") {
    // who here is "host|HH:MM:SS" (host from the door, last-orders time).
    const [host, last] = String(who || "").split("|");
    const bits = [];
    if (host) bits.push(`Tonight's host: ${host}`);
    const lo = clock12(last);
    if (lo) bits.push(`Last orders at ${lo}`);
    return { title: "Welcome to the Speakeasy", sub: bits.join(" · ") || "Members only" };
  }
  return { title: "", sub: "" };
}
function clock12(hms) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(hms || ""));
  if (!m) return "";
  const h = +m[1], ap = h < 12 ? "am" : "pm", hh = h % 12 || 12;
  return m[2] === "00" ? `${hh} ${ap}` : `${hh}:${m[2]} ${ap}`;
}

// ---------------------------------------------------------------- illustrations
const ART = {
  Christmas: `<svg viewBox="0 0 100 100" aria-hidden="true">
    <path d="M50 16 74 46H26Z" fill="#2e7d32"/><path d="M50 30 80 64H20Z" fill="#287030"/><path d="M50 46 87 84H13Z" fill="#1f6a2a"/>
    <path d="M30 44q20 8 40 0M25 62q25 9 50 0M20 80q30 9 60 0" fill="none" stroke="#ffe9a8" stroke-width="1.6" stroke-dasharray="1 3.2" stroke-linecap="round"/>
    <rect x="44" y="84" width="12" height="10" rx="1.5" fill="#6d4c41"/>
    <g class="tw"><circle cx="42" cy="38" r="3.4" fill="#ffd54a"/><circle cx="59" cy="52" r="3.4" fill="#ff5252"/><circle cx="35" cy="66" r="3.4" fill="#4fc3f7"/><circle cx="64" cy="72" r="3.4" fill="#ffd54a"/><circle cx="47" cy="76" r="3.4" fill="#ff5252"/><circle cx="54" cy="62" r="3" fill="#fff"/></g>
    <path class="star" d="M50 3l3.2 6.6 7.2 1-5.2 5 1.3 7.2L50 19.4l-6.5 3.4 1.3-7.2-5.2-5 7.2-1z" fill="#ffd54a"/></svg>`,
  Halloween: `<svg viewBox="0 0 100 100" aria-hidden="true">
    <path d="M49 27q-2-11 6-16l4 3q-7 4-5 13z" fill="#5d4037"/><path d="M55 16q8-6 14 0-7 1-10 5z" fill="#558b2f"/>
    <ellipse cx="33" cy="60" rx="21" ry="28" fill="#e65100"/><ellipse cx="67" cy="60" rx="21" ry="28" fill="#e65100"/><ellipse cx="50" cy="60" rx="23" ry="31" fill="#fb8c00"/>
    <path d="M42 31q-6 29 0 58M58 31q6 29 0 58" fill="none" stroke="#ef6c00" stroke-width="1.6"/>
    <g class="flicker" fill="#ffe082"><path d="M30 54h13l-6.5-11z"/><path d="M57 54h13l-6.5-11z"/><path d="M46.5 63h7l-3.5-6z"/>
    <path d="M27 68q23 20 46 0-2 9-8 11l-2-5-5 6-4-5-4 5-4-5-5 6-2-5q-7-3-8-12z"/></g></svg>`,
  Easter: `<svg viewBox="0 0 100 100" aria-hidden="true">
    <path d="M18 56q32-46 64 0" fill="none" stroke="#a1662f" stroke-width="5" stroke-linecap="round"/>
    <g transform="translate(34 50) rotate(-18) scale(1.15)"><path d="${EGG}" fill="#f8bbd0"/><path d="M-11 0h22v5h-22z" fill="#fff59d"/></g>
    <g transform="translate(66 49) rotate(16) scale(1.15)"><path d="${EGG}" fill="#b3e5fc"/><circle cx="-4" cy="-4" r="2" fill="#fff"/><circle cx="4" cy="-1" r="2" fill="#fff"/><circle cx="-1" cy="5" r="2" fill="#fff"/></g>
    <g transform="translate(50 46) scale(1.3)"><path d="${EGG}" fill="#d1c4e9"/><path d="M-11 -1l4-3 4 3 4-3 4 3 4-3 3 2v4l-3-2-4 3-4-3-4 3-4-3-4 3z" fill="#fff"/></g>
    <path d="M14 58h72l-8 30q-2 6-8 6H30q-6 0-8-6z" fill="#c68642"/>
    <path d="M17 68h66M19 78h62M30 58l-3 36M42 58l-1 36M54 58l1 36M66 58l3 36" stroke="#a1662f" stroke-width="1.6" fill="none"/>
    <path d="M12 60q3-9 5-1 3-10 5 0 3-9 5 0 3-10 5 0 3-9 5 0 3-10 5 0 3-9 5 0 3-10 5 0 3-9 5 0 3-10 5 0 3-9 5 0 3-10 5 0 3-9 5 0 3-10 6 1v4H12z" fill="#81c784"/></svg>`,
  Birthday: `<svg viewBox="0 0 100 100" aria-hidden="true">
    <ellipse cx="50" cy="90" rx="40" ry="5" fill="rgba(255,255,255,.5)"/>
    <rect x="16" y="60" width="68" height="28" rx="4" fill="#f48fb1"/><path d="M16 64q5 8 10 0t10 0 10 0 10 0 10 0 10 0 8 0v-4H16z" fill="#fff"/>
    <rect x="26" y="40" width="48" height="22" rx="4" fill="#fff3e0"/><path d="M26 44q4 7 8 0t8 0 8 0 8 0 8 0 8 0v-4H26z" fill="#ec407a"/>
    <g fill="#90caf9"><rect x="34" y="26" width="4" height="15" rx="1"/><rect x="48" y="24" width="4" height="17" rx="1"/><rect x="62" y="26" width="4" height="15" rx="1"/></g>
    <g class="flame" fill="#ffca28"><path d="M36 25q-4-5 0-11 4 6 0 11z"/><path d="M50 23q-4-5 0-11 4 6 0 11z"/><path d="M64 25q-4-5 0-11 4 6 0 11z"/></g>
    <g fill="#fff" opacity=".9"><circle cx="30" cy="74" r="1.6"/><circle cx="44" cy="78" r="1.6"/><circle cx="58" cy="73" r="1.6"/><circle cx="72" cy="78" r="1.6"/></g></svg>`,
  "Crate Day": `<svg viewBox="0 0 100 100" aria-hidden="true">
    ${[[28, 52, 0.7, "#4a2a0c"], [44, 51, 0.72, "#4a2a0c"], [60, 51, 0.72, "#4a2a0c"], [76, 52, 0.7, "#4a2a0c"], [20, 58, 0.76, "#5a3410"], [36, 58, 0.78, "#5a3410"], [52, 58, 0.78, "#5a3410"], [68, 58, 0.76, "#5a3410"], [84, 58, 0.74, "#5a3410"]].map(([x, y, k, c]) =>
      `<g transform="translate(${x} ${y}) scale(${k})"><path d="${BOTTLE}" fill="${c}"/><path d="M-4,-31C-4,-35 -1.6,-37 -1.6,-42V-54" stroke="rgba(255,220,160,.45)" stroke-width="1.3" fill="none"/><rect x="-4.4" y="-62.5" width="8.8" height="3.6" rx="1" fill="#d4a017"/></g>`).join("")}
    <path d="M10 56h80l-3 34q-1 4-5 4H18q-4 0-5-4z" fill="#2f6b4f"/>
    <path d="M10 56h80v5H10z" fill="#3c8562"/>
    <rect x="38" y="62" width="24" height="7" rx="3.5" fill="#1d4633"/>
    <path d="M18 74h64M19 84h62" stroke="#285c44" stroke-width="1.4"/>
    <text x="50" y="81" text-anchor="middle" font-family="'Alfa Slab One', Rockwell, 'Arial Black', serif" font-size="8" fill="#ffd77a">12 × 745</text>
    <g class="drip" fill="#bfe6ff" opacity=".8"><circle cx="26" cy="40" r="1.1"/><circle cx="58" cy="37" r="1"/><circle cx="74" cy="42" r="1.1"/></g></svg>`,
  Speakeasy: `<svg viewBox="0 0 100 100" aria-hidden="true">
    <g stroke="#d4af37" stroke-width="1.1" opacity=".5">${[...Array(9)].map((_, i) => { const a = Math.PI * (0.1 + 0.8 * i / 8); return `<path d="M50 40L${(50 - 48 * Math.cos(a)).toFixed(1)} ${(40 - 48 * Math.sin(a)).toFixed(1)}"/>`; }).join("")}</g>
    <path d="M20 22h60L50 56z" fill="rgba(255,255,255,.08)" stroke="#e8c766" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M27 29h46L50 51z" fill="#e8c766" opacity=".38"/>
    <path d="M50 56v27M37 86h26" stroke="#e8c766" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M40 12L60 44" stroke="#c0504d" stroke-width="1.8" stroke-linecap="round"/>
    <g class="olive"><circle cx="54" cy="35" r="5.2" fill="#6b8e23"/><circle cx="55.6" cy="33.8" r="1.8" fill="#c0392b"/></g></svg>`,
};

// Right-hand scenery for the banner, shown when the banner is wide enough.
const SCENE = {
  Christmas: `<svg viewBox="0 0 320 120" preserveAspectRatio="xMaxYMid meet" aria-hidden="true">
    ${[[40, 34, "#ffd54a", 13], [92, 60, "#ef5350", 16], [150, 24, "#81d4fa", 11], [206, 52, "#ffd54a", 18], [262, 30, "#66bb6a", 13], [300, 66, "#ef5350", 11]].map(([x, len, c, r], i) =>
      `<g class="swing" style="transform-origin:${x}px 0;animation-delay:-${i * 0.7}s"><path d="M${x} 0V${len}" stroke="rgba(255,240,200,.55)" stroke-width="1.2"/><rect x="${x - 3.5}" y="${len - 1}" width="7" height="5" rx="1" fill="#d4af37"/><circle cx="${x}" cy="${len + 4 + r}" r="${r}" fill="${c}"/><path d="M${x - r * 0.9} ${len + 4 + r}h${r * 1.8}" stroke="rgba(255,255,255,.35)" stroke-width="${r * 0.22}"/><ellipse cx="${x - r * 0.38}" cy="${len + 4 + r * 0.62}" rx="${r * 0.22}" ry="${r * 0.34}" fill="#fff" opacity=".55"/></g>`).join("")}</svg>`,
  Halloween: `<svg viewBox="0 0 320 120" preserveAspectRatio="xMaxYMid meet" aria-hidden="true">
    <circle cx="236" cy="50" r="38" fill="#ffe9b0" opacity=".95"/><circle cx="236" cy="50" r="52" fill="#ffe9b0" opacity=".12"/>
    <circle cx="222" cy="40" r="6" fill="#f3d58a"/><circle cx="248" cy="62" r="8" fill="#f3d58a"/><circle cx="250" cy="34" r="3.5" fill="#f3d58a"/>
    ${[[150, 30, 0.8], [182, 58, 0.55], [292, 22, 0.6]].map(([x, y, k], i) => `<g class="bat" style="animation-delay:-${i * 0.25}s"><path transform="translate(${x} ${y}) scale(${k}) translate(-20 0)" d="${BAT}" fill="#120a1a"/></g>`).join("")}
    <path d="M110 120q30-22 70-14t60 4 80-6V120z" fill="#120a1a"/>
    <path d="M150 112v-14q0-9 9-9t9 9v14zM196 110v-10q0-7 7-7t7 7v10zM262 108h4v-14h7v-4h-7v-6h-4v6h-7v4h7z" fill="#120a1a"/></svg>`,
  Easter: `<svg viewBox="0 0 320 120" preserveAspectRatio="xMaxYMid meet" aria-hidden="true">
    ${[[150, "#f48fb1"], [182, "#ffd54f"], [300, "#ce93d8"]].map(([x, c]) => `<path d="M${x} 120V84" stroke="#66bb6a" stroke-width="3"/><path d="M${x} 90q-10-6-12 4M${x} 100q10-6 12 3" stroke="#66bb6a" stroke-width="3" fill="none"/><path d="M${x - 9} 70q0 16 9 16t9-16l-4.5 5-4.5-8-4.5 8z" fill="${c}"/>`).join("")}
    <g class="hop"><ellipse cx="238" cy="96" rx="30" ry="24" fill="#fff"/><circle cx="210" cy="104" r="8" fill="#fff"/>
    <circle cx="258" cy="66" r="17" fill="#fff"/><ellipse cx="250" cy="34" rx="6" ry="20" fill="#fff" transform="rotate(-12 250 34)"/><ellipse cx="266" cy="36" rx="6" ry="20" fill="#fff" transform="rotate(10 266 36)"/>
    <ellipse cx="250" cy="35" rx="2.8" ry="14" fill="#f8bbd0" transform="rotate(-12 250 35)"/><ellipse cx="266" cy="37" rx="2.8" ry="14" fill="#f8bbd0" transform="rotate(10 266 37)"/>
    <circle cx="264" cy="63" r="2.4" fill="#5e3d99"/><ellipse cx="273" cy="70" rx="2.6" ry="2" fill="#f48fb1"/></g>
    <path d="M100 120q40-14 90-8t130-4V120z" fill="#a5d6a7"/></svg>`,
  Birthday: `<svg viewBox="0 0 320 120" preserveAspectRatio="xMaxYMid meet" aria-hidden="true">
    ${[[200, 40, "#ffd54f", 0], [236, 30, "#4fc3f7", 1], [272, 44, "#ffffff", 2], [300, 28, "#ce93d8", 3]].map(([x, y, c, i]) => `<g class="float" style="animation-delay:-${i * 0.8}s"><path d="M${x} ${y + 25}q-6 18 4 34t-2 40" stroke="rgba(255,255,255,.7)" stroke-width="1.2" fill="none"/><ellipse cx="${x}" cy="${y}" rx="17" ry="21" fill="${c}"/><path d="M${x - 3} ${y + 23}h6l-3-4z" fill="${c}"/><ellipse cx="${x - 6}" cy="${y - 8}" rx="4" ry="7" fill="#fff" opacity=".4" transform="rotate(-25 ${x - 6} ${y - 8})"/></g>`).join("")}
    <rect x="132" y="78" width="40" height="34" rx="3" fill="#4fc3f7"/><rect x="128" y="70" width="48" height="12" rx="3" fill="#29b6f6"/><path d="M149 70h6v42h-6z" fill="#ffd54f"/>
    <path d="M152 70q-14-14-18-4t18 4q14-14 18-4t-18 4z" fill="#ffd54f"/></svg>`,
  "Crate Day": `<svg viewBox="0 0 320 120" preserveAspectRatio="xMaxYMid meet" aria-hidden="true">
    <g class="spin" style="transform-origin:236px 32px"><circle cx="236" cy="32" r="17" fill="#ffd54f"/>${[...Array(12)].map((_, i) => { const a = (i * Math.PI) / 6; return `<path d="M${(236 + 22 * Math.cos(a)).toFixed(1)} ${(32 + 22 * Math.sin(a)).toFixed(1)}L${(236 + 30 * Math.cos(a)).toFixed(1)} ${(32 + 30 * Math.sin(a)).toFixed(1)}" stroke="#ffd54f" stroke-width="3" stroke-linecap="round"/>`; }).join("")}</g>
    <path d="M120 6q30 6 52 2" stroke="#4e342e" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M140 8q-4 6-10 8M158 8q2 7-2 12" stroke="#4e342e" stroke-width="1.8" fill="none"/>
    ${[[130, 18], [156, 22], [172, 10]].map(([x, y], i) => `<g class="float" style="animation-delay:-${i * 1.1}s">${[...Array(10)].map((_, j) => { const a = (j * Math.PI) / 5; return `<path d="M${x} ${y}l${(8 * Math.cos(a)).toFixed(1)} ${(8 * Math.sin(a)).toFixed(1)}" stroke="#e53935" stroke-width="1.6"/><circle cx="${(x + 8.5 * Math.cos(a)).toFixed(1)}" cy="${(y + 8.5 * Math.sin(a)).toFixed(1)}" r="1.3" fill="#ffd54f"/>`; }).join("")}<circle cx="${x}" cy="${y}" r="2.4" fill="#c62828"/></g>`).join("")}
    <path d="M100 120q40-18 100-12t120-8V120z" fill="#7cb342"/><path d="M150 120q50-10 170-14V120z" fill="#689f38"/>
    ${[[214, 104, -8], [232, 106, 6]].map(([x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r})"><ellipse rx="7" ry="13" fill="#1e88e5"/><ellipse rx="5" ry="11" fill="#90caf9"/><path d="M0 -6L-5 3M0 -6L5 3" stroke="#0d47a1" stroke-width="1.6" stroke-linecap="round"/></g>`).join("")}
    ${[[262, 104, 0], [280, 106, 0], [296, 112, -84]].map(([x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(.85)"><path d="${BOTTLE}" fill="#5a3410"/><path d="M-4,-31C-4,-35 -1.6,-37 -1.6,-42V-54" stroke="rgba(255,220,160,.5)" stroke-width="1.3" fill="none"/>${r ? "" : `<rect x="-4.4" y="-62.5" width="8.8" height="3.6" rx="1" fill="#d4a017"/>`}</g>`).join("")}
    <path transform="translate(306 116) rotate(30)" d="${capPath(4)}" fill="#d4a017"/></svg>`,
  Speakeasy: `<svg viewBox="0 0 320 120" preserveAspectRatio="xMaxYMid meet" aria-hidden="true">
    <g stroke="#d4af37" stroke-width="1" opacity=".22">${[...Array(13)].map((_, i) => { const a = Math.PI * i / 12; return `<path d="M236 120L${(236 - 130 * Math.cos(a)).toFixed(0)} ${(120 - 130 * Math.sin(a)).toFixed(0)}"/>`; }).join("")}</g>
    <path d="M120 58H320M120 104H320" stroke="#b8962e" stroke-width="2.4"/>
    ${[[136, 30, 9, "#3d5a2a"], [160, 22, 8, "#6b2a1a"], [182, 34, 10, "#c9a24a"], [206, 26, 7, "#2b3f55"], [258, 30, 9, "#7a2222"], [284, 20, 8, "#405a2e"], [304, 32, 9, "#a0632a"]].map(([x, h, r, c]) =>
      `<path d="M${x - r} 57v-${h - 10}q0-6 ${r * 0.6}-9v-9h${r * 0.8}v9q${r * 0.6} 3 ${r * 0.6} 9v${h - 10}z" fill="${c}" stroke="rgba(232,199,102,.55)" stroke-width=".8"/>`).join("")}
    ${[[144, "#d4af37"], [172, "#e8c766"], [216, "#b0413e"], [248, "#e8c766"], [292, "#d4af37"]].map(([x, c], i) =>
      `<g class="glint" style="animation-delay:-${i * 0.9}s"><path d="M${x - 9} 78h18l-9 12z" fill="none" stroke="${c}" stroke-width="1.4"/><path d="M${x} 90v12M${x - 6} 103h12" stroke="${c}" stroke-width="1.4"/></g>`).join("")}</svg>`,
};

// ---------------------------------------------------------------- cards
const svc = (hass, domain, service, data) => hass.callService(domain, service, data);

class SeasonalThemeCard extends HTMLElement {
  setConfig(c) {
    this._c = { entity: SELECT, effects_entity: EFFECTS, name_entity: BDAY_NAME, auto_entity: AUTO, title: "House theme", ...c };
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._k = "";
  }
  getCardSize() { return 4; }
  getGridOptions() { return { columns: 12, min_columns: 6, rows: "auto" }; }
  static getStubConfig() { return {}; }
  set hass(h) {
    this._h = h;
    const s = (e) => h.states[e]?.state;
    const k = [s(this._c.entity), s(this._c.effects_entity), s(this._c.name_entity), s(this._c.auto_entity), this._pending || ""].join("|");
    if (k !== this._k) { this._k = k; this._render(); }
  }
  _theme() {
    const s = this._h.states[this._c.entity]?.state;
    return this._pending || (THEMES[s] ? s : "Normal");
  }
  _pick(name) {
    const cur = this._theme();
    const next = name === cur && name !== "Normal" ? "Normal" : name;
    if (next === cur) return;
    // Into or out of the Speakeasy goes through the PIN door, if it's loaded.
    const se = window.__speakeasy;
    if (se && (next === "Speakeasy" || cur === "Speakeasy")) {
      se.door(next === "Speakeasy" ? "open" : "close", next);
      return;
    }
    this._pending = next;
    this._k = ""; this._render();
    svc(this._h, "input_select", "select_option", { entity_id: this._c.entity, option: next })
      .catch(() => {})
      .finally(() => setTimeout(() => { this._pending = null; this._k = ""; this.hass = this._h; }, 1500));
  }
  _render() {
    if (!this._h || !this.shadowRoot) return;
    const ent = this._h.states[this._c.entity];
    const cur = this._theme();
    const fx = this._h.states[this._c.effects_entity];
    const fxOn = fx?.state !== "off";
    const nm = this._h.states[this._c.name_entity];
    const au = this._h.states[this._c.auto_entity];
    const auOn = au?.state === "on";
    const missing = !ent;
    const tiles = ORDER.map((n) => {
      const t = THEMES[n], on = n === cur;
      return `<button class="tile${on ? " on" : ""}" data-t="${n}" aria-pressed="${on}" ${missing ? "disabled" : ""}>
        <span class="art" style="background:${t.swatch}"><ha-icon icon="${t.icon}"></ha-icon>${on ? '<span class="tick"><ha-icon icon="mdi:check-bold"></ha-icon></span>' : ""}</span>
        <span class="lbl">${n}</span><span class="sub">${on ? (n === "Normal" ? "Active" : t.gated ? "Open · tap to close (PIN)" : "On · tap to turn off") : t.blurb}</span></button>`;
    }).join("");
    const status = missing ? `Helper <code>${this._c.entity}</code> not found`
      : cur === "Normal" ? "Normal look on every screen" : `${cur} is on, on every screen and phone`;
    this.shadowRoot.innerHTML = `<style>${CARD_CSS}</style>
      <ha-card>
        <div class="hd"><ha-icon icon="mdi:palette"></ha-icon><div><div class="t">${this._c.title}</div><div class="s">${status}</div></div></div>
        <div class="grid">${tiles}</div>
        ${au ? `<div class="row">
          <ha-icon icon="mdi:calendar-star"></ha-icon><div class="rl"><div>Follow the calendar</div><div class="s">Christmas in December, Crate Day on the first Saturday of December, Easter week, Halloween 25 to 31 October, and birthdays on the day. A theme picked here stays until the next change.</div></div>
          <button class="sw au${auOn ? " on" : ""}" role="switch" aria-checked="${auOn}"><span></span></button>
        </div>` : ""}
        <div class="row">
          <ha-icon icon="mdi:creation"></ha-icon><div class="rl"><div>Animated effects</div><div class="s">Snow, bats, eggs, confetti, fizz. The colours stay either way.</div></div>
          <button class="sw fx${fxOn ? " on" : ""}" role="switch" aria-checked="${fxOn}" ${fx ? "" : "disabled"}><span></span></button>
        </div>
        ${cur === "Birthday" && nm ? `<div class="row"><ha-icon icon="mdi:account-heart"></ha-icon><div class="rl"><div>Whose birthday?</div><div class="s">Shown in the greeting. Leave blank for a plain Happy Birthday.</div></div>
          <input class="nm" type="text" maxlength="40" placeholder="Name" value="${(nm.state === "unknown" ? "" : nm.state).replace(/"/g, "&quot;")}"></div>` : ""}
      </ha-card>`;
    this.shadowRoot.querySelectorAll(".tile").forEach((b) => b.addEventListener("click", () => this._pick(b.dataset.t)));
    this.shadowRoot.querySelector(".sw.au")?.addEventListener("click", () =>
      svc(this._h, "input_boolean", auOn ? "turn_off" : "turn_on", { entity_id: this._c.auto_entity }));
    this.shadowRoot.querySelector(".sw.fx")?.addEventListener("click", () =>
      svc(this._h, "input_boolean", fxOn ? "turn_off" : "turn_on", { entity_id: this._c.effects_entity }));
    const inp = this.shadowRoot.querySelector(".nm");
    inp?.addEventListener("change", () => svc(this._h, "input_text", "set_value", { entity_id: this._c.name_entity, value: inp.value.trim() }));
  }
}

const CARD_CSS = `
:host{display:block}
ha-card{padding:16px;overflow:hidden}
.hd{display:flex;gap:12px;align-items:center;margin-bottom:14px}
.hd>ha-icon{color:var(--primary-color);--mdc-icon-size:28px}
.t{font-size:1.15em;font-weight:600;color:var(--primary-text-color)}
.s{font-size:.85em;color:var(--secondary-text-color);line-height:1.35}
code{font-size:.9em}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(112px,1fr));gap:10px}
.tile{all:unset;box-sizing:border-box;cursor:pointer;display:flex;flex-direction:column;border-radius:14px;
  border:1px solid var(--divider-color);background:var(--secondary-background-color);overflow:hidden;
  transition:transform .15s ease,box-shadow .2s ease,border-color .2s}
.tile:hover{transform:translateY(-2px)}
.tile:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}
.tile[disabled]{opacity:.5;cursor:default}
.tile.on{border-color:var(--primary-color);box-shadow:0 0 0 2px var(--primary-color),0 8px 22px -10px var(--primary-color)}
.art{position:relative;height:64px;display:flex;align-items:center;justify-content:center}
.art ha-icon{color:#fff;--mdc-icon-size:34px;filter:drop-shadow(0 2px 4px rgba(0,0,0,.35))}
.tile[data-t="Normal"] .art ha-icon{color:#01579b;filter:none}
.tick{position:absolute;top:6px;right:6px;width:22px;height:22px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 4px rgba(0,0,0,.3)}
.tick ha-icon{--mdc-icon-size:15px;color:var(--primary-color);filter:none}
.lbl{padding:8px 10px 0;font-weight:600;color:var(--primary-text-color)}
.sub{padding:2px 10px 10px;font-size:.78em;color:var(--secondary-text-color);line-height:1.3}
.tile.on .sub{color:var(--primary-color)}
.row{display:flex;align-items:center;gap:12px;margin-top:14px;padding-top:12px;border-top:1px solid var(--divider-color)}
.row>ha-icon{color:var(--secondary-text-color)}
.rl{flex:1;color:var(--primary-text-color)}
.sw{all:unset;cursor:pointer;width:42px;height:24px;border-radius:12px;background:var(--disabled-color,#9e9e9e);position:relative;transition:background .2s;flex:none}
.sw span{position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:left .2s;box-shadow:0 1px 3px rgba(0,0,0,.3)}
.sw.on{background:var(--primary-color)}.sw.on span{left:21px}
.sw:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}
.nm{font:inherit;color:var(--primary-text-color);background:var(--secondary-background-color);border:1px solid var(--divider-color);border-radius:8px;padding:8px 10px;width:140px}
.nm:focus{outline:none;border-color:var(--primary-color)}
`;

const BANNER = {
  Christmas: { bg: "linear-gradient(120deg,#123a22 0%,#1f5130 45%,#8e1b1b 100%)", ink: "#fff8e6", sub: "#f6dda0" },
  Halloween: { bg: "linear-gradient(120deg,#120a1a 0%,#2d1240 50%,#7a2f00 100%)", ink: "#ffb347", sub: "#e0c9ff" },
  Easter: { bg: "linear-gradient(120deg,#ede4fb 0%,#fde3ee 50%,#dff4f7 100%)", ink: "#5e3d99", sub: "#3f7f78" },
  Birthday: { bg: "linear-gradient(120deg,#8e1450 0%,#d81b60 50%,#ff8f00 100%)", ink: "#ffffff", sub: "#ffe9a8" },
  "Crate Day": { bg: "linear-gradient(120deg,#1e1006 0%,#4a2a0c 45%,#b06c12 100%)", ink: "#ffd77a", sub: "#fff1d0" },
  Speakeasy: { bg: "linear-gradient(120deg,#070605 0%,#17130c 50%,#3a2c10 100%)", ink: "#e8c766", sub: "#cdb88c" },
};

class SeasonalBannerCard extends HTMLElement {
  setConfig(c) {
    this._c = { entity: SELECT, name_entity: BDAY_NAME, ...c };
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
  }
  getCardSize() { return 2; }
  getGridOptions() { return { columns: "full", rows: "auto" }; }
  connectedCallback() { this._iv = setInterval(() => { this._k = ""; if (this._h) this.hass = this._h; }, 600000); }
  disconnectedCallback() { clearInterval(this._iv); }
  set hass(h) {
    this._h = h;
    const name = currentTheme(h);
    let who = h.states[this._c.name_entity]?.state;
    if (name === "Speakeasy") {
      const ses = String(h.states[SE_SESSION]?.state || "").split("|");
      who = `${ses[0] === "open" ? ses[1] || "" : ""}|${h.states[SE_LAST]?.state || ""}`;
    }
    const k = `${name}|${who}|${new Date().toDateString()}`;
    if (k === this._k) return;
    this._k = k;
    if (name === "Normal") { this.shadowRoot.innerHTML = ""; this.style.display = "none"; return; }
    this.style.display = "";
    const g = greeting(name, who === "unknown" ? "" : who), b = BANNER[name], t = THEMES[name];
    // Reuse the wallpaper's pattern tile: the dark variant (pale marks) on the
    // dark banners, the light one on Easter's pastel banner.
    const layers = t.wall(name !== "Easter").split(", ");
    const wall = layers[name === "Halloween" ? 1 : 0].replace(/ 0 0 \/.*$/, "");
    const tile = name === "Speakeasy" ? "60px 60px" : "260px 260px";
    this.shadowRoot.innerHTML = `<style>${BANNER_CSS}</style>
      <ha-card class="b" style="--bb:${b.bg};--ink:${b.ink};--sub:${b.sub};--font:${t.font};--fw:${t.weight}">
        <div class="pat" style="background-image:${wall};background-size:${tile}"></div>
        <div class="scene">${SCENE[name]}</div>
        <div class="art">${ART[name]}</div>
        <div class="txt"><div class="hello">${g.title.replace(/</g, "&lt;")}</div><div class="when">${g.sub}</div></div>
      </ha-card>`;
  }
}

const BANNER_CSS = `
:host{display:block}
ha-card.b{position:relative;overflow:hidden;display:flex;align-items:center;gap:18px;padding:14px 22px;min-height:104px;
  background:var(--bb)!important;border:none;color:var(--ink)}
.pat{position:absolute;inset:0;background-size:260px 260px;opacity:.9;pointer-events:none}
.art{position:relative;flex:none;width:92px;height:92px}
.scene{position:absolute;right:0;top:0;bottom:0;width:min(46%,420px);pointer-events:none}
.scene svg{width:100%;height:100%;display:block}
.swing{animation:swing 4.5s ease-in-out infinite}
.bat{animation:batf .5s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:center}
.hop{animation:hop 5s ease-in-out infinite}
.float{animation:float 4s ease-in-out infinite}
.glint{animation:glint 4.5s ease-in-out infinite}
.olive{animation:float 3.6s ease-in-out infinite}
.spin{animation:spin 40s linear infinite}
.drip circle{animation:drip 3.2s ease-in infinite}.drip circle:nth-child(2){animation-delay:-1.1s}.drip circle:nth-child(3){animation-delay:-2.2s}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes drip{0%{transform:translateY(0);opacity:0}15%{opacity:.85}100%{transform:translateY(10px);opacity:0}}
@keyframes glint{0%,100%{opacity:.55}50%{opacity:1}}
@keyframes swing{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}
@keyframes batf{from{transform:scaleY(1)}to{transform:scaleY(.45)}}
@keyframes hop{0%,80%,100%{transform:translateY(0)}86%{transform:translateY(-10px)}92%{transform:translateY(0)}}
@keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
.art svg{width:100%;height:100%;filter:drop-shadow(0 4px 10px rgba(0,0,0,.25))}
.txt{position:relative;min-width:0}
.hello{font-family:var(--font);font-weight:var(--fw);font-size:clamp(28px,4.2vw,46px);line-height:1.08;color:var(--ink);text-shadow:0 2px 12px rgba(0,0,0,.18)}
.when{margin-top:4px;font-size:clamp(14px,1.6vw,18px);font-weight:500;color:var(--sub);letter-spacing:.2px}
.tw circle{animation:tw 2.4s ease-in-out infinite}
.tw circle:nth-child(2n){animation-delay:-1.2s}.tw circle:nth-child(3n){animation-delay:-.6s}
.star{transform-origin:50px 13px;animation:pulse 3s ease-in-out infinite}
.flicker{animation:flick 1.8s steps(1) infinite, glow 3.2s ease-in-out infinite}
.flame path{transform-box:fill-box;transform-origin:50% 100%;animation:flame .9s ease-in-out infinite alternate}
.flame path:nth-child(2){animation-delay:-.3s}.flame path:nth-child(3){animation-delay:-.6s}
@keyframes tw{0%,100%{opacity:1}50%{opacity:.35}}
@keyframes pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.15)}}
@keyframes glow{0%,100%{opacity:1}50%{opacity:.7}}
@keyframes flick{0%,100%{fill:#ffe082}47%{fill:#ffd54f}52%{fill:#fff3c4}}
@keyframes flame{from{transform:scale(1,1) rotate(-3deg)}to{transform:scale(.85,1.12) rotate(3deg)}}
ha-card.b{container-type:inline-size}
@container (max-width:620px){.scene{display:none}}
@media (max-width:520px){ha-card.b{padding:12px 14px;gap:12px;min-height:84px}.art{width:68px;height:68px}}
@media (prefers-reduced-motion: reduce){*{animation:none!important}}
`;

if (!customElements.get("seasonal-theme-card")) customElements.define("seasonal-theme-card", SeasonalThemeCard);
if (!customElements.get("seasonal-banner-card")) customElements.define("seasonal-banner-card", SeasonalBannerCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "seasonal-theme-card")) {
  window.customCards.push(
    { type: "seasonal-theme-card", name: "Seasonal theme buttons", description: "Pick the house-wide seasonal theme" },
    { type: "seasonal-banner-card", name: "Seasonal banner", description: "Greeting and countdown for the active theme" },
  );
}
