/* orchard-conditions-card  (v1.1, 4 December 2026)
 *
 * v1.2: fire danger is a step line across Low … Extreme lanes, like pollen;
 *       tomorrow's forecast level is dashed.
 * v1.1.1: landmark moons are no longer enlarged; the gold pill marks them.
 * v1.1: the UV row shows the day's peak UV index as a number, coloured on the
 * WHO / NIWA scale (low, moderate, high, very high, extreme), from Open-Meteo
 * daily uv_index_max at HA's home coordinates (no key; NIWA's UV API needs
 * one). Past days and tomorrow's forecast come from one call, cached for an
 * hour. Without Open-Meteo it falls back to MetService's burn-risk flag.
 * The moon row has an emoji every day; the four landmark nights (new, first
 * quarter, full, last quarter) sit on a gold pill and are drawn larger. Moon
 * emoji are mirrored in the southern hemisphere so they match the sky.
 *
 * Replaces the four tiles in Garden › Orchard conditions (frost, pollen, fire
 * danger, moon). Those tiles opened Home Assistant's default history for an
 * enum sensor: one long coloured bar per state, broken by "unavailable" every
 * time the MetService integration reloaded, with no sense of days, and the
 * pollen species hidden in attributes. This card draws the same sensors the
 * way an orchard log sheet would.
 *
 *   Now        chips for tonight's frost, pollen (with the species that are
 *              high / moderate), fire danger today → tomorrow, UV and moon.
 *   Day strip  one column per day, one row per condition. Each cell is that
 *              day's worst level, so a reload blip never shows. The last
 *              column is the forecast (dashed), from low_temperature_tomorrow
 *              and the fire danger "tomorrow" attribute.
 *   Species    pollen by species: each species MetService lists, coloured by
 *              its level that day (low / moderate / high, dashed = imminent).
 *              The overall pollen level barely moves (high all spring); the
 *              species are what change, so they get their own grid.
 *   Lows       daily low-to-high temperature bars from long-term statistics,
 *              with the frost warning line, so cold nights stand out.
 *   Detail     tap any day to read it in words.
 *
 * Range 7 / 14 / 30 / 60 days, remembered per screen. Temperature comes from
 * long-term statistics, so it goes back further than the recorder's state
 * history; enum rows show "no data" beyond what the recorder keeps.
 *
 * Config:
 *   type: custom:orchard-conditions-card
 *   days: 14                     # default range
 *   pollen: sensor.hamilton_pollen
 *   fire: sensor.hamilton_fire_danger
 *   uv: sensor.hamilton_uv_index
 *   moon: sensor.hamilton_moon_phase
 *   temperature: sensor.hamilton_temperature
 *   low_tomorrow: sensor.hamilton_low_temperature_tomorrow
 *   high_tomorrow: sensor.hamilton_high_temperature_tomorrow
 *   frost_warn: 3                # amber at or below
 *   frost_alarm: 0               # red at or below
 *   demo: true                   # synthetic data, for previews
 */
