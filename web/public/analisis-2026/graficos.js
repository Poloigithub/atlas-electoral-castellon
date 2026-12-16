/* Gráficos SVG sin dependencias, con tooltip al pasar el ratón o tocar.
 * G.lineas(id, series, opts)    series: [{nombre, puntos: [[x, y], ...]}]
 * G.barras(id, items, opts)     items:  [{etq, v, tip, resalta}]  horizontales
 * G.columnas(id, items, opts)   items:  [{etq, v, tip}]           verticales
 * G.mapa(id, geo, valores, opts) coropleta: valores {codigo: v}, rampa secuencial
 *                                 (o categórica con opts.categorias = {valor: {color, etq}})
 * G.pares(id, items, opts)      items:  [{etq, a, b, tip}]  dos valores por fila (punto y punto)
 * G.dispersion(id, puntos, opts) puntos: [{x, y, etq, tip, grupo}]
 * G.puntos(id, puntos, opts)   puntos: [{x, y, color, tip}]  serie temporal con puntos coloreados (calidad)
 * (barras acepta d.color para colorear cada barra)
 */
(function () {
  const NS = "http://www.w3.org/2000/svg";
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const color = (i) => css(`--serie-${i + 1}`);
  const num = (v, d = 1) => (v == null || isNaN(v) ? "—" :
    v.toLocaleString("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d }));

  const tip = document.createElement("div");
  tip.className = "tooltip";
  tip.setAttribute("role", "status");
  document.body.appendChild(tip);
  function mostrar(ev, html) {
    tip.innerHTML = html;
    tip.style.opacity = 1;
    const p = ev.touches ? ev.touches[0] : ev;
    tip.style.left = Math.min(p.clientX + 14, window.innerWidth - tip.offsetWidth - 8) + "px";
    tip.style.top = Math.max(p.clientY - tip.offsetHeight - 12, 8) + "px";
  }
  const ocultar = () => (tip.style.opacity = 0);

  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function texto(parent, x, y, t, attrs = {}) {
    const e = el("text", { x, y, ...attrs }, parent);
    e.textContent = t;
    return e;
  }
  // etiqueta que no cabe (pantallas estrechas): primero letra más pequeña, después se corta con "…"
  function ajustar(t, max) {
    if (!(max > 0) || t.getComputedTextLength() <= max) return t;
    const entero = t.textContent;
    t.style.fontSize = "10px";
    if (t.getComputedTextLength() > max) {
      let s = entero;
      while (s.length > 4 && t.getComputedTextLength() > max) { s = s.slice(0, -1); t.textContent = s.trimEnd() + "…"; }
    }
    el("title", {}, t).textContent = entero;
    return t;
  }
  const ancho = (id) => Math.max(document.getElementById(id).clientWidth || 720, 320);
  function lienzo(id, w, h) {
    const c = document.getElementById(id);
    c.innerHTML = "";
    return el("svg", { viewBox: `0 0 ${w} ${h}`, role: "img" }, c);
  }
  function ticks(min, max, n = 5) {
    const paso = Math.pow(10, Math.floor(Math.log10((max - min) / n)));
    const m = [1, 2, 2.5, 5, 10].map((k) => k * paso).find((s) => (max - min) / s <= n) || paso * 10;
    const out = [];
    for (let v = Math.ceil(min / m) * m; v <= max + 1e-9; v += m) out.push(+v.toFixed(10));
    return out;
  }
  function leyenda(id, nombres, colores) {
    const c = document.getElementById(id);
    const l = document.createElement("div");
    l.className = "leyenda";
    l.innerHTML = nombres.map((n, i) => `<span><i style="background:${color(colores ? colores[i] : i)}"></i>${n}</span>`).join("");
    c.prepend(l);
  }

  /* ------------------------------------------------------------------ líneas */
  function lineas(id, series, o = {}) {
    const W = ancho(id), H = o.alto || Math.round(Math.min(300, W * 0.55)), m = { t: 14, r: 56, b: 28, l: 48 };
    const svg = lienzo(id, W, H);
    const xs = [...new Set(series.flatMap((s) => s.puntos.map((p) => p[0])))].sort((a, b) => a - b);
    const ys = series.flatMap((s) => s.puntos.map((p) => p[1])).filter((v) => v != null);
    const y0 = o.ymin ?? 0, y1 = o.ymax ?? Math.max(...ys) * 1.15;
    const X = (x) => m.l + ((x - xs[0]) / (xs[xs.length - 1] - xs[0] || 1)) * (W - m.l - m.r);
    const Y = (y) => H - m.b - ((y - y0) / (y1 - y0)) * (H - m.t - m.b);
    const fy = o.fmt || ((v) => num(v, 0));
    for (const t of ticks(y0, y1)) {
      el("line", { x1: m.l, x2: W - m.r, y1: Y(t), y2: Y(t), class: "rejilla" }, svg);
      texto(svg, m.l - 6, Y(t) + 4, fy(t), { "text-anchor": "end" });
    }
    // años en el eje: los que quepan (unos 42 px cada uno)
    const paso = Math.max(xs.length > 8 ? 2 : 1, Math.ceil(xs.length / Math.max(1, Math.floor((W - m.l - m.r) / 42))));
    if (o.xticks) o.xticks.forEach((x) => texto(svg, X(x), H - 8, (o.fmtX || String)(x), { "text-anchor": "middle" }));
    else xs.forEach((x, i) => { if ((xs.length - 1 - i) % paso === 0) texto(svg, X(x), H - 8, x, { "text-anchor": "middle" }); });
    const finales = series.map((s) => { const p = s.puntos.filter((q) => q[1] != null); return p.length ? p[p.length - 1][1] : null; });
    // etiquetas finales: se separan para que no se monten (mínimo 13 px entre ellas)
    const auto = series.map((s) => s.dy || 0);
    const orden = series.map((s, i) => i).filter((i) => finales[i] != null && series[i].dy == null)
      .sort((a, b) => Y(finales[a]) - Y(finales[b]));
    const pos = orden.map((i) => Y(finales[i]));
    for (let k = 1; k < pos.length; k++) if (pos[k] - pos[k - 1] < 13) pos[k] = pos[k - 1] + 13;
    const exceso = pos.length ? pos[pos.length - 1] - (H - m.b) : 0;
    if (exceso > 0) for (let k = pos.length - 1; k >= 0; k--) { pos[k] -= exceso; if (k && pos[k] - pos[k - 1] >= 13) break; }
    for (let k = pos.length - 2; k >= 0; k--) if (pos[k + 1] - pos[k] < 13) pos[k] = pos[k + 1] - 13;
    orden.forEach((i, k) => (auto[i] = pos[k] - Y(finales[i])));
    series.forEach((s, i) => {
      const pts = s.puntos.filter((p) => p[1] != null);
      el("path", { d: "M" + pts.map((p) => `${X(p[0])},${Y(p[1])}`).join("L"), fill: "none",
        stroke: color(s.color ?? i), "stroke-width": 2, "stroke-linejoin": "round" }, svg);
      const u = pts[pts.length - 1];
      if (u && o.etiquetaFinal !== false) {
        texto(svg, X(u[0]) + 6, Y(u[1]) + 4 + auto[i], (o.fmtFinal || fy)(u[1]), { class: "etq-valor" });
      }
    });
    if (series.length > 1) leyenda(id, series.map((s) => s.nombre), series.map((s, i) => s.color ?? i));
    // capa de hover: línea vertical + puntos + tooltip
    const g = el("g", { opacity: 0 }, svg);
    const vl = el("line", { y1: m.t, y2: H - m.b, class: "eje" }, g);
    const dots = series.map((s, i) => el("circle", { r: 4, fill: color(s.color ?? i), stroke: css("--fondo"), "stroke-width": 2 }, g));
    const zona = el("rect", { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: "transparent" }, svg);
    const mover = (ev) => {
      const r = svg.getBoundingClientRect();
      const p = ev.touches ? ev.touches[0] : ev;
      const px = ((p.clientX - r.left) / r.width) * W;
      const x = xs.reduce((a, b) => (Math.abs(X(b) - px) < Math.abs(X(a) - px) ? b : a));
      g.setAttribute("opacity", 1);
      vl.setAttribute("x1", X(x)); vl.setAttribute("x2", X(x));
      let html = `<b>${(o.fmtX || String)(x)}</b>`;
      series.forEach((s, i) => {
        const pt = s.puntos.find((q) => q[0] === x);
        if (pt && pt[1] != null) {
          dots[i].setAttribute("cx", X(x)); dots[i].setAttribute("cy", Y(pt[1])); dots[i].setAttribute("opacity", 1);
          html += `<br><span style="color:${color(s.color ?? i)}">●</span> ${s.nombre}: <b>${(o.fmtTip || fy)(pt[1])}</b>`;
        } else dots[i].setAttribute("opacity", 0);
      });
      mostrar(ev, html);
    };
    zona.addEventListener("mousemove", mover);
    zona.addEventListener("touchstart", mover, { passive: true });
    zona.addEventListener("mouseleave", () => { g.setAttribute("opacity", 0); ocultar(); });
  }

  /* --------------------------------------------------------- barras horizontales */
  function barras(id, items, o = {}) {
    const W = ancho(id), fila = o.fila ? (W < 560 ? Math.min(o.fila, 30) : o.fila) : 24, m = { t: 6, r: o.letra ? 78 : 62, b: 6, l: Math.min(o.margen || 190, W * 0.46) };
    const letra = o.letra && W < 560 ? Math.min(o.letra, 12.5) : o.letra;  // en móvil, letra normal
    const st = letra ? { style: `font-size:${letra}px` } : {};
    const H = m.t + m.b + items.length * fila;
    const svg = lienzo(id, W, H);
    const max = o.max ?? Math.max(...items.map((d) => d.v)) * 1.05;
    const X = (v) => m.l + (v / max) * (W - m.l - m.r);
    const f = o.fmt || ((v) => num(v, 1));
    const etqs = [];
    items.forEach((d, i) => {
      const y = m.t + i * fila;
      etqs.push(texto(svg, m.l - 8, y + fila / 2 + 4, d.etq, { "text-anchor": "end", ...st }));
      const w = Math.max(X(d.v) - m.l, 1);
      el("rect", { x: m.l, y: y + (fila > 24 ? 6 : 4), width: w, height: fila - (fila > 24 ? 12 : 8), rx: 3,
        fill: d.color || (d.resalta ? color(1) : color(0)) }, svg);
      texto(svg, m.l + w + 6, y + fila / 2 + 4, f(d.v), { class: "etq-valor", ...st });
      const hit = el("rect", { x: 0, y, width: W, height: fila, fill: "transparent" }, svg);
      const h = (ev) => mostrar(ev, d.tip || `<b>${d.etq}</b><br>${f(d.v)}`);
      hit.addEventListener("mousemove", h);
      hit.addEventListener("touchstart", h, { passive: true });
      hit.addEventListener("mouseleave", ocultar);
    });
    // si alguna etiqueta no cabe, todas pasan al mismo tamaño menor (y la que siga sin caber se corta)
    const lim = m.l - 10;
    if (etqs.some((t) => t.getComputedTextLength() > lim)) etqs.forEach((t) => { t.style.fontSize = "10.5px"; });
    etqs.forEach((t) => ajustar(t, lim));
    if (o.ref != null) {  // encima de las barras
      el("line", { x1: X(o.ref), x2: X(o.ref), y1: 0, y2: H, stroke: css("--texto-2"), "stroke-width": 1.5, "stroke-dasharray": "4 3", "pointer-events": "none" }, svg);
    }
  }

  /* ---------------------------------------------------------- columnas verticales */
  function columnas(id, items, o = {}) {
    const W = ancho(id), H = o.alto || Math.round(Math.min(280, W * 0.6)), m = { t: 20, r: 10, b: 40, l: 40 };
    const svg = lienzo(id, W, H);
    const max = o.max ?? Math.max(...items.map((d) => d.v)) * 1.15;
    const bw = (W - m.l - m.r) / items.length;
    const Y = (v) => H - m.b - (v / max) * (H - m.t - m.b);
    const f = o.fmt || ((v) => num(v, 1));
    for (const t of ticks(0, max)) {
      el("line", { x1: m.l, x2: W - m.r, y1: Y(t), y2: Y(t), class: "rejilla" }, svg);
      texto(svg, m.l - 6, Y(t) + 4, num(t, 0), { "text-anchor": "end" });
    }
    items.forEach((d, i) => {
      const x = m.l + i * bw;
      el("rect", { x: x + bw * 0.18, y: Y(d.v), width: bw * 0.64, height: Math.max(Y(0) - Y(d.v), 1), rx: 3, fill: color(0) }, svg);
      texto(svg, x + bw / 2, Y(d.v) - 5, f(d.v), { "text-anchor": "middle", class: "etq-valor" });
      texto(svg, x + bw / 2, H - m.b + 16, d.etq, { "text-anchor": "middle", style: `font-size:${bw < 56 ? 9 : 11}px` });
      const hit = el("rect", { x, y: m.t, width: bw, height: H - m.t - m.b, fill: "transparent" }, svg);
      const h = (ev) => mostrar(ev, d.tip || `<b>${d.etq}</b><br>${f(d.v)}`);
      hit.addEventListener("mousemove", h);
      hit.addEventListener("touchstart", h, { passive: true });
      hit.addEventListener("mouseleave", ocultar);
    });
    if (o.ejeX) texto(svg, (W + m.l) / 2, H - 4, o.ejeX, { "text-anchor": "middle" });
  }

  /* ---------------------------------------------------------------- coropleta */
  /* Coropleta con zoom (rueda, arrastre, pellizco y botones).
   * o.escala: valores para calcular los cortes (por defecto, los del mapa)
   * o.ajustar: encuadra los polígonos dibujados (para subconjuntos de una geometría nacional)
   * o.vb: viewBox propio; o.canarias / o.foral: recuadro de Canarias y gris foral (mapas de España) */
  function mapa(id, geo, valores, o = {}) {
    const M = (window.DATOS || window.D).mapa;
    const vb0 = o.vb || [0, 0, M.ancho, M.alto];
    const c = document.getElementById(id);
    c.innerHTML = "";
    c.style.position = "relative";
    const svg = el("svg", { viewBox: vb0.join(" "), role: "img", class: "mapa",
      style: "touch-action:none;cursor:grab;background:var(--fondo);overflow:hidden" }, c);
    const g = el("g", {}, svg);
    const vs = o.categorias ? [0, 1] :
      (o.escala || Object.values(valores).map((d) => d.v)).filter((v) => v != null).sort((a, b) => a - b);
    // cortes por cuantiles (7 clases): más oscuro = tasa más alta
    // o.cortes: 6 cortes fijos (para números absolutos, escala tipo logarítmica)
    const cortes = o.cortes || [1, 2, 3, 4, 5, 6].map((k) => vs[Math.floor((k / 7) * (vs.length - 1))]);
    const clase = (v) => cortes.filter((q) => v > q).length + 1;
    const f = o.fmt || ((v) => num(v, 1) + " %");
    const foral = o.foral !== false && !o.vb;
    const puntos = [];
    for (const cod in geo) {
      if (o.filtro && !o.filtro(cod)) continue;
      const d = valores[cod];
      const fuera = foral && (o.fuera || M.fuera).includes(cod.slice(0, 2));
      const fill = fuera || !d || d.v == null ? css("--sin-dato") : o.circulos ? "#eeece6" :
        o.categorias ? (o.categorias[d.v]?.color || css("--sin-dato")) : css(`--seq-${clase(d.v)}`);
      const p = el("path", { d: geo[cod], fill, stroke: "#ffffff", "stroke-width": o.borde ?? 0.6,
        "vector-effect": "non-scaling-stroke" }, g);
      const h = (ev) => { if (!arrastrando) mostrar(ev, fuera ? `<b>${d?.nombre || cod}</b><br>Régimen foral: sin datos` :
        d ? `<b>${d.nombre}</b><br>${f(d.v)}${d.extra ? "<br>" + d.extra : ""}` : (o.sinDato ? o.sinDato(cod) : `Sin dato (secreto estadístico)`)); };
      p.addEventListener("mousemove", h);
      p.addEventListener("touchstart", h, { passive: true });
      p.addEventListener("mouseleave", ocultar);
      if (o.circulos && d && d.v != null && !fuera) puntos.push({ p, d, h });
    }
    // círculos proporcionales (área proporcional al valor), los grandes debajo
    let rad = null;
    if (o.circulos) {
      const vmax = Math.max(...puntos.map((q) => q.d.v));
      const bbG = g.getBBox();
      const rmax = Math.max(bbG.width, bbG.height) * (o.rmax || 0.035);
      rad = (v) => rmax * Math.sqrt(v / vmax);
      const gc = el("g", {}, svg);
      // centro del trozo más grande del polígono (islas y piezas sueltas no lo desplazan)
      const centro = (dstr) => {
        let mejor = null;
        for (const parte of dstr.split(/(?=M)/)) {
          const n = parte.match(/-?\d+(\.\d+)?/g)?.map(Number) || [];
          let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
          for (let i = 0; i + 1 < n.length; i += 2) { x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]); y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]); }
          const area = (x1 - x0) * (y1 - y0);
          if (!mejor || area > mejor[0]) mejor = [area, (x0 + x1) / 2, (y0 + y1) / 2];
        }
        return mejor;
      };
      puntos.sort((a, b) => b.d.v - a.d.v).forEach(({ p, d, h }) => {
        const [, cx, cy] = centro(p.getAttribute("d"));
        const ci = el("circle", { cx, cy, r: Math.max(rad(d.v), rmax * 0.012),
          fill: css("--seq-5"), "fill-opacity": 0.75, stroke: "#ffffff", "stroke-width": 0.6, "vector-effect": "non-scaling-stroke" }, gc);
        ci.addEventListener("mousemove", h);
        ci.addEventListener("touchstart", h, { passive: true });
        ci.addEventListener("mouseleave", ocultar);
      });
    }
    if (o.canarias !== false && !o.vb && !o.ajustar) {
      const k = M.caja_canarias;
      el("rect", { x: k[0], y: k[1], width: k[2] - k[0], height: k[3] - k[1], fill: "none", class: "eje",
        "vector-effect": "non-scaling-stroke" }, g);
    }
    let vb = vb0.slice();
    if (o.ajustar) {
      const bb = g.getBBox(), m = Math.max(bb.width, bb.height) * 0.03;
      vb = [bb.x - m, bb.y - m, bb.width + 2 * m, bb.height + 2 * m];
    }
    const base = vb.slice();
    // no deja sacar el mapa de su recuadro: la vista siempre queda dentro de la extensión inicial
    const pon = () => {
      vb[0] = Math.min(Math.max(vb[0], base[0]), base[0] + base[2] - vb[2]);
      vb[1] = Math.min(Math.max(vb[1], base[1]), base[1] + base[3] - vb[3]);
      svg.setAttribute("viewBox", vb.join(" "));
    };
    pon();
    // ----- zoom y arrastre
    const aSvg = (cx, cy) => { const r = svg.getBoundingClientRect();
      return [vb[0] + ((cx - r.left) / r.width) * vb[2], vb[1] + ((cy - r.top) / r.height) * vb[3]]; };
    const zoom = (factor, cx, cy) => {
      const nw = Math.min(Math.max(vb[2] * factor, base[2] / 40), base[2]);
      const f2 = nw / vb[2];
      const [px, py] = cx == null ? [vb[0] + vb[2] / 2, vb[1] + vb[3] / 2] : aSvg(cx, cy);
      vb = [px - (px - vb[0]) * f2, py - (py - vb[1]) * f2, vb[2] * f2, vb[3] * f2];
      if (nw === base[2]) vb = base.slice();
      pon();
    };
    svg.addEventListener("wheel", (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoom(e.deltaY > 0 ? 1.25 : 0.8, e.clientX, e.clientY); }, { passive: false });
    let arrastrando = false, ini = null, pinch = null;
    const punteros = new Map();
    svg.addEventListener("pointerdown", (e) => { punteros.set(e.pointerId, [e.clientX, e.clientY]);
      ini = { x: e.clientX, y: e.clientY, vb: vb.slice() }; svg.setPointerCapture(e.pointerId); });
    svg.addEventListener("pointermove", (e) => {
      if (!punteros.has(e.pointerId)) return;
      punteros.set(e.pointerId, [e.clientX, e.clientY]);
      const r = svg.getBoundingClientRect();
      if (punteros.size === 2) {
        const [a, b] = [...punteros.values()];
        const dist = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch) zoom(pinch / dist, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        pinch = dist;
        return;
      }
      const dx = e.clientX - ini.x, dy = e.clientY - ini.y;
      if (!arrastrando && Math.hypot(dx, dy) < 4) return;
      arrastrando = true; ocultar(); svg.style.cursor = "grabbing";
      vb[0] = ini.vb[0] - (dx / r.width) * vb[2];
      vb[1] = ini.vb[1] - (dy / r.height) * vb[3];
      pon();
    });
    const fin = (e) => { punteros.delete(e.pointerId); pinch = null; svg.style.cursor = "grab";
      setTimeout(() => (arrastrando = false), 0);
      if (punteros.size === 1) { const [p] = punteros.values(); ini = { x: p[0], y: p[1], vb: vb.slice() }; } };
    svg.addEventListener("pointerup", fin);
    svg.addEventListener("pointercancel", fin);
    svg.addEventListener("dblclick", (e) => zoom(0.5, e.clientX, e.clientY));
    const bot = document.createElement("div");
    bot.className = "zoom";
    bot.innerHTML = '<button type="button" aria-label="Acercar">+</button><button type="button" aria-label="Alejar">−</button><button type="button" aria-label="Ver todo">⟲</button>';
    const [bm, bmenos, br] = bot.querySelectorAll("button");
    bm.onclick = () => zoom(0.6);
    bmenos.onclick = () => zoom(1 / 0.6);
    br.onclick = () => { vb = base.slice(); pon(); };
    c.append(bot);
    // leyenda de clases
    const lg = document.createElement("div");
    lg.className = "leyenda";
    const lims = [vs[0], ...cortes, vs[vs.length - 1]];
    if (o.circulos && rad) {
      // tamaños de referencia, a la escala de la vista inicial
      const vmax = vs[vs.length - 1], px = svg.getBoundingClientRect().width / base[2];
      const refs = [1, 2, 5].flatMap((m) => [1, 10, 100, 1e3, 1e4, 1e5, 1e6].map((e) => m * e))
        .filter((v) => v <= vmax).sort((a, b) => a - b);
      const sel = [refs[refs.length - 1], refs[Math.max(0, refs.length - 4)], refs[Math.max(0, refs.length - 7)]]
        .filter((v, i, a) => a.indexOf(v) === i);
      const R = (v) => Math.max(rad(v) * px, 1.5), H = 2 * R(sel[0]) + 4;
      lg.innerHTML = sel.map((v) => `<span style="display:inline-flex;align-items:center;gap:5px"><svg width="${2 * R(v) + 2}" height="${H}" style="vertical-align:middle">` +
        `<circle cx="${R(v) + 1}" cy="${H / 2}" r="${R(v)}" fill="${css("--seq-5")}" fill-opacity="0.75" stroke="#fff"/></svg>` +
        `${Math.round(v).toLocaleString("es-ES", { useGrouping: "always" })}</span>`).join("") +
        `<span style="display:inline-flex;align-items:center"><i style="background:${css("--sin-dato")}"></i>${o.etqSinDato || "sin dato / foral"}</span>`;
      lg.style.alignItems = "center";
      c.append(lg);
      return;
    }
    if (o.categorias) {
      lg.innerHTML = Object.values(o.categorias).map((k) => `<span><i style="background:${k.color}"></i>${k.etq}</span>`).join("") +
        `<span><i style="background:${css("--sin-dato")}"></i>${o.etqSinDato || "sin dato"}</span>`;
      c.append(lg);
      return;
    }
    const fl = o.fmtLeg || ((v) => num(v, 1));
    lg.innerHTML = lims.slice(0, 7).map((a, i) =>
      `<span><i style="background:${css(`--seq-${i + 1}`)}"></i>${o.cortes ? (i === 0 ? `hasta ${fl(cortes[0])}` : i === 6 ? `más de ${fl(cortes[5])}` : `${fl(cortes[i - 1])}–${fl(cortes[i])}`)
        : `${fl(a)}–${fl(lims[i + 1])}`}</span>`).join("") +
      `<span><i style="background:${css("--sin-dato")}"></i>${o.etqSinDato || "sin dato / foral"}</span>`;
    c.append(lg);
  }

  /* ------------------------------------------------------ pares (punto y punto) */
  function pares(id, items, o = {}) {
    const W = ancho(id), fila = 26, m = { t: 8, r: 20, b: o.ejeX ? 42 : 26, l: Math.min(o.margen || 150, W * 0.4) };
    const H = m.t + m.b + items.length * fila;
    const svg = lienzo(id, W, H);
    const vals = items.flatMap((d) => [d.a, d.b]).filter((v) => v != null);
    const min = o.min ?? Math.min(0, ...vals), max = o.max ?? Math.max(...vals) * 1.08;
    const X = (v) => m.l + ((v - min) / (max - min)) * (W - m.l - m.r);
    const f = o.fmt || ((v) => num(v, 1));
    for (const t of ticks(min, max)) {
      el("line", { x1: X(t), x2: X(t), y1: m.t, y2: H - m.b, class: "rejilla" }, svg);
      texto(svg, X(t), H - m.b + 16, num(t, 0), { "text-anchor": "middle" });
    }
    if (o.ref != null) el("line", { x1: X(o.ref), x2: X(o.ref), y1: m.t, y2: H - m.b, class: "eje", "stroke-dasharray": "4 3" }, svg);
    items.forEach((d, i) => {
      const y = m.t + i * fila + fila / 2;
      ajustar(texto(svg, m.l - 8, y + 4, d.etq, { "text-anchor": "end", style: d.resalta ? "font-weight:600;fill:var(--texto)" : "" }), m.l - 10);
      if (d.a != null && d.b != null) el("line", { x1: X(d.a), x2: X(d.b), y1: y, y2: y, stroke: css("--linea"), "stroke-width": 3 }, svg);
      if (d.a != null) el("circle", { cx: X(d.a), cy: y, r: 5.5, fill: color(0), stroke: css("--fondo"), "stroke-width": 2 }, svg);
      if (d.b != null) el("circle", { cx: X(d.b), cy: y, r: 5.5, fill: color(1), stroke: css("--fondo"), "stroke-width": 2 }, svg);
      const hit = el("rect", { x: 0, y: y - fila / 2, width: W, height: fila, fill: "transparent" }, svg);
      const h = (ev) => mostrar(ev, d.tip || `<b>${d.etq}</b><br>${o.nombres?.[0] || "A"}: <b>${f(d.a)}</b><br>${o.nombres?.[1] || "B"}: <b>${f(d.b)}</b>`);
      hit.addEventListener("mousemove", h);
      hit.addEventListener("touchstart", h, { passive: true });
      hit.addEventListener("mouseleave", ocultar);
    });
    if (o.ejeX) texto(svg, (W + m.l) / 2, H - 2, o.ejeX, { "text-anchor": "middle" });
    if (o.nombres) leyenda(id, o.nombres, [0, 1]);
  }

  /* --------------------------------------------------------------- dispersión */
  function dispersion(id, puntos, o = {}) {
    const W = ancho(id), H = o.alto || Math.round(Math.min(380, W * 0.7)), m = { t: 14, r: 78, b: 42, l: 52 };
    const svg = lienzo(id, W, H);
    const xs = puntos.map((d) => d.x), ys = puntos.map((d) => d.y);
    const pad = (a, b) => (b - a) * 0.08;
    const x0 = o.xmin ?? Math.min(...xs) - pad(Math.min(...xs), Math.max(...xs)), x1 = o.xmax ?? Math.max(...xs) + pad(Math.min(...xs), Math.max(...xs));
    const y0 = o.ymin ?? Math.min(...ys) - pad(Math.min(...ys), Math.max(...ys)), y1 = o.ymax ?? Math.max(...ys) + pad(Math.min(...ys), Math.max(...ys));
    const X = (v) => m.l + ((v - x0) / (x1 - x0)) * (W - m.l - m.r);
    const Y = (v) => H - m.b - ((v - y0) / (y1 - y0)) * (H - m.t - m.b);
    for (const t of ticks(y0, y1)) {
      el("line", { x1: m.l, x2: W - m.r, y1: Y(t), y2: Y(t), class: "rejilla" }, svg);
      texto(svg, m.l - 6, Y(t) + 4, num(t, 0), { "text-anchor": "end" });
    }
    for (const t of ticks(x0, x1)) texto(svg, X(t), H - m.b + 16, num(t, 0), { "text-anchor": "middle" });
    el("line", { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, class: "eje" }, svg);
    if (o.ejeX) texto(svg, (W + m.l) / 2, H - 6, o.ejeX, { "text-anchor": "middle" });
    if (o.ejeY) texto(svg, 12, m.t + (H - m.t - m.b) / 2, o.ejeY, { "text-anchor": "middle", transform: `rotate(-90 12 ${m.t + (H - m.t - m.b) / 2})` });
    puntos.forEach((d) => {
      const c = el("circle", { cx: X(d.x), cy: Y(d.y), r: 6, fill: color(d.grupo || 0), stroke: css("--fondo"), "stroke-width": 2 }, svg);
      if (d.etq) texto(svg, X(d.x) + 9, Y(d.y) + 4, d.etq, { style: "font-size:11px" });
      const hit = el("circle", { cx: X(d.x), cy: Y(d.y), r: 14, fill: "transparent" }, svg);
      const h = (ev) => mostrar(ev, d.tip || `<b>${d.etq}</b>`);
      hit.addEventListener("mousemove", h);
      hit.addEventListener("touchstart", h, { passive: true });
      hit.addEventListener("mouseleave", ocultar);
    });
    if (o.grupos) leyenda(id, o.grupos, o.grupos.map((_, i) => i));
  }


  /* ------------------------------------------- serie con puntos coloreados por calidad */
  function puntos(id, pts, o = {}) {
    const W = ancho(id), H = o.alto || Math.round(Math.min(300, W * 0.55)), m = { t: 14, r: 20, b: 28, l: 62 };
    const svg = lienzo(id, W, H);
    const xs = pts.map((d) => d.x), ys = pts.map((d) => d.y);
    const x0 = o.xmin ?? Math.min(...xs) - 0.5, x1 = o.xmax ?? Math.max(...xs) + 0.5;
    const y0 = o.ymin ?? 0, y1 = o.ymax ?? Math.max(...ys) * 1.15;
    const X = (v) => m.l + ((v - x0) / (x1 - x0)) * (W - m.l - m.r);
    const Y = (v) => H - m.b - ((v - y0) / (y1 - y0)) * (H - m.t - m.b);
    const fy = o.fmt || ((v) => num(v, 0));
    for (const t of ticks(y0, y1)) {
      el("line", { x1: m.l, x2: W - m.r, y1: Y(t), y2: Y(t), class: "rejilla" }, svg);
      texto(svg, m.l - 6, Y(t) + 4, fy(t), { "text-anchor": "end" });
    }
    for (const t of ticks(Math.ceil(x0), Math.floor(x1), W < 500 ? 4 : 8)) texto(svg, X(t), H - 8, t, { "text-anchor": "middle" });
    if (o.linea && pts.length > 1) {
      const l = o.linea.slice().sort((a, b) => a.x - b.x);
      el("path", { d: "M" + l.map((p) => `${X(p.x)},${Y(p.y)}`).join("L"), fill: "none", stroke: css("--linea"), "stroke-width": 2 }, svg);
    }
    pts.forEach((d) => {
      el("circle", { cx: X(d.x), cy: Y(d.y), r: 6, fill: d.color, stroke: css("--fondo"), "stroke-width": 2 }, svg);
      const hit = el("circle", { cx: X(d.x), cy: Y(d.y), r: 12, fill: "transparent" }, svg);
      const h = (ev) => mostrar(ev, d.tip);
      hit.addEventListener("mousemove", h);
      hit.addEventListener("touchstart", h, { passive: true });
      hit.addEventListener("mouseleave", ocultar);
    });
  }

  // redibuja todo si cambia el ancho de la ventana
  const pintores = [];
  const registrar = (f) => { pintores.push(f); f(); };
  let ultimoAncho = window.innerWidth, t;
  window.addEventListener("resize", () => {
    if (window.innerWidth === ultimoAncho) return;
    ultimoAncho = window.innerWidth;
    clearTimeout(t);
    t = setTimeout(() => pintores.forEach((f) => f()), 150);
  });

  window.G = { lineas, barras, columnas, mapa, pares, dispersion, puntos, num, registrar };
})();
