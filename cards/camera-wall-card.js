/* camera-wall-card  (v1.0, 13 December 2026)
 *
 * The Security page's camera wall. One card that replaces the Advanced
 * Camera Card strip and the five separate picture cards:
 *  - a status line: "2 of 3 cameras live", one pill per camera (Live, or
 *    Offline since <time>), and live Person / Car / Motion chips;
 *  - live tiles for the cameras that are up, with the camera name, the time
 *    of its last person, and buttons for full screen and details;
 *  - tap a tile to make it the big one (tap again to put it back);
 *  - cameras that are down shrink to small greyed tiles showing their last
 *    snapshot and how long they have been offline, so a dead camera never
 *    takes up a big black square;
 *  - a "Recent detections" filmstrip of the Frigate snapshot images, newest
 *    first, with a NEW tag for the last 15 minutes. Tap one to open it.
 *
 * Live video uses Home Assistant's own ha-camera-stream (the same player as
 * the picture-entity card). On a phone-sized card the tiles show a snapshot
 * that refreshes every 10 s instead, to save data, unless phone_live: true.
 *
 * Config:
 *   type: custom:camera-wall-card
 *   title: Cameras
 *   phone_live: false        # live video on narrow screens too
 *   cameras:
 *     - entity: camera.frontcamera
 *       name: Front
 *       motion: binary_sensor.frontcamera_motion
 *       person: binary_sensor.frontcamera_person_occupancy
 *       car: binary_sensor.frontgate_car_occupancy        # optional
 *       snapshot: image.frontcamera_person                 # last-seen picture when offline
 *       primary: true          # counts towards "x of y live" (default true)
 *   detections:
 *     - { entity: image.frontcamera_person, name: Front, label: person }
 */

const CWC_VERSION = "1.0";

