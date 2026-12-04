/* overseerr-bridge.js  (v2, 4 December)
 * Injected into Overseerr by Nginx Proxy Manager. Only does anything when
 * Overseerr is shown inside the Home Assistant dashboard (in a frame).
 *  - Tells the dashboard about touches, scrolls and typing, so Ambient mode
 *    knows someone is using the panel.
 *  - Links to other sites (IMDB, TMDB, trailers ...) are not opened here;
 *    the dashboard decides (note on the wall panel, new tab on a phone).
 *  - v2: loads the onscreen keyboard (onscreen-keyboard.js from the same
 *    /local folder) in frame mode, so Overseerr's text boxes get the touch
 *    keyboard whenever the dashboard screen has it switched on.
 */
(function () {
  if (window.top === window) return;
  var parentWin = window.parent;
  var last = 0;
  function activity() {
    var now = Date.now();
    if (now - last < 2000) return;
    last = now;
    try { parentWin.postMessage({ type: "hahub-activity" }, "*"); } catch (e) {}
  }
  ["pointerdown", "touchstart", "keydown", "wheel", "scroll"].forEach(function (t) {
    window.addEventListener(t, activity, { capture: true, passive: true });
  });
  function outside(href) {
    try {
      var u = new URL(href, location.href);
      if (u.protocol !== "http:" && u.protocol !== "https:") return null;
      return u.origin !== location.origin ? u.href : null;
    } catch (e) { return null; }
  }
  function report(url) {
    try { parentWin.postMessage({ type: "hahub-link", url: url }, "*"); } catch (e) {}
  }
  document.addEventListener("click", function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest("a[href]") : null;
    if (!a) return;
    var url = outside(a.getAttribute("href"));
    if (!url) return;
    ev.preventDefault();
    ev.stopPropagation();
    report(url);
  }, true);
  // Plex sign-in uses a popup to plex.tv; keep that working.
  var open = window.open;
  window.open = function (url) {
    var o = url ? outside(String(url)) : null;
    if (o && !/(^|\.)plex\.tv$/i.test(new URL(o).hostname)) { report(o); return null; }
    return open.apply(window, arguments);
  };
  // Onscreen keyboard (frame mode: it asks the dashboard whether it is on).
  try {
    var me = document.currentScript && document.currentScript.src;
    if (me && !window.__oskLoaded) {
      window.__oskFrameMode = true;
      var s = document.createElement("script");
      s.src = new URL("onscreen-keyboard.js?v=1.1", me).href;
      (document.head || document.documentElement).appendChild(s);
    }
  } catch (e) {}
})();
