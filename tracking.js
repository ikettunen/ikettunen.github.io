/* Ilkka's portfolio tracking — consent-gated.
   TRACKING_ENDPOINT: where events are sent. Empty = nothing leaves the browser;
   events are queued in localStorage until you wire a backend (e.g. a small
   Lambda / GoatCounter-style endpoint). Set it, tracking starts working. */
(function () {
  var ENDPOINT = "http://152.70.53.183:8787/collect"; // Oracle Cloud collector (instance-20261223-1014, Amsterdam). TLS TODO: HTTPS page -> http endpoint is blocked as mixed content; add TLS (Caddy/Let's Encrypt) before expecting events.
  var KEY = "gdpr-ok", SID = "trk-sid", QUEUE = "trk-queue";
  var accepted = false;
  try { accepted = localStorage.getItem(KEY) === "1"; } catch (e) {}
  var sid = null;
  try { sid = localStorage.getItem(SID); if (!sid) { sid = "s-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8); localStorage.setItem(SID, sid); } } catch (e) { sid = "anon"; }

  function base() {
    return {
      t: new Date().toISOString(),
      sid: sid,
      page: location.pathname,
      ref: document.referrer || null,
      lang: navigator.language || null,
      screen: (window.innerWidth || 0) + "x" + (window.innerHeight || 0),
      tz: (Intl.DateTimeFormat().resolvedOptions().timeZone || null)
    };
  }
  function send(ev) {
    if (!ENDPOINT) {
      try { var q = JSON.parse(localStorage.getItem(QUEUE) || "[]"); q.push(ev); if (q.length > 200) q = q.slice(-200); localStorage.setItem(QUEUE, JSON.stringify(q)); } catch (e) {}
      return;
    }
    try { navigator.sendBeacon(ENDPOINT, JSON.stringify(ev)); } catch (e) {}
  }
  window.__track = function (ev) { if (!accepted) return; send(Object.assign(base(), ev)); };

  if (accepted) {
    window.__track({ ev: "pageview" });
    document.addEventListener("click", function (e) {
      var el = e.target.closest ? e.target.closest("a,button") : e.target;
      if (!el) return;
      window.__track({ ev: "click", tag: el.tagName, id: el.id || null,
        cls: (el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className) || null,
        href: el.getAttribute("href") || null, txt: (el.textContent || "").trim().slice(0, 80) });
    }, true);
  }
  window.__trackConsent = function (ok) {
    try { localStorage.setItem(KEY, ok ? "1" : "0"); } catch (e) {}
    accepted = !!ok;
    if (accepted) window.__track({ ev: "consent-granted" }); else send(Object.assign(base(), { ev: "consent-declined" }));
  };
})();
