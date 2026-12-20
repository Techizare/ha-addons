/* trend-card  v1.0  (21 December 2026)
 *
 * SCADA-style trend page for the Home Hub dashboard (Trends tab).
 * Built from the "Trending page outline" in the HA history and disk review.
 *
 *  - Pens: search any entity and add up to 8. Numeric pens draw as lines; pens
 *    with the same unit share a y-axis (axes alternate left and right).
 *    On/off and text entities draw as step bands under the chart.
 *    "Split" puts each unit in its own lane instead of overlaying.
 *  - Time: 1 h, 8 h, 24 h, 7 d, 30 d, 90 d, 1 y and custom. Drag across the
 *    chart to zoom, Back to undo, arrows to page, Now to go live again.
 *  - Data: raw recorder history up to 3 days; beyond that, pens that have
 *    long-term statistics switch to 5-minute (up to 10 days) or hourly
 *    statistics, drawn as a mean line with a min-max band. "Raw" forces raw
 *    history for every span. The status line says which is shown.
 *  - Cursor: every pen's value at the cursor time, in a readout and on the
 *    pen chips.
 *  - Pen groups: presets from the card config plus groups saved by anyone on
 *    any screen, kept as items of a local to-do list (groups_todo).
 *  - Alarms: raises and clears of binary_sensor.alm_* drawn on the time axis.
 *  - CSV export and a table view of what is on screen. Phone layout: chart full
 *    width, pens as chips underneath.
 *
 * Config:
 *   type: custom:trend-card
 *   title: Trends                       (optional)
 *   height: 380                         (chart px; phone uses 70%)
 *   default_range: 24h                  (1h 8h 24h 7d 30d 90d 1y)
 *   pens: [sensor.a, sensor.b]          (first visit / empty state)
 *   groups: [{name: HA disk, entities: [...]}]
 *   groups_todo: todo.trend_groups      (shared saved groups; optional)
 *   raw_max_days: 3                     (auto mode switches to statistics above this)
 *   alarms: true                        (alarm markers on by default)
 *   storage_key: home-hub               (per-browser memory of pens and range)
 */