const CWC_STYLE = `
:host { display:block; container-type:inline-size; }
ha-card { padding:16px; overflow:hidden; }
.top { display:flex; flex-wrap:wrap; align-items:center; gap:10px 16px; margin-bottom:14px; }
.title { display:flex; align-items:center; gap:10px; font-size:1.35rem; font-weight:600; letter-spacing:.01em; }
.title ha-icon { --mdc-icon-size:26px; color:var(--primary-color); }
.count { font-size:.95rem; font-weight:500; color:var(--secondary-text-color); }
.count b { color:var(--primary-text-color); }
.pills { display:flex; flex-wrap:wrap; gap:6px; margin-left:auto; }
.pill { display:inline-flex; align-items:center; gap:6px; padding:4px 10px 4px 8px; border-radius:999px;
  font-size:.8rem; font-weight:500; background:var(--secondary-background-color, rgba(127,127,127,.12));
  color:var(--primary-text-color); cursor:pointer; user-select:none; border:1px solid transparent; }
.pill .dot { width:8px; height:8px; border-radius:50%; background:#9e9e9e; flex:none; }
.pill.on .dot { background:#2ecc71; box-shadow:0 0 0 3px rgba(46,204,113,.18); }
.pill.off { color:var(--secondary-text-color); }
.pill.off .dot { background:#e74c3c; }
.pill.focused { border-color:var(--primary-color); }

.wall { display:grid; gap:12px; grid-template-columns:repeat(auto-fit, minmax(300px, 1fr)); }
.wall.has-focus { grid-template-columns:minmax(0,3fr) minmax(0,1fr); grid-auto-flow:dense; align-items:start; }
.wall.has-focus .tile.focus { grid-column:1; grid-row:1 / span var(--others, 1); }
.wall.has-focus .tile:not(.focus) { align-self:start; }
.wall.has-focus .tile:not(.focus) { grid-column:2; }
@container (max-width: 700px) {
  .wall, .wall.has-focus { grid-template-columns:1fr; }
  .wall.has-focus .tile.focus, .wall.has-focus .tile:not(.focus) { grid-column:auto; grid-row:auto; }
  .wall.has-focus .tile.focus { order:-1; }
  .pills { margin-left:0; width:100%; }
}

.tile { position:relative; border-radius:14px; overflow:hidden; background:#000; aspect-ratio:16/9;
  cursor:pointer; isolation:isolate; box-shadow:0 1px 3px rgba(0,0,0,.25); transition:box-shadow .2s; }
.wall.has-focus .tile.focus { align-self:start; }
.wall.has-focus .tile:not(.focus) { aspect-ratio:16/9; }
.tile.alert { box-shadow:0 0 0 3px #b06cff, 0 0 22px rgba(176,108,255,.45); }
.tile.alert.car { box-shadow:0 0 0 3px #26c6da, 0 0 22px rgba(38,198,218,.45); }
.media { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; }
.media > * { width:100%; height:100%; }
.media img { object-fit:cover; display:block; }
.media ha-camera-stream { display:block; }
.shade { position:absolute; inset:0; pointer-events:none; z-index:1;
  background:linear-gradient(to bottom, rgba(0,0,0,.55) 0, rgba(0,0,0,0) 28%, rgba(0,0,0,0) 62%, rgba(0,0,0,.7) 100%); }
.tl, .tr, .bl, .br { position:absolute; z-index:2; display:flex; align-items:center; gap:6px; color:#fff; }
.tl { top:10px; left:12px; font-size:.72rem; font-weight:700; letter-spacing:.12em; }
.tile.snap .tl .rec { display:none; }
.tl .rec { width:8px; height:8px; border-radius:50%; background:#ff3b30; animation:cwcPulse 1.6s ease-in-out infinite; }
.tile.snap .tl .mode { opacity:.8; }
.tr { top:8px; right:10px; flex-wrap:wrap; justify-content:flex-end; }
.chip { display:inline-flex; align-items:center; gap:4px; padding:3px 8px; border-radius:999px; font-size:.72rem; font-weight:600;
  backdrop-filter:blur(6px); -webkit-backdrop-filter:blur(6px); background:rgba(0,0,0,.45); }
.chip ha-icon { --mdc-icon-size:14px; }
.chip.person { background:rgba(156,77,255,.85); }
.chip.car { background:rgba(0,172,193,.85); }
.chip.motion { background:rgba(255,167,38,.85); color:#1b1b1b; }
.bl { left:12px; bottom:10px; flex-direction:column; align-items:flex-start; gap:0; text-shadow:0 1px 2px rgba(0,0,0,.6); }
.bl .nm { font-size:1.05rem; font-weight:600; }
.wall.has-focus .tile.focus .bl .nm { font-size:1.35rem; }
.bl .sub { font-size:.75rem; opacity:.85; }
.br { right:8px; bottom:8px; gap:4px; }
.btn { width:34px; height:34px; border-radius:50%; border:none; display:flex; align-items:center; justify-content:center;
  background:rgba(0,0,0,.45); color:#fff; cursor:pointer; backdrop-filter:blur(6px); -webkit-backdrop-filter:blur(6px); padding:0; }
.btn:hover { background:rgba(0,0,0,.7); }
.btn ha-icon { --mdc-icon-size:18px; }
.tile:fullscreen { aspect-ratio:auto; border-radius:0; }
.tile:fullscreen .media img { object-fit:contain; }

.empty { border-radius:14px; padding:28px 16px; text-align:center; color:var(--secondary-text-color);
  background:var(--secondary-background-color, rgba(127,127,127,.1)); }
.empty ha-icon { --mdc-icon-size:36px; display:block; margin:0 auto 8px; opacity:.6; }

.sect { display:flex; align-items:center; gap:8px; margin:18px 2px 10px; font-size:.82rem; font-weight:600;
  text-transform:uppercase; letter-spacing:.08em; color:var(--secondary-text-color); }
.sect ha-icon { --mdc-icon-size:18px; }
.sect .line { flex:1; height:1px; background:var(--divider-color, rgba(127,127,127,.25)); }

.offline { display:grid; gap:10px; grid-template-columns:repeat(auto-fill, minmax(190px, 1fr)); }
.otile { position:relative; border-radius:12px; overflow:hidden; aspect-ratio:16/9; cursor:pointer;
  background:repeating-linear-gradient(135deg, rgba(127,127,127,.10) 0 10px, rgba(127,127,127,.04) 10px 20px);
  border:1px dashed var(--divider-color, rgba(127,127,127,.35)); }
.otile img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; filter:grayscale(1) brightness(.45) blur(1px); }
.otile .oinfo { position:absolute; inset:0; display:flex; flex-direction:column; justify-content:flex-end; padding:8px 10px;
  color:var(--primary-text-color); }
.otile.has-img .oinfo { color:#fff; text-shadow:0 1px 2px rgba(0,0,0,.7); }
.otile .onm { font-weight:600; font-size:.9rem; display:flex; align-items:center; gap:6px; }
.otile .onm ha-icon { --mdc-icon-size:16px; color:#e74c3c; }
.otile .osub { font-size:.72rem; opacity:.85; }

.strip { display:grid; gap:10px; grid-template-columns:repeat(auto-fill, minmax(170px, 1fr)); }
@container (max-width: 700px) {
  .strip { grid-auto-flow:column; grid-auto-columns:minmax(150px, 46%); grid-template-columns:none; overflow-x:auto;
    scroll-snap-type:x mandatory; padding-bottom:4px; }
  .det { scroll-snap-align:start; }
}
.det { position:relative; border-radius:12px; overflow:hidden; aspect-ratio:4/3; background:#111; cursor:pointer; }
.det img { width:100%; height:100%; object-fit:cover; display:block; transition:transform .3s; }
.det:hover img { transform:scale(1.04); }
.det .dshade { position:absolute; inset:0; background:linear-gradient(to bottom, rgba(0,0,0,0) 45%, rgba(0,0,0,.78) 100%); }
.det .dinfo { position:absolute; left:8px; right:8px; bottom:6px; color:#fff; display:flex; align-items:flex-end; justify-content:space-between; gap:6px; }
.det .dnm { font-size:.85rem; font-weight:600; display:flex; align-items:center; gap:5px; }
.det .dnm ha-icon { --mdc-icon-size:16px; }
.det .dt { font-size:.72rem; opacity:.85; white-space:nowrap; }
.det .new { position:absolute; top:6px; left:6px; padding:2px 7px; border-radius:6px; font-size:.65rem; font-weight:800;
  letter-spacing:.08em; background:#ff3b30; color:#fff; }
.det.stale img { filter:saturate(.4) brightness(.8); }
.det.noimg { display:flex; align-items:center; justify-content:center; color:var(--secondary-text-color);
  background:var(--secondary-background-color, rgba(127,127,127,.1)); }
@container (max-width: 700px) {
  .offline { grid-template-columns:repeat(2, minmax(0,1fr)); }
  .otile { aspect-ratio:3/2; }
}
@keyframes cwcPulse { 0%,100% { opacity:1; } 50% { opacity:.25; } }
`;

