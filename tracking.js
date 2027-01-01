/* Visitor data: the consent box, and sending only what the visitor ticked in it.
   Nothing is sent or given an id before consent. To collect something new, add it
   to TYPES, add it in send(), and change KEY so that visitors are asked again. */
(function () {
  var ENDPOINT = "http://152.70.53.183:8787/collect"; // Oracle Cloud collector (instance-20261223-1014, Amsterdam). TLS TODO: HTTPS page -> http endpoint is blocked as mixed content; add TLS (Caddy/Let's Encrypt) before expecting events.
  var KEY = "data-consent", VISITOR = "data-visitor";
  var TYPES = [
    ["pages", "Pages you open"],
    ["clicks", "What you click, with its text"],
    ["visitor", "A random number that links your visits"],
    ["referrer", "The page that led you here"],
    ["screen", "Window size"],
    ["language", "Browser language"],
    ["timezone", "Time zone"]
  ];
  var chosen = null; // null: not asked yet, {}: declined, otherwise { pages:true, ... }

  function store(key, value) { try { value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value); } catch (e) {} }
  function stored(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }

  function visitorId() {
    var id = stored(VISITOR);
    if (!id) { id = "s-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8); store(VISITOR, id); }
    return id;
  }

  function send(event) {
    event.t = new Date().toISOString();
    if (chosen.pages) event.page = location.pathname;
    if (chosen.visitor) event.sid = visitorId();
    if (chosen.referrer) event.ref = document.referrer || null;
    if (chosen.screen) event.screen = innerWidth + "x" + innerHeight;
    if (chosen.language) event.lang = navigator.language || null;
    if (chosen.timezone) event.tz = Intl.DateTimeFormat().resolvedOptions().timeZone || null;
    try { navigator.sendBeacon(ENDPOINT, JSON.stringify(event)); } catch (e) {}
  }

  document.addEventListener("click", function (e) {
    if (!chosen || !chosen.clicks || e.target.closest(".consent, .consent-open")) return;
    var el = e.target.closest("a,button") || e.target;
    send({ ev:"click", tag:el.tagName, id:el.id || null, cls:el.getAttribute("class"),
      href:el.getAttribute("href"), txt:(el.textContent || "").trim().slice(0, 80) });
  }, true);

  var box = document.createElement("dialog");
  box.className = "consent";
  box.setAttribute("aria-labelledby", "consent-title");
  box.innerHTML = '<form method="dialog"><h2 id="consent-title">What may I record about your visit?</h2>' +
    "<p>It helps me see which projects people look at. Everything is optional and the site works the same without it.</p>" +
    TYPES.map(function (t, i) {
      return (i === 0 ? "<fieldset><legend>What you do here, with the time</legend>" : i === 2 ? "</fieldset><fieldset><legend>Details sent along with those</legend>" : "") +
        '<label><input type="checkbox" name="' + t[0] + '" /> ' + t[1] + "</label>";
    }).join("") + "</fieldset>" +
    '<button value="selected">Accept selected</button><button value="all">Accept all</button><button value="none">Decline all</button>' +
    "<p>The data goes to my own server in Amsterdam, which also sees your IP address, as every web server does. No cookies, no name or email. Change your mind any time under &ldquo;Data choices&rdquo; at the bottom of the page. For a copy of your data or to delete it, write to ikettunen@gmail.com.</p></form>";
  document.body.appendChild(box);
  var inputs = box.querySelectorAll("input");

  function ask() {
    inputs.forEach(function (input) { input.checked = !!(chosen && chosen[input.name]); });
    box.returnValue = "";
    box.showModal();
  }

  box.addEventListener("close", function () {
    if (!box.returnValue) return; // closed with Esc: no choice made, so nothing changes
    var hadPages = chosen && chosen.pages, all = box.returnValue === "all", none = box.returnValue === "none";
    chosen = {};
    inputs.forEach(function (input) { if (all || (!none && input.checked)) chosen[input.name] = true; });
    if (!chosen.pages && !chosen.clicks) chosen = {}; // the details are only sent along with those
    store(KEY, JSON.stringify(chosen));
    if (!chosen.visitor) store(VISITOR, null);
    if (chosen.pages && !hadPages) send({ ev:"pageview" });
  });

  var open = document.createElement("button");
  open.type = "button"; open.className = "consent-open"; open.textContent = "Data choices";
  open.addEventListener("click", ask);
  document.querySelector("footer").appendChild(open);

  // Left by the earlier version of this box, which asked about less than it sent.
  ["gdpr-ok", "trk-sid", "trk-queue"].forEach(function (key) { store(key, null); });

  try { chosen = JSON.parse(stored(KEY)); } catch (e) {}
  if (!chosen) ask();
  else if (chosen.pages) send({ ev:"pageview" });
})();
