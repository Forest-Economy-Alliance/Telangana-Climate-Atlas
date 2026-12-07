/* Home page, Economy topic: choose Y and X, get the chart. explore-climate.js switches between topics. */
(function () {
  const DATA = { current: window.ECONOMY, constant: window.ECONOMY_CONSTANT }, { figure, h, C } = CH, $ = i => document.getElementById(i);
  let D = DATA.current; // set by the Prices choice; years and sectors are the same in both
  const PB = () => st.p === "constant" ? "constant 2011-12 prices (real)" : "current prices (nominal)";
  const G = ["Primary", "Secondary", "Tertiary"], N = { ssp245: "SSP2-4.5", ssp585: "SSP5-8.5" }, NONE = { name: "No climate effect", color: C.none };
  const Y = D.years, off = Y.length - D.sectorYears.length, first = Y.indexOf("2027-28");

  const MEAS = {
    gap: { name: "GSVA gap (%)", kind: "pct", t: "GSVA gap versus no further warming", def: "How much lower GSVA is than it would be with no further warming after 2027." },
    lost: { name: "GSVA lost in the year (₹)", kind: "cr", t: "GSVA lost each year", def: "No-climate GSVA minus climate GSVA in that year, at {PB}." },
    cum: { name: "GSVA lost since 2027-28 (₹)", kind: "cr", t: "GSVA lost since 2027-28", def: "Running total of yearly GSVA lost, at {PB}." },
    share: { name: "Share of the state’s loss (%)", kind: "pct", t: "Share of the state’s GSVA loss", def: "Part of all GSVA lost in the year that falls on each sector or group." },
    gsva: { name: "GSVA level (₹)", kind: "cr", t: "GSVA with and without the climate effect", def: "At {PB}. Levels are illustrative and not a growth forecast." },
    tproj: { name: "Temperature, projected (°C)", kind: "temp", t: "Projected annual mean temperature", def: "Telangana, median of 15 NEX-GDDP-CMIP6 models, 2027 to 2047.", year: 1 },
    tobs: { name: "Temperature, observed (°C)", kind: "temp", t: "Observed annual mean temperature", def: "Telangana, ERA5 reanalysis, 1990 to 2024. This is a different dataset from the projections, so the two should not be joined.", year: 1 }
  };
  const XS = { year: "Year", sector: "Sector (all 20)", group: "Sector group", size: "Sector size in 2024-25", growth: "Sector’s past growth rate" };
  const ASK = [
    ["How big is the loss by 2047?", { y: "gap", x: "year", e: "T" }],
    ["Which sectors are hit hardest?", { y: "gap", x: "sector" }],
    ["Where is the most money lost?", { y: "lost", x: "sector" }],
    ["How do farming, industry and services compare?", { y: "gap", x: "year", e: "G" }],
    ["Are bigger sectors hit harder?", { y: "gap", x: "size" }],
    ["How fast does it warm?", { y: "tproj", x: "year" }]
  ];
  const st = { y: "gap", x: "year", e: "T", s: ["ssp245", "ssp585"], yr: "2046-47", sec: [0, 1, 8], p: "current" };
  const slot = {}; // a sector keeps its colour for as long as it stays selected
  function claim(i) {
    if (slot[i] != null) return;
    const used = st.sec.filter(j => j !== i).map(j => slot[j]);
    slot[i] = [0, 1, 2, 3, 4].find(c => !used.includes(c));
  }

  // ---------- values. e: "T" (state), a group name, or a sector index. sc: scenario or "none". i: index in Y
  function gsva(sc, e, i) {
    const none = sc === "none", b = D[sc];
    if (e === "T") return none ? b.total[i] : b.total.gsva[i];
    if (typeof e === "string") return none ? b.groups[e][i] : b.groups[e].gsva[i];
    return i < off ? null : none ? b.sectors[e][i - off] : b.sectors[e].gsva[i - off];
  }
  const lost = (sc, e, i) => gsva("none", e, i) - gsva(sc, e, i);
  function val(m, sc, e, i) {
    if (m === "gsva") return gsva(sc, e, i);
    if (m === "lost") return lost(sc, e, i);
    if (m === "share") return lost(sc, e, i) / lost(sc, "T", i);
    if (m === "gap") return gsva(sc, e, i) / gsva("none", e, i) - 1;
    let t = 0;
    for (let j = first; j <= i; j++) t += lost(sc, e, j);
    return t;
  }
  const nameOf = e => e === "T" ? "State total" : typeof e === "string" ? e : D.sectors[e].name;

  function build() {
    const M = { ...MEAS[st.y], def: MEAS[st.y].def.replace("{PB}", PB()) }, S = ["ssp245", "ssp585"].filter(s => st.s.includes(s)), leg = S.map(s => ({ name: N[s], color: C[s] }));
    const scen = S.map(s => N[s]).join(" and "), tag = S.length === 1 ? ", " + scen : "";
    if (st.y === "tobs") return {
      title: M.t + ", 1990 to 2024", sub: M.def, source: "Source: ERA5 (Hersbach et al. 2020; Copernicus Climate Change Service).",
      plots: [{ type: "line", kind: "temp", zero: false, height: 430, x: D.observed.years.map(String), series: [{ name: "Observed", short: "", color: "#3b4a4f", values: D.observed.values }] }]
    };
    if (st.y === "tproj") {
      const t = CH.tempPlot(D.ssp245.temp.years, S.map(s => ({ name: N[s], color: C[s], values: D[s].temp.values })), { height: 430 });
      return { title: M.t + tag, sub: M.def + " Straight lines: ordinary least squares fit to the yearly values.", legend: t.legend, source: "Source: NASA NEX-GDDP-CMIP6 (Thrasher et al. 2022), median of 15 models.", plots: [t.plot] };
    }
    const lvl = st.y === "gsva", all = lvl ? ["none", ...S] : S, nm = { none: NONE.name, ...N }, yi = Y.indexOf(st.yr), sleg = lvl ? [NONE, ...leg] : leg;

    if (st.x === "year") {
      const ents = st.e === "T" ? ["T"] : st.e === "G" ? G : [...st.sec].sort((a, b) => a - b);
      const band = ents.length === 1 && ents[0] === "T" && (st.y === "gap" || st.y === "lost"); // bars with whiskers start at the first year of warming
      const a = lvl ? (st.e === "S" ? off : 0) : st.y === "gap" && !band ? first - 1 : first, x = Y.slice(a), vals = (s, e) => x.map((_, i) => val(st.y, s, e, i + a));
      const what = st.e === "T" ? "state total" : st.e === "G" ? "by sector group" : ents.length === 1 ? nameOf(ents[0]) : "chosen sectors", title = `${M.t}, ${what}${tag}`;
      if (ents.length === 1) {
        const e = ents[0];
        return {
          title, sub: M.def + (band ? " Bars: central warming slope. Whiskers: low and high slope (90% interval)." : ""), legend: sleg,
          plots: [{
            type: band ? "col" : "line", kind: M.kind, height: 430, x,
            series: all.map(s => ({ name: nm[s], color: C[s], values: vals(s, e), ...(band ? { bold: 1, lo: D[s].total[st.y + "Low"].slice(a), hi: D[s].total[st.y + "High"].slice(a) } : {}) }))
          }]
        };
      }
      const col = e => typeof e === "string" ? C[e] : C.slots[slot[e]], v = all.flatMap(s => ents.flatMap(e => vals(s, e)));
      return {
        title, sub: M.def + (all.length > 1 ? " All panels use the same scale." : ""), legend: ents.map(e => ({ name: nameOf(e), color: col(e) })), cols: all.length,
        plots: all.map(s => ({
          type: "line", kind: M.kind, cap: nm[s], height: 400, x, domain: [Math.min(0, ...v), Math.max(0, ...v)],
          series: ents.map(e => ({ name: nameOf(e), short: all.length > 2 || (st.e === "S" && all.length > 1) ? "" : nameOf(e), color: col(e), values: vals(s, e) }))
        }))
      };
    }
    if (st.x === "sector" || st.x === "group") {
      const k = S[S.length - 1], size = e => Math.abs(val(st.y, k, e, yi)), o = (st.x === "group" ? [...G] : D.sectors.map((_, i) => i)).sort((a, b) => size(b) - size(a));
      return {
        title: `${M.t} by ${st.x === "group" ? "sector group" : "sector"}, ${st.yr}${tag}`, sub: M.def + " Sorted from largest to smallest.", legend: sleg,
        plots: [{
          type: "hbar", kind: M.kind, cats: o.map(e => ({ name: nameOf(e), note: typeof e === "number" ? D.sectors[e].group : null })),
          series: all.map(s => ({ name: nm[s], color: C[s], values: o.map(e => val(st.y, s, e, yi)) }))
        }]
      };
    }
    const size = st.x === "size", v = S.flatMap(s => D.sectors.map((_, i) => val(st.y, s, i, yi)));
    return {
      title: `${lvl ? "GSVA with the climate effect" : M.t} against ${size ? "sector size" : "past growth"}, ${st.yr}${tag}`,
      sub: M.def + " One dot per sector. Hover over or tap a dot to see its name." + (S.length > 1 ? " Both panels use the same vertical scale." : ""),
      legend: G.map(g => ({ name: g, color: C[g] })),
      plots: S.map(s => ({
        type: "scatter", kind: M.kind, cap: N[s], domain: [Math.min(0, ...v), Math.max(0, ...v)], xKind: size ? "cr" : "pct", logX: size, yTitle: M.t,
        xTitle: size ? "GSVA in 2024-25, ₹ crore (log scale)" : `Growth a year, 2014-15 to 2024-25 (${st.p === "constant" ? "real" : "nominal"})`, xTip: size ? "GSVA in 2024-25" : "past growth a year",
        points: D.sectors.map((q, i) => ({ name: q.name, color: C[q.group], x: size ? q.actual : q.cagr, y: val(st.y, s, i, yi) }))
      }))
    };
  }

  // ---------- controls
  const opt = (v, t, dis) => { const o = h("option", null, t); o.value = v; o.disabled = !!dis; return o; };
  function sync() {
    const M = MEAS[st.y];
    if (M.year) st.x = "year";
    if (st.y === "share" && st.e === "T") st.e = "G";
    if (!st.s.length) st.s = ["ssp245"];
    if (!st.sec.length) st.sec = [0];
    if (Y.indexOf(st.yr) < first) st.yr = "2027-28";
    st.sec.forEach(claim);
    if (!DATA[st.p]) st.p = "current";
    D = DATA[st.p];

    $("y").value = st.y;
    [...$("x").options].forEach(o => o.disabled = !!M.year && o.value !== "year");
    $("x").value = st.x;
    const ent = st.x === "year" && !M.year;
    $("f-e").hidden = !ent;
    $("e").options[0].disabled = st.y === "share";
    $("e").value = st.e;
    $("f-yr").hidden = st.x === "year";
    $("yr").value = Y.indexOf(st.yr);
    $("yr").setAttribute("aria-valuetext", st.yr);
    $("yrv").textContent = st.yr;
    $("f-s").hidden = st.y === "tobs";
    $("f-p").hidden = !!M.year; // temperature does not depend on prices
    $("pb").value = st.p;
    document.querySelectorAll("#s input").forEach(c => c.checked = st.s.includes(c.value));
    $("f-sec").hidden = !(ent && st.e === "S");
    document.querySelectorAll("#sec input").forEach(c => { c.checked = st.sec.includes(+c.value); c.disabled = !c.checked && st.sec.length >= 5; });
    $("chart").replaceChildren(figure({ source: CH.SOURCE.replace("GSVA at current prices (nominal).", `GSVA at ${PB()}.`), h: "h2", ...build() }));
    history.replaceState(null, "", "#" + new URLSearchParams({ t: "economy", y: st.y, x: st.x, e: st.e, s: st.s.join("."), yr: st.yr, sec: st.sec.join("."), ...(st.p === "constant" ? { p: "constant" } : {}) }));
  }
  function read() { // the address keeps the current choice, so a chart can be shared as a link
    const q = new URLSearchParams(location.hash.slice(1));
    if (Object.hasOwn(MEAS, q.get("y"))) st.y = q.get("y");
    if (Object.hasOwn(XS, q.get("x"))) st.x = q.get("x");
    if (["T", "G", "S"].includes(q.get("e"))) st.e = q.get("e");
    if (q.get("s")) st.s = q.get("s").split(".").filter(s => Object.hasOwn(N, s));
    if (Y.includes(q.get("yr"))) st.yr = q.get("yr");
    st.p = q.get("p") === "constant" ? "constant" : "current";
    if (q.get("sec")) st.sec = [...new Set(q.get("sec").split(".").map(Number))].filter(i => D.sectors[i]).slice(0, 5);
  }
  $("y").append(...Object.entries(MEAS).map(([k, m]) => opt(k, m.name)));
  $("x").append(...Object.entries(XS).map(([k, t]) => opt(k, t)));
  D.sectors.forEach((s, i) => {
    const l = h("label"), c = h("input");
    c.type = "checkbox"; c.value = i;
    l.append(c, s.name);
    $("sec").append(l);
    c.onchange = () => {
      if (c.checked) st.sec.push(i);
      else if (st.sec.length > 1) { st.sec = st.sec.filter(j => j !== i); delete slot[i]; }
      sync();
    };
  });
  $("yr").min = first;
  $("yr").max = Y.length - 1;
  $("pb").onchange = e => { st.p = e.target.value; sync(); };
  ["y", "x", "e"].forEach(k => $(k).onchange = e => { st[k] = e.target.value; sync(); });
  $("yr").oninput = e => { st.yr = Y[e.target.value]; sync(); };
  document.querySelectorAll("#s input").forEach(c => c.onchange = () => {
    const n = c.checked ? [...st.s, c.value] : st.s.filter(s => s !== c.value);
    if (n.length) st.s = n; // at least one scenario stays on
    sync();
  });
  window.TOPICS = { economy: { ask: ASK, show(v) { if (v) Object.assign(st, { s: ["ssp245", "ssp585"], yr: "2046-47" }, v); else read(); sync(); } } };
})();