const LABEL_ICON = { person: "mdi:walk", car: "mdi:car", vehicle: "mdi:car", dog: "mdi:dog", cat: "mdi:cat" };

function cwcAgo(ts, now) {
  if (!ts) return "";
  const d = new Date(ts);
  if (isNaN(d)) return "";
  const s = Math.max(0, (now - d.getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return Math.round(s / 60) + " min ago";
  if (s < 86400) return Math.round(s / 3600) + " h ago";
  const day = d.toLocaleDateString(undefined, { weekday: "short" });
  const t = d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", hour12: false });
  return s < 6 * 86400 ? `${day} ${t}` : d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function cwcIsUp(st) {
  return !!st && !["unavailable", "unknown"].includes(st.state);
}

class CameraWallCard extends HTMLElement {
  setConfig(config) {
    if (!config || !Array.isArray(config.cameras) || !config.cameras.length) {
      throw new Error("camera-wall-card: cameras: is required");
    }
    this._config = {
      title: "Cameras",
      icon: "mdi:cctv",
      phone_live: false,
      new_minutes: 15,
      detections: [],
      ...config,
    };
    this._focus = null;
    this._tiles = {};
    this._built = false;
    this._streamReady = !!customElements.get("ha-camera-stream");
    if (!this._streamReady) this._loadStream();
  }

  async _loadStream() {
    // ha-camera-stream is lazy-loaded with the picture cards; building one
    // off-screen pulls it in.
    try {
      const helpers = await window.loadCardHelpers?.();
      if (helpers) {
        const el = helpers.createCardElement({ type: "picture-entity", entity: this._config.cameras[0].entity, camera_view: "live" });
        if (this._hass) el.hass = this._hass;
      }
      await Promise.race([customElements.whenDefined("ha-camera-stream"), new Promise((r) => setTimeout(r, 6000))]);
    } catch (e) { /* fall back to snapshots */ }
    this._streamReady = !!customElements.get("ha-camera-stream");
    Object.values(this._tiles).forEach((t) => (t.mode = null));
    if (this._hass) this._update();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._config) return;
    if (!this._built) this._build();
    this._update();
  }

  connectedCallback() {
    this._timer = setInterval(() => this._tick(), 10000);
    this._ro = new ResizeObserver(() => { if (this._hass) this._update(); });
    this._ro.observe(this);
  }

  disconnectedCallback() {
    clearInterval(this._timer);
    this._ro?.disconnect();
  }

  getCardSize() { return 9; }
  getGridOptions() { return { columns: "full", rows: "auto" }; }

  _build() {
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${CWC_STYLE}</style>
      <ha-card>
        <div class="top">
          <div class="title"><ha-icon icon="${this._config.icon}"></ha-icon><span></span></div>
          <div class="count"></div>
          <div class="pills"></div>
        </div>
        <div class="wall"></div>
        <div class="offwrap">
          <div class="sect"><ha-icon icon="mdi:video-off-outline"></ha-icon>Offline<span class="line"></span></div>
          <div class="offline"></div>
        </div>
        <div class="detwrap">
          <div class="sect"><ha-icon icon="mdi:camera-burst"></ha-icon>Recent detections<span class="line"></span></div>
          <div class="strip"></div>
        </div>
      </ha-card>`;
    this._$ = (s) => root.querySelector(s);
    this._$(".title span").textContent = this._config.title;
    this._built = true;
  }

  _narrow() {
    return this.clientWidth > 0 && this.clientWidth < 700;
  }

  _st(id) { return id ? this._hass.states[id] : undefined; }
  _on(id) { return this._st(id)?.state === "on"; }

  _moreInfo(entityId) {
    this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
  }

  _makeTile(cam) {
    const t = document.createElement("div");
    t.className = "tile";
    t.innerHTML = `
      <div class="media"></div><div class="shade"></div>
      <div class="tl"><span class="rec"></span><span class="mode"></span></div>
      <div class="tr"></div>
      <div class="bl"><span class="nm"></span><span class="sub"></span></div>
      <div class="br">
        <button class="btn fs" title="Full screen"><ha-icon icon="mdi:fullscreen"></ha-icon></button>
        <button class="btn info" title="Details"><ha-icon icon="mdi:information-outline"></ha-icon></button>
      </div>`;
    t.querySelector(".nm").textContent = cam.name || cam.entity;
    t.addEventListener("click", () => {
      this._focus = this._focus === cam.entity ? null : cam.entity;
      this._update();
    });
    t.querySelector(".fs").addEventListener("click", (ev) => {
      ev.stopPropagation();
      if (document.fullscreenElement) document.exitFullscreen();
      else t.requestFullscreen?.().catch(() => this._moreInfo(cam.entity));
    });
    t.querySelector(".info").addEventListener("click", (ev) => { ev.stopPropagation(); this._moreInfo(cam.entity); });
    return { el: t, mode: null, cam };
  }

  _setMedia(tile, st, wantLive) {
    const media = tile.el.querySelector(".media");
    const mode = wantLive && this._streamReady ? "live" : "snap";
    if (tile.mode !== mode) {
      media.innerHTML = "";
      if (mode === "live") {
        const s = document.createElement("ha-camera-stream");
        s.muted = true;
        s.controls = false;
        s.allowExoPlayer = true;
        media.appendChild(s);
        tile.stream = s;
        tile.img = null;
      } else {
        const img = document.createElement("img");
        img.alt = "";
        media.appendChild(img);
        tile.img = img;
        tile.stream = null;
        tile.lastSnap = 0;
      }
      tile.mode = mode;
    }
    if (tile.stream) {
      tile.stream.hass = this._hass;
      if (tile.stream.stateObj !== st) tile.stream.stateObj = st;
    } else if (tile.img) {
      const now = Date.now();
      if (now - (tile.lastSnap || 0) > 9000) {
        tile.lastSnap = now;
        const tok = st.attributes.access_token;
        tile.img.src = `/api/camera_proxy/${st.entity_id}?token=${tok}&t=${now}`;
      }
    }
    tile.el.querySelector(".mode").textContent = mode === "live" ? "LIVE" : "SNAPSHOT";
    tile.el.classList.toggle("snap", mode !== "live");
  }

  _chips(cam) {
    const out = [];
    if (this._on(cam.person)) out.push(`<span class="chip person"><ha-icon icon="mdi:walk"></ha-icon>Person</span>`);
    if (this._on(cam.car)) out.push(`<span class="chip car"><ha-icon icon="mdi:car"></ha-icon>Car</span>`);
    if (this._on(cam.motion)) out.push(`<span class="chip motion"><ha-icon icon="mdi:motion-sensor"></ha-icon>Motion</span>`);
    return out.join("");
  }

  _update() {
    if (!this._built || !this._hass) return;
    const cfg = this._config;
    const now = Date.now();
    const narrow = this._narrow();
    const wall = this._$(".wall");
    const off = this._$(".offline");
    const pills = this._$(".pills");

    const up = [], down = [];
    for (const cam of cfg.cameras) (cwcIsUp(this._st(cam.entity)) ? up : down).push(cam);
    if (this._focus && !up.find((c) => c.entity === this._focus)) this._focus = null;

    const prim = cfg.cameras.filter((c) => c.primary !== false);
    const primUp = prim.filter((c) => cwcIsUp(this._st(c.entity))).length;
    this._$(".count").innerHTML = `<b>${primUp} of ${prim.length}</b> cameras live`;

    // pills
    const pillHtml = cfg.cameras.map((c) => {
      const st = this._st(c.entity);
      const ok = cwcIsUp(st);
      const sub = ok ? "Live" : "Offline";
      return `<span class="pill ${ok ? "on" : "off"} ${this._focus === c.entity ? "focused" : ""}" data-e="${c.entity}">
        <span class="dot"></span>${c.name || c.entity}<span style="opacity:.7">&nbsp;${sub}</span></span>`;
    }).join("");
    if (pills._last !== pillHtml) {
    pills._last = pillHtml;
    pills.innerHTML = pillHtml;
    pills.querySelectorAll(".pill").forEach((p) => p.addEventListener("click", () => {
      const e = p.dataset.e;
      if (cwcIsUp(this._st(e))) { this._focus = this._focus === e ? null : e; this._update(); }
      else this._moreInfo(e);
    }));
    }

    // live tiles, in config order, focused one first
    const order = this._focus ? [...up.filter((c) => c.entity === this._focus), ...up.filter((c) => c.entity !== this._focus)] : up;
    const keep = new Set();
    order.forEach((cam, i) => {
      const st = this._st(cam.entity);
      let tile = this._tiles[cam.entity];
      if (!tile) tile = this._tiles[cam.entity] = this._makeTile(cam);
      keep.add(cam.entity);
      const isFocus = this._focus === cam.entity;
      const wantLive = !narrow || cfg.phone_live || isFocus;
      this._setMedia(tile, st, wantLive);
      tile.el.classList.toggle("focus", isFocus);
      const person = this._on(cam.person), car = this._on(cam.car);
      tile.el.classList.toggle("alert", person || car);
      tile.el.classList.toggle("car", car && !person);
      const chips = this._chips(cam);
      const tr = tile.el.querySelector(".tr");
      if (tr._last !== chips) { tr.innerHTML = chips; tr._last = chips; }
      const snap = this._st(cam.snapshot);
      tile.el.querySelector(".sub").textContent = snap ? `Last person ${cwcAgo(snap.last_changed, now)}` : "";
      // only move a tile when it is out of place: moving a live stream restarts it
      if (wall.children[i] !== tile.el) wall.insertBefore(tile.el, wall.children[i] || null);
    });
    for (const [e, tile] of Object.entries(this._tiles)) {
      if (!keep.has(e)) { tile.el.remove(); delete this._tiles[e]; }
    }
    wall.classList.toggle("has-focus", !!this._focus && up.length > 1);
    wall.style.setProperty("--others", Math.max(1, up.length - 1));
    if (!up.length) {
      if (!wall.querySelector(".empty")) wall.innerHTML = `<div class="empty"><ha-icon icon="mdi:video-off"></ha-icon>No cameras are online right now.</div>`;
    } else wall.querySelector(".empty")?.remove();

    // offline tiles
    this._$(".offwrap").style.display = down.length ? "" : "none";
    const offKey = down.map((c) => c.entity + (this._st(c.entity)?.last_changed || "") + (this._st(c.snapshot)?.attributes?.entity_picture || "")).join("|") + "|" + Math.floor(now / 60000);
    if (off._key !== offKey) {
      off._key = offKey;
      off.innerHTML = down.map((c) => {
        const st = this._st(c.entity);
        const pic = this._st(c.snapshot)?.attributes?.entity_picture;
        const since = st ? cwcAgo(st.last_changed, now) : "not set up";
        return `<div class="otile ${pic ? "has-img" : ""}" data-e="${c.entity}">
          ${pic ? `<img src="${pic}" alt="">` : ""}
          <div class="oinfo"><span class="onm"><ha-icon icon="mdi:video-off"></ha-icon>${c.name || c.entity}</span>
          <span class="osub">Offline${st ? " since " + since : ""}</span></div></div>`;
      }).join("");
      off.querySelectorAll(".otile").forEach((o) => o.addEventListener("click", () => this._moreInfo(o.dataset.e)));
    }

    // detections filmstrip
    const dets = (cfg.detections || []).map((d) => ({ ...d, st: this._st(d.entity) })).filter((d) => d.st)
      .sort((a, b) => new Date(b.st.last_changed) - new Date(a.st.last_changed));
    this._$(".detwrap").style.display = dets.length ? "" : "none";
    const strip = this._$(".strip");
    const detKey = dets.map((d) => d.entity + d.st.last_changed + (d.st.attributes.entity_picture || "")).join("|") + "|" + Math.floor(now / 60000);
    if (strip._key !== detKey) {
      strip._key = detKey;
      strip.innerHTML = dets.map((d) => {
        const age = (now - new Date(d.st.last_changed).getTime()) / 60000;
        const fresh = age < cfg.new_minutes;
        const stale = age > 24 * 60;
        const pic = d.st.attributes.entity_picture;
        const icon = LABEL_ICON[d.label] || "mdi:eye";
        return `<div class="det ${stale ? "stale" : ""} ${pic ? "" : "noimg"}" data-e="${d.entity}">
          ${pic ? `<img src="${pic}" alt="" loading="lazy">` : `<ha-icon icon="${icon}"></ha-icon>`}
          <div class="dshade"></div>
          ${fresh ? `<span class="new">NEW</span>` : ""}
          <div class="dinfo"><span class="dnm"><ha-icon icon="${icon}"></ha-icon>${d.name || d.entity}</span>
          <span class="dt">${cwcAgo(d.st.last_changed, now)}</span></div></div>`;
      }).join("");
      strip.querySelectorAll(".det").forEach((o) => o.addEventListener("click", () => this._moreInfo(o.dataset.e)));
    }
  }

  _tick() {
    if (this._hass) this._update();
  }

  static getStubConfig() {
    return { cameras: [{ entity: "camera.front", name: "Front" }] };
  }
}

if (!customElements.get("camera-wall-card")) customElements.define("camera-wall-card", CameraWallCard);
window.customCards = window.customCards || [];
if (!window.customCards.find((c) => c.type === "camera-wall-card")) {
  window.customCards.push({ type: "camera-wall-card", name: "Camera wall", description: "Live camera wall with offline tiles and a detection filmstrip" });
}
console.info(`%c camera-wall-card ${CWC_VERSION} `, "background:#9c4dff;color:#fff;border-radius:4px");
