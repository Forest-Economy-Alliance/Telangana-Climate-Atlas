/* Climate measures, shared by the report page and the home explorer. */
(function () {
  const D = window.CLIMATE, { C, K, scale, signed } = CH;
  const HOT = ["#fdebdd", "#f59a5f", "#c94d17", "#6e1f06"], WET = ["#e1eaff", "#7ea0ff", "#245bff", "#0f1a63"], DRY = ["#f8edd4", "#dfae4c", "#a96d00", "#4f3200"];
  const heat = { ramp: HOT, div: [WET, HOT] }, rain = { ramp: WET, div: [DRY, WET] }, dry = { ramp: DRY, div: [WET, DRY] };

  // ---------- observed. kind: unit of a period value; sk: unit of the yearly value, when it differs
  const OBS = {
    wbgt: { name: "Wet-bulb globe temperature (WBGT) in the sun", kind: "temp", ...heat, def: "Average of daily WBGT in the sun over March to May. WBGT combines heat, humidity, sun and wind. The day counts below use each day’s peak, so they can be high even where this average is below 30°C." },
    wbgt28: { name: "Days with WBGT in the sun above 28°C", kind: "days", ...heat, def: "Days from March to May when the daily peak WBGT in the sun passes 28°C. At this level heavy outdoor work needs rest breaks (ISO 7243)." },
    wbgt32: { name: "Days with WBGT in the sun above 32°C", kind: "days", ...heat, def: "Days from March to May when the daily peak WBGT in the sun passes 32°C. At this level heavy outdoor work becomes dangerous (Ioannou et al., 2017)." },
    utci: { name: "Feels-like heat in the sun (UTCI)", kind: "temp", ...heat, def: "Universal Thermal Climate Index, outdoors in the sun, average over March to May." },
    utcis: { name: "Feels-like heat in the shade (UTCI)", kind: "temp", ...heat, def: "Universal Thermal Climate Index without direct sun, average over March to May." },
    utci38: { name: "Days with UTCI above 38°C", kind: "days", ...heat, def: "Days from March to May with very strong heat stress, outdoors in the sun." },
    utci46: { name: "Days with UTCI above 46°C", kind: "days", ...heat, def: "Days from March to May with extreme heat stress, outdoors in the sun." },
    rain: { name: "Monsoon rainfall", kind: "mm", ...rain, def: "Total rain from June to September." },
    rainy: { name: "Rainy days", kind: "days", ...rain, def: "Days with at least 2.5 mm of rain, June to September." },
    dry: { name: "Longest dry spell", kind: "spell", ...dry, def: "Longest run of days with less than 2.5 mm of rain, June to September." },
    r3: { name: "Extreme 3-day rain", kind: "ev", ...rain, avg: 1, def: "Number of distinct 3-day spells a year, June to September, in which total rainfall is more than 100 mm." },
    dr: { name: "Drought years", kind: "yrs", sk: "per", ...dry, def: "Years with a September drought index (4-month SPEI) of −1 or lower.", sdef: "Share of the area in drought each year (September 4-month SPEI of −1 or lower)." },
    drs: { name: "Severe drought years", kind: "yrs", sk: "per", ...dry, def: "Years with a September drought index (4-month SPEI) of −1.5 or lower.", sdef: "Share of the area in severe or extreme drought each year (September 4-month SPEI of −1.5 or lower)." }
  };
  const OP = { a: "1981–2000", b: "2001–2020" };
  const FLOOD = {
    pct: { name: "Land flooded at least once", kind: "per", ramp: WET, def: "Share of each mandal’s land flooded at least once, 2000 to 2018. Permanent water is left out." },
    yrs: { name: "Years with a flood", kind: "ny", ramp: WET, def: "Most years in which any one spot in the mandal was flooded, 2000 to 2018." },
    days: { name: "Length of a flood", kind: "spell", ramp: WET, def: "Median days a flood lasted, 2000 to 2018." }
  };
  // ---------- projected
  const PROJ = {
    hot: { name: "Pre-monsoon hot days", kind: "days", ...heat, def: "Days with a maximum temperature above 40°C, March to May." },
    vhot: { name: "Very hot days", kind: "days", ...heat, avg: 1, def: "Days with a maximum temperature above 45°C, March to May." },
    warm: { name: "Warm nights", kind: "days", ...heat, def: "Days with a minimum temperature above 30°C, March to May." },
    rain: { name: "Monsoon rainfall", kind: "mm", ...rain, def: "Total rain from June to September." },
    rainy: { name: "Rainy days", kind: "days", ...rain, def: "Days with at least 2.5 mm of rain, June to September." },
    r3: { name: "Extreme 3-day rain", kind: "ev", ...rain, avg: 1, def: "Number of distinct 3-day spells a year, June to September, in which total rainfall is more than 100 mm." }
  };
  const PP = {
    base: { name: "1985–2014", color: C.none }, near: { name: "2027–2047, SSP2-4.5", color: "#7b9bff" },
    near5: { name: "2027–2047, SSP5-8.5", color: C.ssp585 }
  };
  const SRC = {
    heat: "Source: ERA5-Land, 0.1° grid, 1981 to 2025; indices computed following HiTiSEA (Yan et al., 2021).", rain: "Source: CHIRPS v3, 0.05° grid, 1981 to 2025.", dr: "Source: Drought Atlas of India (Chuphal, Kushwaha, Aadhar and Mishra, 2024): 4-month SPEI for September, 0.05° grid, 1981 to 2020.",
    flood: "Source: Global Flood Database v1 (Tellman et al., 2021; MODIS satellite, 250 m), 2000 to 2018.",
    proj: "Source: NASA NEX-GDDP-CMIP6, median of 15 models, 0.25° grid (about 27 km), so neighbouring mandals often share a value."
  };
  const srcOf = k => /^(wbgt|utci)/.test(k) ? SRC.heat : /^dr/.test(k) && k !== "dry" ? SRC.dr : SRC.rain;

  const NAMES = D.mandals.map(m => [m[0], D.places[m[1] + 4].n, D.places[m[2] + 1].n]);
  const outline = p => !p ? "" : p < 4 ? D.geo.z[p - 1] : D.geo.d[p - 4];
  const minus = (a, b) => a.map((v, i) => v == null || b[i] == null ? null : +(v - b[i]).toFixed(3));
  const years = (a, n) => Array.from({ length: n }, (_, i) => String(a + i));
  const trend = v => v.map((x, i) => { // 5-year centred average, shorter at the ends
    if (x == null) return null;
    const w = v.slice(Math.max(0, i - 2), i + 3).filter(q => q != null);
    return +(w.reduce((a, b) => a + b, 0) / w.length).toFixed(3);
  });
  const map = o => ({ type: "map", geo: D.geo, names: NAMES, height: 300, ...o });

  // ---------- chart builders
  function obsMaps(k, o) {
    const M = OBS[k], m = D.obs[k].m, ch = minus(m.b, m.a), lv = scale([...m.a, ...m.b], M.ramp), dv = scale(ch, null, M.div);
    const tip = (i, c) => [{ name: OP.a, value: K[M.kind].val(m.a[i]) }, { name: OP.b, value: K[M.kind].val(m.b[i]) }, { name: "change", value: signed(M.kind, ch[i]) }];
    return [map({ ...o, cap: OP.a, kind: M.kind, values: m.a, scale: lv, tip }), map({ ...o, cap: OP.b, kind: M.kind, values: m.b, scale: lv, tip }), map({ ...o, cap: "Change", kind: M.kind, values: ch, scale: dv, signed: 1, tip })];
  }
  const COL = ["#245bff", "#d4572a"];
  function obsYears(k, ps) {
    const M = OBS[k], q = D.obs[k], n = q.s[0].length, x = years(q.y0, n), one = ps.length === 1, kind = M.sk || M.kind;
    const bit = (v, a, b) => x.map((y, i) => q.y0 + i >= a && q.y0 + i <= b ? v : null), ink = "#1d252a", p = ps[0];
    return {
      type: M.sk ? "col" : "line", kind, x, height: 360, zero: !!M.sk || M.kind === "ev", endLabels: false,
      series: ps.map((p, j) => ({ name: one ? "Each year" : D.places[p].n, color: COL[j], values: q.s[p] })),
      lines: one && !M.sk ? [["a", 1981, 2000], ["b", 2001, 2020]].map(([t, a, b]) => ({ name: `${OP[t]} ${M.avg ? "average" : "median"}`, color: ink, dash: "5 3", values: bit(q.p[t][p], a, b) })) : []
    };
  }
  function projMaps(k, o) {
    const M = PROJ[k], m = D.proj[k].m, ch = {};
    ["near", "near5"].forEach(p => ch[p] = minus(m[p], m.base));
    const all = Object.values(ch).flat(), lo = Math.min(...all), hi = Math.max(...all), sc = scale(all, M.ramp, lo < -.05 * hi ? M.div : null);
    return ["near", "near5"].map(p => map({
      ...o, cap: PP[p].name, kind: M.kind, values: ch[p], scale: sc, signed: 1,
      tip: (i, c) => [{ name: "change", color: c, value: signed(M.kind, ch[p][i]) }, { name: PP[p].name, value: K[M.kind].val(m[p][i]) }, { name: "1985–2014", value: K[M.kind].val(m.base[i]) }]
    }));
  }
  function projYears(k, p, S = ["ssp245", "ssp585"]) {
    const M = PROJ[k], s = D.proj[k].s, n = 21, x = years(2027, n), N = { ssp245: "SSP2-4.5", ssp585: "SSP5-8.5" }, pad = v => [...v, ...Array(n - v.length).fill(null)];
    const b = s.base[p], mean = M.avg ? +(b.reduce((a, c) => a + c, 0) / b.length).toFixed(2) : D.proj[k].p.base[p];
    const ref = { name: "1985–2014 average", color: "#525f68", dash: "5 3", values: Array(n).fill(mean) };
    // rare events (very hot days, extreme 3-day rain): a bar for each year and no smoothing, because the counts are too small for a trend
    if (M.avg) return { type: "col", kind: M.kind, x, height: 380, zero: true, endLabels: false, series: S.map(q => ({ name: N[q] + ", each year", color: C[q], values: pad(s[q][p]) })), lines: [ref] };
    return {
      type: "line", kind: M.kind, x, height: 380, zero: M.kind !== "mm", endLabels: false,
      series: S.map(q => ({ name: N[q] + ", 5-year trend", color: C[q], values: trend(pad(s[q][p])) })),
      lines: [...S.map(q => ({ name: N[q] + ", each year", color: C[q], thin: 1, values: pad(s[q][p]) })), ref]
    };
  }
  const projLegend = S => S.map(s => ({ name: (s === "ssp245" ? "SSP2-4.5" : "SSP5-8.5") + ": thick line is the 5-year trend, thin line each year", color: C[s] })).concat({ name: "1985–2014 average (dashed)", color: "#525f68" });
  const barLegend = S => S.map(s => ({ name: s === "ssp245" ? "SSP2-4.5" : "SSP5-8.5", color: C[s] })).concat({ name: "1985–2014 average (dashed)", color: "#525f68" });
  const mean = a => a.reduce((t, x) => t + x, 0) / a.length;
  // projections sit on a 0.25° grid: say how many grid cells each place has, and warn where there are very few (CURE)
  const cellName = p => `${D.places[p].n} (n = ${D.cells[p]}${p === 1 ? " cells, indicative only" : ""})`;
  const CURE_NOTE = "Note: CURE spans only two 0.25° (about 28 km) CMIP6 projection grid cells, around the Hyderabad core, so treat CURE projection figures as indicative only. Coarse CMIP6 grids also do not resolve urban heat-island effects. This applies to the CMIP6 projections; the observed CHIRPS and SPEI (0.05°) and ERA5-Land (0.1°) data are finer.";
  function projBars(k, ps, pers = Object.keys(PP)) {
    const M = PROJ[k], q = D.proj[k].p;
    return { type: "hbar", head: "Place", kind: M.kind, cats: ps.map(p => ({ name: cellName(p) })), series: pers.map(t => ({ name: PP[t].name, color: PP[t].color, values: ps.map(p => q[t][p]) })) };
  }
  // ---------- figures used on both pages; ps: one or two places
  const who = ps => ps.map(p => D.places[p].n).join(" and ");
  function obsFigure(k, ps) {
    const M = OBS[k], s = obsYears(k, ps), t = M.avg ? "average" : "median";
    return {
      title: `${M.sk ? (k === "dr" ? "Area in drought" : "Area in severe drought") : M.name} each year, ${who(ps)}, 1981 to ${s.x[s.x.length - 1]}`,
      sub: M.sdef || M.def + " Average over the grid points in the place.",
      legend: [...s.series, ...s.lines.slice(0, 1).map(l => ({ name: `Dashed: ${t} of 1981–2000 and of 2001–2020`, color: l.color }))], source: srcOf(k), plots: [s]
    };
  }
  const floodFigure = ps => {
    const series = ps.map((p, j) => ({ name: ps.length > 1 ? D.places[p].n : "Land flooded", color: COL[j], values: D.flood.s[p] }));
    return {
      title: `Land flooded each year, ${who(ps)}, 2000 to 2018`, sub: "Only floods listed in the satellite database are counted. A zero means no listed event, not proof that nothing flooded.", source: SRC.flood, legend: series,
      plots: [{ type: "col", kind: "km2", height: 340, endLabels: false, x: years(2000, 19), series }]
    };
  };
  function projFigure(k, ps) {
    const M = PROJ[k], plots = ps.map(p => ({ ...projYears(k, p), cap: ps.length > 1 ? D.places[p].n : "" }));
    if (ps.length > 1) {
      const v = plots.flatMap(s => [...s.series, ...s.lines].flatMap(q => q.values)).filter(x => x != null), d = [plots[0].zero ? 0 : Math.min(...v), Math.max(...v)];
      plots.forEach(s => s.domain = d);
    }
    return {
      title: `${M.name} each year, ${who(ps)}, 2027 to 2047`,
      sub: `${M.def} ` + (M.avg
        ? `Average of the grid points in the place, because in most years most grid points have none. ` + ps.map(p => { const s = D.proj[k].s, f = v => K[M.kind].val(+mean(v).toFixed(2)); return `${D.places[p].n}, average of 2027–2047: ${f(s.ssp245[p])} under SSP2-4.5 and ${f(s.ssp585[p])} under SSP5-8.5, against ${f(s.base[p])} in 1985–2014.`; }).join(" ")
        : "Median of the grid points in the place.") + (ps.length > 1 ? " Both panels use the same scale." : ""),
      legend: (M.avg ? barLegend : projLegend)(["ssp245", "ssp585"]), source: SRC.proj, note: ps.includes(1) ? CURE_NOTE : "", plots
    };
  }
  const six = scale([0, 6], WET).colors.slice(-6), floodScale = { step: .5, edges: [.5, 1, 2, 5, 10], colors: six, zero: 1 }, floodCount = { step: 1, edges: [1, 2, 3, 4, 6], colors: six, zero: 1 }; // zero gets its own grey
  const placeGroups = () => [["state", "State"], ["zone", "Zones"], ["district", "Districts"]].map(([t, n]) => {
    const g = CH.h("optgroup");
    g.label = n;
    D.places.forEach((p, i) => { if (p.t === t) { const o = CH.h("option", null, p.n); o.value = i; g.append(o); } });
    return g;
  });
  window.CLI = { CURE_NOTE, cellName, obsFigure, floodFigure, projFigure, floodScale, floodCount, placeGroups, D, OBS, FLOOD, PROJ, OP, PP, SRC, srcOf, NAMES, outline, minus, years, map, obsMaps, obsYears, projMaps, projYears, projLegend, projBars, COL, WET };
})();
