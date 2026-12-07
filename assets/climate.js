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
    const from = /^(wbgt|utci)/.test(k) ? "ERA5-Land, 0.1° grid" : /^dr/.test(k) && k !== "dry" ? "Drought Atlas of India (Chuphal et al., 2024), 0.05° grid" : "CHIRPS v3, 0.05° grid";
    return `${nm()}: ${v(M.kind, a)} in 1981–2000 and ${v(M.kind, b)} in 2001–2020 (${how}). Observed, ${from}.`;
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
  body.append(h("h2", "part", "What is projected"), (p => (p.append("Change from 1985–2014 under two warming scenarios. ", CH.ssp("ssp245", "SSP2-4.5"), " is the middle of the road and ", CH.ssp("ssp585", "SSP5-8.5"), " the worst case. Both run to 2047."), p))(say("")));
  PSEC.forEach(S => {
    const k = S.k, M = PROJ[k], q = D.proj[k], s = section(S.id, M.name);
    slot(s, () => {
      const t = q.p, f = x => v(M.kind, x[place]), up = q.spread;
      return say(`${nm()}, SSP2-4.5: ${f(t.base)} in 1985–2014, ${f(t.near)} in 2027–2047. Under SSP5-8.5: ${f(t.near5)} in 2027–2047. ` +
        `An increase by 2027–2047 shows in ${up.near.up[place]} of 15 models under SSP2-4.5 and ${up.near5.up[place]} of 15 under SSP5-8.5.` + (M.avg ? " " + rare(k) : ""));
    });
    s.append(figure({ title: `${M.name}: change from 1985–2014, by mandal`, sub: M.def + " Both maps share one colour scale.", source: L.SRC.proj, cols: 2, plots: L.projMaps(k, opts) }));
    slot(s, () => figure(L.projFigure(k, [place])));
    slot(s, () => {
      const up = q.spread, r = p => `${signed(M.kind, up[p].lo[place])} to ${signed(M.kind, up[p].hi[place])}`, p = L.projBars(k, zones());
      return figure({
        title: `${M.name} by zone` + (place > 3 ? ` and in ${nm()}` : ""),
        sub: `${M.avg ? "Average of the grid points" : "Median grid point"}, average of the years. n is the number of 0.25° grid cells in each place. Range of the change across the 15 models in ${nm()} (average grid point, 10th to 90th percentile): ${r("near")} under SSP2-4.5 and ${r("near5")} under SSP5-8.5, by 2027–2047.`,
        legend: p.series, source: L.SRC.proj, note: L.CURE_NOTE, plots: [p]
      });
    });
    if (k === "rain" || k === "r3") slot(s, () => { // the scenarios cross over in the near term: say why before readers ask
      const up = q.spread, r = p => `${signed(M.kind, up[p].q1[place]).replace(/ .*/, "")} to ${signed(M.kind, up[p].q3[place])}`;
      return say(`Why SSP2-4.5 can show more than SSP5-8.5: the two emission pathways barely separate before mid-century. The small near-term differences between them sit well inside the spread of the 15 models. In ${nm()}, the middle half of the models put the change by 2027–2047 at ${r("near")} under SSP2-4.5 and ${r("near5")} under SSP5-8.5. The differences reflect natural decade-to-decade variability and differences in aerosols, not lower risk under SSP5-8.5.`);
    });
  });
  // very hot days and extreme 3-day rain: why they are averages, and where they are highest
  function rare(k) {
    const M = PROJ[k], q = D.proj[k].p, top = D.places.map((_, i) => i).slice(4).sort((a, b) => q.near5[b] - q.near5[a]).slice(0, 4), m = D.proj[k].m;
    const d = top.flatMap(i => [q.near[i], q.near5[i]]), md = [Math.max(...m.near), Math.max(...m.near5)], r = x => K[M.kind].val(x).replace(/ .*/, "");
    const span = a => `${r(Math.min(...a))} to ${r(Math.max(...a))} ${k === "vhot" ? "days" : "times"} a year`;
    const names = top.map(i => D.places[i].n), list = names.slice(0, -1).join(", ") + " and " + names[names.length - 1];
    return `Shown as the average over the whole place: in most years most grid points have ${k === "vhot" ? "no day above 45°C" : "no such event"}, so the median grid point would be zero.` + (place > 3 ? "" :
      ` The highest districts, ${list}, reach about ${span(d)} by 2027–2047 across the two scenarios, and the highest mandals about ${span(md)}.`);
  }

  // ---------- headline numbers
  function stats() {
    const box = (label, big, note) => { const e = h("div", "stat"); e.append(h("div", "l", label), h("div", "v", big), h("div", "d", note)); return e; };
    const P = k => { const t = D.proj[k].p, kd = PROJ[k].kind; return [v(kd, t.near[place]), `a year by 2027–2047 (SSP2-4.5), from ${v(kd, t.base[place])} in 1985–2014. SSP5-8.5: ${v(kd, t.near5[place])}.`]; };
    const o = D.obs.wbgt32.p;
    // rainfall: lead with the change against the models' own 1985–2014 baseline, so the card is not read against observed CHIRPS rain
    const R = D.proj.rain.p, b = R.base[place], chg = x => `${signed("mm", x - b)} (${x >= b ? "+" : "−"}${Math.abs(100 * (x - b) / b).toFixed(1)}%)`;
    const rainBox = box("Monsoon rainfall, projected change", chg(R.near[place]),
      `June to September total, 2027–2047 against 1985–2014 (SSP2-4.5). SSP5-8.5: ${chg(R.near5[place])}. Model levels: ${v("mm", b)} in 1985–2014 to ${v("mm", R.near[place])} (SSP2-4.5) and ${v("mm", R.near5[place])} (SSP5-8.5), 0.25° grid.`);
    rainBox.append(h("div", "d note", "Projected change is measured against the 1985–2014 CMIP6 baseline (0.25°), not directly against observed CHIRPS v3 rainfall (0.05°)."));
    $("stats").replaceChildren(box("Pre-monsoon hot days, above 40°C", ...P("hot")), box("Warm nights, above 30°C", ...P("warm")), rainBox,
      box("Summer days with dangerous heat for outdoor work (daily peak WBGT in the sun above 32°C)", v("days", o.b[place]), `observed in 2001–2020 (median year), from ${v("days", o.a[place])} in 1981–2000.`));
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