(() => {
const OCC_VERSION = "1.2";
const DAY = 86400000;

const LEVELS = {
  pollen: { order: ["none", "low", "moderate", "high"],
    label: { none: "None", low: "Low", moderate: "Moderate", high: "High" },
    color: { none: "var(--occ-none)", low: "#8cc56b", moderate: "#f2b33d", high: "#e5603b" } },
  // NZ Fire and Emergency signage colours
  fire: { order: ["low", "moderate", "high", "very_high", "extreme"],
    label: { low: "Low", moderate: "Moderate", high: "High", very_high: "Very high", extreme: "Extreme" },
    color: { low: "#3e9b4f", moderate: "#2f7fd0", high: "#f0c419", very_high: "#ec7a1c", extreme: "#d23131" } },
  uv: { order: ["low", "not_dangerous", "dangerous_later", "dangerous"],
    rank: { low: 0, not_dangerous: 0, dangerous_later: 0, dangerous: 1 },
    label: { 0: "Safe all day", 1: "Burn risk" },
    color: { 0: "var(--occ-none)", 1: "#9b59d0" } },
};
// WHO UV index categories, as NIWA uses them
const UVI = [[3, "Low", "#3ea72d", "#fff"], [6, "Moderate", "#f4d10b", "#3a3000"], [8, "High", "#f18b00", "#fff"], [11, "Very high", "#e53210", "#fff"], [99, "Extreme", "#9b4dca", "#fff"]];
const uviCat = (v) => UVI.find(([lim]) => v < lim);
const OM_CACHE = new Map();
const MOON = [
  ["🌑", "New moon"], ["🌒", "Waxing crescent"], ["🌓", "First quarter"], ["🌔", "Waxing gibbous"],
  ["🌕", "Full moon"], ["🌖", "Waning gibbous"], ["🌗", "Last quarter"], ["🌘", "Waning crescent"],
];
const MOON_STATE = ["new_moon", "waxing_crescent", "first_quarter", "waxing_gibbous", "full_moon", "waning_gibbous", "last_quarter", "waning_crescent"];
const BAD = new Set(["unavailable", "unknown", "", null, undefined]);
const RANGES = [7, 14, 30, 60];

const STYLE = `
:host { display:block; --occ-none: rgba(127,127,127,.16); --occ-grid: rgba(127,127,127,.22); }
ha-card { padding:14px 14px 12px; overflow:hidden; }
.top { display:flex; align-items:center; gap:8px; margin-bottom:10px; }
.title { font-size:16px; font-weight:600; flex:1; }
.seg { display:flex; border:1px solid var(--divider-color); border-radius:999px; overflow:hidden; }
.seg button { all:unset; cursor:pointer; padding:4px 9px; font-size:12px; color:var(--secondary-text-color); }
.seg button.on { background:var(--primary-color); color:var(--text-primary-color, #fff); }
.chips { display:grid; grid-template-columns:repeat(auto-fill,minmax(150px,1fr)); gap:6px; margin-bottom:14px; }
.chip { display:flex; gap:9px; align-items:center; padding:7px 9px; border-radius:12px; background:var(--secondary-background-color, rgba(127,127,127,.08)); cursor:pointer; }
.dot { flex:none; width:28px; height:28px; border-radius:50%; display:grid; place-items:center; font-size:15px; color:#fff; }
.chip.wide { grid-column:1/-1; align-items:flex-start; }
.chip .k { font-size:10px; color:var(--secondary-text-color); text-transform:uppercase; letter-spacing:.04em; }
.chip .v { font-size:14px; font-weight:600; line-height:1.25; }
.chip .s { font-size:12px; color:var(--secondary-text-color); line-height:1.3; margin-top:2px; }
.strip { display:grid; gap:3px 2px; align-items:center; user-select:none; }
.lab { font-size:12px; color:var(--secondary-text-color); white-space:nowrap; padding-right:6px; overflow:hidden; text-overflow:ellipsis; }
.hd { font-size:10px; color:var(--secondary-text-color); text-align:center; line-height:1.1; overflow:visible; white-space:nowrap; }
.hd.today { color:var(--primary-text-color); font-weight:700; }
.c { height:22px; border-radius:4px; background:var(--occ-none); position:relative; cursor:pointer; display:grid; place-items:center; font-size:10px; font-weight:600; color:#fff; overflow:hidden; }
.c.nd { background:repeating-linear-gradient(45deg, transparent 0 3px, var(--occ-grid) 3px 4px); }
.c.fc { outline:1.5px dashed var(--secondary-text-color); outline-offset:-1.5px; opacity:.85; }
.c.sel { box-shadow:0 0 0 2px var(--primary-text-color); z-index:1; }
.c.moon { background:none; font-size:13px; overflow:visible; opacity:.7; }
.c.moon.lm { opacity:1; }
.c.moon.lm.pill { background:rgba(242,179,61,.28); box-shadow:inset 0 0 0 1.5px rgba(242,179,61,.8); }
.flip { display:inline-block; transform:scaleX(-1); }
.c.imm { background:none; outline:1.5px dashed #f2b33d; outline-offset:-1.5px; }
.sp { font-size:11px; }
.more { all:unset; cursor:pointer; font-size:12px; color:var(--primary-color); margin-top:6px; display:inline-block; }
.col.sel { }
.legend { display:flex; flex-wrap:wrap; gap:4px 12px; margin:8px 0 2px; font-size:11px; color:var(--secondary-text-color); }
.legend i { display:inline-block; width:10px; height:10px; border-radius:3px; margin-right:4px; vertical-align:-1px; }
.sec { font-size:12px; font-weight:600; color:var(--secondary-text-color); margin:14px 0 4px; display:flex; justify-content:space-between; gap:8px; }
.sec span:last-child { font-weight:400; }
svg { display:block; width:100%; overflow:visible; }
svg text { font-size:10px; fill:var(--secondary-text-color); paint-order:stroke; stroke:var(--card-background-color, var(--ha-card-background, #fff)); stroke-width:3px; stroke-linejoin:round; }
.detail { margin-top:10px; padding:10px 12px; border-radius:12px; background:var(--secondary-background-color, rgba(127,127,127,.08)); font-size:13px; line-height:1.5; }
.detail b { font-weight:600; }
.detail .row { display:flex; gap:8px; }
.detail .row span:first-child { color:var(--secondary-text-color); min-width:70px; }
.sum { font-size:12px; color:var(--secondary-text-color); margin-top:8px; line-height:1.45; }
.err { color:var(--error-color); font-size:12px; }
`;

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const midnight = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const addDays = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
const fmtDay = (t, o = { weekday: "short", day: "numeric", month: "short" }) => new Date(t).toLocaleDateString(undefined, o);

function moonAt(t) {
  const syn = 29.530588853, ref = Date.UTC(2000, 0, 6, 18, 14);
  const age = ((((t - ref) / DAY) % syn) + syn) % syn;
  return { age, idx: Math.floor((age / syn) * 8 + 0.5) % 8 };
}
// Index (0 new, 2 first quarter, 4 full, 6 last quarter) if that exact phase
// falls inside the local day starting at t, else null.
function landmark(t) {
  const syn = 29.530588853, a = moonAt(t).age, b = moonAt(addDays(t, 1)).age;
  if (b < a) return 0;
  for (const k of [1, 2, 3]) { const x = (k * syn) / 4; if (a < x && x <= b) return k * 2; }
  return null;
}

class OrchardConditionsCard extends HTMLElement {
  setConfig(c) {
    this._c = Object.assign({
      days: 14, pollen: "sensor.hamilton_pollen", fire: "sensor.hamilton_fire_danger",
      uv: "sensor.hamilton_uv_index", moon: "sensor.hamilton_moon_phase",
      temperature: "sensor.hamilton_temperature",
      low_tomorrow: "sensor.hamilton_low_temperature_tomorrow",
      high_tomorrow: "sensor.hamilton_high_temperature_tomorrow",
      frost_warn: 3, frost_alarm: 0, title: "Orchard conditions", uv_source: "open-meteo",
    }, c || {});
    let saved = null;
    try { saved = parseInt(localStorage.getItem("occ-range"), 10); } catch (e) { /* private mode */ }
    this._days = RANGES.includes(saved) ? saved : this._c.days;
    this._sel = null;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._data = null; this._fetchedFor = 0;
  }
  set hass(h) {
    const first = !this._hass;
    this._hass = h;
    const now = Date.now();
    if (first || now - this._fetchedFor > 15 * 60 * 1000) { this._fetchedFor = now; this._load(); return; }
    // only redraw when one of our own entities changed, not on every HA update
    const c = this._c;
    const key = [c.pollen, c.fire, c.uv, c.moon, c.low_tomorrow, c.high_tomorrow].map((id) => h.states[id]?.last_updated).join("|");
    if (key !== this._key) { this._key = key; this._render(); }
  }
  getCardSize() { return 8; }
  getGridOptions() { return { columns: 12, min_columns: 6, rows: "auto" }; }
  static getStubConfig() { return {}; }
  connectedCallback() {
    if (!this._ro && window.ResizeObserver) {
      this._ro = new ResizeObserver(() => { const w = this.clientWidth; if (Math.abs(w - (this._w || 0)) > 4) { this._w = w; this._render(); } });
      this._ro.observe(this);
    }
  }
  disconnectedCallback() { if (this._ro) { this._ro.disconnect(); this._ro = null; } }

  _moonGlyph(e) {
    const lat = this._c.latitude ?? this._hass?.config?.latitude;
    return lat < 0 ? `<span class="flip">${e}</span>` : e;
  }

  // ---------- data ----------
  async _load() {
    const maxDays = 60;
    const end = Date.now();
    const start = addDays(midnight(end), -(maxDays - 1));
    try {
      const d = this._c.demo ? this._demo(start, end) : await this._fetch(start, end);
      this._data = d; this._err = null;
    } catch (e) { this._err = String(e && e.message || e); }
    this._render();
  }

  async _fetch(start, end) {
    const h = this._hass, c = this._c;
    const iso = (t) => new Date(t).toISOString();
    const enums = [c.pollen, c.fire, c.uv].filter(Boolean);
    const today0 = midnight(end);
    const [hist, stats, todayT, om] = await Promise.all([
      h.callWS({ type: "history/history_during_period", start_time: iso(start), end_time: iso(end),
        entity_ids: enums, minimal_response: false, no_attributes: false, significant_changes_only: false }),
      c.temperature ? h.callWS({ type: "recorder/statistics_during_period", start_time: iso(start), end_time: iso(end),
        statistic_ids: [c.temperature], period: "day", types: ["min", "max", "mean"] }) : Promise.resolve({}),
      // today's day statistic only exists once the day is over, so read today from state history
      c.temperature ? h.callWS({ type: "history/history_during_period", start_time: iso(today0), end_time: iso(end),
        entity_ids: [c.temperature], minimal_response: true, no_attributes: true }) : Promise.resolve({}),
      c.uv_source === "open-meteo" ? this._openMeteo().catch(() => null) : Promise.resolve(null),
    ]);
    const rows = (id) => (hist[id] || []).map((e) => ({ s: e.s, a: e.a, t: (e.lu ?? e.lc) * 1000 }));
    // a day where min equals max is a sensor that stopped updating, not weather
    const temp = (stats[c.temperature] || []).filter((r) => r.min != null && r.max - r.min >= 0.2)
      .map((r) => ({ t: typeof r.start === "number" ? r.start : Date.parse(r.start), min: r.min, max: r.max, mean: r.mean }));
    const tv = (todayT[c.temperature] || []).map((e) => parseFloat(e.s)).filter((v) => !isNaN(v));
    if (tv.length && !temp.some((r) => midnight(r.t) === today0)) temp.push({ t: today0, min: Math.min(...tv), max: Math.max(...tv), partial: true });
    return { start, end, pollen: rows(c.pollen), fire: rows(c.fire), uv: rows(c.uv), temp, uvi: om };
  }

  // Daily peak UV index, past 60 days and tomorrow, keyed by local midnight.
  async _openMeteo() {
    const h = this._hass, c = this._c;
    const lat = c.latitude ?? h.config.latitude, lon = c.longitude ?? h.config.longitude;
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=uv_index_max&past_days=60&forecast_days=2&timezone=auto`;
    const hit = OM_CACHE.get(url);
    if (hit && Date.now() - hit.t < 3600e3) return hit.data;
    const j = await (await fetch(url)).json();
    const data = {};
    (j.daily?.time || []).forEach((d, i) => { const v = j.daily.uv_index_max[i]; if (v != null) { const [Y, M, D] = d.split("-").map(Number); data[new Date(Y, M - 1, D).getTime()] = v; } });
    OM_CACHE.set(url, { t: Date.now(), data });
    return data;
  }

  // Worst level per local day. A state counts for a day if it was in force at
  // any moment of it; unavailable/unknown never count, so reload gaps vanish.
  _byDay(list, key, days0, n) {
    const L = LEVELS[key];
    const rank = (s) => (L.rank ? L.rank[s] : L.order.indexOf(s));
    const out = Array.from({ length: n }, () => null);
    const good = list.filter((e) => !BAD.has(e.s) && rank(e.s) >= 0);
    if (!good.length) return out;
    for (let i = 0; i < n; i++) {
      const a = days0[i], b = addDays(a, 1);
      let best = null, attrs = null;
      // state in force at the start of the day = last good entry before a
      let prev = null;
      for (const e of good) { if (e.t <= a) prev = e; else break; }
      const cands = good.filter((e) => e.t > a && e.t < b);
      if (prev) cands.unshift(prev);
      // the first-ever sample only counts from its own day
      for (const e of cands) {
        const r = rank(e.s);
        if (best === null || r > best) best = r;
        if (e.a && Object.keys(e.a).length) attrs = e.a;
      }
      if (best !== null) out[i] = { r: best, s: L.rank ? best : L.order[best], a: attrs };
    }
    // days before the first sample the recorder has: no data
    const firstT = good[0].t;
    for (let i = 0; i < n; i++) if (addDays(days0[i], 1) <= firstT) out[i] = null;
    return out;
  }

  // ---------- render ----------
  _render() {
    const root = this.shadowRoot; if (!root || !this._c) return;
    const h = this._hass, c = this._c;
    if (!h) return;
    const st = (id) => (id && h.states[id]) || null;
    const width = this.clientWidth || 400;

    const today0 = midnight(Date.now());
    const n = this._days;
    const days0 = Array.from({ length: n }, (_, i) => addDays(today0, i - (n - 1)));
    const d = this._data;

    // --- now chips ---
    const low = parseFloat(st(c.low_tomorrow)?.state);
    const fireS = st(c.fire), polS = st(c.pollen), uvS = st(c.uv), moonS = st(c.moon);
    const frostCol = (v) => (isNaN(v) ? "var(--occ-none)" : v <= c.frost_alarm ? "#d23131" : v <= c.frost_warn ? "#ec7a1c" : "#3e9b4f");
    const frostTxt = isNaN(low) ? "No forecast" : low <= c.frost_alarm ? "Frost tonight" : low <= c.frost_warn ? "Frost risk tonight" : "No frost expected";
    const pol = polS && !BAD.has(polS.state) ? polS.state : null;
    const polA = polS?.attributes || {};
    const polSpecies = (polA.high_allergens && pol === "high") ? polA.high_allergens : (polA.moderate_allergens && (pol === "moderate" || pol === "high")) ? polA.moderate_allergens : polA.low_allergens || "";
    const fire = fireS && !BAD.has(fireS.state) ? fireS.state : null;
    const fireTom = (fireS?.attributes?.tomorrow || "").toLowerCase().replace(/\s+/g, "_");
    const uv = uvS?.state;
    const m = moonAt(Date.now());
    const moonIdx = moonS && MOON_STATE.includes(moonS.state) ? MOON_STATE.indexOf(moonS.state) : m.idx;
    const nextAt = moonS?.attributes?.next_phase_at;
    const nextName = moonS?.attributes?.next_phase;

    const chip = (key, icon, color, k, v, s, cls = "") =>
      `<div class="chip ${cls}" data-more="${esc(key)}"><div class="dot" style="background:${color}">${icon}</div><div><div class="k">${esc(k)}</div><div class="v">${esc(v)}</div>${s ? `<div class="s">${esc(s)}</div>` : ""}</div></div>`;
    const chips = [
      chip(c.low_tomorrow, isNaN(low) || low > c.frost_warn ? "🌡️" : "❄️", frostCol(low), "Tonight", frostTxt,
        isNaN(low) ? "" : `Low ${Math.round(low)}° · citrus and feijoa feel this`),
      chip(c.pollen, "🌼", pol ? LEVELS.pollen.color[pol] : "var(--occ-none)", "Pollen", pol ? LEVELS.pollen.label[pol] : "No data",
        [polSpecies && `${pol === "high" && polA.high_allergens ? "High" : "Mainly"}: ${polSpecies}`, polA.moderate_allergens && pol === "high" && polA.high_allergens ? `moderate: ${polA.moderate_allergens}` : "", polA.imminent_allergens ? `coming: ${polA.imminent_allergens}` : ""].filter(Boolean).join(" · "), "wide"),
      chip(c.fire, "🔥", fire ? LEVELS.fire.color[fire] : "var(--occ-none)", "Fire danger", fire ? LEVELS.fire.label[fire] : "No data",
        fireTom && LEVELS.fire.label[fireTom] ? `Tomorrow ${LEVELS.fire.label[fireTom]}` : ""),
      (() => {
        const v = d?.uvi?.[today0], cat = v != null ? uviCat(v) : null;
        const now = uv === "dangerous" ? "burn risk now" : uv === "dangerous_later" ? "burn risk later today" : uv && !BAD.has(uv) ? "safe now" : "";
        return cat ? chip(c.uv, "☀️", cat[2], "UV index today", `${Math.round(v)} · ${cat[1]}`, now ? cap(now) : "")
          : chip(c.uv, "☀️", uv === "dangerous" || uv === "dangerous_later" ? LEVELS.uv.color[1] : "var(--occ-none)", "UV", now ? cap(now) : "No data", "");
      })(),
      chip(c.moon, this._moonGlyph(MOON[moonIdx][0]), "transparent", "Moon", MOON[moonIdx][1],
        nextAt ? `${cap(nextName || "next")} moon ${fmtDay(Date.parse(nextAt), { weekday: "short", day: "numeric", month: "short" })}` : ""),
    ].join("");

    // --- strip ---
    let body = "";
    if (this._err) body = `<div class="err">Could not read history: ${esc(this._err)}</div>`;
    else if (!d) body = `<div class="sum">Loading history…</div>`;
    else body = this._strip(days0, today0, width, { low, fireTom }) ;

    const seg = RANGES.map((r) => `<button data-r="${r}" class="${r === n ? "on" : ""}">${r}d</button>`).join("");
    root.innerHTML = `<style>${STYLE}</style><ha-card>
      <div class="top"><div class="title">${esc(c.title)}</div><div class="seg">${seg}</div></div>
      <div class="chips">${chips}</div>${body}</ha-card>`;

    root.querySelectorAll(".seg button").forEach((b) => b.addEventListener("click", (e) => {
      e.stopPropagation();
      this._days = parseInt(b.dataset.r, 10); this._sel = null;
      try { localStorage.setItem("occ-range", String(this._days)); } catch (err) { /* ignore */ }
      this._render();
    }));
    root.querySelectorAll("[data-i]").forEach((el) => el.addEventListener("click", () => {
      const i = parseInt(el.dataset.i, 10); this._sel = this._sel === i ? null : i; this._render();
    }));
    root.querySelectorAll("svg[data-n]").forEach((sv) => sv.addEventListener("click", (e) => {
      const b = sv.getBoundingClientRect(), W = +sv.dataset.w, lab = +sv.dataset.lab, N = +sv.dataset.n;
      const px = ((e.clientX - b.left) / b.width) * W; if (px < lab) return;
      const i = Math.floor((px - lab) / ((W - lab) / N)); if (i >= 0 && i < N) { this._sel = this._sel === i ? null : i; this._render(); }
    }));
    root.querySelectorAll("[data-sp]").forEach((el) => el.addEventListener("click", () => { this._allSp = !this._allSp; this._render(); }));
    root.querySelectorAll("[data-more]").forEach((el) => el.addEventListener("click", () => {
      const ev = new Event("hass-more-info", { bubbles: true, composed: true });
      ev.detail = { entityId: el.dataset.more }; this.dispatchEvent(ev);
    }));
  }

  _strip(days0, today0, width, fc) {
    const c = this._c, d = this._data, n = days0.length;
    const pol = this._byDay(d.pollen, "pollen", days0, n);
    const fire = this._byDay(d.fire, "fire", days0, n);
    const uv = this._byDay(d.uv, "uv", days0, n);
    const tmap = new Map(d.temp.map((r) => [midnight(r.t), r]));
    const temp = days0.map((t) => tmap.get(t) || null);
    const N = n + 1; // + forecast column
    const labW = width < 420 ? 80 : 100;
    const colW = (width - 28 - labW) / N;
    const showNum = colW >= 17;
    const hdEvery = colW >= 22 ? 1 : colW >= 13 ? 2 : colW >= 8 ? 7 : 14;
    const sel = this._sel;
    const isSel = (i) => sel === i;
    const tomorrow0 = addDays(today0, 1);

    const hd = days0.map((t, i) => {
      const dt = new Date(t), first = i === 0 || dt.getDate() === 1;
      const show = i === n - 1 || (n - 1 - i) % hdEvery === 0;
      const txt = !show ? "" : colW >= 22 ? `${dt.toLocaleDateString(undefined, { weekday: "narrow" })}<br>${dt.getDate()}` : `${dt.getDate()}${first && colW < 22 ? "" : ""}`;
      return `<div class="hd ${i === n - 1 ? "today" : ""}">${i === n - 1 && colW < 22 ? new Date(t).getDate() : txt}</div>`;
    }).join("") + `<div class="hd">${colW >= 22 ? `${new Date(tomorrow0).toLocaleDateString(undefined, { weekday: "narrow" })}<br>${new Date(tomorrow0).getDate()}` : ""}</div>`;

    const cell = (i, color, txt, extra = "", title = "") =>
      `<div class="c ${extra} ${isSel(i) ? "sel" : ""}" data-i="${i}" style="${color ? `background:${color}` : ""}" title="${esc(title)}">${txt}</div>`;
    const nd = (i) => cell(i, "", "", "nd", "No data");

    const row = (label, cells) => `<div class="lab">${label}</div>${cells}`;
    const polCells = pol.map((v, i) => (v ? cell(i, LEVELS.pollen.color[v.s], showNum ? v.s[0].toUpperCase() : "", "", LEVELS.pollen.label[v.s]) : nd(i))).join("") + `<div></div>`;
    const fireCells = fire.map((v, i) => (v ? cell(i, LEVELS.fire.color[v.s], "", "", LEVELS.fire.label[v.s]) : nd(i))).join("") +
      (LEVELS.fire.color[fc.fireTom] ? cell(n, LEVELS.fire.color[fc.fireTom], "", "fc", `Tomorrow ${LEVELS.fire.label[fc.fireTom]}`) : `<div></div>`);
    const U = d.uvi;
    const uvCell = (i, v, extra = "") => { const k = uviCat(v); return `<div class="c ${extra} ${isSel(i) ? "sel" : ""}" data-i="${i}" style="background:${k[2]};color:${k[3]}" title="UV ${v.toFixed(1)} ${k[1]}">${colW >= 13 ? Math.round(v) : ""}</div>`; };
    const uvCells = U
      ? days0.map((t, i) => (U[t] != null ? uvCell(i, U[t]) : nd(i))).join("") + (U[tomorrow0] != null ? uvCell(n, U[tomorrow0], "fc") : `<div></div>`)
      : uv.map((v, i) => (v ? cell(i, LEVELS.uv.color[v.r], "", "", LEVELS.uv.label[v.r]) : nd(i))).join("") + `<div></div>`;
    const frostCol = (v) => (v <= c.frost_alarm ? "#d23131" : v <= c.frost_warn ? "#ec7a1c" : v <= 8 ? "#4f8fc9" : v <= 12 ? "#6aa6d6" : "#93bfe2");
    const lowCells = temp.map((v, i) => (v && v.min != null ? cell(i, frostCol(v.min), showNum ? Math.round(v.min) : "", "", `Low ${v.min.toFixed(1)}°`) : nd(i))).join("") +
      (!isNaN(fc.low) ? cell(n, frostCol(fc.low), showNum ? Math.round(fc.low) : "", "fc", `Forecast low ${fc.low}°`) : `<div></div>`);
    const moonCells = days0.map((t, i) => {
      const lm = landmark(t), mm = moonAt(t + DAY / 2);
      const k = lm ?? mm.idx;
      // every day gets its phase; on a narrow strip only the landmarks fit
      const txt = lm !== null || colW >= 13 ? this._moonGlyph(MOON[k][0]) : "";
      return `<div class="c moon ${lm !== null ? `lm ${colW >= 13 ? "pill" : ""}` : ""} ${isSel(i) ? "sel" : ""}" data-i="${i}" title="${MOON[k][1]}">${txt}</div>`;
    }).join("") + `<div></div>`;

    const species = this._species(days0, width, labW, N);
    const grid = `<div class="strip" style="grid-template-columns:${labW}px repeat(${N}, minmax(0,1fr))">
      <div></div>${hd}
      ${row("Lows °C", lowCells)}
      ${species ? "" : row("Pollen", polCells)}
      ${fire.some(Boolean) ? "" : row("Fire", fireCells)}
      ${U ? "" : row("UV", uvCells)}
      ${row("Moon", moonCells)}
    </div>`;

    const legend = `<div class="legend">
      ${species ? "" : `<span><i style="background:${LEVELS.pollen.color.low}"></i>Pollen low</span><span><i style="background:${LEVELS.pollen.color.moderate}"></i>moderate</span><span><i style="background:${LEVELS.pollen.color.high}"></i>high</span>`}
      <span><i style="background:#d23131"></i>Frost ≤${c.frost_alarm}°</span><span><i style="background:#ec7a1c"></i>≤${c.frost_warn}°</span>
      ${d.uvi ? "" : `<span><i style="background:${LEVELS.uv.color[1]}"></i>UV burn risk</span>`}
      <span><i style="background:rgba(242,179,61,.5)"></i>moon quarter / full / new</span>
      <span><i style="outline:1.5px dashed var(--secondary-text-color);outline-offset:-1.5px"></i>forecast</span></div>`;

    // --- lows chart + species ---
    const chart = this._chart(temp, days0, width, labW, N, fc);
    const uvChart = U ? this._uvChart(days0, width, labW, N, tomorrow0) : "";
    const fireChart = this._fireChart(fire, days0, width, labW, N, fc.fireTom);

    // --- detail / summary ---
    let detail = "";
    if (sel !== null && sel < n) {
      const t = days0[sel], p = pol[sel], f = fire[sel], u = uv[sel], tm = temp[sel], mm = moonAt(t + DAY / 2);
      const sp = p?.a ? [p.a.high_allergens && `high: ${p.a.high_allergens}`, p.a.moderate_allergens && `moderate: ${p.a.moderate_allergens}`, p.a.imminent_allergens && `coming: ${p.a.imminent_allergens}`].filter(Boolean).join(" · ") : "";
      detail = `<div class="detail"><b>${fmtDay(t, { weekday: "long", day: "numeric", month: "long" })}</b>
        <div class="row"><span>Temp</span><span>${tm && tm.min != null ? `low ${tm.min.toFixed(1)}°, high ${tm.max.toFixed(1)}°${tm.partial ? " so far" : ""}` : "no data"}</span></div>
        <div class="row"><span>Pollen</span><span>${p ? LEVELS.pollen.label[p.s] : "no data"}${sp ? ` (${esc(sp)})` : ""}</span></div>
        <div class="row"><span>Fire</span><span>${f ? LEVELS.fire.label[f.s] : "no data"}</span></div>
        <div class="row"><span>UV</span><span>${d.uvi?.[t] != null ? `peak index ${d.uvi[t].toFixed(1)} (${uviCat(d.uvi[t])[1].toLowerCase()})` : u ? LEVELS.uv.label[u.r] : "no data"}</span></div>
        <div class="row"><span>Moon</span><span>${this._moonGlyph(MOON[landmark(t) ?? mm.idx][0])} ${MOON[landmark(t) ?? mm.idx][1]}</span></div></div>`;
    } else if (sel === n) {
      detail = `<div class="detail"><b>Tomorrow (forecast)</b>
        <div class="row"><span>Low</span><span>${isNaN(fc.low) ? "no forecast" : `${fc.low}°`}</span></div>
        <div class="row"><span>Fire</span><span>${LEVELS.fire.label[fc.fireTom] || "no forecast"}</span></div>
        <div class="row"><span>UV</span><span>${d.uvi?.[tomorrow0] != null ? `peak index ${d.uvi[tomorrow0].toFixed(1)} (${uviCat(d.uvi[tomorrow0])[1].toLowerCase()})` : "no forecast"}</span></div></div>`;
    }

    const cnt = (arr, pred) => arr.filter((v) => v && pred(v)).length;
    const have = (arr) => arr.filter(Boolean).length;
    const lows = temp.filter((v) => v && v.min != null);
    const coldest = lows.reduce((a, v) => (!a || v.min < a.min ? v : a), null);
    const frostN = lows.filter((v) => v.min <= c.frost_warn).length;
    const bits = [];
    if (coldest) bits.push(`Coldest night ${coldest.min.toFixed(1)}° on ${fmtDay(coldest.t, { weekday: "short", day: "numeric", month: "short" })}${frostN ? `, ${frostN} night${frostN > 1 ? "s" : ""} at or below ${c.frost_warn}°` : ", no frost risk"}`);
    if (have(pol)) bits.push(`pollen high on ${cnt(pol, (v) => v.s === "high")} of ${have(pol)} days`);
    if (have(fire)) { const top = fire.filter(Boolean).reduce((a, v) => (v.r > a.r ? v : a)); bits.push(`fire danger peaked at ${LEVELS.fire.label[top.s].toLowerCase()}`); }
    const uvs = d.uvi ? days0.map((t) => d.uvi[t]).filter((v) => v != null) : [];
    if (uvs.length) bits.push(`UV peaked at ${Math.max(...uvs).toFixed(0)}, ${uvs.filter((v) => v >= 8).length} days very high or worse`);
    else if (have(uv)) bits.push(`UV burn risk on ${cnt(uv, (v) => v.r === 1)} days`);
    const sum = bits.length ? `<div class="sum">Last ${n} days: ${esc(bits.join(" · "))}. Tap a day for detail.</div>` : "";

    return grid + legend + uvChart + fireChart + species + chart + detail + sum;
  }

  // Each species' level per day, from the pollen sensor's attribute lists,
  // drawn as step lines across the Coming / Low / Moderate / High lanes.
  _species(days0, width, labW, N) {
    const d = this._data, n = days0.length;
    const KEYS = [["high_allergens", 3], ["moderate_allergens", 2], ["low_allergens", 1], ["imminent_allergens", 0]];
    const rows = d.pollen.filter((e) => e.a && KEYS.some(([k]) => e.a[k]));
    if (!rows.length) return "";
    const parse = (a) => { const m = {}; for (const [k, v] of KEYS) for (const s of String(a[k] || "").split(",")) { const x = s.trim(); if (x) m[x] = Math.max(m[x] ?? -1, v); } return m; };
    const per = days0.map((a) => {
      const b = addDays(a, 1); let prev = null;
      for (const e of rows) { if (e.t <= a) prev = e; else break; }
      const c = rows.filter((e) => e.t > a && e.t < b); if (prev) c.unshift(prev);
      if (!c.length) return null;
      const m = {}; for (const e of c) for (const [k, v] of Object.entries(parse(e.a))) m[k] = Math.max(m[k] ?? -1, v);
      return m;
    });
    if (!per.some(Boolean)) return "";
    const all = new Map();
    per.forEach((m) => m && Object.entries(m).forEach(([k, v]) => all.set(k, Math.max(all.get(k) ?? -1, v))));
    const last = per.slice().reverse().find(Boolean) || {};
    const names = [...all.keys()].sort((x, y) => (last[y] ?? -1) - (last[x] ?? -1) || all.get(y) - all.get(x) || x.localeCompare(y));
    const notable = names.filter((k) => all.get(k) >= 2 || last[k] === 0);
    const shown = this._allSp ? names : notable;
    const hidden = names.length - notable.length;
    const PAL = ["#e5603b", "#2f7fd0", "#3e9b4f", "#9b59d0", "#c99400", "#17a2b8", "#c2185b", "#795548", "#5c6bc0", "#8d9e1f", "#ef6c00", "#00897b"];
    const tidy = (s) => s.replace(/ season/i, "-season").replace(/^(\w)/, (x) => x.toUpperCase());
    const hasComing = shown.some((nm) => per.some((m) => m && m[nm] === 0));
    const nL = hasComing ? 4 : 3;
    const W = width - 28, laneH = this._allSp ? 46 : 34, H = laneH * nL + 6;
    const colW = (W - labW) / N;
    const x = (i) => labW + colW * (i + 0.5);
    const LANES = [[3, "High", LEVELS.pollen.color.high], [2, "Moderate", LEVELS.pollen.color.moderate], [1, "Low", LEVELS.pollen.color.low], [0, "Coming", "#9aa0a6"]];
    const laneTop = (v) => 3 + (3 - v) * laneH;
    let g = "";
    for (const [v, nm, col] of LANES) {
      if (v === 0 && !hasComing) continue;
      g += `<rect x="${labW}" y="${laneTop(v)}" width="${W - labW}" height="${laneH - 2}" rx="4" fill="${col}" opacity="${v === 0 ? 0.08 : 0.14}"/>`;
      g += `<text x="${labW - 6}" y="${laneTop(v) + laneH / 2 + 3}" text-anchor="end" style="fill:${v === 2 ? "#b88400" : col}">${nm}</text>`;
    }
    // spread the species within a lane so lines on the same level don't overlap
    const k = shown.length, step = Math.min(5, (laneH - 10) / Math.max(1, k - 1));
    const yOf = (v, j) => laneTop(v) + laneH / 2 - 1 + (j - (k - 1) / 2) * step;
    const legend = [];
    shown.forEach((nm, j) => {
      const col = PAL[j % PAL.length];
      let path = "", prev = null;
      per.forEach((m, i) => {
        const v = m ? m[nm] : undefined;
        if (v === undefined) { prev = null; return; }
        const X0 = x(i) - colW / 2, X1 = x(i) + colW / 2, Y = yOf(v, j);
        path += prev === null || prev.i !== i - 1 ? `M${X0.toFixed(1)},${Y.toFixed(1)}` : `L${X0.toFixed(1)},${Y.toFixed(1)}`;
        path += `L${X1.toFixed(1)},${Y.toFixed(1)}`;
        prev = { i };
      });
      g += `<path d="${path}" fill="none" stroke="${col}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><title>${esc(nm)}</title></path>`;
      legend.push(`<span><i style="background:${col}"></i>${esc(tidy(nm))}</span>`);
    });
    for (let i = 0; i < n; i++) if (!per[i]) g += `<rect x="${x(i) - colW / 2}" y="3" width="${colW}" height="${laneH * nL - 2}" fill="url(#occnd)"/>`;
    g += `<rect x="${labW}" y="0" width="${W - labW}" height="${H}" fill="transparent" data-pol="1"/>`;
    if (this._sel !== null) g = `<rect x="${x(this._sel) - colW / 2}" y="0" width="${colW}" height="${H}" fill="var(--primary-text-color)" opacity=".07"/>` + g;
    const more = names.length > notable.length ? `<button class="more" data-sp>${this._allSp ? "Show only moderate and high" : `Show ${hidden} more species (low only)`}</button>` : "";
    return `<div class="sec"><span>Pollen by species</span><span>overall today ${esc(LEVELS.pollen.label[this._hass.states[this._c.pollen]?.state] || "–").toLowerCase()}</span></div>
      <svg viewBox="0 0 ${W} ${H}" height="${H}" preserveAspectRatio="none" data-w="${W}" data-lab="${labW}" data-n="${N}">
      <defs><pattern id="occnd" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1" height="4" fill="var(--occ-grid)"/></pattern></defs>${g}</svg>
      <div class="legend">${legend.join("")}</div>${more}`;
  }

  // Daily worst fire danger as a step line over the five NZ levels.
  _fireChart(fire, days0, width, labW, N, fireTom) {
    if (!fire.some(Boolean)) return "";
    const L = LEVELS.fire, n = days0.length;
    const W = width - 28, laneH = 22, H = laneH * 5 + 6;
    const colW = (W - labW) / N;
    const x = (i) => labW + colW * (i + 0.5);
    const laneTop = (r) => 3 + (4 - r) * laneH;
    const yc = (r) => laneTop(r) + laneH / 2 - 1;
    let g = "";
    L.order.forEach((k, r) => {
      g += `<rect x="${labW}" y="${laneTop(r)}" width="${W - labW}" height="${laneH - 2}" rx="4" fill="${L.color[k]}" opacity=".14"/>`;
      g += `<text x="${labW - 6}" y="${yc(r) + 3}" text-anchor="end" style="fill:${k === "high" ? "#b88400" : L.color[k]}">${L.label[k]}</text>`;
    });
    // one segment per day in that day's colour, joined by verticals
    let prev = null;
    fire.forEach((v, i) => {
      if (!v) { prev = null; g += `<rect x="${x(i) - colW / 2}" y="3" width="${colW}" height="${laneH * 5 - 2}" fill="url(#occfnd)"/>`; return; }
      const X0 = x(i) - colW / 2, X1 = x(i) + colW / 2, Y = yc(v.r), col = L.color[v.s];
      if (prev) g += `<line x1="${X0}" y1="${yc(prev.r)}" x2="${X0}" y2="${Y}" stroke="var(--secondary-text-color)" stroke-width="1.5" opacity=".6"/>`;
      g += `<line x1="${X0}" y1="${Y}" x2="${X1}" y2="${Y}" stroke="${col}" stroke-width="3" stroke-linecap="round"><title>${fmtDay(days0[i])}: ${L.label[v.s]}</title></line>`;
      prev = v;
    });
    const tr = L.order.indexOf(fireTom);
    if (tr >= 0) {
      const X0 = x(n) - colW / 2, X1 = x(n) + colW / 2;
      if (prev && fire[n - 1]) g += `<line x1="${X0}" y1="${yc(prev.r)}" x2="${X0}" y2="${yc(tr)}" stroke="var(--secondary-text-color)" stroke-width="1.5" stroke-dasharray="2 2" opacity=".6"/>`;
      g += `<line x1="${X0}" y1="${yc(tr)}" x2="${X1}" y2="${yc(tr)}" stroke="${L.color[fireTom]}" stroke-width="3" stroke-dasharray="3 2"><title>Tomorrow: ${L.label[fireTom]}</title></line>`;
    }
    if (this._sel !== null) g = `<rect x="${x(this._sel) - colW / 2}" y="0" width="${colW}" height="${H}" fill="var(--primary-text-color)" opacity=".07"/>` + g;
    const today = fire[n - 1];
    return `<div class="sec"><span>Fire danger</span><span>${today ? `today ${L.label[today.s].toLowerCase()}` : ""}${tr >= 0 ? `, tomorrow ${L.label[fireTom].toLowerCase()}` : ""}</span></div>
      <svg viewBox="0 0 ${W} ${H}" height="${H}" preserveAspectRatio="none" data-w="${W}" data-lab="${labW}" data-n="${N}">
      <defs><pattern id="occfnd" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1" height="4" fill="var(--occ-grid)"/></pattern></defs>${g}</svg>`;
  }

  // Daily peak UV index as a line over the WHO bands, forecast dashed.
  _uvChart(days0, width, labW, N, tomorrow0) {
    const U = this._data.uvi, n = days0.length;
    const pts = days0.map((t, i) => (U[t] != null ? { i, v: U[t] } : null)).filter(Boolean);
    if (U[tomorrow0] != null) pts.push({ i: n, v: U[tomorrow0], fc: true });
    if (!pts.length) return "";
    const W = width - 28, H = 130, top = 12, bot = 4;
    const hi = Math.max(14, Math.ceil(Math.max(...pts.map((p) => p.v)) + 1));
    const colW = (W - labW) / N;
    const x = (i) => labW + colW * (i + 0.5);
    const y = (v) => top + (H - top - bot) * (1 - v / hi);
    let g = "", lo = 0;
    for (const [lim, nm, col] of UVI) {
      const up = Math.min(lim, hi);
      g += `<rect x="${labW}" y="${y(up)}" width="${W - labW}" height="${y(lo) - y(up)}" fill="${col}" opacity=".13"/>`;
      g += `<text x="${labW - 6}" y="${(y(up) + y(lo)) / 2 + 3}" text-anchor="end" style="fill:${nm === "Moderate" ? "#b88400" : col}">${nm}</text>`;
      lo = lim; if (lim >= hi) break;
    }
    const obs = pts.filter((p) => !p.fc);
    // break the line across missing days rather than bridging them
    let path = "", prevI = null;
    for (const p of obs) { path += `${prevI !== null && p.i === prevI + 1 ? "L" : "M"}${x(p.i).toFixed(1)},${y(p.v).toFixed(1)}`; prevI = p.i; }
    g += `<path d="${path}" fill="none" stroke="var(--primary-text-color)" stroke-width="1.6" stroke-linejoin="round" opacity=".75"/>`;
    const f = pts.find((p) => p.fc), last = obs[obs.length - 1];
    if (f && last && last.i === n - 1) g += `<line x1="${x(last.i)}" y1="${y(last.v)}" x2="${x(f.i)}" y2="${y(f.v)}" stroke="var(--primary-text-color)" stroke-width="1.6" stroke-dasharray="3 3" opacity=".6"/>`;
    const maxP = obs.reduce((a, p) => (!a || p.v > a.v ? p : a), null);
    const r = Math.max(2, Math.min(4.5, colW * 0.28));
    for (const p of pts) {
      const k = uviCat(p.v);
      g += `<circle cx="${x(p.i)}" cy="${y(p.v)}" r="${r}" fill="${p.fc ? "var(--card-background-color, #fff)" : k[2]}" stroke="${k[2]}" stroke-width="${p.fc ? 2 : 1}" data-i="${p.i}" style="cursor:pointer"><title>UV ${p.v.toFixed(1)} ${k[1]}</title></circle>`;
      if (colW >= 18 || p === maxP || p.fc || p === last) g += `<text x="${x(p.i)}" y="${y(p.v) - r - 3}" text-anchor="middle" style="fill:var(--primary-text-color)">${Math.round(p.v)}</text>`;
    }
    if (this._sel !== null) g = `<rect x="${x(this._sel) - colW / 2}" y="0" width="${colW}" height="${H}" fill="var(--primary-text-color)" opacity=".07"/>` + g;
    return `<div class="sec"><span>Peak UV index</span><span>${maxP ? `highest ${maxP.v.toFixed(1)}` : ""}</span></div>
      <svg viewBox="0 0 ${W} ${H}" height="${H}" preserveAspectRatio="none">${g}</svg>`;
  }

  _chart(temp, days0, width, labW, N, fc) {
    const c = this._c, n = days0.length;
    const pts = temp.map((v, i) => (v && v.min != null ? { i, min: v.min, max: v.max } : null)).filter(Boolean);
    if (!pts.length) return "";
    const hiF = parseFloat(this._hass.states[c.high_tomorrow]?.state);
    if (!isNaN(fc.low)) pts.push({ i: n, min: fc.low, max: isNaN(hiF) ? fc.low : hiF, fc: true });
    let lo = Math.min(...pts.map((p) => p.min)), hi = Math.max(...pts.map((p) => p.max));
    if (lo <= c.frost_warn + 2) lo = Math.min(lo, c.frost_alarm - 1);
    lo = Math.floor(lo / 5) * 5; hi = Math.ceil(hi / 5) * 5;
    if (hi - lo < 10) hi = lo + 10;
    const W = width - 28, H = 120, top = 6, bot = 6;
    const colW = (W - labW) / N;
    const x = (i) => labW + colW * (i + 0.5);
    const y = (v) => top + (H - top - bot) * (1 - (v - lo) / (hi - lo));
    const bw = Math.max(2, Math.min(10, colW * 0.45));
    let g = "";
    for (let v = lo; v <= hi; v += 5) g += `<line x1="${labW}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--occ-grid)" stroke-width="1"/><text x="${labW - 6}" y="${y(v) + 3}" text-anchor="end">${v}°</text>`;
    const frostLine = (v, col, txt, dy) => (v >= lo && v <= hi ? `<line x1="${labW}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="${col}" stroke-dasharray="4 3" stroke-width="1.2"/><text x="${labW + 4}" y="${y(v) + dy}" style="fill:${col}">${txt}</text>` : "");
    const col = (v) => (v <= c.frost_alarm ? "#d23131" : v <= c.frost_warn ? "#ec7a1c" : "#4f8fc9");
    for (const p of pts) {
      const X = x(p.i), y1 = y(p.max), y2 = y(p.min);
      g += `<rect x="${X - bw / 2}" y="${y1}" width="${bw}" height="${Math.max(1, y2 - y1)}" rx="${bw / 2}" fill="url(#occg)" ${p.fc ? 'opacity=".45" stroke="var(--secondary-text-color)" stroke-dasharray="2 2"' : ""} data-i="${p.i}" style="cursor:pointer"/>`;
      g += `<circle cx="${X}" cy="${y2}" r="${Math.max(2, bw / 2)}" fill="${col(p.min)}" ${p.fc ? 'opacity=".6"' : ""} data-i="${p.i}" style="cursor:pointer"/>`;
    }
    g += frostLine(c.frost_warn, "#ec7a1c", `frost risk ${c.frost_warn}°`, -3) + frostLine(c.frost_alarm, "#d23131", `frost ${c.frost_alarm}°`, 11);
    if (this._sel !== null) g = `<rect x="${x(this._sel) - colW / 2}" y="0" width="${colW}" height="${H}" fill="var(--primary-text-color)" opacity=".07"/>` + g;
    const lows = pts.filter((p) => !p.fc);
    return `<div class="sec"><span>Daily low → high</span><span>${lows.some((p) => p.min <= c.frost_warn + 2) ? `${lows.filter((p) => p.min <= c.frost_warn).length} nights at or below ${c.frost_warn}°` : `no night within 2° of frost risk`}</span></div>
      <svg viewBox="0 0 ${W} ${H}" height="${H}" preserveAspectRatio="none">
      <defs><linearGradient id="occg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2994a"/><stop offset="1" stop-color="#6aa6d6"/></linearGradient></defs>${g}</svg>`;
  }

  // ---------- demo ----------
  _demo(start, end) {
    const out = { start, end, pollen: [], fire: [], uv: [], temp: [] };
    const n = Math.round((end - start) / DAY) + 1;
    let seed = 7; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    const pl = ["low", "moderate", "high"], fl = ["low", "moderate", "high", "very_high"];
    for (let i = 0; i < n; i++) {
      const t = addDays(start, i);
      const p = i < 12 ? pl[Math.floor(rnd() * 2)] : i < 40 ? pl[1 + Math.floor(rnd() * 2)] : "high";
      out.pollen.push({ s: p, t: t + 3600e3, a: { high_allergens: "Late Grasses, Mid season Grasses", moderate_allergens: "Plantain", low_allergens: "Kikuyu, Birch, Olive" } });
      if (i % 9 === 4) out.pollen.push({ s: "unavailable", t: t + 7200e3 }, { s: p, t: t + 8400e3 });
      out.fire.push({ s: fl[Math.min(3, Math.floor(rnd() * (1.2 + i / 25)))], t: t + 3600e3 });
      out.uv.push({ s: "dangerous_later", t: t + 600e3 }, { s: rnd() > 0.25 || i > 30 ? "dangerous" : "not_dangerous", t: t + 10 * 3600e3 }, { s: "not_dangerous", t: t + 16 * 3600e3 });
      const base = 4 + i * 0.17 + (rnd() - 0.5) * 6;
      out.temp.push({ t, min: +(base).toFixed(1), max: +(base + 8 + rnd() * 6).toFixed(1) });
    }
    out.uvi = {};
    for (let i = 0; i <= n; i++) out.uvi[addDays(start, i)] = +(7 + i * 0.07 + (rnd() - 0.6) * 5).toFixed(1);
    out.temp[3].min = -0.6; out.temp[8].min = 1.8; out.temp[15].min = 2.6;
    return out;
  }
}

if (!customElements.get("orchard-conditions-card")) customElements.define("orchard-conditions-card", OrchardConditionsCard);
window.customCards = window.customCards || [];
if (!window.customCards.find((x) => x.type === "orchard-conditions-card"))
  window.customCards.push({ type: "orchard-conditions-card", name: "Orchard conditions", description: `Frost, pollen, fire danger, UV and moon as a daily strip with temperature lows (v${OCC_VERSION}).` });
})();
