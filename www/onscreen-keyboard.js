/*
 * onscreen-keyboard.js  v1.1  (2026-12-04)
 *
 * A touch keyboard for the wall panel. Global module resource: once loaded it
 * watches every text box on every page (HA's own fields, more-info dialogs and
 * all the purpose-built cards here) and slides a keyboard up from the bottom of
 * the screen when one is tapped.
 *
 * It is OFF unless this browser has switched it on, so phones keep their own
 * keyboards. Two ways to switch it on:
 *   - the "Onscreen keyboard" switch on the Misc page (custom:onscreen-keyboard-card),
 *     remembered in this browser's localStorage, or
 *   - "keyboard" in the address, e.g. /home-hub/overview?kiosk&keyboard,
 *     which forces it on for that browser while the address carries it.
 *
 * How it stays out of the way:
 *   - Keys never take focus (mousedown/pointerdown are cancelled), so the caret
 *     stays in the field and the field's own listeners see ordinary input events.
 *   - Typing goes through document.execCommand('insertText'), which produces
 *     real input/change events and keeps undo; setRangeText is the fallback.
 *   - The keyboard is a popover in the browser's top layer. When the field is
 *     inside a modal <dialog> (HA's dialogs and the PIN/task/meal popups are),
 *     the keyboard is mounted INSIDE that dialog, because a modal dialog makes
 *     everything outside it untouchable.
 *   - While it is showing, the field's inputmode is set to "none" so a tablet's
 *     own keyboard does not open on top of it; the original is put back after.
 *   - Number fields (type=number, inputmode numeric/decimal/tel) get a keypad.
 *
 * v1.1: pages shown in a frame on the dashboard (Overseerr). A frame from
 * another port is a separate site the dashboard can't reach into, so this
 * same file is also loaded INSIDE the framed page (overseerr-bridge.js loads
 * /local/onscreen-keyboard.js with window.__oskFrameMode set). In that mode it
 * keeps no switch of its own: it asks the dashboard ("hahub-osk-hello") and
 * follows its answer ("hahub-osk-state": on/off, key size, theme colours).
 */
