/* Economy report page: the content of the two chart PDFs, plus a side by side view.
   Every number in a title is computed from the data file. */
(function () {
  const DATA = { current: window.ECONOMY, constant: window.ECONOMY_CONSTANT }, { figure, h, C, K, IN } = CH;
  let D = DATA.current, PB = "current prices (nominal)", SOURCE = CH.SOURCE; // set by the Prices switch
  const G = ["Primary", "Secondary", "Tertiary"], N = { ssp245: "SSP2-4.5", ssp585: "SSP5-8.5" };
  const Y = D.years, s0 = Y.indexOf("2026-27"), x1 = Y.slice(s0), cut = a => a.slice(s0), x2 = Y.slice(s0 + 1), cut2 = a => a.slice(s0 + 1), last = a => a[a.length - 1];
  const P = (v, d = 1) => Math.abs(v * 100).toFixed(d) + "%", lakh = (v, d = 2) => Math.abs(v) < 1e5 ? "₹" + IN(v) + " crore" : "₹" + IN(v / 1e5, d) + " lakh crore", deg = v => v.toFixed(3) + "°C";
  const $ = i => document.getElementById(i), body = $("body"), stats = $("stats"), toc = $("toc"), NONE = { name: "No climate effect", color: C.none };

  function stat(label, items, note) {
    const e = h("div", "stat"), v = h("div", "v" + (items.length > 1 ? " two" : ""));
    items.forEach(([k, t]) => {
      const r = h("div");
      if (items.length > 1) { const s = h("small"), i = h("i"); i.style.background = C[k]; s.append(i, N[k]); r.append(s); }
      r.append(t);
      v.append(r);
    });
    e.append(h("div", "l", label), v, h("div", "d", note));
    return e;
  }

  function figures(S) {
    const both = S.length > 1, k = S[0], d = D[k], T = d.total, nm = N[k], A = D.ssp245, B = D.ssp585, hiK = last(S);
    const leg = S.map(x => ({ name: N[x], color: C[x] })), gleg = G.map(g => ({ name: g, color: C[g] }));
    const gapOf = (x, i) => last(D[x].sectors[i].gap), lostOf = (x, i) => last(D[x].sectors[i].lost);
    const order = f => D.sectors.map((_, i) => i).sort((a, b) => f(b) - f(a));
    const og = order(i => -gapOf(hiK, i)), ol = order(i => lostOf(hiK, i));
    const range = (x, primary) => {
      const v = D.sectors.map((s, i) => i).filter(i => (D.sectors[i].group === "Primary") === primary).map(i => gapOf(x, i));
      return P(Math.max(...v)) + " to " + P(Math.min(...v));
    };
    const cats = o => o.map(i => ({ name: D.sectors[i].name, note: D.sectors[i].group, color: both ? null : C[D.sectors[i].group] }));
    const top4 = x => order(i => lostOf(x, i)).slice(0, 4).reduce((a, i) => a + lostOf(x, i), 0) / last(D[x].total.lost);
    const F = [];

    F.push(["gap", "GSVA gap", {
      title: both ? `By 2046-47 Telangana’s GSVA is ${P(last(B.total.gap))} lower under SSP5-8.5 and ${P(last(A.total.gap))} lower under SSP2-4.5`
        : `By 2046-47 Telangana’s GSVA is ${P(last(T.gap))} lower under ${nm} warming than with no further warming`,
      sub: "Gap in total GSVA versus no further warming after 2027. " + (both ? "Bars: central warming slope; whiskers: low and high slope (90% interval)."
        : `Bars: central warming slope of ${deg(d.slope[0])} a year; whiskers: low and high slope, ${deg(d.slope[1])} to ${deg(d.slope[2])} a year (90% interval).`),
      legend: leg,
      plots: [{ type: "col", kind: "pct", x: x2, height: 400, series: S.map(x => ({ name: N[x], color: C[x], bold: 1, values: cut2(D[x].total.gap), lo: cut2(D[x].total.gapLow), hi: cut2(D[x].total.gapHigh) })) }]
    }]);

    F.push(["level", "GSVA level", {
      title: both ? "All three paths grow strongly; the climate effect is a thin wedge between them" : `Both paths grow strongly; the ${nm} climate effect is a thin wedge between them`,
      sub: `Total GSVA at ${PB}. Same trend growth in every path, so the levels are illustrative and not a forecast.`,
      legend: [NONE, ...leg],
      plots: [{
        type: "line", kind: "cr", x: Y, height: 400, mark: { i: s0, label: "Shock starts 2027-28" },
        series: [{ ...NONE, values: D.none.total }, ...S.map(x => ({ name: N[x], color: C[x], values: D[x].total.gsva.map((v, i) => i < s0 ? null : v) }))]
      }]
    }]);

    F.push(["lost", "GSVA lost each year", {
      title: both ? `By 2046-47 the yearly loss under SSP5-8.5 is ${(last(B.total.lost) / last(A.total.lost)).toFixed(1)} times the loss under SSP2-4.5` : `GSVA lost each year reaches ${lakh(last(T.lost))} by 2046-47 under ${nm}`,
      sub: `GSVA lost = no-climate GSVA minus climate GSVA, at ${PB}. ` + (both ? "Bars: central slopes; whiskers: low and high slope." : `Bars: central slope; whiskers: low and high slope. Cumulative central loss 2027-28 to 2046-47: ${lakh(last(T.cum), 1)}.`),
      legend: leg,
      plots: [{
        type: "col", kind: "cr", x: x2, height: 400,
        series: S.map(x => ({ name: both ? N[x] : "Central", color: C[x], bold: 1, values: cut2(D[x].total.lost), lo: cut2(D[x].total.lostLow), hi: cut2(D[x].total.lostHigh) }))
      }]
    }]);

    F.push(["groups", "Gap by sector group", {
      title: both ? "The primary sector carries the largest percentage loss in both scenarios" : `Under ${nm} the primary sector carries the largest percentage loss`,
      sub: "Gap in GSVA by sector group versus no further warming, central slope." + (both ? " Both panels use the same scale." : ""),
      legend: gleg,
      plots: S.map(x => ({
        type: "line", kind: "pct", cap: both ? N[x] : "", x: x1, height: 380, domain: [Math.min(...S.map(q => last(D[q].groups.Primary.gap))), 0],
        series: G.map(g => ({ name: g, color: C[g], values: cut(D[x].groups[g].gap) }))
      }))
    }]);

    F.push(["sector-gap", "Gap by sector", {
      title: both ? `Primary sectors lose ${range("ssp585", true)} under SSP5-8.5, against ${range("ssp245", true)} under SSP2-4.5` : `Under ${nm}, primary sectors lose ${range(k, true)}; every other sector loses ${range(k, false)}`,
      sub: "GSVA gap by sector in 2046-47 versus no further warming, central slope. Ghosh model, including links between sectors. Longer bars mean larger losses.",
      legend: both ? leg : gleg,
      plots: [{ type: "hbar", kind: "pct", cats: cats(og), series: S.map(x => ({ name: both ? N[x] : "Gap", color: C[x], values: og.map(i => gapOf(x, i)) })) }]
    }]);

    F.push(["sector-lost", "Loss by sector", {
      title: both ? `Four sectors account for ${P(top4("ssp585"), 0)} of the money lost in both scenarios` : `Under ${nm}, four sectors account for ${P(top4(k), 0)} of the ${lakh(last(T.lost))} lost in 2046-47`,
      sub: `GSVA lost by sector in 2046-47 at ${PB}, central slope; share of the scenario total in brackets.`,
      legend: both ? leg : gleg,
      plots: [{
        type: "hbar", kind: "cr", crore: true, cats: cats(ol), label: (q, i) => `₹${IN(q.values[i])} cr (${(q.share[i] * 100).toFixed(1)}%)`,
        series: S.map(x => ({ name: both ? N[x] : "GSVA lost", color: C[x], values: ol.map(i => lostOf(x, i)), share: ol.map(i => D[x].sectors[i].share) }))
      }]
    }]);

    F.push(["temperature", "Temperature path", {
      title: both ? `Telangana warms by about ${deg(B.slope[0])} a year under SSP5-8.5 and ${deg(A.slope[0])} under SSP2-4.5` : `Under ${nm} Telangana warms by about ${deg(d.slope[0])} a year from 2027 to 2047`,
      sub: "Annual mean temperature: median of 15 NEX-GDDP-CMIP6 models. The straight lines are ordinary least squares fits to the yearly values, and their slopes are the warming rates in the title. " + (both ? `The no-warming cases hold each scenario at its own 2027 level (${A.temp.flat.toFixed(2)}°C and ${B.temp.flat.toFixed(2)}°C) and are not drawn here.` : "The no-warming case holds temperature at its 2027 level."),
      ...(() => {
        const t = CH.tempPlot(d.temp.years, S.map(x => ({ name: N[x], color: C[x], values: D[x].temp.values })),
          { height: 380, lines: both ? [] : [{ name: "No further warming", color: C.none, dash: "6 4", values: d.temp.years.map(() => d.temp.flat) }] });
        return { legend: both ? t.legend : [...t.legend, { name: "No further warming (dashed)", color: C.none }], plots: [t.plot] };
      })()
    }]);
    return F;
  }

  function sectorSection(S) {
    const ss = h("section", "sec"), leg = S.map(x => ({ name: N[x], color: C[x] }));
    ss.id = "sectors";
    ss.append(h("h2", null, "All 20 sectors"), h("p", "sub", `For each sector: GSVA with and without the climate effect, the gap between them, and GSVA lost each year. 2024-25 is actual, later years are projected. Rupees are at ${PB}. Each panel has its own scale, so compare the labelled numbers, not the heights.`));
    G.forEach(g => {
      ss.append(h("h3", "grp", g + " sector"));
      D.sectors.forEach((s, i) => {
        if (s.group !== g) return;
        const m = { x: D.sectorYears, height: 210, mini: true, endLabels: false }, per = f => S.map(x => ({ name: N[x], color: C[x], values: D[x].sectors[i][f] }));
        ss.append(figure({
          title: `${s.code}. ${s.name}`, cols: 3, legend: [NONE, ...leg],
          sub: `2046-47: no climate effect ${K.cr.val(last(D.none.sectors[i]))}; ` + S.map(x => `${N[x]} gap ${K.pct.val(last(D[x].sectors[i].gap))}, lost ${K.cr.val(last(D[x].sectors[i].lost))}`).join("; "),
          plots: [
            { ...m, type: "line", kind: "cr", cap: "GSVA", series: [{ ...NONE, values: D.none.sectors[i] }, ...per("gsva")] },
            { ...m, type: "line", kind: "pct", cap: "Gap versus no climate effect", series: per("gap") },
            { ...m, type: "col", kind: "cr", cap: "GSVA lost each year", series: per("lost") }
          ]
        }));
      });
    });
    return ss;
  }

  function render(mode) {
    const S = mode === "both" ? ["ssp245", "ssp585"] : [mode], one = S.length === 1, d = D[S[0]], T = d.total, each = f => S.map(x => [x, f(D[x])]);
    // remember which section is being read, so switching scenario keeps the place
    const here = [...document.querySelectorAll(".sec")].filter(s => s.getBoundingClientRect().top < 220).pop(), spot = here && { id: here.id, top: here.getBoundingClientRect().top };
    stats.replaceChildren(
      stat("GSVA gap in 2046-47", each(q => K.pct.val(last(q.total.gap))), one ? `Range ${K.pct.val(last(T.gapLow))} to ${K.pct.val(last(T.gapHigh))}` : "Versus no further warming"),
      stat("GSVA lost in the year 2046-47", each(q => lakh(last(q.total.lost))), (D.basis === "constant" ? "Constant 2011-12 prices" : "Current prices") + ", not a forecast"),
      stat("GSVA lost in total, 2027-28 to 2046-47", each(q => lakh(last(q.total.cum), 1)), (D.basis === "constant" ? "Constant 2011-12 prices" : "Current prices") + ", sum of 20 years"),
      stat("Primary sector gap in 2046-47", each(q => K.pct.val(last(q.groups.Primary.gap))), one ? `Secondary ${K.pct.val(last(d.groups.Secondary.gap))}, tertiary ${K.pct.val(last(d.groups.Tertiary.gap))}` : "The hardest hit group"));
    body.style.minHeight = body.offsetHeight + "px";
    body.replaceChildren();
    toc.replaceChildren();
    const link = (id, t) => { const a = h("a", null, t); a.href = "#" + id; toc.append(a); };
    figures(S).forEach(([id, t, f]) => {
      const q = h("section", "sec");
      q.id = id;
      q.append(figure({ ...f, h: "h2", source: SOURCE }));
      body.append(q);
      link(id, t);
    });
    body.append(sectorSection(S));
    link("sectors", "All 20 sectors"); link("method", "Method and limits"); link("sources", "Sources");
    const settle = () => { if (spot) scrollBy({ top: $(spot.id).getBoundingClientRect().top - spot.top, behavior: "instant" }); };
    settle();
    requestAnimationFrame(() => requestAnimationFrame(() => { body.style.minHeight = ""; settle(); spy(); }));
  }
  function spy() {
    let on = "gap";
    document.querySelectorAll(".sec").forEach(s => { if (s.getBoundingClientRect().top < 220) on = s.id; });
    toc.querySelectorAll("a").forEach(a => a.classList.toggle("on", a.hash === "#" + on));
  }
  addEventListener("scroll", spy, { passive: true });

  const W = { ssp245: "Middle of the road", ssp585: "Worst case", both: "Both scenarios against no further warming" };
  const btns = [...document.querySelectorAll("#scn button")], pbtns = [...document.querySelectorAll("#prc button")];
  const st = { m: "ssp245", p: "current" };
  function pick(m, p, push) {
    st.m = m; st.p = p;
    D = DATA[p];
    PB = p === "constant" ? "constant 2011-12 prices (real)" : "current prices (nominal)";
    SOURCE = CH.SOURCE.replace("GSVA at current prices (nominal).", `GSVA at ${PB}.`);
    btns.forEach(b => b.setAttribute("aria-pressed", b.value === m));
    pbtns.forEach(b => b.setAttribute("aria-pressed", b.value === p));
    $("what").replaceChildren(CH.ssp(m, W[m]));
    render(m);
    if (push) history.replaceState(null, "", "?scenario=" + m + (p === "constant" ? "&prices=constant" : "") + location.hash);
  }
  btns.forEach(b => b.onclick = () => pick(b.value, st.p, true));
  pbtns.forEach(b => b.onclick = () => pick(st.m, b.value, true));
  const q = new URLSearchParams(location.search);
  pick(W[q.get("scenario")] ? q.get("scenario") : "ssp245", q.get("prices") === "constant" && DATA.constant ? "constant" : "current");
  if (location.hash) setTimeout(() => { const t = $(location.hash.slice(1)); if (t) t.scrollIntoView({ behavior: "instant" }); }, 150);
})();
