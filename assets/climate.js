/* Climate report page: observed hazards since 1981 and the projections, for any place in the state. */
(function () {
  const L = window.CLI, { D, OBS, FLOOD, PROJ } = L, { figure, h, K, signed } = CH, $ = i => document.getElementById(i);
  const body = $("body"), v = (k, x) => K[k].val(x);
  let place = 0;
  const nm = () => D.places[place].n;
  const opts = { sel: () => L.outline(place), pick: i => go(D.mandals[i][1] + 4) };

  const OSEC = [
    { id: "heat", name: "Heat stress", keys: ["wbgt", "wbgt28", "wbgt32", "utci", "utcis", "utci38", "utci46"] },
    { id: "rain", name: "Monsoon rain", keys: ["rain", "rainy", "r3", "dry"] },
    { id: "drought", name: "Drought", keys: ["dr", "drs"] }
  ];
  const at = {};
  OSEC.forEach(s => at[s.id] = s.keys[0]);
  const PSEC = Object.keys(PROJ).map(k => ({ id: "p-" + k, name: PROJ[k].name, k }));
  const zones = () => [0, 1, 2, 3, ...(place > 3 ? [place] : [])];
  const local = []; // parts that change with the chosen place

  function slot(parent, make) {
    const b = h("div"), f = () => b.replaceChildren(make());
    parent.append(b);
    f();
    local.push(f);
    return f;
  }
  function section(id, title) {
    const s = h("section", "sec");
    s.id = id;
    s.append(h("h2", null, title));
    body.append(s);
    return s;
  }
  const say = t => h("p", "sub", t);

  // ---------- observed
  function obsText(k) {
    const M = OBS[k], q = D.obs[k].p, a = q.a[place], b = q.b[place];
    const how = M.sk ? "on average across the area" : M.avg ? "average of the 20 years" : "median of the 20 years";
    return `${nm()}: ${v(M.kind, a)} in 1981–2000 and ${v(M.kind, b)} in 2001–2020 (${how}).`;
  }
  body.append(h("h2", "part", "What has been observed"));
  OSEC.forEach(S => {
    const s = section(S.id, S.name), f = h("div", "f pick"), lab = h("label", null, "Measure"), sl = h("select");
    sl.id = "m-" + S.id;
    lab.htmlFor = sl.id;
    S.keys.forEach(k => { const o = h("option", null, OBS[k].name); o.value = k; sl.append(o); });
    f.append(lab, sl);
    s.append(f);
    const text = slot(s, () => say(obsText(at[S.id]))), maps = h("div");
    s.append(maps);
    const drawMaps = () => {
      const k = at[S.id], M = OBS[k], how = M.avg ? " Average of each 20-year period." : M.sk ? " Count in each 20-year period." : " Median of each 20-year period.";
      maps.replaceChildren(figure({ title: `${M.name} by mandal`, sub: M.def + how + " The first two maps share one colour scale.", source: L.srcOf(k), cols: 3, plots: L.obsMaps(k, opts) }));
    };
    drawMaps();
    const chart = slot(s, () => {
      const k = at[S.id], f = L.obsFigure(k, [place]);
      return figure(f);
    });
    sl.onchange = () => { at[S.id] = sl.value; text(); drawMaps(); chart(); };
  });

  const fs = section("flood", "Floods"), fl = D.flood;
  slot(fs, () => say(`${nm()}: ${v("km2", fl.p.km2[place])} of land, ${v("per", fl.p.pct[place])} of the area, was flooded at least once between 2000 and 2018, as seen by satellite.`));
  fs.append(figure({
    title: "Floods by mandal, 2000 to 2018", sub: Object.values(FLOOD).map(f => f.def).join(" ") + " Grey means no recorded flood.", source: L.SRC.flood, cols: 3,
    plots: Object.entries(FLOOD).map(([k, f]) => L.map({ ...opts, cap: f.name, kind: f.kind, values: fl.m[k], scale: k === "pct" ? L.floodScale : L.floodCount }))
  }));
  slot(fs, () => figure(L.floodFigure([place])));

  // ---------- projected
  body.append(h("h2", "part", "What is projected"), say("Change from 1985–2014 under two warming scenarios. SSP2-4.5 is the middle of the road and SSP5-8.5 the worst case. Both run to 2047."));
  PSEC.forEach(S => {
    const k = S.k, M = PROJ[k], q = D.proj[k], s = section(S.id, M.name);
    slot(s, () => {
      const t = q.p, f = x => v(M.kind, x[place]), up = q.spread;
      return say(`${nm()}, SSP2-4.5: ${f(t.base)} in 1985–2014, ${f(t.near)} in 2027–2047. Under SSP5-8.5: ${f(t.near5)} in 2027–2047. ` +
        `An increase by 2027–2047 shows in ${up.near.up[place]} of 15 models under SSP2-4.5 and ${up.near5.up[place]} of 15 under SSP5-8.5.`);
    });
    s.append(figure({ title: `${M.name}: change from 1985–2014, by mandal`, sub: M.def + " Both maps share one colour scale.", source: L.SRC.proj, cols: 2, plots: L.projMaps(k, opts) }));
    slot(s, () => figure(L.projFigure(k, [place])));
    slot(s, () => {
      const up = q.spread, r = p => `${signed(M.kind, up[p].lo[place])} to ${signed(M.kind, up[p].hi[place])}`, p = L.projBars(k, zones());
      return figure({
        title: `${M.name} by zone` + (place > 3 ? ` and in ${nm()}` : ""),
        sub: `Median grid point, average of the years. Range of the change across the 15 models in ${nm()} (average grid point, 10th to 90th percentile): ${r("near")} under SSP2-4.5 and ${r("near5")} under SSP5-8.5, by 2027–2047.`,
        legend: p.series, source: L.SRC.proj, plots: [p]
      });
    });
  });

  // ---------- headline numbers
  function stats() {
    const box = (label, big, note) => { const e = h("div", "stat"); e.append(h("div", "l", label), h("div", "v", big), h("div", "d", note)); return e; };
    const P = k => { const t = D.proj[k].p, kd = PROJ[k].kind; return [v(kd, t.near[place]), `a year by 2027–2047 (SSP2-4.5), from ${v(kd, t.base[place])} in 1985–2014. SSP5-8.5: ${v(kd, t.near5[place])}.`]; };
    const o = D.obs.wbgt32.p;
    $("stats").replaceChildren(box("Hot days, above 40°C", ...P("hot")), box("Warm nights, above 30°C", ...P("warm")), box("Monsoon rainfall", ...P("rain")),
      box("Summer days with dangerous heat for outdoor work (WBGT above 32°C)", v("days", o.b[place]), `observed in 2001–2020 (median year), from ${v("days", o.a[place])} in 1981–2000.`));
  }

  // ---------- place picker and contents
  const sel = $("place"), secs = [...document.querySelectorAll(".sec")];
  sel.append(...L.placeGroups());
  function go(p, quiet) {
    const spot = quiet ? null : [...secs].reverse().find(s => s.getBoundingClientRect().top < 220), y = spot && spot.getBoundingClientRect().top;
    place = p;
    sel.value = p;
    body.style.minHeight = body.offsetHeight + "px";
    stats();
    local.forEach(f => f());
    CH.redrawMaps();
    const settle = () => { if (spot) scrollBy({ top: spot.getBoundingClientRect().top - y, behavior: "instant" }); };
    settle();
    requestAnimationFrame(() => requestAnimationFrame(() => { body.style.minHeight = ""; settle(); }));
    if (!quiet) history.replaceState(null, "", location.pathname + (p ? "?place=" + encodeURIComponent(nm()) : "") + location.hash);
  }
  sel.onchange = () => go(+sel.value);
  const toc = $("toc"), add = (id, t) => { const a = h("a", null, t); a.href = "#" + id; toc.append(a); };
  toc.append(h("b", null, "Observed"));
  OSEC.forEach(s => add(s.id, s.name));
  add("flood", "Floods");
  toc.append(h("b", null, "Projected"));
  PSEC.forEach(s => add(s.id, s.name));
  toc.append(h("b", null, "About"));
  add("method", "Method and limits");
  add("sources", "Sources");
  function spy() {
    let on = "heat";
    secs.forEach(s => { if (s.getBoundingClientRect().top < 220) on = s.id; });
    toc.querySelectorAll("a").forEach(a => a.classList.toggle("on", a.hash === "#" + on));
  }
  addEventListener("scroll", spy, { passive: true });
  const want = new URLSearchParams(location.search).get("place");
  go(Math.max(0, D.places.findIndex(p => p.n === want)), true);
  spy();
  if (location.hash) setTimeout(() => { const t = $(location.hash.slice(1)); if (t) t.scrollIntoView({ behavior: "instant" }); }, 200);
})();
