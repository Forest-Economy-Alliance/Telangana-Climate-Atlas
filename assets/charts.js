/* Small SVG chart library. No dependencies, works offline. */
(function () {
  const NS = "http://www.w3.org/2000/svg";
  const INK = "#1d252a", INK2 = "#525f68", GRID = "#e4e9ed", AXIS = "#b3bfc8", SURF = "#ffffff";
  const FONT = "Inter, 'Segoe UI', system-ui, -apple-system, Roboto, 'Noto Sans', sans-serif";
  const C = {
    none: "#8a9499", ssp245: "#245bff", ssp585: "#d4572a",
    Primary: "#0f9d8a", Secondary: "#c98500", Tertiary: "#8a4bd0",
    slots: ["#245bff", "#f47230", "#00b894", "#f2a600", "#ee7fac"]
  };

  // ---------- number formats
  const neg = s => s.replace("-", "−");
  const IN = (v, d = 0) => neg(v.toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d }));
  const dec = step => {
    for (let d = 0; d < 5; d++) if (Math.abs(step * 10 ** d - Math.round(step * 10 ** d)) < 1e-6) return d;
    return 4;
  };
  const K = {
    pct: {
      unit: () => "", val: v => neg((v * 100).toFixed(2)) + "%",
      tick: (v, m, s) => neg((v * 100 || 0).toFixed(dec(s * 100))) + "%"
    },
    cr: {
      unit: m => m >= 1e5 ? "₹ lakh crore" : "₹ crore",
      val: v => Math.abs(v) >= 1e5 ? "₹" + IN(v / 1e5, 2) + " lakh crore" : "₹" + IN(v) + " crore",
      short: v => Math.abs(v) >= 1e5 ? "₹" + IN(v / 1e5, 2) + " lakh cr" : "₹" + IN(v) + " cr",
      tick: (v, m, s) => m >= 1e5 ? IN(v / 1e5, dec(s / 1e5)) : IN(v)
    },
    temp: { unit: () => "°C", val: v => v.toFixed(1) + "°C", tick: (v, m, s) => neg(v.toFixed(Math.max(1, dec(s)))), u: "°C" }
  };
  // plain units: [digits, unit on the axis, unit after a value]
  Object.entries({
    mm: [0, "mm", " mm"], days: [1, "days a year", " days"], ev: [2, "a year", " a year"], yrs: [1, "years in 20", " years"], ny: [0, "years", " years"],
    spell: [1, "days", " days"], km2: [1, "km²", " km²"], per: [1, "%", "%"],
    r1k: [2, "per 1,000 people", " per 1,000"], rl: [1, "per 1 lakh people", " per lakh"], rk: [1, "per 1,000 rural people", " per 1,000"], road: [2, "km per km²", " km per km²"], depth: [1, "metres below ground", " m"], idx: [1, "index", ""], lum: [1, "nW/cm²/sr per km²", ""],
    crl: [0, "crore litres a year", " crore litres"], ha: [0, "hectares", " ha"], lha: [2, "lakh hectares", " lakh ha"], m3: [0, "m³ per hectare", " m³/ha"], lpcd: [1, "litres per person per day", " litres"], ppl: [0, "people", " people"], cnt: [0, "mandals", ""],
    rha: [0, "₹ per hectare", " per ha", "₹"], kl: [2, "₹ per 1,000 litres", "", "₹"], rcr: [1, "₹ crore a year", " crore", "₹"]
  }).forEach(([k, [d, u, a, pre = ""]]) => K[k] = { unit: () => u, u, val: v => v == null ? "Not applicable" : (v < 0 && pre ? "−" : "") + pre + IN(pre ? Math.abs(v) : v, d) + a, tick: (v, m, s) => IN(v, dec(s)) });
  K.km2.val = v => v == null ? "Not applicable" : IN(v, Math.abs(v) >= 100 ? 0 : 1) + " km²"; // whole km² once areas are large
  const signed = (k, v) => (v > 0 ? "+" : "") + K[k].val(v);
  const short = (k, v) => (K[k].short || K[k].val)(v);

  // ---------- helpers
  function el(tag, at, text) {
    const e = document.createElementNS(NS, tag);
    for (const k in at) if (at[k] != null) e.setAttribute(k, at[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  function h(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  const cv = document.createElement("canvas").getContext("2d");
  function tw(s, size = 12, w = 400) { cv.font = `${w} ${size}px ${FONT}`; return cv.measureText(s).width; }
  function ticks(lo, hi, n) {
    const span = hi - lo || 1, raw = span / n, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
    const step = (f > 5 ? 10 : f > 2.5 ? 5 : f > 2 ? 2.5 : f > 1 ? 2 : 1) * p;
    const a = Math.floor(lo / step + 1e-9) * step, b = Math.ceil(hi / step - 1e-9) * step, out = [];
    for (let i = 0; i <= Math.round((b - a) / step); i++) out.push(+(a + i * step).toPrecision(10));
    return { t: out.map(v => Math.abs(v) < step / 1e6 ? 0 : v), step, lo: a, hi: b };
  }
  const finite = a => a.filter(v => v != null && isFinite(v));
  function text(x, y, s, o = {}) {
    return el("text", {
      x, y: y + (o.size || 12) * .35, fill: o.fill || INK2, "font-size": o.size || 12, "font-family": FONT,
      "font-weight": o.w || 400, "text-anchor": o.a || "start"
    }, s);
  }
  const line = (x1, y1, x2, y2, stroke, w = 1, dash) => el("line", { x1, y1, x2, y2, stroke, "stroke-width": w, "stroke-dasharray": dash });
  /* bar with a rounded data end and a square baseline */
  function bar(x, y, w, ht, dir) {
    const side = dir === "l" || dir === "r", r = side ? Math.min(4, w, ht / 2) : Math.min(4, ht, w / 2);
    if (dir === "u") return `M${x},${y + ht}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + ht}Z`;
    if (dir === "d") return `M${x},${y}V${y + ht - r}Q${x},${y + ht} ${x + r},${y + ht}H${x + w - r}Q${x + w},${y + ht} ${x + w},${y + ht - r}V${y}Z`;
    if (dir === "r") return `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + ht - r}Q${x + w},${y + ht} ${x + w - r},${y + ht}H${x}Z`;
    return `M${x + w},${y}H${x + r}Q${x},${y} ${x},${y + r}V${y + ht - r}Q${x},${y + ht} ${x + r},${y + ht}H${x + w}Z`;
  }

  // ---------- tooltip
  let tip;
  function showTip(title, rows, cx, cy) {
    if (!tip) { tip = h("div", "tip"); document.body.appendChild(tip); }
    tip.replaceChildren(h("div", "tip-t", title));
    rows.forEach(r => {
      const d = h("div", "tip-r"), k = h("i");
      k.style.background = r.color || "transparent";
      d.append(k, h("b", null, r.value), h("span", null, r.name));
      tip.append(d);
    });
    tip.style.display = "block";
    const b = tip.getBoundingClientRect();
    let x = cx + 16;
    if (x + b.width > innerWidth - 8) x = cx - b.width - 16;
    tip.style.left = Math.max(8, x) + "px";
    tip.style.top = Math.min(innerHeight - b.height - 8, Math.max(8, cy - b.height / 2)) + "px";
  }
  const hideTip = () => { if (tip) tip.style.display = "none"; };
  addEventListener("scroll", hideTip, { passive: true });
  function hot(node, title, rows) {
    const off = () => { node.classList.remove("on"); hideTip(); };
    node.addEventListener("pointermove", e => { node.classList.add("on"); showTip(title, rows, e.clientX, e.clientY); });
    node.addEventListener("pointerleave", off);
    node.addEventListener("focus", () => {
      if (!node.matches(":focus-visible")) return;
      const b = node.getBoundingClientRect();
      node.classList.add("on"); showTip(title, rows, b.left + b.width / 2, b.top + b.height / 2);
    });
    node.addEventListener("blur", off);
    node.setAttribute("tabindex", "0");
    node.setAttribute("role", "img");
    node.setAttribute("aria-label", title + ": " + rows.map(r => r.name + " " + r.value).join(", "));
  }

  // ---------- time axis charts (line and column)
  function drawTime(svg, s, W) {
    const H = s.height || 360, mini = s.mini, fmt = K[s.kind], n = s.x.length, isCol = s.type === "col", narrow = W < 440;
    const extra = s.lines || [], everyone = [...s.series, ...extra], all = [];
    everyone.forEach(q => { all.push(...q.values); if (q.lo) all.push(...q.lo, ...q.hi); });
    let lo = Math.min(...finite(all)), hi = Math.max(...finite(all));
    if (s.zero !== false) { lo = Math.min(0, lo); hi = Math.max(0, hi); }
    if (s.domain) [lo, hi] = s.domain;
    if (lo === hi) hi = lo + 1;
    const T = ticks(lo, hi, mini ? 3 : 6), m = Math.max(Math.abs(T.lo), Math.abs(T.hi)), lab = T.t.map(v => fmt.tick(v, m, T.step));

    const ends = [];
    if (s.endLabels !== false) everyone.forEach(q => {
      let i = n - 1;
      while (i > 0 && q.values[i] == null) i--;
      const nm = narrow ? "" : (q.short != null ? q.short : q.name);
      ends.push({ i, v: q.values[i], color: q.color, dot: !isCol && !q.dash, l: (nm ? nm + " " : "") + short(s.kind, q.values[i]), w: q.bold ? 600 : 400 });
      if (q.lo && !narrow) [["Low ", q.lo], ["High ", q.hi]].forEach(([t, a]) => ends.push({ i, v: a[i], l: t + short(s.kind, a[i]), w: 400 }));
    });
    const L = Math.max(...lab.map(t => tw(t))) + 12, R = ends.length ? Math.max(...ends.map(e => tw(e.l, 12, 600))) + 24 : tw(s.x[n - 1]) / 2 + 4, top = 14, B = 30;
    const pw = W - L - R, ph = H - top - B;
    const X = isCol ? i => L + (i + .5) * pw / n : i => L + (n < 2 ? pw / 2 : i * pw / (n - 1));
    const Y = v => top + (T.hi - v) / (T.hi - T.lo) * ph;

    T.t.forEach((v, i) => svg.append(line(L, Y(v), L + pw, Y(v), GRID), text(L - 8, Y(v), lab[i], { a: "end" })));
    const base = Y(s.zero !== false ? 0 : T.lo);
    svg.append(line(L, base, L + pw, base, AXIS));
    const step = Math.max(1, Math.ceil((tw(s.x[n - 1]) + 18) / (pw / Math.max(1, n - 1))));
    for (let i = n - 1; i >= 0; i -= step) svg.append(text(Math.max(X(i), tw(s.x[i]) / 2), H - 12, s.x[i], { a: "middle" }));
    if (s.mark) {
      const x = X(s.mark.i);
      svg.append(line(x, top, x, top + ph, INK2, 1, "2 3"), text(x + 6, top + 8, s.mark.label));
    }

    if (isCol) {
      const k = s.series.length, slot = pw / n, bw = Math.min(24, Math.max(2, (slot * .74 - (k - 1) * 2) / k)), tot = bw * k + 2 * (k - 1);
      s.series.forEach((q, j) => q.values.forEach((v, i) => {
        if (!v) return;
        const y0 = Y(0), y1 = Y(v);
        const bx = X(i) - tot / 2 + j * (bw + 2);
        svg.append(el("path", { d: bar(bx, Math.min(y0, y1), bw, Math.max(.5, Math.abs(y1 - y0)), v > 0 ? "u" : "d"), fill: q.color }));
        if (q.lo && q.lo[i] != null) {
          const cx = bx + bw / 2, cap = Math.max(2, bw * .3), a = Y(q.lo[i]), b = Y(q.hi[i]);
          svg.append(el("path", { d: `M${cx},${a}V${b}M${cx - cap},${a}H${cx + cap}M${cx - cap},${b}H${cx + cap}`, stroke: INK, "stroke-width": 1.25, fill: "none" }));
        }
      }));
    }
    const pt = (v, i) => X(i).toFixed(1) + "," + Y(v).toFixed(1);
    const path = vals => {
      let d = "", pen = false;
      vals.forEach((v, i) => { if (v == null) { pen = false; return; } d += (pen ? "L" : "M") + pt(v, i); pen = true; });
      return d;
    };
    const draw = (isCol ? [] : s.series).concat(extra);
    draw.forEach(q => {
      if (!q.lo) return;
      const d = "M" + q.hi.map(pt).join("L") + "L" + q.lo.map(pt).reverse().join("L") + "Z";
      svg.append(el("path", { d, fill: q.color, "fill-opacity": .12 }));
    });
    draw.forEach(q => svg.append(el("path", {
      d: path(q.values), fill: "none", stroke: q.color, "stroke-width": q.thin ? 1 : q.dash ? 1.5 : 2, "stroke-opacity": q.thin ? .5 : null, "stroke-dasharray": q.dash,
      "stroke-linejoin": "round", "stroke-linecap": "round"
    })));

    // end labels: spread apart when they collide, with a leader line back to the data
    if (ends.length) {
      const gap = 15, lim = H - B + 2;
      ends.forEach(e => e.y = e.py = Y(e.v));
      ends.sort((a, b) => a.y - b.y);
      // merge into blocks centred on their true positions
      let blocks = ends.map(e => ({ es: [e], c: e.py }));
      for (let moved = true; moved;) {
        moved = false;
        for (let i = 1; i < blocks.length; i++) {
          const a = blocks[i - 1], b = blocks[i];
          if (a.c + a.es.length * gap / 2 > b.c - b.es.length * gap / 2 + 1e-6) {
            const es = [...a.es, ...b.es];
            let c = es.reduce((t, e) => t + e.py, 0) / es.length;
            c = Math.min(lim - (es.length - 1) * gap / 2, Math.max(8 + (es.length - 1) * gap / 2, c));
            blocks.splice(i - 1, 2, { es, c });
            moved = true;
            break;
          }
        }
      }
      blocks.forEach(b => b.es.forEach((e, i) => e.y = b.c + (i - (b.es.length - 1) / 2) * gap));
      ends.forEach(e => {
        const x = isCol ? L + pw : X(e.i);
        if (Math.abs(e.y - e.py) > 2) svg.append(el("path", { d: `M${x + 5},${e.py}L${x + 14},${e.y}`, stroke: AXIS, fill: "none" }));
        if (e.dot) svg.append(el("circle", { cx: x, cy: e.py, r: 4, fill: e.color, stroke: SURF, "stroke-width": 2 }));
        svg.append(text(x + 17, e.y, e.l, { fill: INK, w: e.w }));
      });
    }

    // crosshair, pointer and keyboard
    const ch = line(0, top, 0, top + ph, INK2);
    ch.style.display = "none";
    svg.append(ch);
    const dots = draw.filter(q => !q.dash).map(q => {
      const c = el("circle", { r: 4, fill: q.color, stroke: SURF, "stroke-width": 2 });
      c.style.display = "none"; svg.append(c);
      return [q, c];
    });
    const hit = el("rect", {
      x: L - 6, y: top, width: pw + 12, height: ph, fill: "transparent", class: "hit", tabindex: 0, role: "img",
      "aria-label": (s.cap || "Chart") + ", " + s.x[0] + " to " + s.x[n - 1] + ". Use the left and right arrow keys to read values."
    });
    svg.append(hit);
    let cur = n - 1;
    const at = (i, cx, cy) => {
      cur = i;
      const x = X(i);
      ch.setAttribute("x1", x); ch.setAttribute("x2", x); ch.style.display = "";
      dots.forEach(([q, c]) => {
        const v = q.values[i];
        c.style.display = v == null ? "none" : "";
        if (v != null) { c.setAttribute("cx", x); c.setAttribute("cy", Y(v)); }
      });
      const rows = [];
      everyone.forEach(q => {
        if (q.values[i] == null) return;
        rows.push({ name: q.name, color: q.color, value: fmt.val(q.values[i]) });
        if (q.lo) rows.push({ name: "low", value: fmt.val(q.lo[i]) }, { name: "high", value: fmt.val(q.hi[i]) });
      });
      const b = svg.getBoundingClientRect();
      showTip(s.x[i], rows, cx == null ? b.left + x : cx, cy == null ? b.top + H / 2 : cy);
    };
    const off = () => { ch.style.display = "none"; dots.forEach(d => d[1].style.display = "none"); hideTip(); };
    const clamp = i => Math.max(0, Math.min(n - 1, i));
    hit.addEventListener("pointermove", e => {
      const x = e.clientX - svg.getBoundingClientRect().left;
      at(clamp(isCol ? Math.floor((x - L) / (pw / n)) : Math.round((x - L) / (pw / Math.max(1, n - 1)))), e.clientX, e.clientY);
    });
    hit.addEventListener("pointerleave", off);
    hit.addEventListener("blur", off);
    hit.addEventListener("focus", () => { if (hit.matches(":focus-visible")) at(cur); });
    hit.addEventListener("keydown", e => {
      const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (d) { e.preventDefault(); at(clamp(cur + d)); }
    });
    return H;
  }

  // ---------- horizontal bars (grouped). Losses (all negative) grow to the right so length reads as size.
  function drawBars(svg, s, W) {
    const k = s.series.length, fmt = K[s.kind], n = s.cats.length, bw = k > 2 ? 12 : k > 1 ? 10 : 16;
    const inner = k * bw + (k - 1) * 2, stack = W < (n > 16 ? 420 : 560), pad = k > 1 ? 12 : 10, rowH = inner + pad + (stack ? 18 : 0);
    const vals = finite(s.series.flatMap(q => q.values)), lo = Math.min(0, ...vals), hi = Math.max(0, ...vals), flip = hi <= 0 && lo < 0;
    const a = flip ? lo : 0, span = flip ? -lo : hi || 1, T = ticks(a, flip ? 0 : span, stack ? 2 : 5), m = s.crore ? 0 : Math.max(Math.abs(T.lo), Math.abs(T.hi));
    const lbl = s.label || ((q, i) => short(s.kind, q.values[i]));
    const vw = Math.max(...s.series.flatMap(q => q.values.map((v, i) => tw(lbl(q, i), 11.5)))) + 12;
    const L = stack ? 2 : Math.min(W * .36, Math.max(...s.cats.map(c => tw(c.name, 12.5))) + 16), pw = W - L - vw, H = n * rowH + 36;
    const X = v => L + Math.abs(v) / span * pw;
    T.t.forEach(v => {
      if (Math.abs(v) > span * 1.0001) return;
      svg.append(line(X(v), 2, X(v), H - 30, v === 0 ? AXIS : GRID), text(X(v), H - 14, fmt.tick(v, m, T.step), { a: v === 0 ? "start" : "middle" }));
    });
    s.cats.forEach((c, i) => {
      const y0 = 4 + i * rowH, yb = y0 + pad / 2 + (stack ? 18 : 0), g = el("g", { class: "barrow" });
      g.append(el("rect", { x: 0, y: y0, width: W, height: rowH, fill: "transparent" }));
      g.append(stack ? text(L, yb - 10, c.name, { fill: INK, size: 12.5 }) : text(L - 10, yb + inner / 2, c.name, { a: "end", fill: INK, size: 12.5 }));
      s.series.forEach((q, j) => {
        const v = q.values[i], y = yb + j * (bw + 2);
        if (v == null) return;
        if (v) g.append(el("path", { d: bar(L, y, Math.max(1, X(v) - L), bw, "r"), fill: c.color || q.color }));
        g.append(text(X(v) + 6, y + bw / 2, lbl(q, i), { size: 11.5, fill: INK }));
      });
      hot(g, c.name + (c.note ? " (" + c.note + ")" : ""), s.series.filter(q => q.values[i] != null).map(q => ({ name: q.name, color: c.color || q.color, value: fmt.val(q.values[i]) })));
      svg.append(g);
    });
    return H;
  }

  // ---------- scatter
  function drawScatter(svg, s, W) {
    const H = s.height || 440, P = s.points, fx = K[s.xKind], fy = K[s.kind], ys = P.map(p => p.y), xs = P.map(p => p.x);
    const z = s.fit ? [] : [0, ...(s.domain || [])], T = ticks(Math.min(...z, ...ys), Math.max(...z, ...ys), 6), m = Math.max(Math.abs(T.lo), Math.abs(T.hi)), lab = T.t.map(v => fy.tick(v, m, T.step));
    const L = Math.max(...lab.map(t => tw(t))) + 12, R = 24, top = 14, B = 52, pw = W - L - R, ph = H - top - B;
    let X, xt;
    if (s.logX) {
      const a = Math.floor(Math.log10(Math.min(...xs))), b = Math.ceil(Math.log10(Math.max(...xs)));
      X = v => L + (Math.log10(v) - a) / (b - a) * pw;
      xt = []; for (let i = a; i <= b; i++) xt.push([10 ** i, IN(10 ** i)]);
    } else {
      const q = ticks(Math.min(...xs), Math.max(...xs), W < 560 ? 3 : 5);
      X = v => L + (v - q.lo) / (q.hi - q.lo) * pw;
      xt = q.t.map(v => [v, fx.tick(v, 1, q.step)]);
    }
    const Y = v => top + (T.hi - v) / (T.hi - T.lo) * ph;
    T.t.forEach((v, i) => svg.append(line(L, Y(v), L + pw, Y(v), v === 0 ? AXIS : GRID), text(L - 8, Y(v), lab[i], { a: "end" })));
    xt.forEach(([v, t]) => svg.append(text(Math.min(X(v), W - tw(t) / 2), H - 36, t, { a: "middle" })));
    svg.append(text(L + pw / 2, H - 12, s.xTitle, { a: "middle" }));
    // label the dots that have room, largest first
    const boxes = P.map(p => ({ x: X(p.x) - 7, y: Y(p.y) - 7, w: 14, h: 14 }));
    const clash = b => boxes.some(o => b.x < o.x + o.w && b.x + b.w > o.x && b.y < o.y + o.h && b.y + b.h > o.y);
    [...P].sort((a, b) => Math.abs(b.y) - Math.abs(a.y)).forEach(p => {
      const w = tw(p.name, 11) + 4, x = X(p.x), y = Y(p.y);
      for (const [bx, a, tx] of [[x + 9, "start", x + 10], [x - 9 - w, "end", x - 10]]) {
        const b = { x: bx, y: y - 7, w, h: 14 };
        if (b.x < L || b.x + b.w > W || clash(b)) continue;
        boxes.push(b);
        svg.append(text(tx, y, p.name, { a, size: 11, fill: INK }));
        break;
      }
    });
    P.forEach(p => {
      const g = el("g", { class: "pt" });
      g.append(el("circle", { cx: X(p.x), cy: Y(p.y), r: 12, fill: "transparent" }), el("circle", { cx: X(p.x), cy: Y(p.y), r: 5, fill: p.color, stroke: SURF, "stroke-width": 2 }));
      hot(g, p.name, [{ name: s.yTitle, color: p.color, value: fy.val(p.y) }, { name: s.xTip, value: fx.val(p.x) }]);
      svg.append(g);
    });
    return H;
  }

  // ---------- map of mandals. One path per colour keeps the page light; hovering looks up the mandal under the pointer.
  const mix = (a, b, t) => "#" + [1, 3, 5].map(i => Math.round(parseInt(a.substr(i, 2), 16) * (1 - t) + parseInt(b.substr(i, 2), 16) * t).toString(16).padStart(2, "0")).join("");
  const along = (r, t) => { const x = t * (r.length - 1), i = Math.min(r.length - 2, Math.floor(x)); return mix(r[i], r[i + 1], x - i); };
  /* classes shared by maps that are compared. ramp: light to dark. div: [ramp for falls, ramp for rises] */
  function scale(vals, ramp, div) {
    const v = finite(vals).sort((a, b) => a - b), q = p => v[Math.round(p * (v.length - 1))], lo = q(.01), hi = q(.99);
    if (div) {
      const m = Math.max(Math.abs(lo), Math.abs(hi)) / 3 || 1, p = 10 ** Math.floor(Math.log10(m)), f = m / p, st = (f > 5 ? 10 : f > 2.5 ? 5 : f > 2 ? 2.5 : f > 1 ? 2 : 1) * p;
      const c = [-3, -2, -1, 0, 1, 2, 3];
      return { step: st, edges: [-2.5, -1.5, -.5, .5, 1.5, 2.5].map(x => x * st), mids: c.map(x => x * st), colors: c.map(x => x ? along(div[x > 0 ? 1 : 0], (Math.abs(x) - .4) / 2.6) : "#e3e7ea") };
    }
    const T = ticks(lo, hi, 6), e = T.t.filter(x => x > lo && x < hi), n = e.length;
    return { step: T.step, edges: e, colors: Array.from({ length: n + 1 }, (_, i) => along(ramp, n ? i / n : .5)) };
  }
  const shapes = new Map(), ctx = cv;
  function shape(d) {
    if (shapes.has(d)) return shapes.get(d);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    d.split("M").slice(1).forEach(r => {
      const a = r.replace("z", "").split("l"), see = () => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
      let [x, y] = a[0].split(",").map(Number);
      see();
      a[1].split(" ").forEach(p => { const [u, v] = p.split(","); x += +u; y += +v; see(); });
    });
    const o = { x0, y0, x1, y1, p: new Path2D(d) };
    shapes.set(d, o);
    return o;
  }
  let rampId = 0;
  function drawMap(svg, s, W) {
    const G = s.geo, w = Math.min(W, s.max || 460), k = w / G.w, ox = (W - w) / 2, mh = G.h * k, H = mh + (s.cats ? 8 : 48), fmt = K[s.kind];
    const sc = s.cats ? { colors: s.cats.map(c => c.color), edges: s.cats.slice(1).map((_, i) => i + .5) } : s.scale || { colors: [], edges: [] };
    /* knots: data minimum, the edges, data maximum. A value is placed between its two knots and the
       colour runs smoothly along the ramp, so there are no steps. The edges still give the key its ticks. */
    const fin = finite(s.values), n = sc.colors.length, E = sc.edges, gap = E.length > 1 ? E[1] - E[0] : 1, gapR = E.length > 1 ? E[E.length - 1] - E[E.length - 2] : 1;
    const knots = s.cats || !n ? [] : [Math.min(...fin, E[0] - gap), ...E, Math.max(...fin, E[E.length - 1] + gapR)];
    const pos = v => { let j = 0; while (j < knots.length - 2 && v > knots[j + 1]) j++; return Math.max(0, Math.min(1, (j + (v - knots[j]) / ((knots[j + 1] - knots[j]) || 1)) / n)); };
    const colorOf = v => s.cats ? sc.colors[v] : sc.zero && v === 0 ? "#e3e7ea" : along(sc.colors, pos(v)), by = new Map();
    G.m.forEach((d, i) => { if (s.values[i] == null) return; const c = colorOf(s.values[i]); by.set(c, (by.get(c) || "") + d); });
    const g = el("g", { transform: `translate(${ox} 0) scale(${k})` }), P = (d, at) => el("path", { d, fill: "none", "vector-effect": "non-scaling-stroke", "stroke-linejoin": "round", ...at });
    if (G.bg) g.append(P(G.bg, { fill: "#eef2f4", stroke: AXIS }));
    g.append(P(G.m.filter((d, i) => s.values[i] == null).join(""), { fill: "#d5dbdf" }));
    by.forEach((d, c) => g.append(P(d, { fill: c, stroke: c, "stroke-width": .4 })));
    g.append(P(G.d.join(""), { stroke: G.ink || "#fff", "stroke-width": .9 }));
    const sel = s.sel && s.sel();
    if (sel) g.append(P(sel, { stroke: "#fff", "stroke-width": 4 }), P(sel, { stroke: INK, "stroke-width": 2 }));
    const hl = P("", { stroke: INK, "stroke-width": 1.5 });
    g.append(hl);
    svg.append(g);
    // colour key
    const zw = sc.zero ? 28 : 0, kw = Math.min(W - 24 - zw, 300), cw = kw / n, kx = (W - kw + zw) / 2, ky = mh + 12, t = v => (s.signed && v > 0 ? "+" : "") + fmt.tick(v, 1, sc.step);
    if (!s.cats && n) {
      const id = "ramp" + (++rampId), gr = el("linearGradient", { id });
      for (let i = 0; i <= 20; i++) gr.append(el("stop", { offset: i / 20, "stop-color": along(sc.colors, i / 20) }));
      const defs = el("defs");
      defs.append(gr);
      svg.append(defs, el("rect", { x: kx, y: ky, width: kw, height: 10, fill: `url(#${id})` }));
      if (sc.zero) svg.append(el("rect", { x: kx - 26, y: ky, width: 14, height: 10, fill: "#e3e7ea" }), text(kx - 19, ky + 22, "0", { a: "middle", size: 11 }));
      const tk = sc.mids ? sc.mids.map((v, i) => [v, (i + .5) * cw]) : E.map((v, i) => [v, (i + 1) * cw]);
      tk.forEach(([v, x]) => svg.append(line(kx + x, ky + 10, kx + x, ky + 13, INK2), text(kx + x, ky + 22, t(v), { a: "middle", size: 11 })));
    }
    // pointer
    const hit = el("rect", { x: ox, y: 0, width: w, height: mh, fill: "transparent", role: "img", "aria-label": (s.cap || "Map") + ". Map. Use the Table button for the numbers." });
    if (s.pick) hit.style.cursor = "pointer";
    svg.append(hit);
    const find = e => {
      const b = svg.getBoundingClientRect(), x = (e.clientX - b.left - ox) / k, y = (e.clientY - b.top) / k;
      return G.m.findIndex(d => { const o = shape(d); return x >= o.x0 && x <= o.x1 && y >= o.y0 && y <= o.y1 && ctx.isPointInPath(o.p, x, y); });
    };
    const off = () => { hl.setAttribute("d", ""); hideTip(); };
    hit.addEventListener("pointermove", e => {
      const i = find(e);
      if (i < 0) return off();
      hl.setAttribute("d", G.m[i]);
      const c = s.values[i] == null ? "transparent" : colorOf(s.values[i]), nm = s.names[i];
      showTip(nm[2] ? `${nm[0]}, ${nm[1]} (${nm[2]})` : nm.join(", "), s.tip ? s.tip(i, c) : [{ name: s.cap, color: c, value: s.cats ? (s.cats[s.values[i]] || { name: "Not applicable" }).name : s.signed ? signed(s.kind, s.values[i]) : fmt.val(s.values[i]) }], e.clientX, e.clientY);
    });
    hit.addEventListener("pointerleave", off);
    // circles sized by value, largest first so that small ones stay on top
    if (s.circles) {
      const R = v => Math.sqrt(Math.max(0, v)) * s.f * w / 460;
      s.circles.map((c, i) => [c, i]).sort((a, b) => b[0].v - a[0].v).forEach(([c]) => {
        const q = el("g", { class: "pt" }), x = ox + c.x * k, y = c.y * k;
        q.append(el("circle", { cx: x, cy: y, r: Math.max(8, R(c.v)), fill: "transparent" }), el("circle", { cx: x, cy: y, r: Math.max(2, R(c.v)), fill: c.color, "fill-opacity": .85, stroke: SURF, "stroke-width": 1 }));
        hot(q, c.title, c.rows);
        svg.append(q);
      });
      let x = ox + 10;
      s.sizes.forEach(v => { const r = R(v); svg.append(el("circle", { cx: x + r, cy: mh + 22, r, fill: "none", stroke: INK2 }), text(x + 2 * r + 6, mh + 22, IN(v))); x += 2 * r + tw(IN(v)) + 24; });
    }
    hit.addEventListener("click", e => { const i = find(e); if (i >= 0 && s.pick) s.pick(i); });
    return H;
  }
  const redrawMaps = () => document.querySelectorAll(".plot").forEach(b => { if (b._map && b._w) b._draw(b._w); });

  // ---------- table twin and downloads
  function tableOf(s) {
    if (s.type === "map") {
      const head = s.head || ["Mandal", "District", "Zone"], t = s.cats && (v => (s.cats[v] || { name: "Not applicable" }).name);
      return { head: [...head, s.cap], rows: s.names.map((n, i) => [...n, t ? t(s.values[i]) : s.values[i]]), kinds: [...head.map(() => null), t ? null : s.kind] };
    }
    if (s.type === "scatter") return { head: [s.head || "Sector", s.xTip, s.yTitle], rows: s.points.map(p => [p.name, p.x, p.y]), kinds: [null, s.xKind, s.kind] };
    const q = [];
    [...s.series, ...(s.lines || [])].forEach(a => {
      q.push([a.name, a.values]);
      if (a.lo) q.push([a.name + ", low", a.lo], [a.name + ", high", a.hi]);
    });
    const names = s.cats ? s.cats.map(c => c.name) : s.x;
    return { head: [s.cats ? s.head || "Sector" : "Year", ...q.map(a => a[0])], rows: names.map((nm, i) => [nm, ...q.map(a => a[1][i])]), kinds: [null, ...q.map(() => s.kind)] };
  }
  const cell = (v, k) => v == null ? "" : !k ? v : k === "pct" ? neg((v * 100).toFixed(3)) : k === "cr" ? IN(v) : v.toFixed(2);
  const unitHead = (t, k) => t + (k === "pct" ? " (%)" : k === "cr" ? " (₹ crore)" : k && K[k].u ? " (" + K[k].u + ")" : "");
  const slug = t => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
  function save(blob, name) {
    const a = h("a");
    a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function csv(f, tabs) {
    const esc = v => v == null ? "" : /[",\n]/.test(v) ? '"' + String(v).replace(/"/g, '""') + '"' : v;
    const num = (v, k) => k === "pct" && v != null ? +(v * 100).toFixed(5) : v;
    const parts = tabs.map(([t, d]) => [[t], d.head.map((x, i) => unitHead(x, d.kinds[i])), ...d.rows.map(r => r.map((v, i) => num(v, d.kinds[i])))]);
    if (f.source) parts.push([[f.source]]);
    save(new Blob(["﻿" + parts.map(p => p.map(r => r.map(esc).join(",")).join("\r\n")).join("\r\n\r\n")], { type: "text/csv" }), slug(f.title) + ".csv");
  }
  function wrapText(s, max, size, w) {
    const out = [""];
    s.split(" ").forEach(x => {
      const t = (out[out.length - 1] + " " + x).trim();
      if (tw(t, size, w) > max) out.push(x); else out[out.length - 1] = t;
    });
    return out;
  }
  function png(f, fig) {
    const svgs = [...fig.querySelectorAll("svg.chart")], row = f.plots.every(s => s.type === "map"), W = Math.max(720, ...svgs.map(s => s.clientWidth), row ? svgs.reduce((t, s) => t + s.clientWidth + 24, -24) : 0) + 48;
    const root = el("svg", { xmlns: NS, width: W }), bg = el("rect", { width: W, fill: SURF });
    let y = 36, x = 24;
    root.append(bg);
    wrapText(f.title, W - 48, 20, 600).forEach(t => { root.append(text(24, y, t, { size: 20, w: 600, fill: INK })); y += 27; });
    wrapText(f.sub || "", W - 48, 13).forEach(t => { root.append(text(24, y, t, { size: 13 })); y += 19; });
    if (f.legend && f.legend.length > 1) {
      f.legend.forEach(l => {
        root.append(el("rect", { x, y: y + 4, width: 16, height: 4, fill: l.color }), text(x + 22, y + 6, l.name, { fill: INK }));
        x += tw(l.name) + 46;
      });
      y += 24;
    }
    let left = 24, low = 0; // maps go side by side, other charts one below the other
    svgs.forEach(s => {
      const y0 = y;
      const note = [s.parentNode.dataset.cap, s.parentNode.dataset.unit].filter(Boolean).join(", ");
      if (note) { root.append(text(left, y + 10, note, { w: 600, fill: INK })); y += 24; }
      const c = s.cloneNode(true), ht = +s.getAttribute("height");
      c.setAttribute("x", left); c.setAttribute("y", y); c.setAttribute("width", s.getAttribute("width"));
      root.append(c);
      y += ht + 14;
      if (row) { low = Math.max(low, y); y = y0; left += +s.getAttribute("width") + 24; }
    });
    if (row) y = low;
    wrapText(f.source || "", W - 48, 11).forEach(t => { root.append(text(24, y + 8, t, { size: 11 })); y += 16; });
    y += 20;
    root.setAttribute("height", y); bg.setAttribute("height", y);
    const img = new Image(), z = 2;
    img.onload = () => {
      const c = h("canvas");
      c.width = W * z; c.height = y * z;
      const g = c.getContext("2d");
      g.scale(z, z); g.drawImage(img, 0, 0);
      c.toBlob(b => save(b, slug(f.title) + ".png"));
    };
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(root));
  }

  // ---------- mounting
  const RO = new ResizeObserver(es => es.forEach(e => {
    const w = Math.floor(e.contentRect.width);
    if (w > 0 && w !== e.target._w) { e.target._w = w; e.target._draw(w); }
  }));
  // text is measured to lay out labels, so draw again once the web font has arrived
  document.fonts.load("12px Inter", "0\u20b9").then(() => document.querySelectorAll(".plot").forEach(b => { if (b._w) b._draw(b._w); })).catch(() => {});
  function plot(box, s) {
    box._draw = W => {
      const svg = el("svg", { class: "chart", width: W, role: "group", "aria-label": s.cap || "Chart" });
      const H = (s.type === "hbar" ? drawBars : s.type === "scatter" ? drawScatter : s.type === "map" ? drawMap : drawTime)(svg, s, W);
      svg.setAttribute("height", H);
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      box.replaceChildren(svg);
    };
    box._map = s.type === "map";
    box.style.minHeight = (s.height || 100) + "px"; // keeps the page still until the first draw
    RO.observe(box);
  }
  function unitOf(s) {
    if (s.type === "map") return s.cats ? "" : K[s.kind].unit();
    if (s.crore) return K.cr.unit(0); // keep plain crore when the bar labels are in crore
    const v = finite(s.type === "scatter" ? s.points.map(p => p.y) : [...s.series, ...(s.lines || [])].flatMap(q => [...q.values, ...(q.hi || [])]));
    const all = [...v, ...(s.domain || [])], T = ticks(Math.min(0, ...all), Math.max(0, ...all), s.type === "hbar" ? 5 : s.mini ? 3 : 6);
    return K[s.kind].unit(Math.max(Math.abs(T.lo), Math.abs(T.hi)));
  }
  /* figure: {title, sub, note (footnote under the plots), source, legend:[{name,color}], plots:[spec], cols, h} */
  function figure(f) {
    const fig = h("figure", "fig"), head = h("figcaption"), g = h("div", "plots" + (f.plots.length > 1 ? " c" + (f.cols || 2) : "")), tabs = [];
    fig.dataset.kind = [...new Set(f.plots.map(s => s.type))].join("+"); // read by analytics.js
    head.append(h(f.h || "h3", null, f.title));
    if (f.sub) head.append(h("p", "sub", f.sub));
    fig.append(head);
    if (f.legend && f.legend.length > 1) {
      const l = h("div", "legend");
      f.legend.forEach(x => { const s = h("span"), i = h("i"); i.style.background = x.color; s.append(i, x.name); l.append(s); });
      fig.append(l);
    }
    f.plots.forEach(s => {
      const w = h("div", "plotwrap"), b = h("div", "plot"), u = unitOf(s);
      if (s.cap) w.append(h("div", "cap", s.cap));
      if (u || f.plots.some(unitOf)) w.append(h("div", "unit", u || " ")); // blank line keeps panels level
      b.dataset.cap = s.cap || ""; b.dataset.unit = u;
      w.append(b); g.append(w); plot(b, s);
      tabs.push([s.cap || f.title, tableOf(s)]);
    });
    fig.append(g);
    if (f.note) fig.append(h("p", "fnote", f.note));
    const foot = h("div", "figfoot"), act = h("div", "acts"), tb = h("button", null, "Table"), c = h("button", null, "CSV"), p = h("button", null, "Image");
    [[tb, "Show the numbers"], [c, "Download the numbers"], [p, "Download as a PNG image"]].forEach(([b, t]) => { b.type = "button"; b.title = t; act.append(b); });
    tb.setAttribute("aria-expanded", "false");
    foot.append(h("p", "src", f.source || ""), act);
    fig.append(foot);
    let t;
    tb.onclick = () => {
      tb.setAttribute("aria-expanded", String(!t));
      if (t) { t.remove(); t = null; return; }
      t = h("div", "tables");
      tabs.forEach(([cap, d]) => {
        const w = h("div", "tw"), e = h("table"), hr = h("tr"), th = h("thead"), bd = h("tbody");
        w.tabIndex = 0;
        d.head.forEach((x, i) => { const q = h("th", null, unitHead(x, d.kinds[i])); q.scope = "col"; hr.append(q); });
        th.append(hr);
        d.rows.forEach(r => {
          const tr = h("tr");
          r.forEach((v, i) => { const q = h(i ? "td" : "th", null, cell(v, d.kinds[i])); if (!i) q.scope = "row"; tr.append(q); });
          bd.append(tr);
        });
        e.append(h("caption", null, cap), th, bd);
        w.append(e); t.append(w);
      });
      fig.append(t);
    };
    c.onclick = () => csv(f, tabs);
    p.onclick = () => png(f, fig);
    return fig;
  }

  /* plain table in a card: {title, sub, head, rows, source} */
  function card(t) {
    const f = h("figure", "fig"), c = h("figcaption"), w = h("div", "tw plain"), e = h("table"), th = h("thead"), hr = h("tr"), b = h("tbody");
    c.append(h("h3", null, t.title));
    if (t.sub) c.append(h("p", "sub", t.sub));
    t.head.forEach(x => { const q = h("th", null, x); q.scope = "col"; hr.append(q); });
    th.append(hr);
    t.rows.forEach(r => { const tr = h("tr", r.strong ? "strong" : null); r.forEach((v, i) => { const q = h(i ? "td" : "th", null, v); if (!i) q.scope = "row"; tr.append(q); }); b.append(tr); });
    e.append(th, b); w.append(e); w.tabIndex = 0;
    f.append(c, w);
    if (t.source) { const p = h("p", "src", t.source); p.style.marginTop = "12px"; f.append(p); }
    return f;
  }

  /* ordinary least squares line through yearly values: { slope (per year), fit (value on the line for each year) } */
  function ols(x, y) {
    const n = x.length, mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n;
    let sxy = 0, sxx = 0;
    x.forEach((v, i) => { sxy += (v - mx) * (y[i] - my); sxx += (v - mx) ** 2; });
    const slope = sxy / sxx;
    return { slope, fit: x.map(v => +(my + slope * (v - mx)).toFixed(3)) };
  }
  // temperature paths: thin line for each year, thick straight OLS line per scenario
  function tempPlot(x, list, o = {}) {
    const fits = list.map(q => ({ ...q, ...ols(x, q.values) }));
    return {
      legend: fits.map(q => ({ name: `${q.name}: thin line each year, thick line OLS trend (${q.slope >= 0 ? "+" : "−"}${Math.abs(q.slope).toFixed(3)}°C a year)`, color: q.color })),
      plot: {
        type: "line", kind: "temp", x: x.map(String), zero: false, endLabels: false, ...o,
        series: fits.map(q => ({ name: q.name + ", OLS trend", color: q.color, values: q.fit })),
        lines: [...fits.map(q => ({ name: q.name + ", each year", color: q.color, thin: 1, values: q.values })), ...(o.lines || [])]
      }
    };
  }
  // scenario explanations, shown on hover or keyboard focus wherever a scenario is named
  const SSP_HINT = {
    ssp245: "SSP2-4.5, middle of the road: the world carries on much as it does today. Emissions peak around mid-century and then fall slowly, warming the planet by about 2.7°C by 2081–2100 (IPCC AR6, best estimate).",
    ssp585: "SSP5-8.5, worst case: fast growth powered by fossil fuels. Emissions keep rising through the century, warming the planet by about 4.4°C by 2081–2100 (IPCC AR6, best estimate).",
    both: "Shows SSP2-4.5 and SSP5-8.5 side by side, each compared with a Telangana that warms no further."
  };
  function ssp(key, text) {   // inline scenario name with a hint
    const e = h("span", "hint", text); e.dataset.ssp = key; e.tabIndex = 0; return e;
  }
  const hintBox = h("div", "hintbox"); hintBox.setAttribute("role", "tooltip"); hintBox.id = "hintbox";
  document.body.append(hintBox);
  const hintOf = e => e.dataset.hint || SSP_HINT[e.dataset.ssp];
  function showHint(e) {
    hintBox.textContent = hintOf(e); hintBox.style.display = "block";
    const r = e.getBoundingClientRect(), b = hintBox.getBoundingClientRect(), vw = document.documentElement.clientWidth;
    const left = Math.max(8, Math.min(r.left, vw - b.width - 8)), below = r.bottom + 8 + b.height < innerHeight;
    hintBox.style.left = left + "px"; hintBox.style.top = (below ? r.bottom + 8 : r.top - b.height - 8) + "px";
    e.setAttribute("aria-describedby", "hintbox");
  }
  const hideHint = () => { hintBox.style.display = "none"; };
  const target = ev => ev.target.closest && ev.target.closest("[data-hint],[data-ssp]");
  document.addEventListener("mouseover", ev => { const t = target(ev); if (t && hintOf(t)) showHint(t); else hideHint(); });
  document.addEventListener("focusin", ev => { const t = target(ev); if (t && hintOf(t)) showHint(t); else hideHint(); });
  document.addEventListener("focusout", hideHint);
  document.addEventListener("keydown", ev => { if (ev.key === "Escape") hideHint(); });
  addEventListener("scroll", hideHint, { passive: true });
  window.CH = {
    SSP_HINT, ssp,
    figure, card, h, C, K, IN, scale, signed, redrawMaps, ols, tempPlot,
    SOURCE: "Source: Telangana 20-sector Ghosh model (2019 MRIO); Jain, O’Sullivan and Taraz (2020) sensitivities; NEX-GDDP-CMIP6 15-model median; MoSPI/NSO GSVA to 2024-25. Not a growth forecast: the gap between the paths is the result. GSVA at current prices (nominal)."
  };
})();
