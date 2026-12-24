/* Gráficos SVG sin dependencias. Los colores son variables CSS: cambian solos entre claro y oscuro.
 * P.figura(id, pinta, tabla): pinta(g, ancho) dibuja; tabla() devuelve [cabecera, filas] para la vista de tabla.
 * Pintores: P.lineas, P.barras, P.pares, P.dispersion, P.mapa */
(function () {
  const num = (v, d = 1) => v == null || isNaN(v) ? "—" :
    v.toLocaleString("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" }).replace("-", "−");
  const signo = (v, d = 1) => (+v.toFixed(d) > 0 ? "+" : "") + num(+v.toFixed(d) || 0, d);

  /* aviso al pasar el ratón o tocar */
  const tip = document.createElement("div");
  tip.className = "tip"; tip.hidden = true; document.body.append(tip);
  const mostrar = (e, html) => {
    tip.innerHTML = html; tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(e.clientX - w / 2, innerWidth - w - 8)) + "px";
    tip.style.top = (e.clientY - h - 16 < 8 ? e.clientY + 20 : e.clientY - h - 16) + "px";
  };
  const ocultar = () => { tip.hidden = true; };
  addEventListener("scroll", ocultar, { passive: true });
  // avisos: elementos con data-i dentro de un svg
  const avisos = (svg, html) => {
    const f = (e) => { const el = e.target.closest("[data-i]"); el ? mostrar(e, html(el.dataset.i)) : ocultar(); };
    svg.onpointermove = f; svg.onpointerdown = f;
    svg.onpointerleave = (e) => { if (e.pointerType === "mouse") ocultar(); };
  };

  const tablaHTML = ([cab, filas]) => `<div class="tabla-scroll" tabindex="0"><table><thead><tr>${cab.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>` +
    filas.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("") + "</tbody></table></div>";

  function figura(id, pinta, tabla) {
    const c = document.getElementById(id);
    c.innerHTML = (tabla ? '<div class="vista" role="group" aria-label="Ver como"><button type="button" aria-pressed="true">Gráfico</button><button type="button" aria-pressed="false">Tabla</button></div>' : "") +
      '<div class="g"></div><div class="t" hidden></div>';
    const g = c.querySelector(".g"), t = c.querySelector(".t"), bs = [...c.querySelectorAll(".vista button")];
    let ancho = 0;
    const dibuja = () => { if (g.clientWidth) { ancho = g.clientWidth; pinta(g, ancho); } if (tabla && !t.hidden) t.innerHTML = tablaHTML(tabla()); };
    bs.forEach((b, i) => { b.onclick = () => {
      bs.forEach((x) => x.setAttribute("aria-pressed", x === b));
      g.hidden = i === 1; t.hidden = i === 0; ocultar(); dibuja();
    }; });
    new ResizeObserver(() => { if (g.clientWidth && g.clientWidth !== ancho) dibuja(); }).observe(g);
    dibuja();
    return dibuja;
  }

  const svg = (g, w, h, dentro, etiqueta, antes = "") => {
    g.innerHTML = `${antes}<svg viewBox="0 0 ${w} ${h}" style="height:${h}px" role="img" aria-label="${etiqueta}">${dentro}</svg>`;
    return g.querySelector("svg");
  };
  const txt = (x, y, t, cl = "", anc = "start") => `<text x="${x}" y="${y}" class="${cl}" text-anchor="${anc}">${t}</text>`;
  const lin = (x1, y1, x2, y2, cl) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cl}"/>`;
  const leyenda = (xs) => `<div class="leyenda">${xs.map(([n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join("")}</div>`;
  const rango = (a, b, p) => { const o = []; for (let v = a; v <= b + 1e-9; v += p) o.push(v); return o; };

  /* series: [{nombre, color, puntos: [[x, y]]}] */
  const lineas = (series, o) => (g, W) => {
    const H = W < 560 ? 330 : 400, l = 44, r = 62, t = 12, b = H - 34;
    const xs = series[0].puntos.map((p) => p[0]), x0 = xs[0], x1 = xs[xs.length - 1];
    const X = (x) => l + 8 + (x - x0) / (x1 - x0) * (W - l - r - 16), Y = (y) => b - (y - o.ymin) / (o.ymax - o.ymin) * (b - t);
    let s = rango(o.ymin, o.ymax, o.paso).map((v) => lin(l, Y(v), W - r, Y(v), v === 0 ? "cero" : "rej") + txt(l - 8, Y(v) + 4, signo(v, 0), "m", "end")).join("");
    s += (W < 560 ? o.xticksMovil : o.xticks).map((x) => txt(X(x), H - 8, o.fmtX(x), "m", "middle")).join("");
    // valores finales, separados para que no se monten
    const fin = series.map((e, i) => ({ i, y: Y(e.puntos[e.puntos.length - 1][1]) })).sort((p, q) => p.y - q.y);
    fin.forEach((f, k) => { if (k) f.y = Math.max(f.y, fin[k - 1].y + 18); });
    series.forEach((e) => {
      const u = e.puntos[e.puntos.length - 1];
      s += `<path d="M${e.puntos.map((p) => X(p[0]) + " " + Y(p[1])).join("L")}" fill="none" stroke="${e.color}" stroke-width="3" stroke-linejoin="round"${e.trazo ? ' stroke-dasharray="6 5"' : ""}/>` +
        `<circle cx="${X(u[0])}" cy="${Y(u[1])}" r="5" fill="${e.color}" stroke="var(--bg)" stroke-width="2"/>`;
    });
    fin.forEach((f) => { const e = series[f.i];
      s += `<rect x="${W - r + 4}" y="${f.y - 8}" width="4" height="16" fill="${e.color}"/>` + txt(W - r + 13, f.y + 5, signo(e.puntos[e.puntos.length - 1][1], 1), "v"); });
    const el = svg(g, W, H, s + '<g class="h"></g>', o.etiqueta, leyenda(series.map((e) => [e.nombre, e.color])));
    el.style.touchAction = "pan-y";
    el.onpointermove = el.onpointerdown = (ev) => {
      const px = ev.clientX - el.getBoundingClientRect().left;
      const i = xs.reduce((m, x, k) => Math.abs(X(x) - px) < Math.abs(X(xs[m]) - px) ? k : m, 0);
      el.querySelector(".h").innerHTML = `<line x1="${X(xs[i])}" x2="${X(xs[i])}" y1="${t}" y2="${b}" stroke="var(--ink)" stroke-dasharray="4 4"/>` +
        series.map((e) => `<circle cx="${X(xs[i])}" cy="${Y(e.puntos[i][1])}" r="5" fill="${e.color}" stroke="var(--bg)" stroke-width="2"/>`).join("");
      mostrar(ev, `<b>${o.fmtX(xs[i])}</b>` + series.map((e) => `<br>${e.nombre}: <b>${signo(e.puntos[i][1])}</b>`).join(""));
    };
    el.onpointerleave = (ev) => { if (ev.pointerType === "mouse") { ocultar(); el.querySelector(".h").innerHTML = ""; } };
  };

  /* items: [{etq, v, ic: [a, b], tip}] · la destacada en violeta y el resto en gris */
  const barras = (items, o) => (g, W) => {
    const movil = W < 560, f = movil ? 58 : 46, l = movil ? 0 : o.margen, H = items.length * f + 4;
    const max = Math.max(...items.map((d) => d.ic ? d.ic[1] : d.v)), X = (v) => l + v / max * (W - l - 76);
    const s = items.map((d, i) => {
      const y = i * f + (movil ? 24 : 9), h = 28, m = y + h / 2, fin = X(d.ic ? d.ic[1] : d.v);
      return `<g data-i="${i}"><rect x="0" y="${i * f}" width="${W}" height="${f}" fill="transparent"/>` +
        (movil ? txt(0, y - 7, d.etq, i === 0 ? "fuerte" : "") : txt(l - 12, m + 5, d.etq, i === 0 ? "fuerte" : "", "end")) +
        `<rect x="${l}" y="${y}" width="${Math.max(1, X(d.v) - l)}" height="${h}" fill="${d.color || `var(--${i === 0 ? "d1" : "ctx"})`}"/>` +
        (d.ic ? `<path d="M${X(d.ic[0])} ${m}H${fin}M${X(d.ic[0])} ${m - 5}v10M${fin} ${m - 5}v10" stroke="var(--ink)" stroke-width="1.5" fill="none"/>` : "") +
        txt(fin + 9, m + 5, o.fmt(d.v), "v") + "</g>";
    }).join("") + (movil ? "" : `<line x1="${l}" x2="${l}" y1="0" y2="${H}" stroke="var(--ink)" stroke-width="1.5"/>`);
    avisos(svg(g, W, H, s, o.etiqueta), (i) => items[i].tip || `${items[i].etq}<br><b>${o.fmt(items[i].v)}</b>`);
  };

  /* dos valores por fila: [{etq, a, b, resalta, tip}] */
  const pares = (items, o) => (g, W) => {
    const movil = W < 560, f = movil ? 56 : 40, l = movil ? 6 : o.margen, H = items.length * f + 34, b = H - 30;
    const X = (v) => l + (v - o.min) / (o.max - o.min) * (W - l - 50);
    let s = rango(o.min, o.max, o.paso).map((v) => lin(X(v), 0, X(v), b, v === 0 ? "cero" : "rej") + txt(X(v), H - 8, signo(v, 0), "m", "middle")).join("");
    s += items.map((d, i) => {
      const y = i * f + (movil ? 36 : f / 2), c = d.resalta ? "fuerte" : "", iz = Math.min(d.a, d.b), de = Math.max(d.a, d.b);
      const punto = (v, col) => `<circle cx="${X(v)}" cy="${y}" r="7" fill="${col}" stroke="var(--bg)" stroke-width="2"/>`;
      return `<g data-i="${i}"><rect x="0" y="${i * f}" width="${W}" height="${f}" fill="transparent"/>` +
        (movil ? txt(0, y - 16, d.etq, c) : txt(0, y + 5, d.etq, c)) +
        `<line x1="${X(iz)}" x2="${X(de)}" y1="${y}" y2="${y}" stroke="var(--ctx)" stroke-width="3"/>` +
        punto(d.a, o.colores[0]) + punto(d.b, o.colores[1]) +
        txt(X(iz) - 12, y + 5, signo(iz), "v", "end") + txt(X(de) + 12, y + 5, signo(de), "v") + "</g>";
    }).join("");
    avisos(svg(g, W, H, s, o.etiqueta, leyenda(o.nombres.map((n, i) => [n, o.colores[i]]))), (i) => items[i].tip);
  };

  /* puntos: [{x, y, etq, resalta, tip}] */
  const dispersion = (pts, o) => (g, W) => {
    const H = W < 560 ? 380 : 440, l = 44, t = 26, b = H - 50;
    const X = (v) => l + (v - o.x[0]) / (o.x[1] - o.x[0]) * (W - l - 8), Y = (v) => b - (v - o.y[0]) / (o.y[1] - o.y[0]) * (b - t);
    let s = rango(...o.y).map((v) => lin(l, Y(v), W, Y(v), v === 0 ? "cero" : "rej") + txt(l - 8, Y(v) + 4, signo(v, 0), "m", "end")).join("") +
      rango(...o.x).map((v) => lin(X(v), t, X(v), b, v === 0 ? "cero" : "rej") + txt(X(v), b + 20, signo(v, 0), "m", "middle")).join("") +
      txt(0, 12, o.ejeY, "m") + txt(W, H - 6, o.ejeX, "m", "end");
    // cada etiqueta va al primer lado libre: derecha, izquierda, arriba, abajo o en diagonal
    const ocupado = pts.map((d) => [X(d.x) - 7, Y(d.y) - 7, X(d.x) + 7, Y(d.y) + 7]);
    const etqs = [];
    pts.map((d, i) => i).sort((p, q) => !!pts[q].resalta - !!pts[p].resalta).forEach((i) => {
      const d = pts[i], x = X(d.x), y = Y(d.y), w = d.etq.length * 8 + 2;
      const ops = [[x + 12, y + 5, "start", x + 11], [x - 12, y + 5, "end", x - 11 - w], [x, y - 13, "middle", x - w / 2], [x, y + 23, "middle", x - w / 2],
        [x + 8, y + 23, "end", x + 8 - w], [x + 8, y - 13, "end", x + 8 - w], [x - 8, y + 23, "start", x - 8], [x - 8, y - 13, "start", x - 8]]
        .map(([tx, ty, anc, x0]) => ({ tx, ty, anc, c: [x0, ty - 13, x0 + w, ty + 3] }));
      const libre = ({ c }) => c[0] >= l && c[2] <= W && c[1] >= 14 && !ocupado.some((k, j) => j !== i && c[0] < k[2] && c[2] > k[0] && c[1] < k[3] && c[3] > k[1]);
      const e = ops.find(libre) || ops[x > W - 70 ? 1 : 0];
      ocupado.push(e.c); etqs[i] = e;
    });
    s += pts.map((d, i) => `<g data-i="${i}"><circle cx="${X(d.x)}" cy="${Y(d.y)}" r="17" fill="transparent"/><circle cx="${X(d.x)}" cy="${Y(d.y)}" r="${d.resalta ? 8 : 6}" fill="var(--${d.resalta ? "d1" : "ctx"})" stroke="var(--bg)" stroke-width="2"/>` +
      txt(etqs[i].tx, etqs[i].ty, d.etq, d.resalta ? "fuerte" : "", etqs[i].anc) + "</g>").join("");
    avisos(svg(g, W, H, s, o.etiqueta), (i) => pts[i].tip);
  };

  /* o: {geo, codigos, vb, valor(c), tip(c), paleta: "ter" | "azu" | "ver", escala, bajo, fmt} o {categorias: {valor: {color, etq}}}
   * Seis clases por cuantiles. Con o.bajo, los valores de cero o menos van en gris y no entran en los cuantiles. */
  let vista = {};
  const mapa = (id, opciones) => (g, W) => {
    const o = opciones(), clave = o.vb.join();
    let color, ley;
    if (o.categorias) {
      const hay = new Set(o.codigos.map(o.valor));
      color = (v) => o.categorias[v] ? o.categorias[v].color : "var(--line)";
      ley = leyenda(Object.entries(o.categorias).filter(([k]) => hay.has(k)).map(([, c]) => [c.etq, c.color]));
    } else {
      const vs = o.escala.filter((v) => !o.bajo || v > 0).sort((a, b) => a - b);
      const q = [0, 1, 2, 3, 4, 5, 6].map((k) => vs[Math.round(k / 6 * (vs.length - 1))]);
      const clase = (v) => 1 + q.slice(1, 6).filter((c) => v > c).length;
      color = (v) => o.bajo && v <= 0 ? "var(--ctx)" : `var(--${o.paleta}${clase(v)})`;
      const bajos = o.bajo && o.escala.some((v) => v <= 0) ? `<span><i style="background:var(--ctx)"></i>${o.bajo}</span>` : "";
      ley = `<div class="leyenda num">${bajos}${[1, 2, 3, 4, 5, 6].map((k) => `<span><i style="background:var(--${o.paleta}${k})"></i>${o.fmt(q[k - 1])} a ${o.fmt(q[k])}</span>`).join("")}</div>`;
    }
    const H = Math.min(W * o.vb[3] / o.vb[2], W < 560 ? 460 : 640);
    g.innerHTML = `<svg class="mapa" style="height:${H}px" role="img" aria-label="${o.etiqueta}">${o.codigos.map((c) => `<path d="${o.geo[c]}" data-i="${c}" style="fill:${color(o.valor(c))}"/>`).join("")}</svg>` +
      '<div class="zoom"><button type="button" aria-label="Acercar">+</button><button type="button" aria-label="Alejar">−</button><button type="button" aria-label="Ver todo">⟲</button></div>' + ley;
    const s = g.querySelector("svg"), base = o.vb;
    // al cambiar de variable se conserva el encuadre
    let vb = vista[id] && vista[id].clave === clave ? vista[id].vb : base.slice();
    const pon = () => {
      vb[0] = Math.min(Math.max(vb[0], base[0]), base[0] + base[2] - vb[2]);
      vb[1] = Math.min(Math.max(vb[1], base[1]), base[1] + base[3] - vb[3]);
      s.setAttribute("viewBox", vb.join(" ")); s.classList.toggle("cerca", vb[2] < base[2] - 1e-6);
      vista[id] = { clave, vb };
    };
    const zoom = (f, e) => {
      const n = Math.min(Math.max(vb[2] * f, base[2] / 40), base[2]) / vb[2];
      let x = vb[0] + vb[2] / 2, y = vb[1] + vb[3] / 2;
      if (e) { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(s.getScreenCTM().inverse()); x = p.x; y = p.y; }
      vb = [x - (x - vb[0]) * n, y - (y - vb[1]) * n, vb[2] * n, vb[3] * n]; pon();
    };
    pon();
    const [mas, menos, todo] = g.querySelectorAll(".zoom button");
    mas.onclick = () => zoom(.6); menos.onclick = () => zoom(1 / .6); todo.onclick = () => { vb = base.slice(); pon(); };
    s.addEventListener("wheel", (e) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoom(e.deltaY > 0 ? 1.25 : .8, e); } }, { passive: false });
    s.ondblclick = (e) => zoom(.5, e);
    let ini = null, movido = false;
    const aviso = (e) => { const p = e.target.closest("[data-i]"); p ? mostrar(e, o.tip(p.dataset.i)) : ocultar(); };
    s.onpointerdown = (e) => { ini = { x: e.clientX, y: e.clientY, vb: vb.slice() }; movido = false; aviso(e); };
    s.onpointermove = (e) => {
      if (!ini || !s.classList.contains("cerca")) return aviso(e);
      const dx = e.clientX - ini.x, dy = e.clientY - ini.y;
      if (!movido && Math.hypot(dx, dy) < 5) return;
      if (!movido) { movido = true; s.setPointerCapture(e.pointerId); ocultar(); }
      const k = s.getScreenCTM().a; vb[0] = ini.vb[0] - dx / k; vb[1] = ini.vb[1] - dy / k; pon();
    };
    s.onpointerup = s.onpointercancel = () => { ini = null; };
    s.onpointerleave = (e) => { if (e.pointerType === "mouse") { ini = null; ocultar(); } };
  };

  window.P = { num, signo, figura, lineas, barras, pares, dispersion, mapa };
})();
