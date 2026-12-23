/* screen-refresh-card  (v3, 24 December 2026)
 *
 * v3: the card says when the custom cards last changed, and "Refresh this
 * screen" turns orange and pulses while this screen is running older code.
 *   - "Behind" is a direct comparison, not two dates: the browser keeps a
 *     script tag for every resource it loaded, so any resource address on the
 *     server with no matching tag here is a change this screen hasn't got.
 *     A /local/ file overwritten without a new ?v= is caught by its file date.
 *   - The date is shared by every screen in input_text.screen_last_change as
 *     "<hash of the resource list>|<time>". Whichever open screen sees the
 *     list change first writes it.
 *   - Dashboard edits (moving or adding cards) are not counted: Home
 *     Assistant applies those to open screens by itself.
 *
 * v2: a second button, "Refresh all screens". It presses
 * input_button.refresh_all_screens; this module (a global resource, so it is
 * loaded on every open dashboard, on any page) watches that helper and, when
 * its press time changes, every screen does the same fresh reload. It takes
 * two taps (the second within 4 s) because it interrupts whoever is using the
 * other screens. A screen with the dashboard editor open is left alone.
 * Pressing it needs no admin rights, so Cherisha's login can use it too.
 *
 * v1: "Refresh this screen", the wall panel's stand-in for Ctrl+Shift+R.
 * Chrome will not let a page force a true hard reload, so it gets as close
 * as a page is allowed to:
 *   1. empties this browser's Cache Storage (what HA's service worker keeps),
 *   2. asks the service worker to check for a new version,
 *   3. re-downloads every non-inline dashboard resource (/local/..., HACS
 *      cards) with cache: 'reload', so the HTTP cache holds the fresh copy
 *      (HA serves /local/ with a 31-day cache),
 *   4. reloads the page.
 * Inline (data:) resources always come fresh with the dashboard config.
 */
const ALL_ENTITY = "input_button.refresh_all_screens";
const CHANGE_ENTITY = "input_text.screen_last_change";
const LOADED_AT = Math.round(performance.timeOrigin || Date.now());

function getHass() {
  const ha = document.querySelector("home-assistant");
  return ha && ha.hass;
}

let refreshing = false;
async function freshReload(hass) {
  if (refreshing) return;
  refreshing = true;
  window.dispatchEvent(new CustomEvent("screen-refresh-start"));
  hass = hass || getHass();
  const work = (async () => {
    try {
      if (window.caches) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch (e) { /* not allowed here: carry on */ }
    try {
      if (navigator.serviceWorker) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update().catch(() => {})));
      }
    } catch (e) { /* ignore */ }
    try {
      let urls = [];
      if (hass && hass.callWS) {
        const res = await hass.callWS({ type: "lovelace/resources" });
        urls = (res || []).map((r) => r.url).filter((u) => u && !u.startsWith("data:"));
      }
      document.querySelectorAll("script[src]").forEach((s) => {
        try { const u = new URL(s.src, location.href); if (u.origin === location.origin) urls.push(u.href); } catch (e) {}
      });
      urls = [...new Set(urls)];
      await Promise.all(urls.map((u) =>
        fetch(u, { cache: "reload", credentials: "same-origin" }).catch(() => {})));
    } catch (e) { /* ignore */ }
  })();
  // Never hang the screen: reload after 8 s whatever happened.
  await Promise.race([work, new Promise((r) => setTimeout(r, 8000))]);
  location.reload();
}

/* ---- every screen: watch the "all screens" helper ---- */
if (!window.__screenRefreshWatcher) {
  window.__screenRefreshWatcher = true;
  let seen; // press time this screen has already accounted for
  setInterval(() => {
    const hass = getHass();
    const st = hass && hass.states && hass.states[ALL_ENTITY];
    if (!st) return;
    if (seen === undefined) { seen = st.state; return; } // baseline at load
    if (st.state === seen) return;
    seen = st.state;
    // Ignore an old press seen late (e.g. a screen waking from sleep).
    const t = Date.parse(st.state);
    if (!isNaN(t) && Math.abs(Date.now() - t) > 10 * 60 * 1000) return;
    if (/[?&]edit=1/.test(location.search)) return; // someone is editing here
    freshReload(hass);
  }, 1500);
}

/* ---- every screen: is newer card code waiting? ---- */
// Private address or .local name: the resource list is over 1 MB, so a phone
// away from home only fetches it while the card itself is on screen.
const AT_HOME = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)|\.local$/.test(location.hostname);