(() => {
  const VERSION = "1.0";
  const MAX_PENS = 8;
  const H = 3600e3, D = 864e5;
  const PRESETS = [["1h", H], ["8h", 8 * H], ["24h", D], ["7d", 7 * D], ["30d", 30 * D], ["90d", 90 * D], ["1y", 365 * D]];
  // Categorical palette, fixed slot order (validated light/dark pairs).
  const PALETTE = {
    light: ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"],
    dark: ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef", "#eb6263"],
  };
  const ACTIVE = new Set(["on", "open", "home", "detected", "playing", "true", "heat", "cool", "heat_cool",
    "charging", "cleaning", "mowing", "unlocked", "active", "running", "problem", "wet", "occupied", "armed_away", "armed_home"]);
  const DEAD = new Set(["unavailable", "unknown", "", "none", "None"]);
  const SKIP_DOMAINS = new Set(["update", "button", "input_button", "scene", "script", "automation", "event", "image",
    "camera", "todo", "tts", "stt", "conversation", "zone", "notify", "wake_word", "assist_satellite", "ai_task", "calendar", "remote"]);
  const TICKS = [60e3, 2 * 60e3, 5 * 60e3, 10 * 60e3, 15 * 60e3, 30 * 60e3, H, 2 * H, 3 * H, 6 * H, 12 * H, D, 2 * D, 7 * D, 14 * D, 30 * D, 61 * D, 91 * D, 182 * D];

  const css = `
    :host { display:block; }
    ha-card { overflow:hidden; }
    .wrap { padding:12px 14px 12px; display:flex; flex-direction:column; gap:8px; color:var(--primary-text-color); font-family:var(--ha-font-family-body, system-ui, -apple-system, "Segoe UI", sans-serif); }
    .bar { display:flex; flex-wrap:wrap; align-items:center; gap:6px 10px; }
    .title { font-size:18px; font-weight:500; margin-right:4px; }
    .seg { display:inline-flex; border:1px solid var(--divider-color); border-radius:8px; overflow:hidden; }
    .seg button { border:0; border-right:1px solid var(--divider-color); }
    .seg button:last-child { border-right:0; }
    button { font:inherit; font-size:13px; line-height:1; padding:7px 10px; min-height:32px; background:transparent; color:var(--primary-text-color); border:1px solid var(--divider-color); border-radius:8px; cursor:pointer; display:inline-flex; align-items:center; gap:4px; }
    .seg button { border-radius:0; }
    button:hover { background:rgba(127,127,127,.12); }
    button.on { background:var(--primary-color); color:var(--text-primary-color, #fff); }
    button:disabled { opacity:.4; cursor:default; background:transparent; }
    button ha-icon { --mdc-icon-size:18px; }
    .tools { display:flex; flex-wrap:wrap; gap:6px; margin-left:auto; }
    .status { font-size:12px; color:var(--secondary-text-color); min-height:15px; display:flex; gap:12px; flex-wrap:wrap; }
    .status .warn { color:var(--warning-color, #f2a600); }
    .custom { display:flex; flex-wrap:wrap; gap:8px; align-items:center; font-size:13px; }
    .custom input { font:inherit; font-size:13px; padding:5px 6px; border:1px solid var(--divider-color); border-radius:6px; background:var(--card-background-color); color:var(--primary-text-color); }
    .plot { position:relative; user-select:none; -webkit-user-select:none; }
    canvas { display:block; width:100%; touch-action:pan-y; cursor:crosshair; }
    .plot.loading canvas { opacity:.55; transition:opacity .2s; }
    .empty { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; text-align:center; padding:20px; color:var(--secondary-text-color); font-size:14px; pointer-events:none; }
    .readout { position:absolute; top:6px; pointer-events:none; background:var(--card-background-color, #fff); border:1px solid var(--divider-color); border-radius:8px; padding:6px 8px; font-size:12px; box-shadow:0 2px 8px rgba(0,0,0,.18); min-width:150px; max-width:260px; z-index:2; }
    .readout .t { color:var(--secondary-text-color); margin-bottom:3px; }
    .readout .r { display:flex; align-items:center; gap:6px; white-space:nowrap; }
    .readout .k { width:14px; height:0; border-top:2px solid; flex:none; }
    .readout .v { font-weight:600; font-variant-numeric:tabular-nums; }
    .readout .n { color:var(--secondary-text-color); overflow:hidden; text-overflow:ellipsis; }
    .tip { position:absolute; pointer-events:none; background:var(--card-background-color, #fff); border:1px solid var(--divider-color); border-radius:6px; padding:4px 7px; font-size:12px; white-space:pre; z-index:3; box-shadow:0 2px 6px rgba(0,0,0,.18); }
    .pens { display:flex; flex-wrap:wrap; gap:6px; align-items:center; }
    .chip { display:inline-flex; align-items:center; gap:6px; border:1px solid var(--divider-color); border-radius:16px; padding:3px 4px 3px 8px; font-size:13px; max-width:100%; }
    .chip.off { opacity:.45; }
    .chip .sw { width:16px; height:0; border-top:3px solid; cursor:pointer; flex:none; border-radius:2px; padding:5px 0 0; box-sizing:content-box; background:transparent; }
    .chip .nm { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:220px; cursor:pointer; }
    .chip .vl { font-weight:600; font-variant-numeric:tabular-nums; white-space:nowrap; }
    .chip .vl.cur { color:var(--primary-color); }
    .chip .x { border:0; padding:2px; min-height:24px; border-radius:12px; color:var(--secondary-text-color); }
    .add { position:relative; flex:1 1 220px; min-width:200px; max-width:360px; }
    .add input { width:100%; box-sizing:border-box; font:inherit; font-size:13px; padding:7px 10px; border:1px solid var(--divider-color); border-radius:16px; background:var(--card-background-color); color:var(--primary-text-color); }
    .results { position:absolute; left:0; right:0; top:calc(100% + 4px); max-height:300px; overflow:auto; background:var(--card-background-color, #fff); border:1px solid var(--divider-color); border-radius:8px; box-shadow:0 4px 14px rgba(0,0,0,.22); z-index:5; }
    .results .it { padding:7px 10px; cursor:pointer; display:flex; justify-content:space-between; gap:10px; font-size:13px; }
    .results .it:hover, .results .it.sel { background:rgba(127,127,127,.14); }
    .results .id { color:var(--secondary-text-color); font-size:11px; }
    .results .st { color:var(--secondary-text-color); white-space:nowrap; }
    .panel { border:1px solid var(--divider-color); border-radius:10px; padding:10px; display:flex; flex-direction:column; gap:8px; font-size:13px; }
    .panel h4 { margin:0; font-size:13px; font-weight:600; color:var(--secondary-text-color); }
    .glist { display:flex; flex-wrap:wrap; gap:6px; }
    .gitem { display:inline-flex; align-items:center; border:1px solid var(--divider-color); border-radius:16px; overflow:hidden; }
    .gitem button { border:0; border-radius:0; min-height:30px; }
    .gsave { display:flex; gap:6px; flex-wrap:wrap; }
    .gsave input { flex:1 1 160px; font:inherit; font-size:13px; padding:6px 10px; border:1px solid var(--divider-color); border-radius:8px; background:var(--card-background-color); color:var(--primary-text-color); }
    .table { overflow:auto; max-height:360px; border:1px solid var(--divider-color); border-radius:8px; }
    table { border-collapse:collapse; font-size:12px; width:100%; }
    th, td { padding:4px 8px; text-align:right; white-space:nowrap; border-bottom:1px solid var(--divider-color); font-variant-numeric:tabular-nums; }
    th { position:sticky; top:0; background:var(--card-background-color, #fff); font-weight:600; }
    th:first-child, td:first-child { text-align:left; }
    .hidden { display:none !important; }
    @media (max-width: 600px) { .wrap { padding:10px; } .title { font-size:16px; } .tools { margin-left:0; } }
  `;

  const esc = (s) => String(s);
  const el = (tag, attrs = {}, kids = []) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") e.className = v;
      else if (k === "text") e.textContent = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? "" : v);
    }
    for (const c of [].concat(kids)) if (c != null) e.append(c.nodeType ? c : document.createTextNode(esc(c)));
    return e;
  };
  const icon = (name) => el("ha-icon", { icon: name });
  const pad2 = (n) => String(n).padStart(2, "0");
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const fmtTime = (t, step) => {
    const d = new Date(t);
    if (step >= D) return `${d.getDate()} ${MON[d.getMonth()]}`;
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  };
  const fmtFull = (t) => {
    const d = new Date(t);
    return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
  };
  const fmtSpan = (ms) => {
    if (ms >= 360 * D) return `${Math.round(ms / (365 * D) * 10) / 10} y`;
    if (ms >= 2 * D) return `${Math.round(ms / D * 10) / 10} d`;
    if (ms >= 2 * H) return `${Math.round(ms / H * 10) / 10} h`;
    return `${Math.round(ms / 60e3)} min`;
  };
  const decimalsFor = (range) => (range < 0.1 ? 3 : range < 2 ? 2 : range < 50 ? 1 : 0);
  const sigDec = (v) => { const a = Math.abs(v); return !isFinite(a) ? 0 : a >= 1000 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : a === 0 ? 1 : 3; };
  const stepDec = (step) => Math.max(0, Math.min(3, -Math.floor(Math.log10(step) + 1e-9) + (Math.abs(step / Math.pow(10, Math.floor(Math.log10(step))) - 2.5) < 1e-6 ? 1 : 0)));
  const fmtNum = (v, dec) => (v == null || !isFinite(v) ? "–" : Number(v).toLocaleString(undefined, { minimumFractionDigits: dec, maximumFractionDigits: dec }));
  const localInput = (t) => {
    const d = new Date(t);
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  };
  // Nice y ticks.
  const niceTicks = (lo, hi, n) => {
    if (!(hi > lo)) { hi = lo + 1; lo = lo - 1; }
    const raw = (hi - lo) / Math.max(1, n);
    const p = Math.pow(10, Math.floor(Math.log10(raw)));
    const m = raw / p;
    const step = (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
    const a = Math.floor(lo / step) * step, b = Math.ceil(hi / step) * step;
    const ticks = [];
    for (let v = a; v <= b + step / 2; v += step) ticks.push(Math.abs(v) < step / 1e6 ? 0 : v);
    return { lo: a, hi: b, step, ticks };
  };
  // Last index with t <= x (points sorted by t).
  const bsearch = (pts, x) => {
    let lo = 0, hi = pts.length - 1, ans = -1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (pts[mid][0] <= x) { ans = mid; lo = mid + 1; } else hi = mid - 1; }
    return ans;
  };

  class TrendCard extends HTMLElement {
    setConfig(config) {
      this._config = Object.assign({ title: "Trends", height: 380, default_range: "24h", pens: [], groups: [], raw_max_days: 3, alarms: true, storage_key: "default" }, config || {});
      this._key = `trend-card:${this._config.storage_key}`;
      if (this._built) this._render();
    }
    static getStubConfig() { return { type: "custom:trend-card" }; }
    getCardSize() { return 9; }
    getGridOptions() { return { columns: "full", rows: "auto", min_columns: 6 }; }

    set hass(hass) {
      const first = !this._hass;
      this._hass = hass;
      if (!this._built) this._build();
      if (first) { this._loadStatIds(); this._load(); this._loadGroups(); }
      const now = Date.now();
      if (!this._lastChip || now - this._lastChip > 1000) { this._lastChip = now; this._updateChipValues(); }
    }

    connectedCallback() {
      if (this._built && !this._ro) this._observe();
      if (this._built && this._hass) this._schedule();
    }
    disconnectedCallback() {
      if (this._ro) { this._ro.disconnect(); this._ro = null; }
      clearTimeout(this._timer);
    }

    // ---------- state ----------
    _restore() {
      let s = null;
      try { s = JSON.parse(localStorage.getItem(this._key) || "null"); } catch (e) { s = null; }
      const presetMs = (PRESETS.find((p) => p[0] === this._config.default_range) || PRESETS[2])[1];
      this._pens = [];
      const ids = s && Array.isArray(s.pens) ? s.pens : (this._config.pens || []).map((id) => ({ id }));
      for (const p of ids) this._addPen(typeof p === "string" ? p : p.id, { hidden: !!p.hidden, slot: p.slot, silent: true });
      this._span = s && s.span ? s.span : presetMs;
      this._abs = s && s.abs ? s.abs : null; // [start, end] absolute window, null = live
      this._split = !!(s && s.split);
      this._raw = !!(s && s.raw);
      this._alarms = s && typeof s.alarms === "boolean" ? s.alarms : this._config.alarms !== false;
      this._zoom = [];
    }
    _save() {
      try {
        localStorage.setItem(this._key, JSON.stringify({
          pens: this._pens.map((p) => ({ id: p.id, hidden: p.hidden, slot: p.slot })),
          span: this._span, abs: this._abs, split: this._split, raw: this._raw, alarms: this._alarms,
        }));
      } catch (e) { /* private mode */ }
    }
    _window() {
      if (this._abs) return { start: this._abs[0], end: this._abs[1], live: false };
      const end = Date.now();
      return { start: end - this._span, end, live: true };
    }

    // ---------- DOM ----------
    _build() {
      this._built = true;
      const root = this.attachShadow({ mode: "open" });
      root.append(el("style", { text: css }));
      const card = el("ha-card");
      const wrap = el("div", { class: "wrap" });
      this._els = {};
      const E = this._els;
      E.title = el("div", { class: "title" });
      E.presets = el("div", { class: "seg" });
      for (const [label, ms] of PRESETS) {
        E.presets.append(el("button", { "data-ms": ms, text: label, title: `Last ${label}`, onclick: () => this._setPreset(ms) }));
      }
      E.customBtn = el("button", { text: "Custom", title: "Pick a start and end", onclick: () => this._toggleCustom() });
      E.presets.append(E.customBtn);
      E.back = el("button", { title: "Back to the previous zoom", onclick: () => this._back() }, [icon("mdi:undo"), "Back"]);
      E.prev = el("button", { title: "Earlier by half a window", onclick: () => this._page(-0.5) }, [icon("mdi:chevron-left")]);
      E.next = el("button", { title: "Later by half a window", onclick: () => this._page(0.5) }, [icon("mdi:chevron-right")]);
      E.now = el("button", { title: "Back to live", onclick: () => this._goLive() }, [icon("mdi:clock-end"), "Now"]);
      E.raw = el("button", { title: "Raw: always read raw history. Off: statistics for long spans", onclick: () => { this._raw = !this._raw; this._save(); this._render(); this._load(); } }, ["Raw"]);
      E.split = el("button", { title: "Split: each unit in its own lane", onclick: () => { this._split = !this._split; this._save(); this._render(); this._draw(); } }, [icon("mdi:view-split-horizontal"), "Split"]);
      E.alarm = el("button", { title: "Show alarm raises and clears on the time axis", onclick: () => { this._alarms = !this._alarms; this._save(); this._render(); this._load(); } }, [icon("mdi:alarm-light-outline"), "Alarms"]);
      E.tableBtn = el("button", { title: "Show the values as a table", onclick: () => { this._showTable = !this._showTable; this._render(); this._renderTable(); } }, [icon("mdi:table"), "Table"]);
      E.csv = el("button", { title: "Download what is on screen as CSV", onclick: () => this._csv() }, [icon("mdi:download"), "CSV"]);
      E.groupsBtn = el("button", { title: "Pen groups", onclick: () => { this._showGroups = !this._showGroups; this._render(); if (this._showGroups) this._loadGroups(); } }, [icon("mdi:folder-multiple-outline"), "Groups"]);
      const tools = el("div", { class: "tools" }, [E.back, E.prev, E.next, E.now, E.raw, E.split, E.alarm, E.tableBtn, E.csv, E.groupsBtn]);
      wrap.append(el("div", { class: "bar" }, [E.title, E.presets, tools]));

      E.from = el("input", { type: "datetime-local" });
      E.to = el("input", { type: "datetime-local" });
      E.custom = el("div", { class: "custom hidden" }, ["From", E.from, "to", E.to,
        el("button", { text: "Show", onclick: () => this._applyCustom() })]);
      wrap.append(E.custom);

      E.groups = el("div", { class: "panel hidden" });
      wrap.append(E.groups);

      E.status = el("div", { class: "status" });
      wrap.append(E.status);

      E.canvas = el("canvas");
      E.readout = el("div", { class: "readout hidden" });
      E.tip = el("div", { class: "tip hidden" });
      E.empty = el("div", { class: "empty hidden" });
      E.plot = el("div", { class: "plot" }, [E.canvas, E.readout, E.tip, E.empty]);
      wrap.append(E.plot);

      E.pens = el("div", { class: "pens" });
      E.search = el("input", { type: "text", placeholder: "Add a pen: search by name or entity id", autocomplete: "off", spellcheck: "false" });
      E.results = el("div", { class: "results hidden" });
      E.add = el("div", { class: "add" }, [E.search, E.results]);
      wrap.append(E.pens);

      E.table = el("div", { class: "table hidden" });
      wrap.append(E.table);

      card.append(wrap);
      root.append(card);

      this._wireCanvas();
      this._wireSearch();
      this._restore();
      this._render();
      this._observe();
    }

    _observe() {
      if (!window.ResizeObserver) return;
      this._ro = new ResizeObserver(() => { cancelAnimationFrame(this._raf); this._raf = requestAnimationFrame(() => this._draw()); });
      this._ro.observe(this._els.plot);
    }

    _render() {
      const E = this._els;
      if (!E) return;
      E.title.textContent = this._config.title || "";
      E.title.classList.toggle("hidden", !this._config.title);
      for (const b of E.presets.querySelectorAll("button[data-ms]")) b.classList.toggle("on", !this._abs && Number(b.dataset.ms) === this._span);
      E.customBtn.classList.toggle("on", !!this._abs);
      E.back.disabled = !this._zoom.length;
      E.now.disabled = !this._abs;
      E.raw.classList.toggle("on", this._raw);
      E.split.classList.toggle("on", this._split);
      E.alarm.classList.toggle("on", this._alarms);
      E.tableBtn.classList.toggle("on", !!this._showTable);
      E.groupsBtn.classList.toggle("on", !!this._showGroups);
      E.groups.classList.toggle("hidden", !this._showGroups);
      E.table.classList.toggle("hidden", !this._showTable);
      this._renderChips();
      if (this._showGroups) this._renderGroups();
    }

    // ---------- pens ----------
    _isNumeric(id) {
      const st = this._hass && this._hass.states[id];
      if (!st) return true;
      if (st.attributes.unit_of_measurement || st.attributes.state_class) return true;
      return st.state !== "" && !isNaN(Number(st.state)) && !DEAD.has(st.state);
    }
    _addPen(id, opts = {}) {
      if (!id || this._pens.some((p) => p.id === id)) return false;
      if (this._pens.length >= MAX_PENS) { this._flash(`A trend holds ${MAX_PENS} pens. Remove one first.`); return false; }
      const used = new Set(this._pens.map((p) => p.slot));
      let slot = Number.isInteger(opts.slot) && !used.has(opts.slot) ? opts.slot : -1;
      if (slot < 0) for (let i = 0; i < MAX_PENS; i++) if (!used.has(i)) { slot = i; break; }
      this._pens.push({ id, slot, hidden: !!opts.hidden });
      if (!opts.silent) { this._save(); this._render(); this._load(); }
      return true;
    }
    _removePen(id) {
      this._pens = this._pens.filter((p) => p.id !== id);
      if (this._data) delete this._data[id];
      this._save(); this._render(); this._draw(); this._renderTable();
    }
    _color(p) {
      const dark = !!(this._hass && this._hass.themes && this._hass.themes.darkMode);
      return PALETTE[dark ? "dark" : "light"][p.slot % 8];
    }
    _name(id) {
      const st = this._hass && this._hass.states[id];
      return (st && st.attributes.friendly_name) || id;
    }
    _unit(id) {
      const st = this._hass && this._hass.states[id];
      return (st && st.attributes.unit_of_measurement) || "";
    }
    _renderChips() {
      const E = this._els;
      E.pens.textContent = "";
      this._chipVals = {};
      for (const p of this._pens) {
        const col = this._color(p);
        const sw = el("span", { class: "sw", title: p.hidden ? "Show this pen" : "Hide this pen", onclick: () => { p.hidden = !p.hidden; this._save(); this._render(); this._draw(); } });
        sw.style.borderTopColor = col;
        const nm = el("span", { class: "nm", title: p.id, onclick: () => { p.hidden = !p.hidden; this._save(); this._render(); this._draw(); } });
        nm.textContent = this._name(p.id);
        const vl = el("span", { class: "vl" });
        this._chipVals[p.id] = vl;
        const x = el("button", { class: "x", title: "Remove this pen", onclick: () => this._removePen(p.id) }, [icon("mdi:close")]);
        E.pens.append(el("span", { class: `chip${p.hidden ? " off" : ""}` }, [sw, nm, vl, x]));
      }
      if (this._pens.length < MAX_PENS) E.pens.append(E.add);
      this._updateChipValues();
    }
    _updateChipValues() {
      if (!this._chipVals || !this._hass) return;
      const cur = this._cursorT;
      for (const p of this._pens) {
        const vl = this._chipVals[p.id];
        if (!vl) continue;
        let txt;
        if (cur != null) {
          const v = this._valueAt(p.id, cur);
          txt = v == null ? "–" : v.text;
          vl.classList.add("cur");
        } else {
          const st = this._hass.states[p.id];
          vl.classList.remove("cur");
          if (!st) txt = "missing";
          else if (this._isNumeric(p.id) && !isNaN(Number(st.state))) txt = `${fmtNum(Number(st.state), this._decFor(p.id, Number(st.state)))} ${this._unit(p.id)}`.trim();
          else txt = st.state;
        }
        vl.textContent = txt;
      }
    }

    // ---------- search ----------
    _wireSearch() {
      const E = this._els;
      let sel = -1, items = [];
      const close = () => { E.results.classList.add("hidden"); sel = -1; };
      const pick = (id) => { E.search.value = ""; close(); this._addPen(id); };
      const show = () => {
        const q = E.search.value.trim().toLowerCase();
        E.results.textContent = "";
        if (!q || !this._hass) { close(); return; }
        const words = q.split(/\s+/);
        const have = new Set(this._pens.map((p) => p.id));
        items = [];
        for (const [id, st] of Object.entries(this._hass.states)) {
          if (have.has(id) || SKIP_DOMAINS.has(id.split(".")[0])) continue;
          const hay = `${id} ${(st.attributes.friendly_name || "")}`.toLowerCase();
          if (!words.every((w) => hay.includes(w))) continue;
          const num = this._isNumeric(id);
          const stats = this._statIds && this._statIds.has(id);
          items.push({ id, st, score: (stats ? 0 : 1) + (num ? 0 : 1) + (hay.startsWith(words[0]) ? 0 : 0.5) });
        }
        items.sort((a, b) => a.score - b.score || a.id.localeCompare(b.id));
        items = items.slice(0, 40);
        items.forEach((it, i) => {
          const u = it.st.attributes.unit_of_measurement || "";
          const left = el("div", {}, [el("div", { text: it.st.attributes.friendly_name || it.id }), el("div", { class: "id", text: it.id })]);
          const right = el("div", { class: "st", text: `${it.st.state} ${u}`.trim() });
          const row = el("div", { class: `it${i === sel ? " sel" : ""}`, onmousedown: (ev) => { ev.preventDefault(); pick(it.id); } }, [left, right]);
          E.results.append(row);
        });
        if (!items.length) E.results.append(el("div", { class: "it", text: "No matching entity" }));
        E.results.classList.remove("hidden");
      };
      E.search.addEventListener("input", () => { sel = -1; show(); });
      E.search.addEventListener("focus", show);
      E.search.addEventListener("blur", () => setTimeout(close, 150));
      E.search.addEventListener("keydown", (ev) => {
        if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
          ev.preventDefault();
          sel = Math.max(0, Math.min(items.length - 1, sel + (ev.key === "ArrowDown" ? 1 : -1)));
          [...E.results.children].forEach((c, i) => c.classList.toggle("sel", i === sel));
        } else if (ev.key === "Enter") {
          ev.preventDefault();
          const it = items[sel >= 0 ? sel : 0];
          if (it) pick(it.id);
        } else if (ev.key === "Escape") close();
      });
    }

    // ---------- time controls ----------
    _setPreset(ms) {
      this._span = ms; this._abs = null; this._zoom = [];
      this._els.custom.classList.add("hidden");
      this._save(); this._render(); this._load();
    }
    _toggleCustom() {
      const E = this._els;
      const w = this._window();
      E.from.value = localInput(w.start);
      E.to.value = localInput(w.end);
      E.custom.classList.toggle("hidden");
    }
    _applyCustom() {
      const s = new Date(this._els.from.value).getTime(), e = new Date(this._els.to.value).getTime();
      if (!(e > s)) { this._flash("The end must be after the start."); return; }
      this._pushZoom();
      this._abs = [s, Math.min(e, Date.now())];
      this._save(); this._render(); this._load();
    }
    _pushZoom() {
      this._zoom.push({ abs: this._abs, span: this._span });
      if (this._zoom.length > 30) this._zoom.shift();
    }
    _back() {
      const z = this._zoom.pop();
      if (!z) return;
      this._abs = z.abs; this._span = z.span;
      this._save(); this._render(); this._load();
    }
    _page(f) {
      const w = this._window();
      const span = w.end - w.start;
      let s = w.start + span * f, e = w.end + span * f;
      const now = Date.now();
      if (e >= now) { this._goLive(); return; }
      this._pushZoom();
      this._abs = [s, e];
      this._save(); this._render(); this._load();
    }
    _goLive() {
      if (this._abs) { this._span = Math.min(Math.max(this._abs[1] - this._abs[0], 60e3), 365 * D); }
      const preset = PRESETS.find((p) => Math.abs(p[1] - this._span) < 1000);
      if (!preset) this._span = PRESETS.reduce((a, p) => (Math.abs(p[1] - this._span) < Math.abs(a[1] - this._span) ? p : a))[1];
      this._abs = null; this._zoom = [];
      this._save(); this._render(); this._load();
    }
    _schedule() {
      clearTimeout(this._timer);
      const w = this._window();
      if (!w.live) return;
      const span = w.end - w.start;
      const every = span <= H ? 15e3 : span <= D ? 60e3 : span <= 7 * D ? 300e3 : 900e3;
      this._timer = setTimeout(() => {
        if (!this.isConnected) return;
        if (document.hidden || !this.offsetParent) { this._schedule(); return; }
        this._load(true);
      }, every);
    }

    // ---------- data ----------
    async _loadStatIds() {
      try {
        const list = await this._hass.callWS({ type: "recorder/list_statistic_ids" });
        this._statMeta = {};
        for (const m of list) this._statMeta[m.statistic_id] = m;
        this._statIds = new Set(list.filter((m) => m.has_mean || (m.mean_type && m.mean_type !== 0) || m.has_sum).map((m) => m.statistic_id));
        if (this._pens.length && Date.now() - (this._loadedAt || 0) > 2000) this._load();
      } catch (e) { this._statIds = new Set(); this._statMeta = {}; }
    }
    _mode(span) {
      if (this._raw || span <= this._config.raw_max_days * D) return { kind: "raw" };
      if (span <= 10 * D) return { kind: "stats", period: "5minute", label: "5-minute statistics" };
      if (span <= 400 * D) return { kind: "stats", period: "hour", label: "hourly statistics" };
      return { kind: "stats", period: "day", label: "daily statistics" };
    }
    async _load(quiet) {
      if (!this._hass || !this._built) return;
      clearTimeout(this._timer);
      const seq = (this._seq = (this._seq || 0) + 1);
      const w = this._window();
      const span = w.end - w.start;
      const mode = this._mode(span);
      const pens = this._pens.slice();
      const rawIds = [], statIds = [];
      for (const p of pens) {
        if (mode.kind === "stats" && this._statIds && this._statIds.has(p.id)) statIds.push(p.id);
        else rawIds.push(p.id);
      }
      if (!quiet) this._els.plot.classList.add("loading");
      const iso = (t) => new Date(t).toISOString();
      const jobs = [];
      if (rawIds.length) {
        jobs.push(this._hass.callWS({
          type: "history/history_during_period", start_time: iso(w.start), end_time: iso(w.end), entity_ids: rawIds,
          minimal_response: true, no_attributes: true, significant_changes_only: false, include_start_time_state: true,
        }).then((r) => ({ raw: r })).catch((e) => ({ err: e })));
      }
      if (statIds.length) {
        const units = {};
        for (const id of statIds) {
          const m = this._statMeta && this._statMeta[id];
          if (m && m.unit_class && m.display_unit_of_measurement) units[m.unit_class] = m.display_unit_of_measurement;
        }
        const startAligned = w.start - (mode.period === "5minute" ? 5 * 60e3 : mode.period === "hour" ? H : D);
        jobs.push(this._hass.callWS({
          type: "recorder/statistics_during_period", start_time: iso(startAligned), end_time: iso(w.end), statistic_ids: statIds,
          period: mode.period, types: ["mean", "min", "max", "state"], units,
        }).then((r) => ({ stats: r })).catch((e) => ({ err: e })));
      }
      if (this._alarms) {
        const alarmIds = Object.keys(this._hass.states).filter((id) => /^binary_sensor\.alm_[a-z]{3}_a\d{2}/.test(id));
        const key = `${Math.floor(w.start / 60e3)}-${Math.floor(w.end / 60e3)}`;
        if (alarmIds.length && (!this._alarmData || this._alarmKey !== key)) {
          jobs.push(this._hass.callWS({
            type: "history/history_during_period", start_time: iso(w.start), end_time: iso(w.end), entity_ids: alarmIds,
            minimal_response: true, no_attributes: true, significant_changes_only: true, include_start_time_state: false,
          }).then((r) => ({ alarms: r, key })).catch((e) => ({ err: e })));
        }
      }
      const res = await Promise.all(jobs);
      if (seq !== this._seq) return;
      const data = {};
      const errors = [];
      for (const r of res) {
        if (r.err) { errors.push(r.err.message || String(r.err.code || r.err)); continue; }
        if (r.raw) {
          for (const id of rawIds) {
            const rows = r.raw[id] || [];
            const numeric = this._isNumeric(id);
            const pts = [];
            for (const row of rows) {
              const t = Math.max(w.start, ((row.lu != null ? row.lu : row.lc) || 0) * 1000);
              if (numeric) { const v = DEAD.has(row.s) ? null : Number(row.s); pts.push([t, isFinite(v) ? v : null]); }
              else pts.push([t, row.s]);
            }
            data[id] = { kind: numeric ? "raw" : "band", pts };
          }
        }
        if (r.stats) {
          for (const id of statIds) {
            const rows = r.stats[id] || [];
            const half = (mode.period === "5minute" ? 5 * 60e3 : mode.period === "hour" ? H : D) / 2;
            const pts = rows.map((row) => {
              const t = (typeof row.start === "number" ? row.start : new Date(row.start).getTime()) + half;
              const mean = row.mean != null ? row.mean : row.state;
              return [t, mean, row.min != null ? row.min : mean, row.max != null ? row.max : mean];
            }).filter((p) => p[1] != null);
            data[id] = { kind: "stats", pts };
          }
        }
        if (r.alarms) {
          const marks = [];
          for (const [id, rows] of Object.entries(r.alarms)) {
            const p = id.split(".")[1].split("_");
            const tag = `${p[1].toUpperCase()}-${p[2].toUpperCase()}`;
            let prev = null;
            for (const row of rows) {
              const t = ((row.lu != null ? row.lu : row.lc) || 0) * 1000;
              if (row.s === "on" && prev !== "on" && t >= w.start) marks.push({ t, tag, on: true, name: this._name(id) });
              else if (row.s === "off" && prev === "on" && t >= w.start) marks.push({ t, tag, on: false, name: this._name(id) });
              if (row.s === "on" || row.s === "off") prev = row.s;
            }
          }
          marks.sort((a, b) => a.t - b.t);
          this._alarmData = marks;
          this._alarmKey = r.key;
        }
      }
      this._data = data;
      this._win = w;
      this._modeNow = mode;
      this._statCount = statIds.length;
      this._loadedAt = Date.now();
      this._errors = errors;
      this._els.plot.classList.remove("loading");
      this._draw();
      this._status();
      this._renderTable();
      this._schedule();
    }
    _status() {
      const E = this._els, w = this._win, m = this._modeNow;
      if (!w) return;
      E.status.textContent = "";
      const span = w.end - w.start;
      const what = m.kind === "raw" ? "Raw history" : (this._statCount === this._pens.length
        ? `${m.label[0].toUpperCase()}${m.label.slice(1)}: mean line, min to max band`
        : `${m.label[0].toUpperCase()}${m.label.slice(1)} where kept, raw history for the rest`);
      const when = w.live ? `last ${fmtSpan(span)}, live` : `${fmtFull(w.start)} to ${fmtFull(w.end)}`;
      E.status.append(el("span", { text: `${what} · ${when}` }));
      const oldest = this._oldestRaw();
      if (m.kind === "raw" && oldest && w.start < oldest - 60e3) E.status.append(el("span", { class: "warn", text: `Raw history starts ${fmtFull(oldest)}` }));
      if (this._L && this._L.hiddenAxes) E.status.append(el("span", { text: `${this._L.hiddenAxes} more axis${this._L.hiddenAxes > 1 ? "es" : ""} hidden on a narrow screen; tap the chart for values or use Split` }));
      if (this._errors && this._errors.length) E.status.append(el("span", { class: "warn", text: `Could not read: ${this._errors.join("; ")}` }));
      if (this._msg) E.status.append(el("span", { class: "warn", text: this._msg }));
    }
    _oldestRaw() {
      let o = null;
      for (const d of Object.values(this._data || {})) if (d.kind !== "stats" && d.pts.length) { const t = d.pts[0][0]; if (o == null || t < o) o = t; }
      return o;
    }
    _flash(msg) {
      this._msg = msg; this._status();
      clearTimeout(this._msgT);
      this._msgT = setTimeout(() => { this._msg = null; this._status(); }, 5000);
    }
    _decFor(id, v) {
      if (v == null) { const st = this._hass && this._hass.states[id]; v = st ? Number(st.state) : 0; }
      return sigDec(v);
    }
    _valueAt(id, t) {
      const d = this._data && this._data[id];
      if (!d || !d.pts.length) return null;
      const u = this._unit(id);
      if (d.kind === "stats") {
        let i = bsearch(d.pts, t);
        if (i < 0) return null;
        const nx = d.pts[i + 1];
        if (nx && Math.abs(nx[0] - t) < Math.abs(d.pts[i][0] - t)) i += 1;
        const p = d.pts[i];
        const dec = this._decFor(id, p[1]);
        const band = p[2] !== p[3] ? ` (${fmtNum(p[2], dec)} to ${fmtNum(p[3], dec)})` : "";
        return { v: p[1], text: `${fmtNum(p[1], dec)} ${u}${band}`.replace(/\s+/g, " ").trim() };
      }
      const i = bsearch(d.pts, t);
      if (i < 0) return null;
      const v = d.pts[i][1];
      if (d.kind === "band") return { v, text: String(v) };
      return { v, text: v == null ? "no value" : `${fmtNum(v, this._decFor(id, v))} ${u}`.trim() };
    }

    // ---------- drawing ----------
    _theme() {
      const cs = getComputedStyle(this);
      const g = (n, f) => (cs.getPropertyValue(n) || "").trim() || f;
      const dark = !!(this._hass && this._hass.themes && this._hass.themes.darkMode);
      return {
        text: g("--primary-text-color", dark ? "#efefef" : "#191919"),
        text2: g("--secondary-text-color", dark ? "#9c9c9c" : "#666666"),
        grid: dark ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.08)",
        axis: dark ? "#474747" : "#c2c2c2",
        bg: g("--card-background-color", dark ? "#1c1c1c" : "#ffffff"),
        crit: "#dc3c3d", good: "#0aac23", sel: dark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)",
        dark,
      };
    }
    _layout(W, Hgt) {
      const phone = W < 600;
      const vis = this._pens.filter((p) => !p.hidden && this._data && this._data[p.id]);
      const bands = vis.filter((p) => this._data[p.id].kind === "band");
      const nums = vis.filter((p) => this._data[p.id].kind !== "band");
      const axes = [];
      const byUnit = {};
      for (const p of nums) {
        const u = this._unit(p.id);
        if (!byUnit[u]) { byUnit[u] = { unit: u, pens: [] }; axes.push(byUnit[u]); }
        byUnit[u].pens.push(p);
      }
      const axW = phone ? 40 : 52;
      const bandH = phone ? 16 : 18;
      const alarmH = this._alarms ? 14 : 0;
      const timeH = 22;
      let nL = 0, nR = 0;
      if (this._split) { nL = axes.length ? 1 : 0; axes.forEach((a) => { a.side = "L"; a.slot = 0; }); }
      else axes.forEach((a, i) => {
        a.side = i % 2 === 0 ? "L" : "R"; a.slot = Math.floor(i / 2);
        if (phone && a.slot > 0) { a.side = "hidden"; return; }
        if (a.side === "L") nL++; else nR++;
      });
      const hiddenAxes = axes.filter((a) => a.side === "hidden").length;
      const x0 = Math.max(nL * axW, phone ? 8 : 12) + (bands.length && !nL ? 0 : 0);
      const x1 = W - Math.max(nR * axW, phone ? 8 : 14);
      const yTop = axes.length ? 22 : 10;
      const yBot = Hgt - timeH - alarmH - bands.length * bandH - (bands.length ? 4 : 0);
      // Lanes
      if (this._split && axes.length) {
        const gap = 20; // room for each lane's unit label above it
        const laneH = (yBot - yTop - gap * (axes.length - 1)) / axes.length;
        axes.forEach((a, i) => { a.y0 = yTop + i * (laneH + gap); a.y1 = a.y0 + laneH; });
      } else axes.forEach((a) => { a.y0 = yTop; a.y1 = yBot; });
      return { phone, vis, bands, nums, axes, axW, bandH, alarmH, timeH, x0, x1, yTop, yBot, W, H: Hgt, hiddenAxes };
    }
    _scaleAxes(L, w) {
      this._axisFor = {};
      for (const a of L.axes) {
        let lo = Infinity, hi = -Infinity;
        for (const p of a.pens) {
          const d = this._data[p.id];
          const pts = d.pts;
          // include the carried-in value at the window start
          let i0 = Math.max(0, bsearch(pts, w.start));
          for (let i = i0; i < pts.length; i++) {
            const q = pts[i];
            if (q[0] > w.end) break;
            if (d.kind === "stats") { if (q[2] < lo) lo = q[2]; if (q[3] > hi) hi = q[3]; }
            else if (q[1] != null) { if (q[1] < lo) lo = q[1]; if (q[1] > hi) hi = q[1]; }
          }
        }
        if (!isFinite(lo)) { lo = 0; hi = 1; }
        if (hi - lo < 1e-9) { const m = Math.abs(lo) * 0.05 || 1; lo -= m; hi += m; }
        const padv = (hi - lo) * 0.06;
        const laneH = a.y1 - a.y0;
        const nt = Math.max(2, Math.min(6, Math.round(laneH / 55)));
        const t = niceTicks(lo - padv, hi + padv, nt);
        a.lo = t.lo; a.hi = t.hi; a.ticks = t.ticks; a.step = t.step;
        a.y = (v) => a.y1 - (v - a.lo) / (a.hi - a.lo) * (a.y1 - a.y0);
        for (const p of a.pens) this._axisFor[p.id] = a;
      }
    }
    _draw() {
      const E = this._els;
      if (!E || !this._hass) return;
      const cv = E.canvas;
      const W = Math.max(200, E.plot.clientWidth || 600);
      const phone = W < 600;
      const Hgt = Math.round((this._config.height || 380) * (phone ? 0.72 : 1));
      const dpr = window.devicePixelRatio || 1;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(Hgt * dpr)) {
        cv.width = Math.round(W * dpr); cv.height = Math.round(Hgt * dpr);
        cv.style.height = `${Hgt}px`;
      }
      const ctx = cv.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, Hgt);
      const th = this._theme();
      const w = this._win || this._window();
      if (!this._pens.length) {
        E.empty.textContent = "Add a pen below, or open Groups to load a saved set.";
        E.empty.classList.remove("hidden");
      } else if (!this._data) {
        E.empty.textContent = "Loading history…";
        E.empty.classList.remove("hidden");
      } else E.empty.classList.add("hidden");
      const L = this._layout(W, Hgt);
      this._L = L;
      if (this._data) this._scaleAxes(L, w);
      const X = (t) => L.x0 + (t - w.start) / (w.end - w.start) * (L.x1 - L.x0);
      this._X = X;
      ctx.font = `${phone ? 10 : 11}px system-ui, -apple-system, "Segoe UI", sans-serif`;
      ctx.textBaseline = "middle";

      // time ticks
      const span = w.end - w.start;
      const target = Math.max(3, Math.floor((L.x1 - L.x0) / (phone ? 70 : 90)));
      let step = TICKS.find((s) => span / s <= target) || TICKS[TICKS.length - 1];
      const ticks = [];
      const tz = new Date(w.start).getTimezoneOffset() * 60e3;
      if (step < D) { let t = Math.ceil((w.start - tz) / step) * step + tz; for (; t <= w.end; t += step) ticks.push(t); }
      else if (step < 30 * D) {
        const d0 = new Date(w.start); d0.setHours(0, 0, 0, 0);
        const days = Math.round(step / D);
        for (let d = new Date(d0); d.getTime() <= w.end; d.setDate(d.getDate() + days)) if (d.getTime() >= w.start) ticks.push(d.getTime());
      } else {
        const months = Math.round(step / (30.4 * D));
        const d0 = new Date(w.start); d0.setDate(1); d0.setHours(0, 0, 0, 0);
        for (let d = new Date(d0); d.getTime() <= w.end; d.setMonth(d.getMonth() + months)) if (d.getTime() >= w.start) ticks.push(d.getTime());
      }
      // grid
      ctx.lineWidth = 1;
      ctx.strokeStyle = th.grid;
      ctx.beginPath();
      for (const t of ticks) { const x = Math.round(X(t)) + 0.5; ctx.moveTo(x, L.yTop); ctx.lineTo(x, L.yBot); }
      const gridAxes = this._split ? L.axes : L.axes.slice(0, 1);
      for (const a of gridAxes) for (const v of a.ticks) { const y = Math.round(a.y(v)) + 0.5; ctx.moveTo(L.x0, y); ctx.lineTo(L.x1, y); }
      ctx.stroke();
      // plot frame baseline
      ctx.strokeStyle = th.axis;
      ctx.beginPath();
      ctx.moveTo(L.x0, Math.round(L.yBot) + 0.5); ctx.lineTo(L.x1, Math.round(L.yBot) + 0.5);
      ctx.stroke();

      // y axes
      for (const a of L.axes) {
        if (a.side === "hidden") continue;
        const left = a.side === "L";
        const ax = left ? L.x0 - a.slot * L.axW : L.x1 + a.slot * L.axW;
        ctx.strokeStyle = th.axis;
        ctx.beginPath(); ctx.moveTo(Math.round(ax) + 0.5, a.y0); ctx.lineTo(Math.round(ax) + 0.5, a.y1); ctx.stroke();
        ctx.fillStyle = th.text2;
        ctx.textAlign = left ? "right" : "left";
        const dec = stepDec(a.step);
        for (const v of a.ticks) {
          const y = a.y(v);
          if (y < a.y0 - 1 || y > a.y1 + 1) continue;
          ctx.fillText(fmtNum(v, dec), left ? ax - 5 : ax + 5, Math.min(a.y1 - 5, Math.max(a.y0 + 5, y)));
        }
        // unit label with a short key per pen, above the axis
        const label = a.unit || "value";
        const hy = a.y0 - 11;
        ctx.fillStyle = th.text2;
        if (this._split) {
          // in a lane the unit sits in the gap above the lane, left
          ctx.textAlign = "left";
          let kx = L.x0 + 6;
          for (const p of a.pens) { ctx.strokeStyle = this._color(p); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(kx, hy); ctx.lineTo(kx + 10, hy); ctx.stroke(); kx += 13; }
          ctx.fillText(label, kx + 2, hy);
        } else {
          ctx.textAlign = left ? "right" : "left";
          const tw = ctx.measureText(label).width;
          ctx.fillText(label, left ? ax - 2 : ax + 2, hy);
          let kx = left ? ax - 2 - tw - 4 : ax + 2 + tw + 4;
          for (const p of a.pens) {
            ctx.strokeStyle = this._color(p); ctx.lineWidth = 3; ctx.beginPath();
            if (left) { ctx.moveTo(kx - 10, hy); ctx.lineTo(kx, hy); kx -= 13; }
            else { ctx.moveTo(kx, hy); ctx.lineTo(kx + 10, hy); kx += 13; }
            ctx.stroke();
          }
        }
        ctx.lineWidth = 1;
        if (this._split) {
          ctx.strokeStyle = th.axis;
          ctx.beginPath(); ctx.moveTo(L.x0, Math.round(a.y1) + 0.5); ctx.lineTo(L.x1, Math.round(a.y1) + 0.5); ctx.stroke();
        }
      }

      // series
      if (this._data) {
        for (const a of L.axes) {
          ctx.save();
          ctx.beginPath(); ctx.rect(L.x0, a.y0 - 1, L.x1 - L.x0, a.y1 - a.y0 + 2); ctx.clip();
          for (const p of a.pens) this._drawSeries(ctx, p, a, X, w, L, th);
          ctx.restore();
        }
        // bands
        let by = L.yBot + 4;
        for (const p of L.bands) { this._drawBand(ctx, p, by, L.bandH - 3, X, w, L, th); by += L.bandH; }
      }

      // alarm markers
      const ay = L.H - L.timeH - L.alarmH;
      this._marks = [];
      if (this._alarms && this._alarmData) {
        const buckets = new Map();
        for (const m of this._alarmData) {
          if (m.t < w.start || m.t > w.end) continue;
          const bx = Math.round(X(m.t) / 6);
          if (!buckets.has(bx)) buckets.set(bx, []);
          buckets.get(bx).push(m);
        }
        for (const [bx, list] of buckets) {
          const x = X(list[0].t);
          const anyOn = list.some((m) => m.on);
          ctx.fillStyle = anyOn ? th.crit : th.good;
          ctx.strokeStyle = anyOn ? th.crit : th.good;
          ctx.beginPath();
          if (anyOn) { ctx.moveTo(x, ay + 2); ctx.lineTo(x - 5, ay + 11); ctx.lineTo(x + 5, ay + 11); ctx.closePath(); ctx.fill(); }
          else { ctx.lineWidth = 1.5; ctx.moveTo(x - 4, ay + 3); ctx.lineTo(x + 4, ay + 3); ctx.lineTo(x, ay + 11); ctx.closePath(); ctx.stroke(); ctx.lineWidth = 1; }
          if (list.length > 1 && !phone) { ctx.fillStyle = th.text2; ctx.textAlign = "left"; ctx.fillText(String(list.length), x + 6, ay + 7); }
          this._marks.push({ x, y: ay + 7, list });
        }
      }

      // time labels
      ctx.fillStyle = th.text2;
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      let lastRight = -Infinity;
      let lastDay = null;
      for (const t of ticks) {
        const x = X(t);
        const d = new Date(t);
        let lab = fmtTime(t, step);
        if (step < D && (d.getHours() === 0 && d.getMinutes() === 0)) lab = `${d.getDate()} ${MON[d.getMonth()]}`;
        else if (step >= 30 * D) lab = `${MON[d.getMonth()]} ${d.getFullYear() !== new Date(w.end).getFullYear() || d.getMonth() === 0 ? d.getFullYear() : ""}`.trim();
        const wdt = ctx.measureText(lab).width;
        if (x - wdt / 2 < lastRight + 6 || x - wdt / 2 < 0 || x + wdt / 2 > L.W) continue;
        ctx.fillText(lab, x, L.H - L.timeH / 2);
        lastRight = x + wdt / 2;
        lastDay = d.getDate();
      }

      // drag selection
      if (this._drag && Math.abs(this._drag.x1 - this._drag.x0) > 2) {
        ctx.fillStyle = th.sel;
        const a = Math.max(L.x0, Math.min(this._drag.x0, this._drag.x1)), b = Math.min(L.x1, Math.max(this._drag.x0, this._drag.x1));
        ctx.fillRect(a, L.yTop, b - a, L.yBot - L.yTop);
      }
      // crosshair
      this._drawCursor(ctx, L, th);
    }
    _drawSeries(ctx, p, a, X, w, L, th) {
      const d = this._data[p.id];
      const col = this._color(p);
      const pts = d.pts;
      if (!pts.length) return;
      const pxW = L.x1 - L.x0;
      if (d.kind === "stats") {
        // min-max band
        ctx.fillStyle = col;
        ctx.globalAlpha = th.dark ? 0.22 : 0.16;
        let open = false, run = [];
        const flush = () => {
          if (run.length > 1) {
            ctx.beginPath();
            ctx.moveTo(X(run[0][0]), a.y(run[0][3]));
            for (const q of run) ctx.lineTo(X(q[0]), a.y(q[3]));
            for (let i = run.length - 1; i >= 0; i--) ctx.lineTo(X(run[i][0]), a.y(run[i][2]));
            ctx.closePath(); ctx.fill();
          }
          run = [];
        };
        const gapMs = (this._modeNow && this._modeNow.period === "5minute" ? 5 * 60e3 : this._modeNow && this._modeNow.period === "day" ? D : H) * 2.5;
        for (let i = 0; i < pts.length; i++) {
          if (run.length && pts[i][0] - run[run.length - 1][0] > gapMs) flush();
          run.push(pts[i]);
        }
        flush();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.lineJoin = "round";
        ctx.beginPath();
        let prevT = null;
        for (const q of pts) {
          const x = X(q[0]), y = a.y(q[1]);
          if (prevT == null || q[0] - prevT > gapMs) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          prevT = q[0];
        }
        ctx.stroke();
        return;
      }
      // raw: step-after, decimated to a min/max envelope per pixel when dense
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.lineJoin = "round"; ctx.lineCap = "butt";
      ctx.beginPath();
      const i0 = Math.max(0, bsearch(pts, w.start));
      const dense = (pts.length - i0) > pxW * 3;
      let penDown = false, lastY = null;
      const endX = X(Math.min(w.end, Date.now()));
      if (!dense) {
        for (let i = i0; i < pts.length; i++) {
          const q = pts[i];
          if (q[0] > w.end) break;
          const x = X(Math.max(q[0], w.start));
          if (q[1] == null) { if (penDown) ctx.lineTo(x, lastY); penDown = false; continue; }
          const y = a.y(q[1]);
          if (!penDown) { ctx.moveTo(x, y); penDown = true; }
          else { ctx.lineTo(x, lastY); ctx.lineTo(x, y); }
          lastY = y;
        }
        if (penDown) ctx.lineTo(endX, lastY);
        ctx.stroke();
        return;
      }
      let col0 = null, mn = 0, mx = 0, first = 0, last = 0, have = false;
      const out = () => {
        if (!have) return;
        if (!penDown) { ctx.moveTo(col0, a.y(first)); penDown = true; }
        else { ctx.lineTo(col0, lastY); ctx.lineTo(col0, a.y(first)); }
        ctx.moveTo(col0, a.y(mn)); ctx.lineTo(col0, a.y(mx)); ctx.moveTo(col0, a.y(last));
        lastY = a.y(last);
      };
      for (let i = i0; i < pts.length; i++) {
        const q = pts[i];
        if (q[0] > w.end) break;
        const c = Math.round(X(Math.max(q[0], w.start)));
        if (q[1] == null) { out(); have = false; if (penDown) ctx.lineTo(c, lastY); penDown = false; col0 = null; continue; }
        if (c !== col0) { out(); col0 = c; mn = mx = first = last = q[1]; have = true; }
        else { if (q[1] < mn) mn = q[1]; if (q[1] > mx) mx = q[1]; last = q[1]; }
      }
      out();
      if (penDown) ctx.lineTo(endX, lastY);
      ctx.stroke();
    }
    _drawBand(ctx, p, y, h, X, w, L, th) {
      const d = this._data[p.id];
      const col = this._color(p);
      const pts = d.pts;
      const endT = Math.min(w.end, Date.now());
      ctx.fillStyle = th.grid;
      ctx.fillRect(L.x0, y, L.x1 - L.x0, h);
      const i0 = Math.max(0, bsearch(pts, w.start));
      for (let i = i0; i < pts.length; i++) {
        const s = pts[i][1];
        const t0 = Math.max(pts[i][0], w.start);
        const t1 = i + 1 < pts.length ? Math.min(pts[i + 1][0], endT) : endT;
        if (t1 <= t0) continue;
        const xa = X(t0), xb = X(t1);
        if (ACTIVE.has(String(s).toLowerCase())) { ctx.fillStyle = col; ctx.fillRect(xa, y, Math.max(1, xb - xa), h); }
        else if (DEAD.has(s)) { ctx.fillStyle = th.dark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)"; ctx.fillRect(xa, y, Math.max(1, xb - xa), h); }
        else if (!["off", "closed", "not_home", "away", "idle", "false", "clear", "paused", "standby", "docked", "locked", "disarmed"].includes(String(s).toLowerCase())) {
          // other text states: outlined segment with a label when it fits
          ctx.strokeStyle = col; ctx.lineWidth = 1;
          ctx.strokeRect(xa + 0.5, y + 0.5, Math.max(1, xb - xa - 1), h - 1);
          const label = String(s);
          if (xb - xa > ctx.measureText(label).width + 8) { ctx.fillStyle = th.text2; ctx.textAlign = "left"; ctx.fillText(label, xa + 4, y + h / 2); }
        }
      }
      // name inside the band, left
      ctx.font = `${L.phone ? 10 : 11}px system-ui, -apple-system, "Segoe UI", sans-serif`;
      const name = this._name(p.id);
      const tw = ctx.measureText(name).width;
      ctx.fillStyle = th.bg; ctx.globalAlpha = 0.85;
      ctx.fillRect(L.x0 + 2, y + 1, tw + 8, h - 2);
      ctx.globalAlpha = 1;
      ctx.fillStyle = th.text; ctx.textAlign = "left";
      ctx.fillText(name, L.x0 + 6, y + h / 2);
    }
    _drawCursor(ctx, L, th) {
      const E = this._els;
      if (this._cursorX == null || !this._data || this._drag) { E.readout.classList.add("hidden"); return; }
      const x = this._cursorX;
      ctx.strokeStyle = th.text2;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, L.yTop); ctx.lineTo(Math.round(x) + 0.5, L.H - L.timeH); ctx.stroke();
      ctx.setLineDash([]);
      const t = this._cursorT;
      // dots on lines
      for (const a of L.axes) for (const p of a.pens) {
        const v = this._valueAt(p.id, t);
        if (!v || v.v == null || typeof v.v !== "number") continue;
        const y = a.y(v.v);
        if (y < a.y0 || y > a.y1) continue;
        ctx.fillStyle = th.bg; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill();
        ctx.fillStyle = this._color(p); ctx.beginPath(); ctx.arc(x, y, 3.5, 0, 7); ctx.fill();
      }
      if (L.phone) {
        E.readout.classList.add("hidden");
        const lab = fmtFull(t).replace(/:\d\d$/, "");
        ctx.font = "11px system-ui, -apple-system, sans-serif";
        const tw = ctx.measureText(lab).width + 10;
        const bx = Math.max(L.x0, Math.min(L.x1 - tw, x - tw / 2));
        ctx.fillStyle = th.bg; ctx.globalAlpha = 0.9; ctx.fillRect(bx, 2, tw, 16); ctx.globalAlpha = 1;
        ctx.fillStyle = th.text; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(lab, bx + 5, 10);
        return;
      }
      // readout box
      E.readout.textContent = "";
      E.readout.append(el("div", { class: "t", text: fmtFull(t) }));
      for (const p of this._pens) {
        if (p.hidden) continue;
        const v = this._valueAt(p.id, t);
        const k = el("span", { class: "k" }); k.style.borderTopColor = this._color(p);
        E.readout.append(el("div", { class: "r" }, [k, el("span", { class: "v", text: v ? v.text : "–" }), el("span", { class: "n", text: this._name(p.id) })]));
      }
      E.readout.classList.remove("hidden");
      const bw = E.readout.offsetWidth || 180;
      const left = x + 14 + bw > L.W ? x - 14 - bw : x + 14;
      E.readout.style.left = `${Math.max(0, left)}px`;
    }

    // ---------- pointer ----------
    _wireCanvas() {
      const cv = this._els.canvas;
      const pos = (ev) => { const r = cv.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; };
      const setCursor = (x) => {
        const L = this._L, w = this._win;
        if (!L || !w || x < L.x0 || x > L.x1) { this._cursorX = null; this._cursorT = null; }
        else { this._cursorX = x; this._cursorT = w.start + (x - L.x0) / (L.x1 - L.x0) * (w.end - w.start); }
        this._updateChipValues();
      };
      const redraw = () => { cancelAnimationFrame(this._raf); this._raf = requestAnimationFrame(() => this._draw()); };
      cv.addEventListener("pointerdown", (ev) => {
        if (ev.button !== 0) return;
        const p = pos(ev);
        this._down = { x: p.x, y: p.y, id: ev.pointerId, type: ev.pointerType, t: Date.now() };
      });
      cv.addEventListener("pointermove", (ev) => {
        const p = pos(ev);
        if (this._down && Math.abs(p.x - this._down.x) > 8 && !this._drag) {
          this._drag = { x0: this._down.x, x1: p.x };
          try { cv.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
        }
        if (this._drag) { this._drag.x1 = p.x; redraw(); return; }
        this._hoverMark(p);
        if (ev.pointerType === "mouse") { setCursor(p.x); redraw(); }
      });
      const end = (ev) => {
        const p = pos(ev);
        if (this._drag) {
          const L = this._L, w = this._win;
          const a = Math.max(L.x0, Math.min(this._drag.x0, this._drag.x1)), b = Math.min(L.x1, Math.max(this._drag.x0, this._drag.x1));
          this._drag = null;
          if (b - a > 10) {
            const ts = w.start + (a - L.x0) / (L.x1 - L.x0) * (w.end - w.start);
            const te = w.start + (b - L.x0) / (L.x1 - L.x0) * (w.end - w.start);
            if (te - ts >= 60e3) { this._pushZoom(); this._abs = [ts, te]; this._cursorX = null; this._cursorT = null; this._save(); this._render(); this._load(); return; }
          }
          redraw();
        } else if (this._down && ev.type === "pointerup") {
          if (this._cursorX != null && ev.pointerType !== "mouse" && Math.abs(p.x - this._cursorX) < 4) setCursor(-1);
          else setCursor(p.x);
          redraw();
        }
        this._down = null;
      };
      cv.addEventListener("pointerup", end);
      cv.addEventListener("pointercancel", () => { this._down = null; this._drag = null; redraw(); });
      cv.addEventListener("pointerleave", (ev) => {
        if (ev.pointerType === "mouse" && !this._drag) { setCursor(-1); this._els.tip.classList.add("hidden"); redraw(); }
      });
    }
    _hoverMark(p) {
      const tip = this._els.tip;
      const m = (this._marks || []).find((k) => Math.abs(k.x - p.x) < 7 && Math.abs(k.y - p.y) < 9);
      if (!m) { tip.classList.add("hidden"); return; }
      const lines = m.list.slice(0, 8).map((k) => `${k.tag} ${k.on ? "raised" : "cleared"} ${fmtTime(k.t, 0)}  ${k.name.replace(/^ALM\s+\S+\s+/, "")}`);
      if (m.list.length > 8) lines.push(`and ${m.list.length - 8} more`);
      tip.textContent = lines.join("\n");
      tip.classList.remove("hidden");
      const bw = tip.offsetWidth || 200;
      tip.style.left = `${Math.max(0, Math.min(this._L.W - bw, m.x - bw / 2))}px`;
      tip.style.top = `${m.y - 14 - tip.offsetHeight}px`;
    }

    // ---------- groups ----------
    async _loadGroups() {
      const id = this._config.groups_todo;
      if (!id || !this._hass || !this._hass.states[id]) { this._saved = []; return; }
      try {
        const r = await this._hass.callWS({ type: "todo/item/list", entity_id: id });
        this._saved = (r.items || []).map((it) => {
          let pens = [];
          try { pens = JSON.parse(it.description || "{}").pens || []; } catch (e) { pens = []; }
          return { uid: it.uid, name: it.summary, pens };
        }).filter((g) => g.pens.length);
      } catch (e) { this._saved = []; }
      if (this._showGroups) this._renderGroups();
    }
    _loadGroup(ids) {
      this._pens = [];
      for (const id of ids.slice(0, MAX_PENS)) this._addPen(id, { silent: true });
      this._save(); this._render(); this._load();
    }
    _renderGroups() {
      const P = this._els.groups;
      P.textContent = "";
      const pre = (this._config.groups || []).filter((g) => g && g.name && Array.isArray(g.entities));
      if (pre.length) {
        P.append(el("h4", { text: "Preset groups" }));
        P.append(el("div", { class: "glist" }, pre.map((g) => el("span", { class: "gitem" }, [el("button", { text: g.name, title: g.entities.join("\n"), onclick: () => this._loadGroup(g.entities) })]))));
      }
      const todo = this._config.groups_todo;
      if (todo) {
        P.append(el("h4", { text: "Saved groups" }));
        const saved = this._saved || [];
        if (!saved.length) P.append(el("div", { class: "status", text: "None saved yet." }));
        else P.append(el("div", { class: "glist" }, saved.map((g) => el("span", { class: "gitem" }, [
          el("button", { text: g.name, title: g.pens.join("\n"), onclick: () => this._loadGroup(g.pens) }),
          el("button", { title: `Delete ${g.name}`, onclick: () => this._deleteGroup(g) }, [icon("mdi:delete-outline")]),
        ]))));
        const inp = el("input", { type: "text", placeholder: "Name for the current pens" });
        const save = el("button", { onclick: () => this._saveGroup(inp.value) }, [icon("mdi:content-save-outline"), "Save group"]);
        inp.addEventListener("keydown", (ev) => { if (ev.key === "Enter") this._saveGroup(inp.value); });
        P.append(el("div", { class: "gsave" }, [inp, save]));
        if (!this._hass.states[todo]) P.append(el("div", { class: "status warn", text: `${todo} does not exist, so groups cannot be saved.` }));
      }
    }
    async _saveGroup(name) {
      name = (name || "").trim();
      const todo = this._config.groups_todo;
      if (!name || !todo || !this._pens.length) { this._flash(name ? "Add some pens first." : "Give the group a name."); return; }
      const description = JSON.stringify({ pens: this._pens.map((p) => p.id) });
      const existing = (this._saved || []).find((g) => g.name.toLowerCase() === name.toLowerCase());
      try {
        if (existing) await this._hass.callService("todo", "update_item", { item: existing.uid, description }, { entity_id: todo });
        else await this._hass.callService("todo", "add_item", { item: name, description }, { entity_id: todo });
        this._flash(`Saved "${name}".`);
      } catch (e) { this._flash(`Could not save: ${e.message || e}`); }
      await this._loadGroups();
    }
    async _deleteGroup(g) {
      try { await this._hass.callService("todo", "remove_item", { item: g.uid }, { entity_id: this._config.groups_todo }); }
      catch (e) { this._flash(`Could not delete: ${e.message || e}`); }
      await this._loadGroups();
    }

    // ---------- table and CSV ----------
    _rows(maxRows) {
      const w = this._win;
      if (!w || !this._data) return { head: [], rows: [] };
      const pens = this._pens.filter((p) => this._data[p.id]);
      const head = ["Time"];
      for (const p of pens) {
        const d = this._data[p.id], u = this._unit(p.id);
        const n = `${this._name(p.id)}${u ? ` (${u})` : ""}`;
        if (d.kind === "stats") head.push(`${n} mean`, `${n} min`, `${n} max`); else head.push(n);
      }
      let times;
      const allStats = pens.length && pens.every((p) => this._data[p.id].kind === "stats");
      if (maxRows) {
        const n = maxRows;
        times = [];
        for (let i = 0; i <= n; i++) times.push(w.start + (w.end - w.start) * i / n);
      } else if (allStats) {
        times = [...new Set(pens.flatMap((p) => this._data[p.id].pts.map((q) => q[0])))].sort((a, b) => a - b);
      } else {
        times = [...new Set(pens.flatMap((p) => this._data[p.id].pts.map((q) => q[0])))].filter((t) => t >= w.start && t <= w.end).sort((a, b) => a - b);
        if (times.length > 100000) times = times.filter((_, i) => i % Math.ceil(times.length / 100000) === 0);
      }
      const rows = times.map((t) => {
        const r = [t];
        for (const p of pens) {
          const d = this._data[p.id];
          if (d.kind === "stats") {
            const i = bsearch(d.pts, t);
            const q = i >= 0 ? d.pts[i] : null;
            r.push(q ? q[1] : null, q ? q[2] : null, q ? q[3] : null);
          } else {
            const i = bsearch(d.pts, t);
            r.push(i >= 0 ? d.pts[i][1] : null);
          }
        }
        return r;
      });
      return { head, rows, pens };
    }
    _renderTable() {
      const T = this._els && this._els.table;
      if (!T || !this._showTable) return;
      T.textContent = "";
      const { head, rows } = this._rows(48);
      if (!rows.length) { T.append(el("div", { class: "status", text: "Nothing to show yet." })); return; }
      const tbl = el("table");
      tbl.append(el("thead", {}, [el("tr", {}, head.map((h) => el("th", { text: h })))]));
      const tb = el("tbody");
      for (const r of rows) {
        tb.append(el("tr", {}, r.map((v, i) => el("td", { text: i === 0 ? fmtFull(v) : (v == null ? "–" : typeof v === "number" ? fmtNum(v, Math.abs(v) >= 100 ? 1 : 2) : v) }))));
      }
      tbl.append(tb);
      T.append(tbl);
    }
    _csv() {
      const { head, rows } = this._rows(0);
      if (!rows.length) { this._flash("Nothing to export yet."); return; }
      const q = (s) => { s = s == null ? "" : String(s); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
      const iso = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`; };
      const lines = [head.map(q).join(",")];
      for (const r of rows) lines.push(r.map((v, i) => (i === 0 ? iso(v) : q(v))).join(","));
      const blob = new Blob([lines.join("\n")], { type: "text/csv" });
      const a = document.createElement("a");
      const d = new Date();
      a.href = URL.createObjectURL(blob);
      a.download = `trend-${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${pad2(d.getHours())}${pad2(d.getMinutes())}.csv`;
      this.shadowRoot.append(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }
  }

  if (!customElements.get("trend-card")) customElements.define("trend-card", TrendCard);
  window.customCards = window.customCards || [];
  if (!window.customCards.some((c) => c.type === "trend-card")) {
    window.customCards.push({ type: "trend-card", name: "Trend card", description: "SCADA-style trend with pens, zoom, statistics bands, alarm markers and CSV export." });
  }
  console.info(`%c trend-card ${VERSION} `, "background:#257de0;color:#fff;border-radius:3px");
})();
