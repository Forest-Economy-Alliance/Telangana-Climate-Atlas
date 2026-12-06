/* Visitor analytics: page views, time spent looking at each plot, what people click, and the charts they build in Explore.
   Nothing personal is collected: no names, no form input, no IP handling here. Settings are in analytics-config.js. */
(function () {
  const cfg = window.ATLAS_ANALYTICS || {}, q = new URLSearchParams(location.search), debug = q.get("analytics") === "debug";
  const optedOut = cfg.respectDoNotTrack !== false && (navigator.doNotTrack === "1" || window.doNotTrack === "1" || navigator.globalPrivacyControl === true);
  const live = !debug && !optedOut && cfg.provider && cfg.provider !== "none" && cfg.id;
  if (!live && !debug) return;

  // ---------- provider: load its script and give one send(name, props) function
  const load = (src, at = {}) => { const s = document.createElement("script"); s.src = src; s.async = true; Object.entries(at).forEach(([k, v]) => s.setAttribute(k, v)); document.head.append(s); };
  let send = (name, props) => console.debug("[analytics]", name, props);
  if (live && cfg.provider === "plausible") {
    load("https://plausible.io/js/script.manual.js", { "data-domain": cfg.id }); // manual: page views are sent below, with the path only
    window.plausible = window.plausible || function () { (window.plausible.q = window.plausible.q || []).push(arguments); };
    send = (name, props) => window.plausible(name, name === "pageview" ? undefined : { props });
  } else if (live && cfg.provider === "umami") {
    load("https://cloud.umami.is/script.js", { "data-website-id": cfg.id, "data-auto-track": "false", "data-exclude-search": "true", "data-exclude-hash": "true" });
    const queue = [];
    send = (name, props) => { const go = () => name === "pageview" ? window.umami.track() : window.umami.track(name, props); window.umami ? go() : queue.push(go); };
    const wait = setInterval(() => { if (window.umami) { clearInterval(wait); queue.splice(0).forEach(f => f()); } }, 300);
  } else if (live && cfg.provider === "ga4") {
    load("https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(cfg.id));
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", cfg.id, { send_page_view: false, page_location: location.origin + location.pathname });
    send = (name, props) => window.gtag("event", name === "pageview" ? "page_view" : name.toLowerCase().replace(/\W+/g, "_"), name === "pageview" ? { page_location: location.origin + location.pathname } : props);
  } else if (live && cfg.provider === "gtm") {
    // Google Tag Manager: the standard container loader. Page views come from the Google tag set up inside the container;
    // the Atlas pushes its own events (plot_viewed, choice, ...) into the data layer for GA4 event tags to pick up.
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
    load("https://www.googletagmanager.com/gtm.js?id=" + encodeURIComponent(cfg.id));
    const KEYS = ["page", "plot", "seconds", "time", "action", "control", "value", "topic", "y", "x", "chart", "to", "text"];
    send = (name, props) => { if (name !== "pageview") window.dataLayer.push({ ...Object.fromEntries(KEYS.map(k => [k, undefined])), ...props, event: name.toLowerCase().replace(/\W+/g, "_") }); }; // undefined clears values left by the previous event
  } else if (live && cfg.provider === "posthog") {
    const host = cfg.host || "https://eu.i.posthog.com";
    load(host.replace(".i.posthog.com", "-assets.i.posthog.com") + "/static/array.js");
    const queue = [];
    const boot = setInterval(() => {
      if (!window.posthog || !window.posthog.init) return;
      clearInterval(boot);
      window.posthog.init(cfg.id, { api_host: host, persistence: "memory", autocapture: false, capture_pageview: false, capture_pageleave: false, disable_session_recording: true });
      queue.splice(0).forEach(f => f());
    }, 300);
    send = (name, props) => { const go = () => window.posthog.capture(name === "pageview" ? "$pageview" : name, props); window.posthog && window.posthog.__loaded ? go() : queue.push(go); };
  }

  const page = (location.pathname.split("/").pop() || "index.html").replace(".html", "") || "index";
  const PAGE = { index: "Home", climate: "Climate", vulnerability: "Vulnerability", economy: "Economy", explore: "Explore" }[page] || page;
  send("pageview");

  // ---------- a stable, readable name for each plot. Titles change with the chosen place, so they are not used.
  const KIND = { map: "map", line: "yearly chart", col: "yearly chart", hbar: "bar chart", scatter: "scatter plot" };
  function nameOf(fig) {
    if (fig.closest("#chart")) { // Explore: the measures on each axis
      const h = new URLSearchParams(location.hash.slice(1)), t = h.get("t") || "economy";
      return `Explore · ${t} · ${h.get("y") || "?"} by ${h.get("x") || "?"}`;
    }
    // the section's short name from the side menu; the heading itself can change with the numbers (Economy)
    const sec = fig.closest("section"), link = sec && sec.id && document.querySelector(`#toc a[href="#${sec.id}"]`);
    const title = link ? link.textContent.trim() : sec && sec.querySelector("h2") ? sec.querySelector("h2").textContent.trim() : "Page";
    const kind = (fig.dataset.kind || "").split("+").map(k => KIND[k] || k).filter((v, i, a) => a.indexOf(v) === i).join(" and ") || "table";
    const same = sec ? [...sec.querySelectorAll("figure.fig")].filter(f => f.dataset.kind === fig.dataset.kind) : [fig], n = same.indexOf(fig);
    return `${PAGE} · ${title} · ${kind}${same.length > 1 ? " " + (n + 1) : ""}`;
  }

  // ---------- time each plot is on screen (at least half of it, or half the screen for tall plots) while the tab is visible
  const MIN = 2000, on = new Map(), total = new Map(); // element -> start time; name -> ms not yet sent
  const bucket = s => s < 5 ? "2–5 s" : s < 15 ? "5–15 s" : s < 60 ? "15–60 s" : s < 180 ? "1–3 min" : "over 3 min";
  function stop(fig, now = performance.now()) {
    if (!on.has(fig)) return;
    const name = fig._an || (fig._an = nameOf(fig));
    total.set(name, (total.get(name) || 0) + now - on.get(fig));
    on.delete(fig);
  }
  function flush() {
    total.forEach((ms, plot) => { if (ms >= MIN) { const seconds = Math.round(ms / 1000); send("Plot viewed", { page: PAGE, plot, seconds, time: bucket(seconds) }); } });
    total.clear();
  }
  const io = new IntersectionObserver(es => {
    const now = performance.now();
    es.forEach(e => {
      const fig = e.target, seen = e.intersectionRatio >= .5 || e.intersectionRect.height >= innerHeight * .5;
      if (seen && document.visibilityState === "visible") { if (!on.has(fig)) on.set(fig, now); }
      else { stop(fig, now); flush(); }
    });
  }, { threshold: [0, .25, .5, .75, 1] });
  const watch = root => root.querySelectorAll && (root.matches && root.matches("figure.fig") ? [root] : root.querySelectorAll("figure.fig")).forEach(f => { if (!f._watched) { f._watched = 1; f._an = nameOf(f); io.observe(f); } }); // named while it is still on the page
  // plots are redrawn when the place or scenario changes: follow new ones, and close the timer of removed ones
  new MutationObserver(ms => ms.forEach(m => {
    m.addedNodes.forEach(watch);
    m.removedNodes.forEach(n => { if (n.querySelectorAll) [...(n.matches && n.matches("figure.fig") ? [n] : []), ...n.querySelectorAll("figure.fig")].forEach(f => { stop(f); io.unobserve(f); }); });
  })).observe(document.querySelector("main") || document.body, { childList: true, subtree: true });
  watch(document);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") { const now = performance.now(); [...on.keys()].forEach(f => stop(f, now)); flush(); }
    else document.querySelectorAll("figure.fig").forEach(f => { io.unobserve(f); io.observe(f); }); // restart timers for what is on screen
  });
  addEventListener("pagehide", () => { const now = performance.now(); [...on.keys()].forEach(f => stop(f, now)); flush(); });

  // ---------- what people do with plots: first hover on each plot per page view, and the Table, CSV and Image buttons
  const hovered = new Set();
  document.addEventListener("pointerover", e => {
    const fig = e.target.closest && e.target.closest("figure.fig");
    if (!fig || !e.target.closest("svg.chart")) return;
    const plot = fig._an || nameOf(fig);
    if (!hovered.has(plot)) { hovered.add(plot); send("Plot hovered", { page: PAGE, plot }); }
  });
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest(".acts button");
    if (b) return send("Plot action", { page: PAGE, plot: nameOf(b.closest("figure.fig")), action: b.textContent.trim() });
    const a = e.target.closest && e.target.closest("a[href]");
    if (a && page === "index") send("Home link", { to: a.getAttribute("href"), text: a.textContent.trim().slice(0, 60) });
  });

  // ---------- choices: place, measure, scenario, topic buttons. Values are the options people pick, never typed text.
  const labelOf = el => { const l = el.id && document.querySelector(`label[for="${el.id}"]`); return (l ? l.textContent : el.getAttribute("aria-label") || el.id || el.name || "control").trim(); };
  document.addEventListener("change", e => {
    const el = e.target;
    if (el.matches("select")) send("Choice", { page: PAGE, control: labelOf(el), value: (el.selectedOptions[0] || {}).text || el.value });
    else if (el.matches("input[type=checkbox], input[type=range]")) send("Choice", { page: PAGE, control: labelOf(el.closest("[role=group]") || el), value: el.type === "checkbox" ? (el.checked ? "on: " : "off: ") + el.parentNode.textContent.trim() : el.value });
  });
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest(".seg button, .ask button");
    if (b) send("Choice", { page: PAGE, control: b.closest(".ask") ? "Question" : (b.closest("[role=group]") || {}).getAttribute?.("aria-label") || "Switch", value: b.textContent.trim() });
  });

  // ---------- Explore: the chart someone settles on (counted once it has stayed for 3 seconds)
  if (page === "explore") {
    let t, last;
    const built = () => { clearTimeout(t); t = setTimeout(() => { const h = new URLSearchParams(location.hash.slice(1)), key = location.hash; if (key === last) return; last = key; send("Explore chart", { topic: h.get("t") || "economy", y: h.get("y") || "", x: h.get("x") || "", chart: nameOf(document.querySelector("#chart figure.fig") || document.body) }); }, 3000); };
    new MutationObserver(built).observe(document.getElementById("chart"), { childList: true });
    built();
  }
})();