function hashList(urls) { // cyrb53
  let a = 0xdeadbeef, b = 0x41c6ce57;
  const s = [...urls].sort().join("\n");
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

// Home Assistant loads "/local/x.js" as "http://host/local/x.js". Write both
// the same way, without the host, so screens using different names agree.
function plain(u) {
  try {
    const x = new URL(u, location.href);
    return x.origin === location.origin ? x.pathname + x.search : x.href;
  } catch (e) { return u; }
}

// Our own files in /config/www; HACS changes the address on every update.
const isLocalFile = (u) => u.startsWith("/local/") && !u.startsWith("/local/community/");

async function fileTime(url, cache, method) {
  const ctl = new AbortController();
  try {
    const res = await fetch(url, { cache, method: method || "GET", credentials: "same-origin", signal: ctl.signal });
    const t = res.ok ? Date.parse(res.headers.get("last-modified")) : NaN;
    ctl.abort(); // only the header is wanted
    return t || 0;
  } catch (e) { return 0; }
}

const updates = window.__screenRefreshUpdates = window.__screenRefreshUpdates || {
  known: false,     // has the server's list been read yet?
  behind: 0,        // resources this screen hasn't got
  fileChange: 0,    // newest file date among our /local/ files
  _items: new Map(), _loadedFiles: new Map(), _oldFiles: new Set(),
  _unsub: null, _timer: null, _seenFirst: false,

  emit() { window.dispatchEvent(new CustomEvent("screen-refresh-updates")); },

  loadedUrls() {
    const set = new Set();
    document.querySelectorAll("script[src]").forEach((s) => set.add(plain(s.src)));
    document.querySelectorAll("link[href]").forEach((l) => set.add(plain(l.href)));
    return set;
  },

  // The file dates this page started with, read back from the browser cache.
  async noteLoadedFiles() {
    await Promise.all([...this.loadedUrls()].filter((u) => u && isLocalFile(u)).map(async (u) => {
      const t = await fileTime(u, "force-cache");
      if (t) this._loadedFiles.set(u, t);
    }));
  },

  async checkFiles() {
    if (!this.known) return;
    let newest = 0;
    const old = new Set();
    await Promise.all([...this._items.values()].filter(isLocalFile).map(async (u) => {
      // HEAD, because over https HA's service worker answers a GET from its
      // own cache whatever the cache setting says.
      const t = await fileTime(u, "no-store", "HEAD");
      if (t > newest) newest = t;
      const mine = this._loadedFiles.get(u);
      if (mine && t > mine) old.add(u);
    }));
    this.fileChange = newest;
    this._oldFiles = old;
    this.compare();
  },

  compare() {
    if (!this._items.size) return;
    const have = this.loadedUrls();
    let n = 0;
    for (const u of new Set(this._items.values())) if (!have.has(u) || this._oldFiles.has(u)) n++;
    this.known = true;
    this.behind = n;
    this.emit();
  },

  start() {
    if (this._unsub) return;
    const hass = getHass();
    if (!hass || !hass.connection) return;
    if (!this._conn) {
      this._conn = hass.connection;
      // After a dropped connection the whole list is sent again.
      this._conn.addEventListener("disconnected", () => { this._items.clear(); clearTimeout(this._timer); });
    }
    this._unsub = this._conn.subscribeMessage((changes) => {
      for (const c of changes || []) {
        const id = c[Object.keys(c).find((k) => k.endsWith("_id"))] || (c.item && c.item.id);
        if (c.change_type === "removed") this._items.delete(id);
        else if (c.item && c.item.url) this._items.set(id, plain(c.item.url));
      }
      this.compare();
      clearTimeout(this._timer);
      // Let a run of edits settle; the random part stops every screen
      // writing the same thing at once.
      const seenAt = Date.now();
      this._timer = setTimeout(() => this.record(seenAt), 1500 + Math.random() * 2000);
    }, { type: "lovelace/resources/subscribe" });
    this._unsub.catch(() => { this._unsub = null; });
  },

  record(seenAt) {
    const hass = getHass();
    const st = hass && hass.states && hass.states[CHANGE_ENTITY];
    if (!st || !this._items.size) return;
    const hash = hashList(new Set(this._items.values()));
    const first = !this._seenFirst;
    this._seenFirst = true;
    if (st.state.split("|")[0] === hash) return;
    // Changed while no screen was open, and this page already has it: the
    // latest it can have happened is when this page loaded.
    const when = first && !this.behind ? LOADED_AT : seenAt;
    hass.callService("input_text", "set_value", {
      entity_id: CHANGE_ENTITY, value: hash + "|" + new Date(when).toISOString(),
    }).catch(() => {});
  },

  lastChange(hass) {
    const st = hass && hass.states && hass.states[CHANGE_ENTITY];
    const t = st ? Date.parse(st.state.split("|")[1]) : NaN;
    return Math.max(t || 0, this.fileChange);
  },
};
if (!updates._started) {
  updates._started = true;
  setTimeout(() => {
    updates._filesNoted = updates.noteLoadedFiles();
    if (AT_HOME) updates.start();
  }, 4000);
}

/* ---- the card ---- */
class ScreenRefreshCard extends HTMLElement {
  setConfig(config) {
    this._config = config || {};
    this._armed = false;
    this._render();
  }
  set hass(hass) {
    const before = this._hass && this._hass.states[CHANGE_ENTITY];
    this._hass = hass;
    if (hass && hass.states[CHANGE_ENTITY] !== before) this._update();
  }
  getCardSize() { return 2; }
  getGridOptions() { return { columns: "full", rows: "auto" }; }
  connectedCallback() {
    this._onStart = () => this._showBusy();
    window.addEventListener("screen-refresh-start", this._onStart);
    this._onUpdates = () => this._update();
    window.addEventListener("screen-refresh-updates", this._onUpdates);
    const look = async () => {
      if (document.hidden) return;
      updates.start(); // does nothing if already listening
      if (updates._filesNoted) { await updates._filesNoted; updates.checkFiles(); }
    };
    look();
    this._soon = setTimeout(look, 6000);
    this._poll = setInterval(look, 60000);
    this._update();
  }
  disconnectedCallback() {
    window.removeEventListener("screen-refresh-start", this._onStart);
    window.removeEventListener("screen-refresh-updates", this._onUpdates);
    clearTimeout(this._soon);
    clearInterval(this._poll);
  }

  _when(t) {
    const d = new Date(t);
    const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).replace(/\s/g, "\u00a0");
    const day = new Date(); const today = day.toDateString();
    day.setDate(day.getDate() - 1);
    if (d.toDateString() === today) return "today " + time;
    if (d.toDateString() === day.toDateString()) return "yesterday " + time;
    return d.toLocaleDateString([], { day: "numeric", month: "short" }) + " " + time;
  }

  // Fill in the first button without redrawing the card (so a half-done
  // "tap again" on the other button survives).
  _update() {
    const one = this.shadowRoot && this.shadowRoot.getElementById("one");
    if (!one || refreshing) return;
    const n = updates.behind;
    one.classList.toggle("behind", n > 0);
    one.querySelector(".name").textContent = n > 0 ? "Refresh needed" : "Refresh this screen";
    one.querySelector("#loaded").textContent = "Last refreshed " + this._when(LOADED_AT);
    const t = updates.lastChange(this._hass);
    one.querySelector("#changed").textContent = !t ? "" : "Last change " + this._when(t)
      + (n > 0 ? ` · ${n} card${n === 1 ? "" : "s"} to update` : updates.known ? " · up to date" : "");
  }

  _render() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    const showAll = this._config.show_all !== false;
    this.shadowRoot.innerHTML = `
      <style>
        :host { display:block; }
        ha-card { overflow:hidden; }
        .row { display:flex; flex-wrap:wrap; }
        button {
          all: unset; box-sizing: border-box; flex: 1 1 220px; cursor: pointer;
          display: flex; align-items: center; gap: 14px; padding: 14px 16px;
          -webkit-tap-highlight-color: transparent; transition: background .2s;
        }
        button + button { border-left: 1px solid var(--divider-color, rgba(127,127,127,.2)); }
        button:active .icon { transform: scale(0.92); }
        button[disabled] { cursor: progress; }
        .icon {
          flex: none; width: 44px; height: 44px; border-radius: 50%;
          display: grid; place-items: center; transition: transform .1s, background .2s, color .2s;
          background: rgba(var(--rgb-indigo-color, 63, 81, 181), 0.18);
          color: var(--indigo-color, #3f51b5);
        }
        #all .icon { background: rgba(var(--rgb-deep-purple-color, 103, 58, 183), 0.18); color: var(--deep-purple-color, #673ab7); }
        #all.armed { background: rgba(var(--rgb-orange-color, 255, 152, 0), 0.12); }
        #all.armed .icon { background: var(--orange-color, #ff9800); color: #fff; }
        .icon ha-icon { --mdc-icon-size: 26px; }
        .spin ha-icon { animation: spin 0.9s linear infinite; }
        @keyframes spin { to { transform: rotate(360deg); } }
        #one .icon { position: relative; }
        #one.behind { background: rgba(var(--rgb-orange-color, 255, 152, 0), 0.12); }
        #one.behind .icon { background: var(--orange-color, #ff9800); color: #fff; }
        #one.behind #changed { color: var(--primary-text-color); font-weight: 500; }
        #one.behind .icon::before {
          content: ""; position: absolute; inset: 0; border-radius: 50%;
          background: var(--orange-color, #ff9800); z-index: -1;
          animation: halo 2s ease-out infinite;
        }
        #one.behind .icon { isolation: isolate; }
        #one.behind .icon:not(.spin) ha-icon { animation: nudge 4s ease-in-out infinite; }
        @keyframes halo { from { transform: scale(1); opacity: .55; } to { transform: scale(1.65); opacity: 0; } }
        @keyframes nudge { 0%, 65% { transform: rotate(0); } 100% { transform: rotate(360deg); } }
        @media (prefers-reduced-motion: reduce) {
          #one.behind .icon::before, #one.behind .icon:not(.spin) ha-icon { animation: none; }
        }
        .text { min-width: 0; }
        .name { font-weight: 500; font-size: 16px; color: var(--primary-text-color); }
        .sub { font-size: 13px; color: var(--secondary-text-color); margin-top: 2px; }
        @media (max-width: 480px) { button + button { border-left: 0; border-top: 1px solid var(--divider-color, rgba(127,127,127,.2)); } }
      </style>
      <ha-card>
        <div class="row">
          <button id="one" data-osk="off">
            <div class="icon"><ha-icon icon="mdi:refresh"></ha-icon></div>
            <div class="text">
              <div class="name">Refresh this screen</div>
              <div class="sub" id="loaded"></div>
              <div class="sub" id="changed"></div>
            </div>
          </button>
          ${showAll ? `
          <button id="all" data-osk="off">
            <div class="icon"><ha-icon icon="mdi:monitor-multiple"></ha-icon></div>
            <div class="text">
              <div class="name">Refresh all screens</div>
              <div class="sub">Every open dashboard, phones too</div>
            </div>
          </button>` : ""}
        </div>
      </ha-card>`;
    this.shadowRoot.getElementById("one").addEventListener("click", () => freshReload(this._hass));
    const all = this.shadowRoot.getElementById("all");
    if (all) all.addEventListener("click", () => this._allTap());
    this._update();
  }

  _allTap() {
    const b = this.shadowRoot.getElementById("all");
    if (!this._armed) {
      this._armed = true;
      b.classList.add("armed");
      b.querySelector(".name").textContent = "Tap again to refresh all";
      b.querySelector(".sub").textContent = "Anyone using another screen will be interrupted";
      clearTimeout(this._disarm);
      this._disarm = setTimeout(() => this._render(), 4000);
      return;
    }
    clearTimeout(this._disarm);
    this._armed = false;
    b.classList.remove("armed");
    b.querySelector(".name").textContent = "Sending to every screen…";
    b.querySelector(".sub").textContent = "This one refreshes too";
    const hass = this._hass || getHass();
    if (!hass) return;
    hass.callService("input_button", "press", { entity_id: ALL_ENTITY }).catch((e) => {
      b.querySelector(".name").textContent = "Couldn't reach the other screens";
      b.querySelector(".sub").textContent = (e && e.message) || "Press failed";
      setTimeout(() => this._render(), 5000);
    });
    // This screen refreshes when it sees the press come back, like the rest.
  }

  _showBusy() {
    if (!this.shadowRoot) return;
    this.shadowRoot.querySelectorAll("button").forEach((b) => (b.disabled = true));
    const one = this.shadowRoot.getElementById("one");
    one.querySelector(".icon").classList.add("spin");
    one.querySelector(".name").textContent = "Refreshing…";
    one.querySelector("#loaded").textContent = "Fetching fresh copies of the cards";
    one.querySelector("#changed").textContent = "";
  }

  static getStubConfig() { return {}; }
}

if (!customElements.get("screen-refresh-card")) {
  customElements.define("screen-refresh-card", ScreenRefreshCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "screen-refresh-card",
    name: "Screen refresh",
    description: "Refresh this screen, or every open dashboard, with fresh copies of the custom cards (nearest thing to Ctrl+Shift+R).",
  });
}
