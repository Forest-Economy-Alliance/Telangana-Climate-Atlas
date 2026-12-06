/* Home page, Climate and Vulnerability topics, and the switch between topics. */
(function () {
  const L = window.CLI, { D, OBS, FLOOD, PROJ, PP, OP } = L, { figure, h, C, K, scale } = CH, $ = i => document.getElementById(i);
  // one list of measures: o- observed, f- flood, p- projected
  const MEAS = {};
  for (const k in OBS) MEAS["o-" + k] = { k, g: "o", ...OBS[k] };
  MEAS["f-pct"] = { k: "pct", g: "f", ...FLOOD.pct };
  for (const k in PROJ) MEAS["p-" + k] = { k, g: "p", ...PROJ[k] };
  const V = window.VUL;
  for (const k in V.M) MEAS["v-" + k] = { k, g: "v", ...V.M[k] };
  const twice = n => Object.values(MEAS).filter(m => m.name === n).length > 1, dup = Object.values(MEAS).filter(m => twice(m.name));
  dup.forEach(m => m.full = m.name + (m.g === "o" ? " (observed)" : " (projected)"));
  Object.values(MEAS).forEach(m => m.name = m.full || m.name);
  const G = { o: "Observed, since 1981", f: "Floods, 2000 to 2018", p: "Projected, 2027 to 2047", v: "Vulnerability" };
  const XS = { year: "Year", map: "Map of mandals", district: "District (all 33)", zone: "Zone (CURE, PURE, RARE)" };
  const PER = {
    o: { b: OP.b, a: OP.a, ch: "Change between the two periods" }, f: { all: "2000–2018" }, v: { all: "" },
    p: { ...Object.fromEntries(Object.entries(PP).map(([k, v]) => [k, v.name])), "c-near": "Change by " + PP.near.name, "c-near5": "Change by " + PP.near5.name }
  };
  const ASK = [
    ["How many more hot days are coming?", { y: "p-hot", x: "year", p: 0 }],
    ["Where will hot days rise the most?", { y: "p-hot", x: "map", t: "c-near" }],
    ["Which districts get the most warm nights?", { y: "p-warm", x: "district", t: "near" }],
    ["How has monsoon rain changed?", { y: "o-rain", x: "map", t: "ch" }],
    ["How much of the state is in drought each year?", { y: "o-dr", x: "year", p: 0 }],
    ["Are hotter districts also drier?", { y: "o-rain", x: "o-wbgt", t: "b" }]
  ];
  const ASKV = [
    ["Where do Scheduled Castes and Tribes live?", { y: "v-scst", x: "map" }],
    ["Which districts have the deepest groundwater?", { y: "v-gw", x: "district" }],
    ["Where are bank branches scarce?", { y: "v-bank", x: "map" }],
    ["Do tribal areas face more hot days?", { y: "v-st", x: "p-hot", t: "near" }],
    ["Is groundwater deeper where rain is lower?", { y: "v-gw", x: "o-rain", t: "b" }],
    ["How do the three zones differ on roads?", { y: "v-road", x: "zone" }]
  ];
  let mode = "climate";
  const st = { y: "p-hot", x: "year", p: 0, q: -1, t: "near" }, P = D.places;

  const still = m => m.g === "f" || m.g === "v", perOf = (m, t) => still(m) ? "all" : Object.hasOwn(PER[m.g], t) && !/^c/.test(t) ? t : m.g === "o" ? "b" : "near";
  const placeVals = (m, t) => m.g === "v" ? V.D.p[m.k] : m.g === "f" ? D.flood.p.pct : D[m.g === "o" ? "obs" : "proj"][m.k].p[t];
  const srcOf = m => m.g === "v" ? V.SRC(m.k) : m.g === "o" ? L.srcOf(m.k) : m.g === "f" ? L.SRC.flood : L.SRC.proj;
  const how = m => m.g === "p" ? " Median grid point of each place." : m.g === "o" ? " Average over the grid points of each place." : "";

  function build() {
    const m = MEAS[st.y], t = st.t, source = srcOf(m);
    if (st.x === "year") {
      const ps = st.q >= 0 && st.q !== st.p ? [st.p, st.q] : [st.p];
      return m.g === "p" ? L.projFigure(m.k, ps) : m.g === "f" ? L.floodFigure(ps) : L.obsFigure(m.k, ps);
    }
    if (st.x === "map") {
      const o = { max: 620, height: 600 };
      let s;
      if (m.g === "v") s = V.map(m.k, o);
      else if (m.g === "f") s = L.map({ ...o, cap: m.name, kind: m.kind, values: D.flood.m.pct, scale: L.floodScale });
      else if (m.g === "o") s = L.obsMaps(m.k, o)[{ a: 0, b: 1, ch: 2 }[t]];
      else if (/^c-/.test(t)) s = L.projMaps(m.k, o)[{ "c-near": 0, "c-near5": 1 }[t]];
      else { const q = D.proj[m.k].m; s = L.map({ ...o, cap: PP[t].name, kind: m.kind, values: q[t], scale: scale(Object.values(q).flat(), m.ramp) }); }
      const note = m.g === "v" ? V.note(m.k) : m.g === "f" ? "" : /^c/.test(t) ? (m.g === "p" ? " All change maps share one colour scale." : "") : " The colour scale is the same for every period.";
      return { source, title: `${m.name} by mandal` + (m.g === "v" ? "" : ": " + PER[m.g][t].replace("Change", "change")), sub: m.def + note, plots: [s] };
    }
    if (MEAS[st.x]) {
      const n = MEAS[st.x], ty = perOf(m, t), tx = perOf(n, t), a = placeVals(n, tx), b = placeVals(m, ty), lab = (z, w) => z.name + (z.g === "v" ? "" : ", " + PER[z.g][w]);
      return {
        title: `${m.name} against ${n.name}, by district`, source: [...new Set([source, srcOf(n)])].join(" "),
        sub: "One dot per district. Hover over or tap a dot to see its name. A pattern here does not show that one causes the other.",
        plots: [{
          type: "scatter", head: "District", cap: lab(m, ty), kind: m.kind, xKind: n.kind, height: 480, fit: 1, yTitle: lab(m, ty), xTip: lab(n, tx), xTitle: `${lab(n, tx)} (${K[n.kind].u})`,
          points: P.slice(4).map((p, i) => ({ name: p.n, color: C.slots[0], x: a[i + 4], y: b[i + 4] })).filter(p => p.x != null && p.y != null)
        }]
      };
    }
    const w = perOf(m, t), val = placeVals(m, w), zone = st.x === "zone", ids = zone ? [0, 1, 2, 3] : P.map((_, i) => i).slice(4).filter(i => val[i] != null).sort((a, b) => val[b] - val[a]);
    const sub = m.def + how(m) + (zone ? "" : " Sorted from highest to lowest.");
    if (zone && !still(m)) {
      const s = m.g === "p" ? L.projBars(m.k, ids) : {
        type: "hbar", head: "Place", kind: m.kind, cats: ids.map(i => ({ name: P[i].n })),
        series: [["a", C.none], ["b", C.slots[0]]].map(([q, c]) => ({ name: OP[q], color: c, values: ids.map(i => D.obs[m.k].p[q][i]) }))
      };
      return { source, title: `${m.name} by zone`, sub, legend: s.series, note: m.g === "p" ? L.CURE_NOTE : "", plots: [s] };
    }
    return { source, title: `${m.name} by ${zone ? "zone" : "district"}` + (m.g === "v" ? "" : ", " + PER[m.g][w]), sub, plots: [{ type: "hbar", head: "Place", kind: m.kind, cats: ids.map(i => ({ name: P[i].n })), series: [{ name: PER[m.g][w] || m.name, color: C.slots[0], values: ids.map(i => val[i]) }] }] };
  }

  // ---------- controls
  const opt = (v, t) => { const o = h("option", null, t); o.value = v; return o; };
  const group = (n, os) => { const g = h("optgroup"); g.label = n; g.append(...os); return g; };
  const meas = pre => Object.entries(G).map(([g, n]) => group(pre + n, Object.entries(MEAS).filter(([, m]) => m.g === g).map(([k, m]) => opt(k, m.name))));
  $("cx").append(group("Show by", Object.entries(XS).map(([k, t]) => opt(k, t))), ...meas("Compare districts on: "));
  $("cp").append(...L.placeGroups());
  $("cq").append(opt(-1, "Nothing"), ...L.placeGroups());
  function sync() {
    if ((MEAS[st.y].g === "v") !== (mode === "vulnerability")) st.y = mode === "vulnerability" ? "v-scst" : "p-hot";
    const m = MEAS[st.y], pm = still(m) && MEAS[st.x] ? MEAS[st.x] : m; // a measure with one period borrows the period list of the other axis
    if (st.x === st.y || (m.g === "v" && st.x === "year")) st.x = m.g === "v" ? "map" : "year";
    if ($("cy").dataset.mode !== mode) {
      $("cy").dataset.mode = mode;
      const g = meas("");
      $("cy").replaceChildren(...(mode === "vulnerability" ? g.slice(3) : g.slice(0, 3)));
    }
    const ok = Object.entries(PER[pm.g]).filter(([k]) => st.x === "map" || !/^c/.test(k));
    if (!ok.some(([k]) => k === st.t)) st.t = pm.g === "p" ? "near" : ok[0][0];
    $("ct").replaceChildren(...ok.map(([k, t]) => opt(k, t)));
    [["cy", "y"], ["cx", "x"], ["cp", "p"], ["cq", "q"], ["ct", "t"]].forEach(([i, k]) => $(i).value = st[k]);
    $("cx").querySelectorAll("option").forEach(o => o.disabled = o.value === st.y || (o.value === "year" && m.g === "v"));
    $("f-cp").hidden = $("f-cq").hidden = st.x !== "year";
    $("f-ct").hidden = st.x === "year" || st.x === "zone" || still(pm) || (still(m) && !MEAS[st.x]);
    $("chart").replaceChildren(figure({ h: "h2", ...build() }));
    history.replaceState(null, "", "#" + new URLSearchParams({ t: mode, y: st.y, x: st.x, p: st.p, q: st.q, per: st.t }));
  }
  function read() {
    const q = new URLSearchParams(location.hash.slice(1)), own = (o, k) => k != null && Object.hasOwn(o, k);
    if (own(MEAS, q.get("y"))) st.y = q.get("y");
    if (own(XS, q.get("x")) || own(MEAS, q.get("x"))) st.x = q.get("x");
    if (own(P, q.get("p")) && P[q.get("p")].n) st.p = +q.get("p");
    if (q.get("q") === "-1" || (own(P, q.get("q")) && P[q.get("q")].n)) st.q = +q.get("q");
    if (q.get("per")) st.t = q.get("per");
  }
  [["cy", "y"], ["cx", "x"], ["ct", "t"]].forEach(([i, k]) => $(i).onchange = e => { st[k] = e.target.value; sync(); });
  [["cp", "p"], ["cq", "q"]].forEach(([i, k]) => $(i).onchange = e => { st[k] = +e.target.value; sync(); });
  const topic = (m, ask) => TOPICS[m] = { ask, box: "climate", show(v) { mode = m; if (v) Object.assign(st, { q: -1 }, v); else read(); sync(); } };
  topic("climate", ASK);
  topic("vulnerability", ASKV);

  // ---------- topic switch. Links made before topics existed have no t= and belong to Economy.
  const btns = [...document.querySelectorAll("#topics button")];
  let cur;
  function open(t) {
    if (t !== cur) {
      cur = t;
      btns.forEach(b => b.setAttribute("aria-pressed", b.value === t));
      ["climate", "economy"].forEach(k => $("c-" + k).hidden = k !== (TOPICS[t].box || t));
      $("ask").replaceChildren(h("span", null, "Start from a question:"), ...TOPICS[t].ask.map(([q, v]) => {
        const b = h("button", null, q);
        b.type = "button";
        b.onclick = () => TOPICS[t].show(v);
        return b;
      }));
    }
    TOPICS[t].show();
  }
  function fromHash() {
    const q = new URLSearchParams(location.hash.slice(1)), t = q.get("t");
    return t && Object.hasOwn(TOPICS, t) ? t : q.get("y") && !Object.hasOwn(MEAS, q.get("y")) ? "economy" : "climate";
  }
  btns.forEach(b => b.onclick = () => { history.replaceState(null, "", "#t=" + b.value); open(b.value); });
  addEventListener("hashchange", () => open(fromHash()));
  open(fromHash());
})();