(() => {
  if (window.__oskLoaded) return;
  window.__oskLoaded = true;

  const STORE = "osk-enabled";
  const SIZE = "osk-size";
  const TEXT_TYPES = new Set(["", "text", "search", "email", "url", "tel", "password", "number"]);

  const FRAMED = !!window.__oskFrameMode && window.parent !== window;
  let remote = { on: false, size: "large", theme: null };

  const urlForces = () => {
    try { return new URLSearchParams(location.search).has("keyboard"); } catch (e) { return false; }
  };
  const stored = () => { try { return localStorage.getItem(STORE) === "1"; } catch (e) { return false; } };
  const enabled = () => (FRAMED ? remote.on : urlForces() || stored());
  const size = () => {
    if (FRAMED) return remote.size;
    try { return localStorage.getItem(SIZE) || "large"; } catch (e) { return "large"; }
  };

  const api = (window.onscreenKeyboard = {
    _host: () => host,
    _target: () => target,
    enabled,
    forcedByUrl: urlForces,
    set(on) {
      try { localStorage.setItem(STORE, on ? "1" : "0"); } catch (e) {}
      if (!enabled()) hide();
      window.dispatchEvent(new CustomEvent("osk-changed"));
      broadcast();
    },
    size,
    setSize(s) {
      try { localStorage.setItem(SIZE, s); } catch (e) {}
      if (kb) kb.dataset.size = s;
      window.dispatchEvent(new CustomEvent("osk-changed"));
      broadcast();
    },
  });

  // ---------------------------------------------------------------- layouts
  const LETTERS = [
    ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p", "BKSP"],
    ["a", "s", "d", "f", "g", "h", "j", "k", "l", "'", "ENTER"],
    ["SHIFT", "z", "x", "c", "v", "b", "n", "m", ",", ".", "?", "SHIFT"],
    ["SYM", "LEFT", "RIGHT", "SPACE", "@", "-", "HIDE"],
  ];
  const SYMBOLS = [
    ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "BKSP"],
    ["!", "@", "#", "$", "%", "&", "*", "(", ")", "/", "ENTER"],
    ["+", "=", "_", ":", ";", "\"", "°", "£", "€", "~", "…"],
    ["ABC", "LEFT", "RIGHT", "SPACE", ".", ",", "HIDE"],
  ];
  const NUMPAD = [
    ["7", "8", "9", "BKSP"],
    ["4", "5", "6", "-"],
    ["1", "2", "3", "ENTER"],
    ["LEFT", "0", ".", "HIDE"],
  ];
  const ICON = {
    BKSP: '<svg viewBox="0 0 24 24"><path d="M22 3H7c-.7 0-1.2.3-1.6.9L0 12l5.4 8.1c.4.5.9.9 1.6.9h15c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-3 12.6L17.6 17 14 13.4 10.4 17 9 15.6l3.6-3.6L9 8.4 10.4 7l3.6 3.6L17.6 7 19 8.4 15.4 12l3.6 3.6z"/></svg>',
    ENTER: '<svg viewBox="0 0 24 24"><path d="M19 7v4H5.8l3.6-3.6L8 6l-6 6 6 6 1.4-1.4L5.8 13H21V7z"/></svg>',
    SHIFT: '<svg viewBox="0 0 24 24"><path d="M12 3 3 13h5v8h8v-8h5L12 3zm2 8v8h-4v-8H7.4L12 5.9l4.6 5.1H14z"/></svg>',
    SHIFT_ON: '<svg viewBox="0 0 24 24"><path d="M12 3 3 13h5v8h8v-8h5z"/></svg>',
    CAPS: '<svg viewBox="0 0 24 24"><path d="M12 3 3 12h5v5h8v-5h5zM8 19h8v2H8z"/></svg>',
    LEFT: '<svg viewBox="0 0 24 24"><path d="M15.4 7.4 14 6l-6 6 6 6 1.4-1.4L10.8 12z"/></svg>',
    RIGHT: '<svg viewBox="0 0 24 24"><path d="M8.6 16.6 10 18l6-6-6-6-1.4 1.4 4.6 4.6z"/></svg>',
    HIDE: '<svg viewBox="0 0 24 24"><path d="M20 3H4c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-9 3h2v2h-2zm0 3h2v2h-2zM8 6h2v2H8zm0 3h2v2H8zm-1 2H5V9h2zm0-3H5V6h2zm9 7H8v-2h8zm0-4h-2V9h2zm0-3h-2V6h2zm3 3h-2V9h2zm0-3h-2V6h2zm-7 15 4-4H8z"/></svg>',
  };

  const CSS = `
  :host { font-size: 16px; line-height: normal; }
  .kb {
    --k-bg: var(--secondary-background-color, #e9eaee);
    --k-key: var(--card-background-color, #fff);
    --k-fn: color-mix(in srgb, var(--k-key) 72%, var(--primary-text-color, #222) 10%);
    --k-text: var(--primary-text-color, #1c1c1e);
    --k-accent: var(--primary-color, #03a9f4);
    --k-h: 64px; --k-gap: 8px; --k-font: 24px;
    box-sizing: border-box; width: 100%; max-width: 1180px; margin: 0 auto;
    padding: 10px 10px calc(10px + env(safe-area-inset-bottom, 0px));
    background: var(--k-bg);
    border: 1px solid var(--divider-color, rgba(0,0,0,.12)); border-bottom: 0;
    border-radius: 18px 18px 0 0;
    box-shadow: 0 -8px 32px rgba(0,0,0,.28);
    font-family: var(--ha-font-family-body, var(--paper-font-body1_-_font-family, system-ui, sans-serif));
    color: var(--k-text);
    user-select: none; -webkit-user-select: none; touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
    animation: up .16s ease-out;
  }
  .kb.top { border-radius: 0 0 18px 18px; border-top: 0; border-bottom: 1px solid var(--divider-color, rgba(0,0,0,.12)); box-shadow: 0 8px 32px rgba(0,0,0,.28); animation: down .16s ease-out; }
  .kb[data-size="compact"] { --k-h: 48px; --k-gap: 6px; --k-font: 19px; }
  @media (max-width: 700px) { .kb { --k-h: 44px; --k-gap: 5px; --k-font: 18px; padding: 6px 4px calc(6px + env(safe-area-inset-bottom, 0px)); } }
  @keyframes up { from { transform: translateY(40px); opacity: 0; } }
  @keyframes down { from { transform: translateY(-40px); opacity: 0; } }
  .bar { display: flex; align-items: center; gap: 8px; min-height: 26px; padding: 0 6px 8px; font-size: 14px; opacity: .75; }
  .bar .lbl { flex: 1; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .row { display: flex; gap: var(--k-gap); margin-bottom: var(--k-gap); }
  .row:last-child { margin-bottom: 0; }
  .k {
    flex: 1 1 0; min-width: 0; height: var(--k-h);
    display: flex; align-items: center; justify-content: center;
    background: var(--k-key); color: var(--k-text);
    border-radius: 10px; font-size: var(--k-font); line-height: 1;
    box-shadow: 0 1px 0 rgba(0,0,0,.25);
    cursor: pointer; transition: transform .05s, background .1s;
  }
  .k.fn { background: var(--k-fn); font-size: calc(var(--k-font) * .7); font-weight: 600; letter-spacing: .02em; }
  .k.w15 { flex-grow: 1.5; } .k.w2 { flex-grow: 2; } .k.space { flex-grow: 5; }
  .k.go { background: var(--k-accent); color: var(--text-primary-color, #fff); }
  .k.on { background: var(--k-accent); color: var(--text-primary-color, #fff); }
  .k.down { transform: scale(.94); filter: brightness(.88); }
  .k svg { width: calc(var(--k-font) * 1.1); height: calc(var(--k-font) * 1.1); fill: currentColor; }
  .num .row { justify-content: center; }
  .num .k { flex: 0 1 140px; }
  .num .k.go, .num .k.fn { flex: 0 1 140px; }
  `;

  // ---------------------------------------------------------------- state
  let host = null, root = null, kb = null;
  let target = null;          // the input/textarea being typed into
  let layout = "letters";     // letters | symbols | numpad
  let shift = 0;              // 0 off, 1 next letter, 2 caps lock
  let lastShiftTap = 0;
  let pressedAt = 0;          // last time a key was touched, to tell our own blur apart
  let outsideAt = 0;          // last time something other than the keyboard was touched
  const savedMode = new WeakMap();

  const deepActive = () => {
    let a = document.activeElement;
    while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement;
    return a;
  };

  const isTypeable = (el) => {
    if (!el || !el.tagName) return false;
    if (el.closest && el.closest(".osk-skip")) return false;
    if (el.dataset && el.dataset.osk === "off") return false;
    if (el.readOnly || el.disabled) return false;
    const tag = el.tagName;
    if (tag === "TEXTAREA") return true;
    if (tag !== "INPUT") return false;
    return TEXT_TYPES.has((el.getAttribute("type") || "").toLowerCase());
  };

  const wantsNumpad = (el) => {
    const t = (el.getAttribute("type") || "").toLowerCase();
    const m = (savedMode.has(el) ? savedMode.get(el) : el.getAttribute("inputmode")) || "";
    return t === "number" || t === "tel" || ["numeric", "decimal", "tel"].includes(m.toLowerCase());
  };

  // Topmost open modal dialog that contains el (walking out through shadow roots).
  const modalAncestor = (el) => {
    let n = el;
    while (n) {
      if (n.tagName === "DIALOG" && n.open) {
        try { if (n.matches(":modal")) return n; } catch (e) { return n; }
      }
      n = n.parentNode || (n instanceof ShadowRoot ? n.host : null) || n.host || null;
    }
    return null;
  };

  const labelFor = (el) => {
    const t = el.getAttribute("aria-label") || el.getAttribute("placeholder") || el.getAttribute("name") || "";
    if (t) return t;
    // HA's own fields carry the label on the host element
    const r = el.getRootNode && el.getRootNode();
    const h = r && r.host;
    return (h && (h.label || h.getAttribute("label"))) || "";
  };

  // ---------------------------------------------------------------- mount
  function ensureHost() {
    if (host) return;
    host = document.createElement("onscreen-keyboard");
    host.setAttribute("popover", "manual");
    host.className = "osk-skip";
    Object.assign(host.style, {
      position: "fixed", inset: "auto 0 0 0", margin: "0", padding: "0", border: "0",
      width: "100%", maxWidth: "none", height: "auto", maxHeight: "none",
      background: "transparent", overflow: "visible", zIndex: "2147483647",
    });
    root = host.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${CSS}</style><div class="kb" part="keyboard"></div>`;
    kb = root.querySelector(".kb");
    kb.dataset.size = size();
    applyTheme();

    // Keys must never steal focus from the field.
    const keep = (e) => { e.preventDefault(); pressedAt = Date.now(); };
    kb.addEventListener("mousedown", keep);
    kb.addEventListener("pointerdown", onDown);
    kb.addEventListener("pointerup", onUp);
    kb.addEventListener("pointercancel", onUp);
    kb.addEventListener("pointerleave", onUp);
    kb.addEventListener("click", onClick);
    kb.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  function mountFor(el) {
    ensureHost();
    const dlg = modalAncestor(el);
    const parent = dlg || document.body;
    if (host.parentNode !== parent) {
      if (host.matches && safeMatches(host, ":popover-open")) host.hidePopover();
      parent.appendChild(host);
    }
    if (!safeMatches(host, ":popover-open")) {
      try { host.showPopover(); } catch (e) {}
    }
  }

  const safeMatches = (el, sel) => { try { return el.matches(sel); } catch (e) { return false; } };

  // ---------------------------------------------------------------- render
  function render() {
    if (!kb) return;
    const rows = layout === "numpad" ? NUMPAD : layout === "symbols" ? SYMBOLS : LETTERS;
    kb.classList.toggle("num", layout === "numpad");
    const isArea = target && target.tagName === "TEXTAREA";
    const lbl = target ? labelFor(target) : "";
    const html = rows.map((r) => `<div class="row">${r.map((k) => keyHtml(k, isArea)).join("")}</div>`).join("");
    kb.innerHTML = (lbl ? `<div class="bar"><span class="lbl">${esc(lbl)}</span></div>` : "") + html;
  }

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  function keyHtml(k, isArea) {
    const a = (cls, label, title) => `<div class="k ${cls}" data-k="${esc(k)}" role="button" aria-label="${esc(title || k)}">${label}</div>`;
    switch (k) {
      case "BKSP": return a("fn w15", ICON.BKSP, "Backspace");
      case "ENTER": return a("go w15", isArea ? ICON.ENTER : "Done", isArea ? "New line" : "Done");
      case "SHIFT": return a("fn w15" + (shift ? " on" : ""), shift === 2 ? ICON.CAPS : shift ? ICON.SHIFT_ON : ICON.SHIFT, "Shift");
      case "SYM": return a("fn w15", "?123", "Numbers and symbols");
      case "ABC": return a("fn w15", "ABC", "Letters");
      case "SPACE": return a("space", "", "Space");
      case "LEFT": return a("fn", ICON.LEFT, "Cursor left");
      case "RIGHT": return a("fn", ICON.RIGHT, "Cursor right");
      case "HIDE": return a("fn w15", ICON.HIDE, "Hide keyboard");
      default: {
        const ch = shift && layout === "letters" ? k.toUpperCase() : k;
        return a("", esc(ch), ch);
      }
    }
  }

  // ---------------------------------------------------------------- keys
  let repeatT = null, repeatI = null, repeated = false, downKey = null;

  function onDown(e) {
    e.preventDefault();
    pressedAt = Date.now();
    const key = e.target.closest && e.target.closest(".k");
    if (!key) return;
    downKey = key;
    key.classList.add("down");
    repeated = false;
    if (key.dataset.k === "BKSP" || key.dataset.k === "LEFT" || key.dataset.k === "RIGHT") {
      const k = key.dataset.k;
      repeatT = setTimeout(() => {
        repeated = true;
        repeatI = setInterval(() => press(k), 60);
      }, 420);
    }
  }
  function onUp() {
    clearTimeout(repeatT); clearInterval(repeatI); repeatT = repeatI = null;
    if (downKey) { const k = downKey; setTimeout(() => k.classList.remove("down"), 60); downKey = null; }
  }
  function onClick(e) {
    const key = e.target.closest && e.target.closest(".k");
    if (!key) return;
    e.preventDefault();
    if (repeated) { repeated = false; return; }
    press(key.dataset.k);
  }

  function refocus() {
    if (target && target.isConnected && deepActive() !== target) {
      try { target.focus({ preventScroll: true }); } catch (e) {}
    }
  }

  function press(k) {
    if (!target || !target.isConnected) { hide(); return; }
    pressedAt = Date.now();
    refocus();
    try { navigator.vibrate && navigator.vibrate(6); } catch (e) {}
    switch (k) {
      case "BKSP": return del();
      case "ENTER": return enter();
      case "SHIFT": {
        const now = Date.now();
        if (shift === 0) shift = 1;
        else if (shift === 1 && now - lastShiftTap < 400) shift = 2;
        else shift = 0;
        lastShiftTap = now;
        return render();
      }
      case "SYM": layout = "symbols"; return render();
      case "ABC": layout = "letters"; return render();
      case "SPACE": return type(" ");
      case "LEFT": return move(-1);
      case "RIGHT": return move(1);
      case "HIDE": { const t = target; hide(); try { t && t.blur(); } catch (e) {} return; }
      default: {
        const ch = shift && layout === "letters" ? k.toUpperCase() : k;
        type(ch);
        if (shift === 1) { shift = 0; render(); }
      }
    }
  }

  const hasSelection = (el) => {
    try { return typeof el.selectionStart === "number"; } catch (e) { return false; }
  };

  const fire = (el, type, data) => {
    el.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true, inputType: type, data }));
  };

  function type(text) {
    const el = target;
    if (el.maxLength > 0 && (el.value || "").length >= el.maxLength && !(hasSelection(el) && el.selectionEnd > el.selectionStart)) return;
    let ok = false;
    try { ok = document.execCommand("insertText", false, text); } catch (e) {}
    if (ok && deepActive() === el) return;
    if (hasSelection(el)) {
      el.setRangeText(text, el.selectionStart, el.selectionEnd, "end");
    } else {
      // type=number has no caret API: build the value up as text
      el.value = (el.value || "") + text;
    }
    el._oskDirty = true;
    fire(el, "insertText", text);
  }

  function del() {
    const el = target;
    let ok = false;
    try { ok = document.execCommand("delete", false); } catch (e) {}
    if (ok && deepActive() === el) return;
    if (hasSelection(el)) {
      const s = el.selectionStart, e = el.selectionEnd;
      if (s === e && s === 0) return;
      el.setRangeText("", s === e ? s - 1 : s, e, "end");
    } else {
      el.value = String(el.value || "").slice(0, -1);
    }
    el._oskDirty = true;
    fire(el, "deleteContentBackward", null);
  }

  function move(d) {
    const el = target;
    if (!hasSelection(el)) return;
    const p = Math.max(0, Math.min((el.value || "").length, (d < 0 ? el.selectionStart : el.selectionEnd) + d));
    el.setSelectionRange(p, p);
  }

  function enter() {
    const el = target;
    if (el.tagName === "TEXTAREA") return type("\n");
    const opts = { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, composed: true, cancelable: true };
    const down = new KeyboardEvent("keydown", opts);
    const go = el.dispatchEvent(down);
    el.dispatchEvent(new KeyboardEvent("keypress", opts));
    el.dispatchEvent(new KeyboardEvent("keyup", opts));
    commit(el);
    // A plain form field: Enter means "done". Fields that act on Enter (add-an-item
    // boxes) usually clear themselves and want to keep going, so stay open for those.
    if (go && el.form && el.form.requestSubmit) { try { el.form.requestSubmit(); } catch (e) {} }
  }

  function commit(el) {
    if (el && el._oskDirty) {
      el._oskDirty = false;
      el.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
    }
  }

  // ---------------------------------------------------------------- show/hide
  function show(el) {
    if (FRAMED) hello(); // refresh theme colours (dark/light, seasonal) for next time
    if (target && target !== el) release(target);
    target = el;
    layout = wantsNumpad(el) ? "numpad" : "letters";
    shift = 0;
    // Start a sentence with a capital, like a phone does, unless it is an
    // address, a password or a field that has said not to.
    const t = (el.getAttribute("type") || "").toLowerCase();
    const cap = (el.getAttribute("autocapitalize") || "").toLowerCase();
    if (layout === "letters" && !el.value && !["email", "url", "password", "search"].includes(t) && !["none", "off"].includes(cap)) shift = 1;
    if (!savedMode.has(el)) savedMode.set(el, el.getAttribute("inputmode"));
    el.setAttribute("inputmode", "none");
    mountFor(el);
    render();
    kb.classList.remove("top");
    host.style.inset = "auto 0 0 0";
    requestAnimationFrame(() => keepVisible(el));
  }

  function release(el) {
    if (!el) return;
    commit(el);
    if (savedMode.has(el)) {
      const m = savedMode.get(el);
      if (m == null) el.removeAttribute("inputmode"); else el.setAttribute("inputmode", m);
      savedMode.delete(el);
    }
  }

  function hide() {
    if (target) release(target);
    target = null;
    if (host && safeMatches(host, ":popover-open")) { try { host.hidePopover(); } catch (e) {} }
  }

  // Scroll the field clear of the keyboard; if nothing will scroll far enough,
  // put the keyboard at the top of the screen instead.
  function keepVisible(el) {
    if (!host || !el.isConnected) return;
    const kbH = host.getBoundingClientRect().height;
    const limit = window.innerHeight - kbH - 16;
    let r = el.getBoundingClientRect();
    if (r.bottom <= limit) return;
    let need = r.bottom - limit;
    for (const s of scrollers(el)) {
      const before = s === "win" ? window.scrollY : s.scrollTop;
      if (s === "win") window.scrollBy(0, need); else s.scrollTop += need;
      const after = s === "win" ? window.scrollY : s.scrollTop;
      need -= after - before;
      if (need <= 0) break;
    }
    r = el.getBoundingClientRect();
    if (r.bottom > limit && r.top > kbH + 16) { // nothing scrolled far enough: go to the top

      kb.classList.add("top");
      host.style.inset = "0 0 auto 0";
    }
  }

  function scrollers(el) {
    const out = [];
    let n = el.parentNode || el.host;
    while (n) {
      if (n.nodeType === 1) {
        const cs = getComputedStyle(n);
        if (/(auto|scroll)/.test(cs.overflowY) && n.scrollHeight > n.clientHeight + 1) out.push(n);
      }
      n = n.parentNode || (n instanceof ShadowRoot ? n.host : null);
    }
    out.push("win");
    return out;
  }

  // ---------------------------------------------------------------- focus tracking
  // A focus move that stays inside one shadow root never reaches the document
  // (target and relatedTarget retarget to the same host, so the browser drops
  // it), which is exactly what happens going from field to field in a dialog.
  // So every shadow root a focus event passes through gets its own listener.
  const watched = new WeakSet();
  function onFocusIn(e) {
    const path = e.composedPath ? e.composedPath() : [e.target];
    for (const n of path) {
      if (n instanceof ShadowRoot && !watched.has(n) && n !== root) {
        watched.add(n);
        n.addEventListener("focusin", onFocusIn, true);
      }
    }
    if (e.__osk) return;           // already handled further in
    e.__osk = true;
    if (!enabled()) return;
    const el = path[0];
    if (host && (el === host || path.includes(host))) return;
    if (el === target) return;
    if (isTypeable(el)) show(el);
    else if (target && !(pressedAt > outsideAt && Date.now() - pressedAt < 300)) hide();
  }
  document.addEventListener("focusin", onFocusIn, true);

  // Belt and braces for the same problem: after any tap, look at what has focus.
  document.addEventListener("click", (e) => {
    if (!enabled()) return;
    const path = e.composedPath ? e.composedPath() : [];
    if (host && path.includes(host)) return;
    setTimeout(() => {
      const a = deepActive();
      if (a !== target && isTypeable(a)) show(a);
    }, 0);
  }, true);

  document.addEventListener("focusout", (e) => {
    if (!target) return;
    const was = target;
    setTimeout(() => {
      if (target !== was) return;
      const a = deepActive();
      if (a === was) return;
      if (pressedAt > outsideAt && Date.now() - pressedAt < 400) { refocus(); return; } // our own key took focus
      if (isTypeable(a)) return; // focusin will move us
      hide();
    }, 120);
  }, true);

  // A tap anywhere outside the field and the keyboard puts it away.
  document.addEventListener("pointerdown", (e) => {
    if (!target) return;
    const path = e.composedPath ? e.composedPath() : [];
    if (path.includes(host)) return;
    outsideAt = Date.now();
    if (path.includes(target)) return;
    if (path.some((n) => isTypeable(n))) return;
    setTimeout(() => { if (target && deepActive() !== target) hide(); }, 150);
  }, true);

  window.addEventListener("storage", (e) => {
    if (e.key === STORE && !enabled()) hide();
    if (e.key === STORE || e.key === SIZE) broadcast();
  });

  // ---------------------------------------------------------------- framed pages (v1.1)
  // Dashboard side: answer frames on the same host name that ask, and tell them
  // again whenever the switch or key size changes.
  const THEME_VARS = ["--secondary-background-color", "--card-background-color", "--primary-text-color",
    "--primary-color", "--divider-color", "--text-primary-color", "--ha-font-family-body"];
  const frames = new Set();
  function themeNow() {
    const out = {};
    try {
      const cs = getComputedStyle(document.body || document.documentElement);
      for (const v of THEME_VARS) { const x = cs.getPropertyValue(v).trim(); if (x) out[v] = x; }
    } catch (e) {}
    return out;
  }
  function sendState(w) {
    try { w.postMessage({ type: "hahub-osk-state", on: enabled(), size: size(), theme: themeNow() }, "*"); } catch (e) {}
  }
  function broadcast() {
    if (FRAMED) return;
    for (const w of frames) { if (!w || w.closed) frames.delete(w); else sendState(w); }
  }
  // Framed side.
  function hello() { try { window.parent.postMessage({ type: "hahub-osk-hello" }, "*"); } catch (e) {} }
  function applyTheme() {
    if (!FRAMED || !host || !remote.theme) return;
    for (const [k, v] of Object.entries(remote.theme)) {
      if (/^--[a-z0-9-]+$/.test(k) && typeof v === "string" && v.length < 200 && !/[;{}<>]/.test(v)) host.style.setProperty(k, v);
    }
  }
  window.addEventListener("message", (ev) => {
    const d = ev.data;
    if (!d || typeof d !== "object") return;
    if (FRAMED) {
      if (ev.source !== window.parent || d.type !== "hahub-osk-state") return;
      remote = { on: !!d.on, size: d.size === "compact" ? "compact" : "large", theme: d.theme && typeof d.theme === "object" ? d.theme : null };
      if (kb) kb.dataset.size = remote.size;
      applyTheme();
      if (!remote.on) hide();
      return;
    }
    if (d.type !== "hahub-osk-hello" || !ev.source) return;
    try { if (new URL(ev.origin).hostname !== location.hostname) return; } catch (e) { return; }
    frames.add(ev.source);
    sendState(ev.source);
  });
  if (FRAMED) hello();
  window.addEventListener("location-changed", () => hide());

  // ---------------------------------------------------------------- the Misc page card
  class OnscreenKeyboardCard extends HTMLElement {
    setConfig(c) { this._c = c || {}; this._draw(); }
    set hass(h) { this._hass = h; }
    getCardSize() { return 3; }
    getGridOptions() { return { columns: "full", rows: "auto" }; }
    static getStubConfig() { return {}; }
    connectedCallback() {
      this._l = () => this._draw();
      window.addEventListener("osk-changed", this._l);
      this._draw();
    }
    disconnectedCallback() { window.removeEventListener("osk-changed", this._l); }

    _draw() {
      if (!this.shadowRoot) this.attachShadow({ mode: "open" });
      const on = enabled(), forced = urlForces(), sz = size();
      const title = (this._c && this._c.title) || "Onscreen keyboard";
      this.shadowRoot.innerHTML = `
      <style>
        ha-card { padding: 14px 16px 16px; }
        .top { display: flex; align-items: center; gap: 14px; }
        .ic { width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; flex: none;
              background: color-mix(in srgb, var(--state-icon-color, #44739e) 18%, transparent); color: var(--state-icon-color, #44739e); }
        .ic.on { background: color-mix(in srgb, #3f51b5 22%, transparent); color: #5c6bc0; }
        .ic svg { width: 26px; height: 26px; fill: currentColor; }
        .t { flex: 1; min-width: 0; }
        .n { font-weight: 600; font-size: 15px; color: var(--primary-text-color); }
        .s { font-size: 13px; color: var(--secondary-text-color); margin-top: 2px; }
        .sw { position: relative; width: 52px; height: 30px; border-radius: 15px; flex: none; cursor: pointer; border: 0; padding: 0;
              background: var(--switch-unchecked-track-color, #9e9e9e); transition: background .15s; }
        .sw::after { content: ""; position: absolute; top: 3px; left: 3px; width: 24px; height: 24px; border-radius: 50%; background: #fff;
              box-shadow: 0 1px 3px rgba(0,0,0,.35); transition: transform .15s; }
        .sw.on { background: #5c6bc0; } .sw.on::after { transform: translateX(22px); }
        .sw:disabled { opacity: .55; cursor: default; }
        .opts { display: flex; gap: 8px; margin-top: 14px; align-items: center; flex-wrap: wrap; }
        .opts .l { font-size: 13px; color: var(--secondary-text-color); margin-right: 4px; }
        .seg { border: 1px solid var(--divider-color); background: none; color: var(--primary-text-color); border-radius: 16px;
               padding: 6px 14px; font: inherit; font-size: 13px; cursor: pointer; }
        .seg.on { background: #5c6bc0; border-color: #5c6bc0; color: #fff; }
        .try { margin-top: 14px; width: 100%; box-sizing: border-box; padding: 12px 14px; border-radius: 10px; font: inherit; font-size: 15px;
               border: 1px solid var(--divider-color); background: var(--secondary-background-color); color: var(--primary-text-color); }
        .try:focus { outline: 2px solid #5c6bc0; outline-offset: -1px; }
        .note { font-size: 12px; color: var(--secondary-text-color); margin-top: 8px; }
      </style>
      <ha-card>
        <div class="top">
          <div class="ic ${on ? "on" : ""}"><svg viewBox="0 0 24 24"><path d="M20 5H4c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm-9 3h2v2h-2zm0 3h2v2h-2zM8 8h2v2H8zm0 3h2v2H8zm-1 2H5v-2h2zm0-3H5V8h2zm9 7H8v-2h8zm0-4h-2v-2h2zm0-3h-2V8h2zm3 3h-2v-2h2zm0-3h-2V8h2z"/></svg></div>
          <div class="t"><div class="n">${esc(title)}</div>
            <div class="s">${forced ? "On for this screen, because its address has ?keyboard" : on ? "On for this screen only" : "Off on this screen"}</div></div>
          <button class="sw ${on ? "on" : ""}" ${forced ? "disabled" : ""} aria-label="Onscreen keyboard on this screen" aria-pressed="${on}"></button>
        </div>
        ${on ? `
        <div class="opts"><span class="l">Key size</span>
          <button class="seg ${sz === "large" ? "on" : ""}" data-s="large">Large</button>
          <button class="seg ${sz === "compact" ? "on" : ""}" data-s="compact">Compact</button></div>
        <input class="try" placeholder="Tap here to try it" aria-label="Try the keyboard">
        <div class="note">Tap any text box on any page and the keyboard slides up. Tap outside it, or the keyboard key, to put it away.</div>` : ""}
      </ha-card>`;
      const sw = this.shadowRoot.querySelector(".sw");
      sw.addEventListener("click", () => api.set(!stored()));
      this.shadowRoot.querySelectorAll(".seg").forEach((b) => b.addEventListener("click", () => api.setSize(b.dataset.s)));
    }
  }
  if (!FRAMED && window.customElements && !customElements.get("onscreen-keyboard-card")) {
    customElements.define("onscreen-keyboard-card", OnscreenKeyboardCard);
    window.customCards = window.customCards || [];
    window.customCards.push({ type: "onscreen-keyboard-card", name: "Onscreen keyboard", description: "Per-screen switch for the touch keyboard." });
  }
})();
