/* totaliser-card  v1.0  (31 December 2026)
 *
 * The house standard for totals (kWh, litres, hours, anything that adds up).
 * Full standard: totalisers/README.md in the project files.
 *
 * One card per totaliser. It needs one entity: a LIFETIME counter with a
 * state_class of total_increasing (or total). Every period is worked out from
 * Home Assistant's own hourly long-term statistics, which are kept for ever,
 * so there are no daily or weekly helpers to create, reset or repair.
 * The current hour is topped up from the live counter.
 *
 *   type: custom:totaliser-card
 *   tag: GDN-Q01                      domain, Q for quantity, number
 *   name: Mower charging
 *   entity: sensor.mower_dock_energy  lifetime counter
 *   period: today                     period shown first (optional)
 *   price_entity: input_number.tariff cents per unit (optional, adds a cost)
 *   waiting: text                     shown while the entity does not exist
 *   week_start: 1                     0 Sunday, 1 Monday (default)
 */
(() => {
  const VERSION = "1.0";
  const H = 3600e3;
  const PERIODS = [
    ["today", "Today"], ["yesterday", "Yesterday"], ["this_week", "This week"], ["last_week", "Last week"],
    ["this_month", "This month"], ["last_month", "Last month"], ["custom", "Custom dates"],
  ];
  const BEFORE = {
    today: "yesterday by this time", yesterday: "the day before", this_week: "last week by this point",
    last_week: "the week before", this_month: "last month by this point", last_month: "the month before",
    custom: "the same length before",
  };
  const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const DEAD = new Set(["unavailable", "unknown", "", "none"]);
  const pad = (n) => String(n).padStart(2, "0");
  const midnight = (t, addDays = 0) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + addDays).getTime(); };
  const month = (t, add = 0) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth() + add, 1).getTime(); };
  const dayText = (t) => { const d = new Date(t); return `${DAY[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`; };
  const isoDay = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const fromIso = (s) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ""); return m ? new Date(+m[1], m[2] - 1, +m[3]).getTime() : NaN; };

  // Calendar arithmetic throughout, so a 23 or 25 hour day is still one day.
  function range(id, now, weekStart, custom) {
    const d0 = midnight(now);
    const wk = midnight(now, -((new Date(now).getDay() - weekStart + 7) % 7));
    switch (id) {
      case "yesterday": return { from: midnight(now, -1), to: d0, pFrom: midnight(now, -2) };
      case "this_week": return { from: wk, to: midnight(wk, 7), pFrom: midnight(wk, -7) };
      case "last_week": return { from: midnight(wk, -7), to: wk, pFrom: midnight(wk, -14) };
      case "this_month": return { from: month(now), to: month(now, 1), pFrom: month(now, -1) };
      case "last_month": return { from: month(now, -1), to: month(now), pFrom: month(now, -2) };
      case "custom": {
        const from = custom.from, to = midnight(custom.to, 1);
        return { from, to, pFrom: midnight(from, -Math.round((to - from) / (24 * H))) };
      }
      default: return { from: d0, to: midnight(now, 1), pFrom: midnight(now, -1) };
    }
  }

  // An hour that straddles an edge counts in proportion.
  function sum(rows, from, to) {
    let total = 0, n = 0;
    for (const r of rows) {
      const a = Math.max(r.start, from), b = Math.min(r.end, to);
      if (b <= a) continue;
      total += r.change * (b - a) / (r.end - r.start);
      n++;
    }
    return n ? total : null;
  }

  function buckets(rows, from, to, now) {
    const days = Math.round((to - from) / (24 * H));
    const kind = days <= 1 ? "hour" : days <= 62 ? "day" : "month";
    const out = [];
    for (let a = from; a < to;) {
      const b = Math.min(to, kind === "hour" ? a + H : kind === "day" ? midnight(a, 1) : month(a, 1));
      out.push({ from: a, to: b, value: a > now ? undefined : sum(rows, a, b) });
      a = b;
    }
    return { kind, list: out };
  }

  // The hours the statistics do not cover yet, from the live counter.
  function liveRow(rows, state, now) {
    const last = rows[rows.length - 1];
    if (!last || last.state == null || !Number.isFinite(state)) return null;
    // Same rule as Home Assistant: a drop of more than 10% is a counter restart.
    const change = state < last.state * 0.9 ? state : Math.max(0, state - last.state);
    const start = Math.floor(now / H) * H;
    return { start, end: Math.max(now, start + 1), change };
  }

  function niceMax(v) {
    if (!(v > 0)) return 1;
    const p = 10 ** Math.floor(Math.log10(v));
    return [1, 2, 4, 5, 10].map((m) => m * p).find((m) => m >= v * 0.999);
  }
  function num(v, ref = v) {
    const a = Math.abs(ref);
    const dp = a >= 100 ? 0 : a >= 10 ? 1 : a >= 0.1 || a === 0 ? 2 : 3;
    return Number(v).toLocaleString("en-NZ", { minimumFractionDigits: dp, maximumFractionDigits: dp });
  }

  const css = `
  :host { display:block; --tc:#257de0; --tc-grid:#e7e7e7; }
  :host([dark]) { --tc:#338ced; --tc-grid:#3a3a3a; }
  .w { padding:14px 16px 12px; color:var(--primary-text-color); }
  .h { display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
  .h svg { width:40px; height:40px; flex:none; }
  .h svg circle, .h svg path { fill:none; stroke:var(--tc); stroke-width:2; stroke-linecap:round; stroke-linejoin:round; }
  .t { flex:1 1 110px; min-width:0; }
  .tag { font-size:11px; font-weight:700; letter-spacing:.06em; color:var(--secondary-text-color); }
  .name { font-size:15px; font-weight:600; line-height:1.25; }
  select, input { font:inherit; font-size:14px; min-height:40px; padding:6px 10px; border-radius:10px; box-sizing:border-box;
    border:1px solid var(--divider-color); background:var(--card-background-color,#fff); color:var(--primary-text-color); color-scheme:light; }
  :host([dark]) select, :host([dark]) input { color-scheme:dark; }
  select:focus-visible, input:focus-visible, button:focus-visible, summary:focus-visible { outline:2px solid var(--tc); outline-offset:2px; }
  .dates { display:flex; gap:8px; flex-wrap:wrap; margin-top:10px; }
  .dates label { flex:1 1 130px; font-size:12px; color:var(--secondary-text-color); }
  .dates input { display:block; width:100%; margin-top:3px; }
  .now { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:12px; }
  .now button { font:inherit; text-align:left; padding:8px 12px; border-radius:12px; cursor:pointer; color:inherit;
    border:1px solid var(--divider-color); background:transparent; min-height:52px; }
  .now button[aria-pressed=true] { border-color:var(--tc); box-shadow:inset 0 0 0 1px var(--tc); }
  .now small { display:block; font-size:12px; color:var(--secondary-text-color); }
  .now b { font-size:16px; font-weight:600; }
  .big { margin-top:14px; font-size:34px; font-weight:600; line-height:1.1; }
  .big span { font-size:16px; font-weight:500; color:var(--secondary-text-color); margin-left:5px; }
  .sub { font-size:13px; color:var(--secondary-text-color); line-height:1.5; margin-top:3px; }
  .sub b { color:var(--primary-text-color); font-weight:600; }
  .plot { display:grid; grid-template-columns:auto 1fr; column-gap:6px; margin-top:14px; }
  .ax { display:flex; flex-direction:column; justify-content:space-between; text-align:right; font-size:11px; line-height:1;
    color:var(--secondary-text-color); font-variant-numeric:tabular-nums; margin:-5px 0; height:106px; }
  .bars { position:relative; height:96px; display:flex; border-bottom:1px solid var(--tc-grid);
    background:linear-gradient(var(--tc-grid),var(--tc-grid)) 0 0/100% 1px no-repeat, linear-gradient(var(--tc-grid),var(--tc-grid)) 0 50%/100% 1px no-repeat; }
  .c { flex:1 1 0; min-width:0; display:flex; align-items:flex-end; justify-content:center; padding:0 1px; }
  .c:hover, .c.on { background:color-mix(in srgb, var(--primary-text-color) 7%, transparent); }
  .c i { display:block; width:100%; max-width:24px; background:var(--tc); border-radius:4px 4px 0 0; }
  .c.gap i { height:7px; background:repeating-linear-gradient(135deg, var(--secondary-text-color) 0 1px, transparent 1px 4px); opacity:.7; border-radius:0; }
  .xs { grid-column:2; position:relative; height:16px; margin-top:4px; font-size:11px; color:var(--secondary-text-color); }
  .xs span { position:absolute; transform:translateX(-50%); white-space:nowrap; }
  .tip { min-height:18px; font-size:12px; color:var(--secondary-text-color); margin-top:4px; }
  .tip b { color:var(--primary-text-color); }
  details { margin-top:6px; border-top:1px solid var(--divider-color); padding-top:4px; font-size:13px; }
  summary { cursor:pointer; padding:7px 0; color:var(--secondary-text-color); }
  table { color:var(--primary-text-color); font-size:13px; width:100%; border-collapse:collapse; font-variant-numeric:tabular-nums; }
  td { padding:4px 0; border-top:1px solid var(--divider-color); } td:last-child { text-align:right; }
  .scroll { max-height:220px; overflow:auto; }
  .src { color:var(--secondary-text-color); line-height:1.5; padding:4px 0 8px; overflow-wrap:anywhere; }
  .src button { font:inherit; color:var(--tc); background:none; border:0; padding:0; cursor:pointer; text-decoration:underline; }
  .wait { margin-top:12px; padding:14px; border:1px dashed var(--divider-color); border-radius:12px; font-size:14px; line-height:1.5; color:var(--secondary-text-color); }
  .wait b { display:block; color:var(--primary-text-color); }
  .warn { color:var(--primary-text-color); font-size:13px; margin-top:8px; }
  [hidden] { display:none !important; }`;

  const el = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? "" : v);
    }
    e.append(...kids.filter((k) => k != null));
    return e;
  };

  class TotaliserCard extends HTMLElement {
    setConfig(c) {
      if (!c || !c.entity) throw new Error("totaliser-card: entity is required (a lifetime counter)");
      if (c.tag && !/^[A-Z]{3}-Q\d\d$/.test(c.tag)) throw new Error("totaliser-card: tag looks like GDN-Q01");
      if (c.period && (c.period === "custom" || !PERIODS.some((p) => p[0] === c.period))) throw new Error(`totaliser-card: unknown period ${c.period}`);
      this._c = { week_start: 1, ...c };
      this._period = this._c.period || "today";
      const t = Date.now();
      this._custom = { from: midnight(t, -6), to: midnight(t) };
      this._base = this._sel = this._error = null;
      this._built = false;
      this._load();
    }
    set hass(h) {
      const first = !this._h, old = this._h && this._h.states[this._c.entity], now = h.states[this._c.entity];
      const price = this._c.price_entity;
      const priceMoved = !first && price && this._h.states[price] !== h.states[price];
      this._h = h;
      this.toggleAttribute("dark", !!(h.themes && h.themes.darkMode));
      if (first || (!old && now)) this._load();
      else if (old !== now || priceMoved) this._draw();
    }
    connectedCallback() {
      this._timer = setInterval(() => this._load(), 5 * 60e3);
      this._vis = () => { if (!document.hidden) this._load(); };
      document.addEventListener("visibilitychange", this._vis);
      if (this._h) this._load();
    }
    disconnectedCallback() { clearInterval(this._timer); document.removeEventListener("visibilitychange", this._vis); }

    async _rows(from, to) {
      const id = this._c.entity;
      const res = await this._h.callWS({ type: "recorder/statistics_during_period", statistic_ids: [id], period: "hour",
        start_time: new Date(from).toISOString(), end_time: new Date(to).toISOString(), types: ["change", "state"] });
      return ((res && res[id]) || []).filter((r) => r.change != null)
        .map((r) => ({ start: +new Date(r.start), end: +new Date(r.end), change: r.change, state: r.state }));
    }
    async _load() {
      if (!this._h || !this._c) return;
      if (!this._h.states[this._c.entity]) return this._draw();
      const turn = (this._turn = (this._turn || 0) + 1);
      const now = Date.now(), r = range(this._period, now, this._c.week_start, this._custom);
      const baseFrom = Math.min(range("this_week", now, this._c.week_start).from, midnight(now, -7));
      try {
        const [base, sel] = await Promise.all([this._rows(baseFrom, now), this._rows(r.pFrom, Math.min(r.to, now))]);
        if (turn !== this._turn) return;           // a newer choice is already loading
        this._base = base; this._sel = sel; this._range = r; this._shown = this._period; this._error = null;
      } catch (e) {
        if (turn !== this._turn) return;
        this._error = (e && e.message) || "no answer";
      }
      this._draw();
    }
    _choose(p) { this._period = p; this._tip = null; this._draw(); this._load(); }
    _setDate(which, value) {
      const t = fromIso(value);
      if (!Number.isFinite(t)) return this._draw();
      this._custom = { ...this._custom, [which]: t };
      this._dateError = this._custom.from > this._custom.to ? "The first date is after the last date." : "";
      if (this._dateError) this._draw(); else this._load();
    }

    _build() {
      const c = this._c;
      if (!this.shadowRoot) this.attachShadow({ mode: "open" });
      const $ = (this._$ = {});
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 40 40"); svg.setAttribute("aria-hidden", "true");
      svg.innerHTML = '<circle cx="20" cy="20" r="18"/><path d="M26 14V12H14l7 8-7 8h12v-2"/>';
      $.select = el("select", { "aria-label": `Period for ${c.name || c.entity}`, onchange: (e) => this._choose(e.target.value) },
        ...PERIODS.map(([v, t]) => el("option", { value: v }, t)));
      const today = isoDay(Date.now());
      $.from = el("input", { type: "date", max: today, onchange: (e) => this._setDate("from", e.target.value) });
      $.to = el("input", { type: "date", max: today, onchange: (e) => this._setDate("to", e.target.value) });
      $.dates = el("div", { class: "dates" }, el("label", {}, "From", $.from), el("label", {}, "To", $.to));
      const glance = (id, label) => {
        const b = el("b"), btn = el("button", { type: "button", onclick: () => this._choose(id) }, el("small", {}, label), b);
        $[id] = { b, btn }; return btn;
      };
      $.now = el("div", { class: "now" }, glance("today", "Today"), glance("this_week", "This week"));
      $.big = el("div", { class: "big" }); $.sub = el("div", { class: "sub" });
      $.plot = el("div", { class: "plot" }); $.tip = el("div", { class: "tip", "aria-live": "polite" });
      $.warn = el("div", { class: "warn" }); $.wait = el("div", { class: "wait" });
      $.table = el("div", { class: "scroll" }); $.src = el("div", { class: "src" });
      $.det = el("details", {}, el("summary", {}, "Figures and meter reading"), $.src, $.table);
      $.main = el("div", {}, $.now, $.big, $.sub, $.plot, $.tip, $.det);
      const st = el("style"); st.textContent = css;
      this.shadowRoot.replaceChildren(st, el("ha-card", {}, el("div", { class: "w" },
        el("div", { class: "h" }, svg, el("div", { class: "t" }, c.tag ? el("div", { class: "tag" }, c.tag) : null, el("div", { class: "name" }, c.name || c.entity)), $.select),
        $.dates, $.warn, $.wait, $.main)));
      this._built = true;
    }

    _draw() {
      if (!this._c || !this._h) return;
      if (!this._built) this._build();
      const $ = this._$, c = this._c, now = Date.now(), st = this._h.states[c.entity];
      $.select.value = this._period;
      $.dates.hidden = this._period !== "custom" || !st;
      if (this.shadowRoot.activeElement !== $.from) $.from.value = isoDay(this._custom.from);
      if (this.shadowRoot.activeElement !== $.to) $.to.value = isoDay(this._custom.to);
      $.select.disabled = !st;

      const dead = st && DEAD.has(String(st.state).toLowerCase());
      const warn = [];
      if (this._period === "custom" && this._dateError) warn.push(this._dateError);
      if (this._error) warn.push(`Could not read the history (${this._error}). It tries again every 5 minutes.`);
      if (dead) warn.push("The meter is offline. Totals run up to its last reading.");
      $.warn.textContent = warn.join(" "); $.warn.hidden = !warn.length;

      let wait = null;
      if (!st) wait = ["Waiting for the meter", c.waiting || `${c.entity} does not exist yet.`];
      else if (!this._base) wait = this._error ? null : ["Reading the history", ""];
      else if (!this._base.length && !this._sel.length && !/^total/.test((st.attributes || {}).state_class || "") && !dead)
        wait = ["This entity cannot be totalled", "It needs a state_class of total_increasing so Home Assistant keeps its long-term statistics."];
      $.wait.hidden = !wait; $.main.hidden = !!wait || !this._base;
      if (wait) $.wait.replaceChildren(el("b", {}, wait[0]), wait[1]);
      if ($.main.hidden) return;

      const unit = (st.attributes || {}).unit_of_measurement || "";
      const live = dead ? null : liveRow(this._base, parseFloat(st.state), now);
      // The statistics can already hold the hour the top-up lands in; both count.
      const withLive = (rows) => (live ? [...rows, live] : rows);
      const base = withLive(this._base), rows = withLive(this._sel), r = this._range, wk = range("this_week", now, c.week_start), td = range("today", now, 1);
      const show = (v, ref) => (v == null ? "No readings" : `${num(v, ref)} ${unit}`.trim());
      $.today.b.textContent = show(sum(base, td.from, now)); $.this_week.b.textContent = show(sum(base, wk.from, now));
      for (const id of ["today", "this_week"]) $[id].btn.setAttribute("aria-pressed", String(this._period === id));

      const total = sum(rows, r.from, r.to);
      $.big.replaceChildren(total == null ? "No readings" : num(total), ...(total == null ? [] : [el("span", {}, unit)]));

      const lines = [];
      const endShown = Math.min(r.to - 1, now);
      const when = isoDay(r.from) === isoDay(endShown) ? dayText(r.from) : `${dayText(r.from)} to ${dayText(endShown)}`;
      const l1 = el("div", {}, when);
      const price = c.price_entity && this._h.states[c.price_entity] ? parseFloat(this._h.states[c.price_entity].state) : NaN;
      if (total != null && Number.isFinite(price)) l1.append(" · ", el("b", {}, `$${(total * price / 100).toFixed(2)}`), ` at ${+price.toFixed(2)} c/${unit}`);
      lines.push(l1);
      const first = this._sel[0];
      if (total != null) {
        // Compare like with like: a period still running is set against the same stretch before.
        const running = r.to > now;
        const pTo = running ? Math.min(r.from, r.pFrom + (now - r.from)) : r.from;
        const prev = first && first.start < r.pFrom + H ? sum(rows, r.pFrom, pTo) : null;
        if (prev != null) {
          const d = total - prev;
          lines.push(el("div", {}, Math.abs(d) < 0.005 * Math.max(prev, total, 0.01) ? `Same as ${BEFORE[this._shown]}` :
            `${d > 0 ? "▲" : "▼"} ${num(Math.abs(d))} ${unit} ${d > 0 ? "more" : "less"} than ${BEFORE[this._shown]} (${num(prev)})`));
        }
        const days = Math.round((midnight(endShown, 1) - r.from) / (24 * H));
        if (days > 1 && !running) lines.push(el("div", {}, `Average ${num(total / days)} ${unit} a day`));
        const firstIn = this._sel.find((x) => x.end > r.from);
        if (firstIn && firstIn.start >= midnight(r.from, 1)) lines.push(el("div", {}, `Readings start ${dayText(firstIn.start)}`));
      }
      $.sub.replaceChildren(...lines);

      const b = buckets(rows, r.from, r.to, now);
      $.plot.hidden = $.tip.hidden = total == null;
      if (total != null) this._plot(b, unit);
      const name = (x) => this._bucketName(b.kind, x);
      $.table.replaceChildren(el("table", {}, ...b.list.filter((x) => x.value !== undefined).reverse()
        .map((x) => el("tr", {}, el("td", {}, name(x)), el("td", {}, show(x.value))))));
      $.src.replaceChildren(`Meter reading ${dead ? "offline" : `${num(parseFloat(st.state))} ${unit}`} (lifetime). `,
        el("button", { type: "button", onclick: () => this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: c.entity } })) }, c.entity));
    }
    _bucketName(kind, x) {
      const d = new Date(x.from);
      return kind === "hour" ? `${pad(d.getHours())}:00 to ${pad(new Date(x.to).getHours())}:00` : kind === "day" ? dayText(x.from) : `${MON[d.getMonth()]} ${d.getFullYear()}`;
    }
    _plot({ kind, list }, unit) {
      const $ = this._$, max = niceMax(Math.max(...list.map((x) => x.value || 0)));
      const say = (i) => {
        this._tip = i;
        [...bars.children].forEach((n, j) => n.classList.toggle("on", j === i));
        const x = list[i];
        if (!x) return $.tip.replaceChildren();
        $.tip.replaceChildren(`${this._bucketName(kind, x)}: `, el("b", {}, x.value === undefined ? "still to come" : x.value == null ? "no readings" : `${num(x.value)} ${unit}`));
      };
      const bars = el("div", { class: "bars", role: "img", "aria-label": `Bar chart by ${kind}. The figures are in the table below.`, onpointerleave: (e) => { if (e.pointerType === "mouse") say(null); } });
      list.forEach((x, i) => {
        const col = el("div", { class: x.value === null ? "c gap" : "c", onpointerenter: () => say(i), onpointerdown: () => say(i) });
        if (x.value === null) col.append(el("i"));
        else if (x.value > 0) { const f = el("i"); f.style.height = `max(1px, ${100 * x.value / max}%)`; col.append(f); }
        bars.append(col);
      });
      const n = list.length, every = kind === "hour" ? 6 : n <= 7 ? 1 : Math.ceil(n / 6);
      const xs = el("div", { class: "xs" });
      list.forEach((x, i) => {
        if (i % every) return;
        const d = new Date(x.from);
        const s = el("span", {}, kind === "hour" ? `${pad(d.getHours())}:00` : kind === "month" ? MON[d.getMonth()] : n <= 7 ? DAY[d.getDay()] : `${d.getDate()} ${MON[d.getMonth()]}`);
        if (kind === "hour" && i === 0) { s.style.left = "0"; s.style.transform = "none"; } else s.style.left = `${100 * (i + (kind === "hour" ? 0 : 0.5)) / n}%`;
        if (n > 7 && i === n - 1) { s.style.left = "auto"; s.style.right = "0"; s.style.transform = "none"; }
        xs.append(s);
      });
      const tick = (v) => String(+v.toPrecision(3));
      $.plot.replaceChildren(el("div", { class: "ax" }, ...[max, max / 2, 0].map((v) => el("span", {}, tick(v)))), bars, xs);
      if (this._tip != null) say(this._tip);
    }
    getCardSize() { return 6; }
    getGridOptions() { return { columns: 12, rows: "auto", min_columns: 6 }; }
    static getStubConfig() { return { tag: "NRG-Q01", name: "Energy", entity: "sensor.example_energy" }; }
  }
  TotaliserCard.math = { range, sum, buckets, liveRow, niceMax };
  if (!customElements.get("totaliser-card")) customElements.define("totaliser-card", TotaliserCard);
  window.customCards = window.customCards || [];
  if (!window.customCards.some((c) => c.type === "totaliser-card")) window.customCards.push({ type: "totaliser-card", name: "Totaliser", description: `Totals from a lifetime counter over any period (v${VERSION})` });
})();
