/* Slide Writer: write and draw on blank slides.
   Everything on a slide is an item in slide units (1600 x 900), so it looks the same at any window size and in the PDF:
     { t: 'ink',   color, w, hl?, pencil?, dash?, off?, poly?, pts: [[x, y, pressure?, tilt?]] }
                   a pen line; hl = highlighter; dash = 'dash' | 'dot', off = how far into the pattern it starts;
                   poly = straight pieces with sharp corners, what the eraser leaves of a shape;
                   area = only the inside, in a flat color (in playgrounds)
     { t: 'shape', color, w, fill, dash?, sh }       sh = geometry, see js/ink-shapes.js
     { t: 'text',  color, size, x, y, a?, text }     a = angle around x, y
     { t: 'eq',    color, size, x, y, a?, tex, em }  an equation in LaTeX, see js/eq.js; em = [width, height] in ems
     { t: 'pic',   src, x, y, w, h, a? }             src = the name of a stored picture
   Items with the same grp are picked, moved and copied together. Closed ink with fill is tinted inside.
   The items of an aerodynamics figure share a name, fg, and one of them has fig: how the figure was made and where it is, so
   that its values can still be changed. { id, v: values, held?, o: [x, y], k, a: the place of its origin, its size and its angle,
   look?: { color, w, sw, dash } where the person changed them; w is for ink and sw for shapes }
   A slide is { id, paper, items }. One from an opened PDF also has pdf: { src, page } and size: [width, height, points per
   unit]; it fits in 1600 x 900 units, so lines look as thick as on an empty slide.
   The board is never changed in place. Each edit makes a new one, so undo only has to keep the old ones. */
(function () {
  'use strict';
  const FULL = [1600, 900, 0.6], S = window.InkShapes, $ = id => document.getElementById(id);
  const { abs, hypot, max, min } = Math;
  const FONT = size => `${size}px Helvetica, Arial, "Liberation Sans", sans-serif`;
  const base = $('base'), live = $('live'), slideEl = $('slide');
  const uid = () => Math.random().toString(36).slice(2, 10);
  const newSlide = (paper, size) => ({ id: uid(), paper: paper || 'blank', ...(size ? { size } : {}), items: [] });
  const sizeOfSlide = s => s.size || FULL;
  let W = FULL[0], H = FULL[1];        // the size of the slide on the screen, see measure()
  const newDoc = () => ({ title: 'Untitled board', slides: [newSlide()] });

  let doc = newDoc(), cur = 0, sel = new Set(), undo = [], redo = [], canSave = true;
  const slide = () => doc.slides[cur];

  /* ---------- tools and their settings ---------- */
  const INKS = [['Black', '#1b1b1f'], ['Blue', '#1f55b5'], ['Red', '#c8202c'], ['Green', '#1c7a3a'], ['Purple', '#6a32c9'], ['Orange', '#d2600a']];
  const LIGHTS = [['Yellow', '#ffe45c'], ['Green', '#a8f0a0'], ['Blue', '#a5dcff'], ['Pink', '#ffb8d9'], ['Orange', '#ffcf94'], ['Purple', '#d9c4ff']];
  const BEAMS = [['Red', '#e6141e'], ['Green', '#12b83c']];
  const TOOLS = {
    select: ['Select: tap a mark, or draw around several', 'V'], pen: ['Pen', 'P'], pencil: ['Pencil: tilt a stylus to shade', 'B'], hl: ['Highlighter', 'H'], eraser: ['Eraser', 'E'],
    shape: ['Shapes', 'U'], text: ['Text', 'T'], laser: ['Laser pointer', 'K']
  };
  const KINDS = [['line', 'Line', 'M4 19L20 5'], ['arrow', 'Arrow', 'M4 19L20 5 M12.500 5H20v7.500'], ['curve', 'Curved arrow', 'M4 18C5 8 12 5 19 9 M12.500 11.500l7-2.200L16.300 3'], ['triangle', 'Triangle', 'M12 4.500l9 15H3z'], ['right', 'Right triangle', 'M4.500 4.500v15H20z'],
    ['rect', 'Rectangle', 'M2.500 6.500h19v11h-19z'], ['square', 'Square', 'M5 5h14v14H5z'], ['ellipse', 'Ellipse', 'M2.500 12a9.500 6 0 1 0 19 0a9.500 6 0 1 0-19 0z'], ['circle', 'Circle', 'M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0z'], ['diamond', 'Diamond', 'M12 3l9 9-9 9-9-9z']];
  const KEYS = { l: 'line', a: 'arrow', r: 'rect', o: 'ellipse', g: 'triangle' };   // straight to a shape
  const DASHES = [['', 'Solid'], ['dash', 'Dashed'], ['dot', 'Dotted']];
  const LINES = [2.5, 4.5, 7, 11, 16];
  const WIDTHS = { pen: LINES, pencil: LINES, shape: LINES, hl: [12, 20, 30, 44, 60], eraser: [20, 32, 48, 70, 100], text: [22, 30, 40, 60, 90] };
  const isLine = k => WIDTHS[k] === LINES;
  const set = { tool: 'pen', kind: 'arrow', ink: '#1b1b1f', hl: '#ffe45c', laser: '#e6141e', w: { pen: 1, pencil: 1, shape: 1, hl: 2, eraser: 2, text: 2 }, dash: { pen: '', pencil: '', shape: '' }, fill: false, whole: false };
  try {
    const v = JSON.parse(localStorage.getItem('slide-writer-style') || '{}'), has = (l, x) => l.some(c => c.includes(x));
    if (has(INKS, v.ink)) set.ink = v.ink;
    if (has(LIGHTS, v.hl)) set.hl = v.hl;
    if (has(BEAMS, v.laser)) set.laser = v.laser;
    if (KINDS.some(k => k[0] === v.kind)) set.kind = v.kind;
    for (const k in set.w) if (v.w && [0, 1, 2, 3, 4].includes(v.w[k])) set.w[k] = v.w[k];
    for (const k in set.dash) if (v.dash && ['dash', 'dot'].includes(v.dash[k])) set.dash[k] = v.dash[k];
    set.fill = !!v.fill; set.whole = !!v.whole;
  } catch (e) { /* storage unavailable */ }
  const keep = () => { try { localStorage.setItem('slide-writer-style', JSON.stringify(set)); } catch (e) { /* storage unavailable */ } };
  const picked = () => slide().items.filter(i => sel.has(i.id));
  // Whose settings the toolbar shows: those of the tool, or of what is selected.
  function kind() {
    if (set.tool !== 'select') return set.tool;
    const p = picked().filter(i => i.t !== 'pic');
    return !p.length ? null : p.every(i => i.size) ? 'text' : p.every(i => i.hl) ? 'hl' : p.every(i => i.pencil) ? 'pencil' : p.every(i => i.sh) ? 'shape' : 'pen';
  }
  const width = k => WIDTHS[k][set.w[k]];

  /* ---------- items as drawing operations, shared by the screen and the PDF ---------- */
  const r1 = v => Math.round(v * 10) / 10;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const quad = (s, q, e) => ['C', s[0] + (q[0] - s[0]) * 2 / 3, s[1] + (q[1] - s[1]) * 2 / 3, e[0] + (q[0] - e[0]) * 2 / 3, e[1] + (q[1] - e[1]) * 2 / 3, e[0], e[1]];
  const dashOf = (it, off) => (it.dash === 'dash' ? [1.6 * it.w + 8, 2.4 * it.w + 8, off || 0] : [0.01, 1.6 * it.w + 7, off || 0]);
  function inkOps(it) {
    const p = it.pts, look = { stroke: it.color, multiply: !!it.hl, w: it.w };
    if (it.area) return [{ d: [...p.map((q, i) => [i ? 'L' : 'M', q[0], q[1]]), ['Z']], fill: it.color }];
    if (it.dash) look.dash = dashOf(it, it.off);
    if (it.pencil) look.grain = 'lead';
    if (p.length === 1) return [{ ...look, d: [['M', p[0][0], p[0][1]], ['L', p[0][0] + 0.02, p[0][1]]] }];
    if (it.poly) { const d = p.map((q, i) => [i ? 'L' : 'M', q[0], q[1]]); return [...(it.fill ? [{ d: [...d, ['Z']], fill: it.color, alpha: true }] : []), { ...look, d }]; }
    if (it.pencil && !it.dash) return [{ d: ribbon(samples(p), q => leadHalf(it.w, q)), fill: it.color, grain: p.reduce((a, q) => a + (q[3] || 0), 0) / p.length > 0.25 ? 'side' : 'lead' }];
    const out = [], flat = it.hl || it.dash;
    const wide = q => (q.length > 2 && !flat ? max(0.5, Math.round(it.w * (0.35 + 1.3 * q[2]) * 4) / 4) : it.w);
    let op = null, at = p[0];
    const piece = (w, seg) => {        // a new path only where the thickness changes
      if (!op || op.w !== w) { op = { ...look, w, d: [['M', at[0], at[1]]] }; out.push(op); }
      op.d.push(seg);
    };
    for (let i = 1; i < p.length - 1; i++) { const m = mid(p[i], p[i + 1]); piece(wide(p[i]), quad(at, p[i], m)); at = m; }
    const e = p[p.length - 1]; piece(wide(e), ['L', e[0], e[1]]);
    return out;
  }
  // A pencil line is one filled outline: its paper grain would double where separate pieces overlap.
  // Its half width grows with pressure, and up to eight times when the stylus is tilted.
  function leadHalf(w, q) { const t = q[3] || 0; return w / 2 * (q[2] == null ? 1 : 0.6 + 0.8 * q[2]) * (1 + 7 * t * t * (3 - 2 * t)); }
  function samples(p) {                // points about 3 units apart along the smoothed line, with pressure and tilt
    const out = [p[0]], n = p.length, half = (a, b) => a.map((v, i) => (v + (b[i] == null ? v : b[i])) / 2);
    let at = p[0];
    for (let i = 1; i < n; i++) {
      const c = p[i], end = i === n - 1 ? c : half(c, p[i + 1]), k = max(1, Math.ceil(hypot(end[0] - at[0], end[1] - at[1]) / 3));
      for (let j = 1; j <= k; j++) { const t = j / k, u = 1 - t; out.push(end.map((e, d) => { const a = at[d] == null ? e : at[d]; return i === n - 1 ? a + (e - a) * t : u * u * a + 2 * u * t * (c[d] == null ? e : c[d]) + t * t * e; })); }
      at = end;
    }
    return out;
  }
  // The outline of a line through the points S, 2 * rad(point) wide. After ribbon() in ml-to-genai's js/ink.js (MIT, see
  // THIRD-PARTY.md): a band along the line, which stops at a turn too tight for it and starts again, with a disc between.
  function ribbon(S, rad) {
    const d = [], N = S.length, k = 0.5522847;
    const disc = ([x, y], r) => d.push(['M', x + r, y], ['C', x + r, y - k * r, x + k * r, y - r, x, y - r], ['C', x - k * r, y - r, x - r, y - k * r, x - r, y], ['C', x - r, y + k * r, x - k * r, y + r, x, y + r], ['C', x + k * r, y + r, x + r, y + k * r, x + r, y], ['Z']);
    let A = [], B = [], t = [1, 0];
    const stop = () => { if (A.length > 1) { [...A, ...B.reverse()].forEach((q, i) => d.push([i ? 'L' : 'M', q[0], q[1]])); d.push(['Z']); } A = []; B = []; };
    const unit = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = hypot(x, y); return l ? [x / l, y / l] : null; };
    const side = (s, u, r) => { A.push([s[0] - u[1] * r, s[1] + u[0] * r]); B.push([s[0] + u[1] * r, s[1] - u[0] * r]); };
    disc(S[0], rad(S[0]));
    for (let i = 0; i < N; i++) {
      const s = S[i], q = rad(s);
      t = unit(S[max(0, i - 1)], S[min(N - 1, i + 1)]) || t;
      if (A.length) {
        const o = S[i - 1], u = unit(o, s); if (!u) continue;
        const a = [s[0] - t[1] * q, s[1] + t[0] * q], b = [s[0] + t[1] * q, s[1] - t[0] * q], pa = A[A.length - 1], pb = B[B.length - 1];
        if ((a[0] - pa[0]) * u[0] + (a[1] - pa[1]) * u[1] < 0 || (b[0] - pb[0]) * u[0] + (b[1] - pb[1]) * u[1] < 0) { stop(); disc(o, rad(o)); disc(s, q); side(o, u, rad(o)); side(s, u, q); stop(); }
      }
      side(s, t, q);
    }
    stop();
    if (N > 1) disc(S[N - 1], rad(S[N - 1]));
    return d;
  }
  // Paper grain: a tile of GRAIN x GRAIN pixels, half a unit each, that repeats over the slide. How opaque the lead is at each.
  const GRAIN = 256, grains = {};
  function grainOf(name) {
    if (grains[name]) return grains[name];
    let z = 7; const rnd = () => { z = (z + 0x6D2B79F5) | 0; let t = Math.imul(z ^ (z >>> 15), 1 | z); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const n = GRAIN, raw = Float32Array.from({ length: n * n }, rnd), v = raw.map((_, i) => {
      const x = i % n, y = (i - x) / n; let s = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) s += raw[((y + b + n) % n) * n + (x + a + n) % n] * (a || b ? 1 : 2);
      return s / 10;
    });
    const [most, less, lo, hi] = name === 'side' ? [0.55, 0.4, 0.38, 0.64] : [0.92, 0.72, 0.5, 0.68];
    return (grains[name] = Uint8Array.from(v, q => { const t = max(0, min(1, (q - lo) / (hi - lo))); return 255 * (most - less * t * t * (3 - 2 * t)); }));
  }
  const leads = {};
  function lead(c, color, name) {      // the grain in one color, as a canvas pattern
    const key = color + name;
    if (!leads[key]) {
      const a = grainOf(name), cv = document.createElement('canvas'); cv.width = cv.height = GRAIN;
      const x = cv.getContext('2d'), im = x.createImageData(GRAIN, GRAIN), rgb = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
      a.forEach((v, i) => im.data.set([...rgb, v], i * 4)); x.putImageData(im, 0, 0);
      leads[key] = c.createPattern(cv, 'repeat'); leads[key].setTransform(new DOMMatrix([0.5, 0, 0, 0.5, 0, 0]));
    }
    return leads[key];
  }
  function shapeOps(it) {
    const s = it.sh; let d;
    if (s.k === 'ellipse') {
      const k = 0.5522847, c = Math.cos(s.t || 0), n = Math.sin(s.t || 0);
      const at = (x, y) => [s.c[0] + x * s.r[0] * c - y * s.r[1] * n, s.c[1] + x * s.r[0] * n + y * s.r[1] * c];
      d = [['M', ...at(1, 0)]];
      [[1, k, k, 1, 0, 1], [-k, 1, -1, k, -1, 0], [-1, -k, -k, -1, 0, -1], [k, -1, 1, -k, 1, 0]].forEach(q => d.push(['C', ...at(q[0], q[1]), ...at(q[2], q[3]), ...at(q[4], q[5])]));
      d.push(['Z']);
    } else {
      d = S.path(s).map((q, i) => [i ? 'L' : 'M', q[0], q[1]]);
      if (!s.a) d[d.length - 1] = ['Z'];
    }
    const line = { d, w: it.w, stroke: it.color }, out = [line];
    if (it.dash) {
      if (s.h) { out.push({ ...line, d: d.slice(-3).map((q, i) => [i ? 'L' : 'M', q[1], q[2]]) }); line.d = d.slice(0, -3); }   // an arrow's head stays solid
      line.dash = dashOf(it);
    }
    if (it.fill && !s.a) out.unshift({ d, fill: it.color, alpha: true });
    return out;
  }
  const itemOps = it => (it.t === 'ink' ? inkOps(it) : it.t === 'shape' ? shapeOps(it) : it.t === 'pic' ? [{ pic: it.src, x: it.x, y: it.y, W: it.w, H: it.h, a: it.a || 0 }] : it.t === 'eq' ? eqOps(it)
    : [{ text: it.text.split('\n'), x: it.x, y: it.y, a: it.a || 0, size: it.size, color: it.color }]);
  const PAPER = {
    blank: () => [],
    ruled: (W, H) => Array.from({ length: Math.ceil((H - 90) / 56 - 0.5) }, (_, i) => ({ d: [['M', 0, 90 + i * 56], ['L', W, 90 + i * 56]], w: 1.2, stroke: '#cfdde8' })),
    grid: (W, H) => [...Array.from({ length: Math.ceil(W / 40) - 1 }, (_, i) => [['M', (i + 1) * 40, 0], ['L', (i + 1) * 40, H]]), ...Array.from({ length: Math.ceil(H / 40) - 1 }, (_, i) => [['M', 0, (i + 1) * 40], ['L', W, (i + 1) * 40]])]
      .map(d => ({ d, w: 1, stroke: '#d5e3dd' }))
  };
  const slideOps = s => [...(s.pdf ? [] : PAPER[s.paper](...sizeOfSlide(s))), ...s.items.flatMap(itemOps)];

  function paint(c, ops) {
    c.lineCap = c.lineJoin = 'round';
    for (const o of ops) {
      if (o.text || o.pic) {
        c.save(); c.translate(o.x, o.y); c.rotate(o.a);
        if (o.text) { c.font = FONT(o.size); c.fillStyle = o.color; o.text.forEach((t, i) => c.fillText(t, 0, o.size * (0.97 + 1.25 * i))); }
        else if (picOf(o.pic)) { c.imageSmoothingQuality = 'high'; c.drawImage(picOf(o.pic).im, 0, 0, o.W, o.H); }
        else { c.strokeStyle = '#888'; c.lineWidth = 2; c.setLineDash([10, 8]); c.strokeRect(0, 0, o.W, o.H); }   // still being read
        c.restore(); continue;
      }
      c.beginPath();
      for (const [k, ...v] of o.d) k === 'M' ? c.moveTo(...v) : k === 'L' ? c.lineTo(...v) : k === 'C' ? c.bezierCurveTo(...v) : c.closePath();
      c.globalCompositeOperation = o.multiply ? 'multiply' : 'source-over';
      if (o.fill) { c.globalAlpha = o.alpha ? 0.15 : 1; c.fillStyle = o.grain ? lead(c, o.fill, o.grain) : o.fill; c.fill(); c.globalAlpha = 1; }
      if (o.stroke) {
        c.lineWidth = o.w; c.strokeStyle = o.grain ? lead(c, o.stroke, o.grain) : o.stroke;
        if (o.dash) { c.setLineDash(o.dash.slice(0, 2)); c.lineDashOffset = o.dash[2]; }
        c.stroke(); if (o.dash) c.setLineDash([]);
      }
    }
    c.globalCompositeOperation = 'source-over';
  }

  /* ---------- geometry of items ---------- */
  const ruler = document.createElement('canvas').getContext('2d');
  const textWidth = (t, size) => { ruler.font = FONT(size); return ruler.measureText(t).width; };
  const sizeOf = it => { if (it.t === 'pic') return [it.w, it.h]; if (it.t === 'eq') return [it.em[0] * it.size, it.em[1] * it.size]; const l = it.text.split('\n'); return [max(...l.map(t => textWidth(t, it.size))), l.length * it.size * 1.25]; };
  const BOXED = { text: true, pic: true, eq: true };        // picked by the box around them
  function outline(it) {
    if (it.t === 'ink') return it.pts;
    if (it.t === 'shape') return S.path(it.sh);
    const [w, h] = sizeOf(it), c = Math.cos(it.a || 0), s = Math.sin(it.a || 0);
    return [[0, 0], [w, 0], [w, h], [0, h], [0, 0]].map(([x, y]) => [it.x + x * c - y * s, it.y + x * s + y * c]);
  }
  function box(it) {
    const b = [Infinity, Infinity, -Infinity, -Infinity], h = (it.w && it.t !== 'pic' ? it.w : 0) / 2;
    for (const p of outline(it)) { b[0] = min(b[0], p[0] - h); b[1] = min(b[1], p[1] - h); b[2] = max(b[2], p[0] + h); b[3] = max(b[3], p[1] + h); }
    return b;
  }
  const boxOf = items => items.map(box).reduce((a, b) => [min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3])]);
  function segDist(x, y, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l)) : 0;
    return hypot(x - a[0] - t * dx, y - a[1] - t * dy);
  }
  function inside(x, y, p) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; }
  function touches(it, x, y, r) {
    const b = box(it);
    if (x < b[0] - r || y < b[1] - r || x > b[2] + r || y > b[3] + r) return false;
    const p = outline(it);
    if (BOXED[it.t]) return inside(x, y, p) || p.some((q, i) => i && segDist(x, y, p[i - 1], q) <= r);
    if (it.fill && !(it.sh && it.sh.a) && inside(x, y, p)) return true;
    return p.length === 1 ? hypot(x - p[0][0], y - p[0][1]) <= r + it.w / 2 : p.some((q, i) => i && segDist(x, y, p[i - 1], q) <= r + it.w / 2);
  }
  const hit = (x, y, r) => slide().items.slice().reverse().find(i => touches(i, x, y, r));
  // The items of which at least half lies inside a loop.
  function within(loop) {
    return slide().items.filter(it => {
      const p = outline(it);
      if (BOXED[it.t]) return inside((p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2, loop);
      if (p.length === 1) return inside(p[0][0], p[0][1], loop);
      let all = 0, inn = 0;
      p.forEach((b, i) => {
        if (!i) return;
        const a = p[i - 1], l = hypot(b[0] - a[0], b[1] - a[1]), n = max(1, Math.ceil(l / 8));
        for (let j = 0; j < n; j++) { const t = (j + 0.5) / n; all += l / n; if (inside(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, loop)) inn += l / n; }
      });
      return inn > 0 && inn >= all / 2;
    });
  }
  // These items and all that are grouped with them, as ids.
  const whole = items => { const g = new Set(items.map(i => i.grp).filter(Boolean)); return new Set([...items, ...slide().items.filter(i => g.has(i.grp))].map(i => i.id)); };
  const posed = (it, out, fn) => (it.fig ? { ...out, fig: { ...it.fig, ...fn(it.fig) } } : out);
  const moved = (it, dx, dy) => posed(it, it.t === 'ink' ? { ...it, pts: it.pts.map(p => [r1(p[0] + dx), r1(p[1] + dy), ...p.slice(2)]) } : it.t === 'shape' ? { ...it, sh: S.shift(it.sh, dx, dy) } : { ...it, x: it.x + dx, y: it.y + dy },
    f => ({ o: [f.o[0] + dx, f.o[1] + dy] }));
  function scaled(it, f, o) {
    const x = v => o[0] + (v - o[0]) * f, y = v => o[1] + (v - o[1]) * f;
    return posed(it, it.t === 'ink' ? { ...it, w: it.w * f, pts: it.pts.map(p => [x(p[0]), y(p[1]), ...p.slice(2)]) } : it.t === 'shape' ? { ...it, sh: S.scale(it.sh, f, o) } : it.t === 'pic' ? { ...it, x: x(it.x), y: y(it.y), w: it.w * f, h: it.h * f } : { ...it, x: x(it.x), y: y(it.y), size: it.size * f },
      q => ({ o: [x(q.o[0]), y(q.o[1])], k: q.k * f, ...(q.look && q.look.w ? { look: { ...q.look, w: q.look.w * f } } : {}) }));
  }
  function turned(it, a, c) {
    const C = Math.cos(a), N = Math.sin(a), go = p => { const x = p[0] - c[0], y = p[1] - c[1]; return [c[0] + x * C - y * N, c[1] + x * N + y * C]; }, pose = f => ({ o: go(f.o), a: f.a + a });
    if (it.t === 'ink') return posed(it, { ...it, pts: it.pts.map(p => [...go(p).map(r1), ...p.slice(2)]) }, pose);
    if (it.t === 'shape') return posed(it, { ...it, sh: S.rotate(it.sh, a, c) }, pose);
    const [x, y] = go([it.x, it.y]); return posed(it, { ...it, x, y, a: (it.a || 0) + a }, pose);
  }

  /* ---------- changing the board ---------- */
  function show(next, to = cur) { doc = next; cur = max(0, min(to, doc.slides.length - 1)); refresh(); save(); }
  function remember(was, at) { settle(true); undo.push({ doc: was, cur: at }); if (undo.length > 300) undo.shift(); redo = []; }
  function commit(next, to = cur) { remember(doc, cur); show(next, to); }
  const withItems = items => ({ ...doc, slides: doc.slides.map((s, i) => (i === cur ? { ...s, items } : s)) });
  const editItems = items => commit(withItems(items));
  const addItem = it => editItems([...slide().items, { id: uid(), ...it }]);
  const changePicked = fn => withItems(slide().items.map(i => (sel.has(i.id) ? fn(i) : i)));
  function travel(from, to) {
    settle(); endText(); closePop(); tapped = null; if (g) stop(true);
    const s = from.pop(); if (!s) return;
    to.push({ doc, cur }); sel = new Set(); show(s.doc, s.cur);
  }
  function go(i) { settle(); endText(); tapped = null; if (g) stop(true); if (i < 0 || i >= doc.slides.length) return; cur = i; sel = new Set(); refresh(); savePlace(); }
  function addSlide() { endText(); sel = new Set(); const s = doc.slides.slice(); s.splice(cur + 1, 0, newSlide(slide().paper, slide().size)); commit({ ...doc, slides: s }, cur + 1); }
  function copySlide() { endText(); const s = doc.slides.slice(); s.splice(cur + 1, 0, { ...slide(), id: uid() }); sel = new Set(); commit({ ...doc, slides: s }, cur + 1); }
  function moveSlide(d) { endText(); const s = doc.slides.slice(), j = cur + d; if (j < 0 || j >= s.length) return; [s[cur], s[j]] = [s[j], s[cur]]; commit({ ...doc, slides: s }, j); }
  function deleteSlide() {
    endText(); sel = new Set(); const s = doc.slides.filter((_, i) => i !== cur);
    commit({ ...doc, slides: s.length ? s : [newSlide(slide().paper, slide().size)] }); toast('Slide deleted');
  }
  function regroup(grp) { commit(changePicked(i => { const o = { ...i }; delete o.grp; if (grp) o.grp = grp; else { delete o.fg; delete o.fig; } return o; })); }
  function trash() {
    settle(); endText();
    if (sel.size) { const left = slide().items.filter(i => !sel.has(i.id)); sel = new Set(); editItems(left); }
    else if (slide().items.length) { const p = plays(), left = slide().items.filter(i => p.has(i.fg)), some = left.length && left.length < slide().items.length; editItems(some ? left : []); toast(some ? 'Writing cleared' : 'Slide cleared'); }
  }
  let toastT = 0;
  let onToast = null;
  function toast(msg, plain, label, fn) { const t = $('toast'); t.firstChild.textContent = msg; t.lastChild.textContent = label || 'Undo'; onToast = fn || null; t.lastChild.hidden = !!plain; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, fn ? 15000 : 6000); }

  /* ---------- the screen ---------- */
  let px = 1;                          // CSS pixels per slide unit
  const measure = () => { const [w, h] = sizeOfSlide(slide()), same = w === W && h === H; W = w; H = h; return same; };
  function fit() {
    measure();
    const r = $('stage').getBoundingClientRect(), gap = document.body.classList.contains('full') ? 0 : r.width < 700 ? 8 : 22;
    px = max(0.05, min((r.width - 2 * gap) / W, (r.height - 2 * gap) / H));
    const q = window.devicePixelRatio || 1;
    slideEl.style.width = W * px + 'px'; slideEl.style.height = H * px + 'px';
    painted = null;
    for (const c of [base, live]) { c.width = Math.round(W * px * q); c.height = Math.round(H * px * q); }
    drawBase(); drawLive(); if (ed) placeText();
  }
  function start(cv, fill, W = FULL[0], H = FULL[1]) {
    const c = cv.getContext('2d'); c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    if (fill) { c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); } else c.clearRect(0, 0, W, H);
    return c;
  }
  // Writing adds to what is there: when only new items follow the painted ones, only those are painted.
  let painted = null;
  function drawBase() {
    const s = slide(), hide = ed && ed.item, was = painted;
    if (was && !hide && was.id === s.id && was.paper === s.paper && was.items.length <= s.items.length && was.items.every((x, i) => x === s.items[i])) {
      const c = base.getContext('2d'); s.items.slice(was.items.length).forEach(i => paint(c, itemOps(i)));
    } else {
      const c = start(base, true, W, H), im = s.pdf && pageOf(s.pdf, base.width); if (im) c.drawImage(im, 0, 0, W, H);
      paint(c, slideOps(hide ? { ...s, items: s.items.filter(i => i !== hide) } : s));
      if (s.pdf) $('wait').textContent = im ? '' : im === null ? 'This page could not be shown. Open the PDF again.' : 'Reading the page…'; else $('wait').textContent = '';
    }
    painted = hide ? null : s;
  }
  const one = () => { const p = picked(); return p.length === 1 && p[0].t === 'shape' ? p[0] : null; };
  const HANDLE = 9;                    // px
  function handles() {                 // of the selection, in slide units
    if (!sel.size) return [];
    const s = one();
    if (s) return S.handles(s.sh, 30 / px, [0, 0, W, H]).filter(h => h.id !== 'move' || set.tool !== 'select');
    const b = boxOf(picked()), m = 8 / px;
    return [{ id: 'nw', x: b[0] - m, y: b[1] - m }, { id: 'ne', x: b[2] + m, y: b[1] - m }, { id: 'se', x: b[2] + m, y: b[3] + m }, { id: 'sw', x: b[0] - m, y: b[3] + m },
      { id: 'turn', x: min(W - 14 / px, b[2] + 28 / px), y: b[1] > 34 / px ? b[1] - 28 / px : min(H - 14 / px, b[3] + 28 / px) }];
  }
  let laser = [], laserOn = false, hover = null;
  function drawLive() {
    const c = start(live, false, W, H);
    live.classList.toggle('mul', !!(g && g.item && g.item.hl));
    if (g && g.item) paint(c, itemOps(g.item));
    if (sel.size && !ed && !(g && g.bare)) {
      const hs = handles(), u = 1 / px, s = one();
      c.strokeStyle = '#175e54'; c.fillStyle = '#fff'; c.lineWidth = 1.2 * u;
      if (!s || !s.sh.a) { c.setLineDash([5 * u, 4 * u]); c.beginPath(); hs.slice(0, 4).forEach(h => c.lineTo(h.x, h.y)); c.closePath(); c.stroke(); c.setLineDash([]); }
      c.lineWidth = 2 * u;
      hs.forEach(h => { c.beginPath(); c.arc(h.x, h.y, 5.5 * u, 0, 7); c.fill(); c.stroke(); if (h.id === 'turn') { c.beginPath(); c.arc(h.x, h.y, 9.5 * u, -0.6, 3.8); c.stroke(); }
        if (h.id === 'move') { c.lineWidth = 1.4 * u; c.beginPath(); c.arc(h.x, h.y, 10 * u, 0, 7); c.fill(); c.stroke(); c.beginPath(); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => { const P = (x, y) => [h.x + x * u, h.y + y * u]; c.moveTo(...P(0, 0)); c.lineTo(...P(a * 7, b * 7)); c.moveTo(...P(a * 4.5 + b * 2.5, b * 4.5 + a * 2.5)); c.lineTo(...P(a * 7, b * 7)); c.lineTo(...P(a * 4.5 - b * 2.5, b * 4.5 - a * 2.5)); }); c.stroke(); c.lineWidth = 2 * u; } });
    }
    if (tune && tune.handles && !g) { const u = 1 / px; c.fillStyle = '#fff'; c.lineWidth = 2.5 * u; onSlide(tune.handles).forEach(h => { c.strokeStyle = grab && grab.name === h.name ? '#d0202e' : '#6a35c9'; c.beginPath(); c.arc(h.at[0], h.at[1], 8 * u, 0, 7); c.fill(); c.stroke(); }); }
    if (g && g.loop) { c.strokeStyle = '#175e54'; c.fillStyle = '#175e5418'; c.lineWidth = 1.5 / px; c.setLineDash([6 / px, 5 / px]); c.beginPath(); g.loop.forEach(q => c.lineTo(q[0], q[1])); c.closePath(); c.fill(); c.stroke(); c.setLineDash([]); }
    if (g && g.frame) { c.strokeStyle = '#175e54'; c.fillStyle = '#175e5418'; c.lineWidth = 1 / px; const [x, y, X, Y] = g.frame; c.fillRect(x, y, X - x, Y - y); c.strokeRect(x, y, X - x, Y - y); }
    if (hover && (set.tool === 'eraser' || (g && g.erasing))) { c.strokeStyle = '#555'; c.lineWidth = 1.3 / px; c.beginPath(); c.arc(hover[0], hover[1], width('eraser') / 2, 0, 7); c.stroke(); }
    if (laser.length) {
      const t = performance.now(); c.lineCap = 'round';
      laser.forEach((p, i) => { const a = max(0, 1 - (t - p[2]) / 700); if (i && !p[3]) { c.globalAlpha = a; c.strokeStyle = set.laser; c.lineWidth = 2 + 6 * a; c.beginPath(); c.moveTo(laser[i - 1][0], laser[i - 1][1]); c.lineTo(p[0], p[1]); c.stroke(); c.globalAlpha = 1; } });
    }
    if (hover && set.tool === 'laser') { c.fillStyle = set.laser; c.beginPath(); c.arc(hover[0], hover[1], 7, 0, 7); c.fill(); }
  }
  let frameAsked = false;
  function liveSoon() {
    if (frameAsked) return; frameAsked = true;
    requestAnimationFrame(() => { frameAsked = false; const t = performance.now(); laser = laser.filter(p => t - p[2] < 700); drawLive(); if (laser.length) liveSoon(); });
  }

  const ICON = {
    select: '<path d="M6 3l12 9-5.4 1L10 19z"/>', pen: '<path d="M4 20l1-4L16.5 4.500a2 2 0 0 1 3 3L8 19z M14.500 6.500l3 3"/>', hl: '<path d="M9 14l-3 3 1.500 1.500H11l1-1.500z M9 14L17 5l3 3-8 9 M4 21h16"/>',
    eraser: '<path d="M8 20l-4.500-4.500a1.500 1.500 0 0 1 0-2L13 4l7 7-9 9z M8.500 8.500l7 7 M11 20h9"/>', pencil: '<path d="M12 21l-3.500-7V3h7v11z M8.500 14h7 M12 21v-2.500 M12 3v8"/>', pic: '<rect x="3" y="5" width="18" height="14" rx="1.500"/><circle cx="8.500" cy="10" r="1.600"/><path d="M4 18l5.500-5 3 2.500L16 12l5 5"/>',
    eq: '<path d="M17 7V5H6l6 7-6 7h11v-2"/>', aero: '<path d="M3 13c1.500-5.500 9-6.500 18 1-7 1.500-16 3-18-1z M8 5.500c3-1.500 6-1 9 1 M7 19.500h9"/>', shape: '<path d="M3 3h10v10H3z M16.500 9.600a6 6 0 1 1-6.900 6.900"/>', text: '<path d="M5 7V5h14v2 M12 5v14 M9 19h6"/>', laser: '<circle cx="12" cy="12" r="3" fill="currentColor"/><path d="M12 3v3 M12 18v3 M3 12h3 M18 12h3"/>',
    panel: '<rect x="3" y="5" width="18" height="14" rx="1.500"/><path d="M9 5v14"/>', full: '<path d="M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5"/>', prev: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>', add: '<path d="M12 5v14 M5 12h14"/>',
    undo: '<path d="M8 5L4 9l4 4 M4 9h10a5.500 5.500 0 0 1 0 11h-4"/>', redo: '<path d="M16 5l4 4-4 4 M20 9H10a5.500 5.500 0 0 0 0 11h4"/>', trash: '<path d="M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13 M10 11v5 M14 11v5"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="1.500"/><path d="M16 8V4H4v12h4"/>', up: '<path d="M6 14l6-6 6 6"/>', down: '<path d="M6 10l6 6 6-6"/>'
  };
  const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
  function make(tag, cls, label, fn) { const b = document.createElement(tag); b.className = cls; if (label) { b.setAttribute('aria-label', label); b.title = label; } if (fn) b.onclick = fn; return b; }
  document.querySelectorAll('[data-i]').forEach(b => { b.innerHTML = icon(b.dataset.i); });
  for (const k in TOOLS) { const b = make('button', 'ib', `${TOOLS[k][0]} (${TOOLS[k][1]})`, () => { const again = set.tool === k; if (!again) pickTool(k); if (k === 'shape' || again) togglePop(); }); b.innerHTML = icon(k); b.dataset.tool = k; $('tools').append(b); }

  const writes = ['pen', 'pencil', 'hl', 'shape'];
  let before = 'pen';                  // the tool that a double tap of the stylus goes back to
  function pickTool(k) {
    tapping(false);
    endText(); closePop(); tapped = null; if (g) stop(true);
    set.tool = k; if (writes.includes(k)) before = k;
    if (k !== 'select') sel = new Set(); hover = null; keep(); refreshBar(); drawLive();
  }
  // A new color, thickness or line also goes to what is selected, highlights and other marks apart.
  // look = the same for a figure that is made anew.
  const dress = (k, fn, look) => { if (sel.size) commit(changePicked(i => { if (i.t === 'pic' || !!i.hl !== (k === 'hl')) return i; const o = fn(i); return o.fig ? { ...o, fig: { ...o.fig, look: { ...o.fig.look, ...look } } } : o; })); };
  function pickColor(k, c) {
    set[k === 'hl' || k === 'laser' ? k : 'ink'] = c; keep();
    if (ed) { ed.color = c; placeText(); } else dress(k, i => ({ ...i, color: c }), { color: c });
    refreshBar(); drawLive();
  }
  function pickWidth(k, n) {
    set.w[k] = n; keep(); const w = WIDTHS[k][n];
    if (ed) { ed.size = w; placeText(); } else dress(k, i => (i.size ? (k === 'text' ? { ...i, size: w } : i) : { ...i, w }), { w, sw: w });
    refreshBar(); drawLive();
  }
  function pickDash(k, d) { set.dash[k] = d; keep(); dress(k, i => { if (i.size) return i; const o = { ...i }; delete o.dash; delete o.off; if (d) o.dash = d; return o; }, { dash: d }); refreshBar(); }

  // The panel over the toolbar: which shape, how thick, which line, and what the eraser takes away.
  const pop = $('pop');
  function closePop() { if (pop.hidden) return; pop.hidden = true; $('bStyle').setAttribute('aria-expanded', 'false'); }
  function togglePop() { if (!pop.hidden) { closePop(); return; } if (!kind() || kind() === 'laser') return; pop.hidden = false; $('bStyle').setAttribute('aria-expanded', 'true'); refreshPop(); }
  const lineIcon = (w, d) => `<svg viewBox="0 0 40 24" aria-hidden="true"><path d="M5 12h30" stroke-width="${w}" ${d ? `stroke-dasharray="${d === 'dash' ? '7 6.500' : '.01 6'}"` : ''}/></svg>`;
  function refreshPop() {
    if (pop.hidden) return;
    const k = kind(), p = picked().filter(i => i.t !== 'pic'); if (!k || k === 'laser') { closePop(); return; }
    const group = (name, list) => { const d = make('div', 'pg'), t = make('span'); t.textContent = name; d.setAttribute('role', 'group'); d.setAttribute('aria-label', name); const r = make('div', 'pr'); r.append(...list); d.append(t, r); return d; };
    const btn = (label, html, on, fn, cls) => { const b = make('button', cls || 'ib', label, fn); b.innerHTML = html; b.setAttribute('aria-pressed', on); return b; };
    const parts = [];
    if (set.tool === 'shape') parts.push(group('Shape', KINDS.map(([id, name, d]) => btn(name, `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`, set.kind === id, () => pickKind(id)))));
    parts.push(group(k === 'text' || k === 'eraser' ? 'Size' : 'Thickness', WIDTHS[k].map((w, n) => btn(['Extra small', 'Small', 'Medium', 'Large', 'Extra large'][n],
      k === 'text' ? `<b style="font-size:${[12, 15, 19, 24, 30][n]}px">A</b>` : k === 'eraser' ? `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="${[5, 8, 11, 14, 18][n]}"/></svg>` : lineIcon(k === 'hl' ? [5, 8, 11, 15, 20][n] : [1.2, 2.2, 3.5, 5.5, 8.5][n]),
      p.length ? p.every(q => (q.size || q.w) === w) : set.w[k] === n, () => pickWidth(k, n), 'ib wide'))));
    if (isLine(k)) parts.push(group('Line', DASHES.map(([d, name]) => btn(name, lineIcon(2.4, d), p.length ? p.every(q => (q.dash || '') === d) : set.dash[k] === d, () => pickDash(k, d), 'ib wide'))));
    const closed = p.filter(i => i.sh && !i.sh.a);
    if (closed.length || (set.tool === 'shape' && !['line', 'arrow', 'curve'].includes(set.kind))) {
      const on = closed.length ? closed.every(i => i.fill) : set.fill, fill = v => () => { set.fill = v; keep(); if (sel.size) commit(changePicked(i => (i.sh && !i.sh.a ? { ...i, fill: v } : i))); refreshBar(); };
      parts.push(group('Inside', [btn('Empty', 'Empty', !on, fill(false), 'tb'), btn('Filled', 'Filled', on, fill(true), 'tb')]));
    }
    if (k === 'eraser') { const mode = v => () => { set.whole = v; keep(); refreshBar(); }; parts.push(group('Removes', [btn('The part it passes over', 'Part of a stroke', !set.whole, mode(false), 'tb'), btn('The whole stroke', 'Whole strokes', set.whole, mode(true), 'tb')])); }
    pop.replaceChildren(...parts);
    const at = document.querySelector(`#tools [data-tool="${set.tool}"]`).getBoundingClientRect(), w = pop.offsetWidth;
    pop.style.left = max(8, min(innerWidth - w - 8, at.left + at.width / 2 - w / 2)) + 'px'; pop.style.bottom = innerHeight - $('bar').getBoundingClientRect().top + 8 + 'px';
  }
  function pickKind(id) { set.kind = id; sel = new Set(); keep(); refreshBar(); drawLive(); }

  function refreshBar() {
    const k = kind(), p = picked().filter(i => i.t !== 'pic');
    document.querySelectorAll('#tools button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === set.tool));
    const sh = document.querySelector('[data-tool=shape]'), now = KINDS.find(x => x[0] === set.kind);   // in use, the button shows the shape it draws
    sh.innerHTML = set.tool === 'shape' ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${now[2]}"/></svg>` : icon('shape');
    live.style.cursor = { select: 'default', text: 'text', eraser: 'none', laser: 'none' }[set.tool] || 'crosshair';
    const list = !k || k === 'eraser' ? [] : k === 'hl' ? LIGHTS : k === 'laser' ? BEAMS : INKS, color = set[k === 'hl' || k === 'laser' ? k : 'ink'];
    $('colors').replaceChildren(...list.map(([name, c]) => {
      const b = make('button', 'sw', name, () => pickColor(k, c)), i = document.createElement('i'); i.style.background = c; b.append(i);
      b.setAttribute('aria-pressed', p.length ? p.every(q => q.color === c) : c === color); return b;
    }));
    $('bStyle').hidden = !k || k === 'laser';
    if (k && k !== 'laser') $('bStyle').innerHTML = k === 'text' ? '<b>A</b>' : k === 'eraser' ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="' + (4 + set.w.eraser * 1.5) + '"/></svg>' : lineIcon((k === 'hl' ? [5, 8, 11, 15, 20] : [1.2, 2.2, 3.5, 5.5, 8.5])[set.w[k]], set.dash[k]);
    $('bFinger').hidden = !penSeen; $('bFinger').setAttribute('aria-pressed', fingers);
    $('bUndo').disabled = !undo.length; $('bRedo').disabled = !redo.length; $('bTrash').disabled = !slide().items.length;
    $('bTrash').title = sel.size ? 'Delete selection (Delete)' : 'Clear slide';
    $('count').textContent = `${cur + 1} / ${doc.slides.length}`;
    $('bPrev').disabled = !cur; $('bNext').disabled = cur === doc.slides.length - 1;
    $('paper').value = slide().paper; $('paper').disabled = !!slide().pdf;
    if (document.activeElement !== $('title')) $('title').value = doc.title;
    document.title = `${doc.title} · Slide Writer`;
    refreshPop(); refreshSel(); refreshTune();
  }

  // Buttons beside what is selected; on an empty spot that was tapped, Paste and Select all.
  let tapped = null;
  function refreshSel() {
    const el = $('selbar'), on = set.tool === 'select' && !g && !ed;
    const list = !on ? [] : sel.size ? [['Duplicate', duplicate], ['Copy', copy], ['Cut', () => { copy(); trash(); }], ['Delete', trash], ...(sel.size === 1 && picked()[0].t === 'eq' ? [['Edit', () => openEq(picked()[0])]] : []), ...(figPicked() && !(tune && tune.fg === figPicked()) ? [['Change values', () => openTune(figPicked())]] : []), ...(picked().some(i => i.grp) ? [['Ungroup', () => regroup()]] : sel.size > 1 ? [['Group', () => regroup(uid())]] : [])]
      : tapped ? [['Paste', pasteAny], ...(plays().size && !tune ? [['Change values', () => openTune([...plays()][0])]] : []), ...(slide().items.length ? [['Select all', selectAll]] : [])] : [];
    el.hidden = !list.length; if (!list.length) return;
    el.replaceChildren(...list.map(([name, fn]) => { const b = make('button', 'tb', '', fn); b.textContent = name; return b; }));
    const b = sel.size ? boxOf(picked()) : [...tapped, ...tapped], w = el.offsetWidth, h = el.offsetHeight, gap = 44, top = b[1] * px - h - gap, low = b[3] * px + gap;
    el.style.left = max(4, min(W * px - w - 4, (b[0] + b[2]) / 2 * px - w / 2)) + 'px';
    el.style.top = (top >= 4 ? top : low + h <= H * px - 4 ? low : H * px - h - 8) + 'px';
  }

  // Small pictures of the slides. A slide object that has not changed keeps its picture.
  const thumbs = new Map();
  let shown = '';
  const seen = new IntersectionObserver(l => { l.forEach(e => { for (const t of thumbs.values()) if (t.b === e.target) { t.near = e.isIntersecting; if (t.near && t.bare) paintThumb(t); } }); }, { rootMargin: '300px' });
  function paintThumb(t) {             // a PDF page is only read for a picture that is in view
    const s = t.s, [w, h] = sizeOfSlide(s), c = start(t.cv, true, w, h), im = s.pdf && (t.near || t.small ? pageOf(s.pdf, t.cv.width, true) : undefined);
    t.bare = !!s.pdf && !im; if (im) { c.drawImage(im, 0, 0, w, h); t.small = true; } paint(c, slideOps(s));
  }
  function refreshThumbs() {
    const ids = new Set(doc.slides.map(s => s.id));
    for (const [id, t] of thumbs) if (!ids.has(id)) { seen.unobserve(t.b); thumbs.delete(id); }
    doc.slides.forEach(s => {
      let t = thumbs.get(s.id);
      if (!t) {
        t = { li: document.createElement('li'), n: make('span', 'th-n'), b: make('button', 'th', '', () => go(doc.slides.findIndex(x => x.id === s.id))), cv: document.createElement('canvas') };
        const [w, h] = sizeOfSlide(s); t.cv.width = Math.round(320 * w / 1600); t.cv.height = Math.round(320 * h / 1600); if (s.size) t.b.style.aspectRatio = `${w} / ${h}`; seen.observe(t.b); t.b.append(t.cv); t.li.append(t.n, t.b); thumbs.set(s.id, t);
      }
      if (t.s !== s) { t.s = s; paintThumb(t); }
    });
    const key = doc.slides.map(s => s.id).join() + '|' + cur;
    if (key === shown) return;
    shown = key;
    const order = doc.slides.map(s => thumbs.get(s.id).li);
    if (order.length !== $('thumbs').children.length || order.some((li, i) => $('thumbs').children[i] !== li)) $('thumbs').replaceChildren(...order);
    document.querySelectorAll('.th-a').forEach(a => a.remove());
    doc.slides.forEach((s, i) => {
      const t = thumbs.get(s.id); t.n.textContent = i + 1; t.b.setAttribute('aria-label', `Slide ${i + 1}`);
      i === cur ? t.li.setAttribute('aria-current', 'true') : t.li.removeAttribute('aria-current');
    });
    const a = make('div', 'th-a'), li = order[cur];
    [['up', 'Move slide up', () => moveSlide(-1), !cur], ['down', 'Move slide down', () => moveSlide(1), cur === order.length - 1], ['copy', 'Duplicate slide', copySlide], ['trash', 'Delete slide', deleteSlide]]
      .forEach(([k, label, fn, off]) => { const b = make('button', 'ib', label, fn); b.innerHTML = icon(k); b.disabled = !!off; a.append(b); });
    li.append(a); li.scrollIntoView({ block: 'nearest' });
  }
  function refresh() {
    const has = new Set(slide().items.map(i => i.id)); sel = new Set([...sel].filter(i => has.has(i)));
    if (measure()) { drawBase(); drawLive(); } else fit();
    refreshBar(); if (!g) refreshThumbs();
  }

  /* ---------- pointer ---------- */
  let g = null;                        // the gesture under way
  // Once a stylus is used, fingers and palms no longer draw. The "Finger" button turns that off again.
  let penSeen = false, fingers = true;
  try { penSeen = sessionStorage.getItem('slide-writer-pen') === '1'; fingers = !penSeen; } catch (e) { /* storage unavailable */ }
  function sawPen() {
    if (penSeen) return;
    penSeen = true; fingers = false; try { sessionStorage.setItem('slide-writer-pen', '1'); } catch (e) { /* storage unavailable */ }
  }
  const at = e => { const r = live.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
  const pressure = e => (e.pointerType === 'pen' && e.pressure > 0 ? [Math.round(e.pressure * 100) / 100] : []);

  // How far a stylus leans, from 0 (upright, or no such sensor) to 1 (nearly flat). Ordinary writing stays at 0.
  function tilt(e) {
    let a = e.altitudeAngle;
    if (a == null) { const t = d => Math.tan((d || 0) * Math.PI / 180); a = Math.PI / 2 - Math.atan(hypot(t(e.tiltX), t(e.tiltY))); }
    return max(0, min(1, (0.75 - a) / 0.4));
  }
  // Points of a playground that can be dragged while its panel is open, such as those that shape an airfoil. Any tool takes them.
  let grab = null;                     // { id, name, dx, dy }
  const turnFig = ([x, y], { o, k, a }) => [o[0] + k * (x * Math.cos(a) - y * Math.sin(a)), o[1] + k * (x * Math.sin(a) + y * Math.cos(a))], intoFig = ([x, y], { o, k, a }) => [((x - o[0]) * Math.cos(a) + (y - o[1]) * Math.sin(a)) / k, ((y - o[1]) * Math.cos(a) - (x - o[0]) * Math.sin(a)) / k];
  const onSlide = hs => { const it = figOf(tune.fg); return it ? hs.map(h => ({ ...h, at: turnFig([h.x, h.y], it.fig) })) : []; };
  live.addEventListener('pointerdown', e => {
    if (g || grab || !tune || !tune.handles || asks || (e.pointerType === 'mouse' && e.button) || (e.pointerType === 'touch' && !fingers)) return;
    const p = at(e), near = q => hypot(q.at[0] - p[0], q.at[1] - p[1]), h = onSlide(tune.handles).sort((a, b) => near(a) - near(b))[0]; if (!h || near(h) > (e.pointerType === 'touch' ? 24 : 15) / px) return;
    e.preventDefault(); e.stopImmediatePropagation(); settle(); live.setPointerCapture(e.pointerId); grab = { id: e.pointerId, name: h.name, dx: h.at[0] - p[0], dy: h.at[1] - p[1] }; drawLive();
  });
  live.addEventListener('pointermove', e => {
    if (!grab || grab.id !== e.pointerId) return; e.stopImmediatePropagation(); const it = tune && tune.handles && figOf(tune.fg), h = it && tune.handles.find(h => h.name === grab.name); if (!h) return;
    const p = at(e); tuneTo(h.name, h.to(...intoFig([p[0] + grab.dx, p[1] + grab.dy], it.fig)));
  });
  ['pointerup', 'pointercancel'].forEach(t => live.addEventListener(t, e => { if (!grab || grab.id !== e.pointerId) return; e.stopImmediatePropagation(); grab = null; settle(); drawLive(); }));
  live.addEventListener('pointerdown', e => {
    if (asks && tune && !(e.pointerType === 'mouse' && e.button)) { if (!g) { e.preventDefault(); settle(); explain(at(e)); } return; }
    if (e.pointerType === 'pen') { sawPen(); if (g && g.touch) stop(true); }
    const rub = e.pointerType === 'pen' && (e.button === 5 || e.button === 2 || !!(e.buttons & 34));   // the eraser end or the side button
    if (g || (e.pointerType === 'mouse' && e.button) || (e.pointerType === 'touch' && !fingers)) return;
    e.preventDefault(); settle(); live.focus({ preventScroll: true });
    closePop(); if (ed) { endText(); if (set.tool === 'text') return; }
    live.setPointerCapture(e.pointerId);
    const p = at(e), tool = rub ? 'eraser' : set.tool;
    g = { id: e.pointerId, touch: e.pointerType === 'touch', p0: p, was: doc, at: cur, t: e.timeStamp, far: 0, mark: undo.length, redo };
    hover = p; $('selbar').hidden = true;
    if (sel.size && writes.includes(tool) && near(p)) startSelect(p, e);   // a handle of the shape just drawn
    else {
      if (sel.size && set.tool !== 'select') { sel = new Set(); refreshBar(); }
      ({ pen: startInk, pencil: startInk, hl: startInk, eraser: startErase, select: startSelect, laser: startLaser, text: startText, shape: startShape }[tool])(p, e, tool);
    }
    drawLive();
  });
  live.addEventListener('pointermove', e => {
    if (e.pointerType !== 'touch' || g) hover = at(e);
    if (g && g.id === e.pointerId) {
      g.far = max(g.far, hypot(hover[0] - g.p0[0], hover[1] - g.p0[1]) * px);
      const list = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      (g.fine && list.length ? list : [e]).forEach(c => g.move && g.move(at(c), c));
    } else if (!g && set.tool === 'select') hint(hover);
    if (g || set.tool === 'eraser' || set.tool === 'laser') liveSoon();
  });
  live.addEventListener('pointerup', e => {
    if (!g || g.id !== e.pointerId || flips(e)) return;
    if (g.up) g.up(at(e), e);
    stop();
  });
  live.addEventListener('pointercancel', e => { if (g && g.id === e.pointerId) stop(true); });
  live.addEventListener('pointerleave', () => { if (!g) { hover = null; liveSoon(); } });
  live.addEventListener('contextmenu', e => e.preventDefault());
  // iPad Safari reads quick touches as taps, double taps or Scribble and then drops their pointer events, so that fast
  // strokes go missing. Claiming the touch stops that. No click follows then, so a tap for text is handled here.
  ['touchstart', 'touchmove', 'touchend'].forEach(t => live.addEventListener(t, e => { if (e.cancelable) e.preventDefault(); if (t === 'touchend') openTapped(); }, { passive: false }));

  // Two quick taps of a stylus on one spot switch to the eraser, and back to the tool before it. Their dots do not stay. The spot
  // is small and the time short, so that the dots of a colon are not taken for it.
  let tap = null;
  function flips(e) {
    const p = tap, spot = g.p0; tap = null;
    if (e.pointerType !== 'pen' || ![...writes, 'eraser'].includes(set.tool) || e.timeStamp - g.t > 220 || g.far > 5 || (g.item && g.item.sh) || (g.erasing && doc !== g.was)) return false;
    if (!p || p.slide !== slide().id || g.t - p.t > 300 || hypot(spot[0] - p.at[0], spot[1] - p.at[1]) * px > 8) { tap = { slide: slide().id, at: spot, t: e.timeStamp, mark: g.mark, redo: g.redo }; return false; }
    stop(true);
    if (undo.length > p.mark) { doc = undo[p.mark].doc; undo.length = p.mark; redo = p.redo; save(); }
    pickTool(set.tool === 'eraser' ? before : 'eraser'); refresh(); toast(TOOLS[set.tool][0].split(':')[0], true);
    return true;
  }
  live.addEventListener('dblclick', e => { const p = at(e), it = hit(...p, 6 / px); if (set.tool === 'select' && it && it.t === 'text' && !figOf(it.fg)) openText(it); else if (set.tool === 'select' && it && it.t === 'eq') openEq(it); else if (set.tool === 'select' && it && figOf(it.fg)) openTune(it.fg); else if (set.tool === 'select' && !it && plays().size) openTune([...plays()][0]); });

  function stop(cancel) {
    const x = g; g = null; clearTimeout(x.timer);
    if (cancel) doc = x.was;
    else if (doc !== x.was && !x.done) { remember(x.was, x.at); }
    if (x.touch) hover = null;
    refresh(); if (doc !== x.was) save();
  }
  const finish = (it, hold) => { g.done = true; g.item = null; const id = uid(); if (hold) sel = new Set([id]); addItem({ id, ...it }); };   // hold = with handles

  function startInk(p, e, tool) {
    const hl = tool === 'hl', shade = tool === 'pencil' && !set.dash.pencil && e.pointerType === 'pen';
    const extra = (ev, was) => {       // pressure and tilt, eased so that the width changes smoothly
      const q = pressure(ev); if (!q.length) return was ? was.slice(2) : [];
      const r2 = v => Math.round(v * 100) / 100, ease = (a, b, k) => r2(a + (b - a) * k), out = [was && was.length > 2 ? ease(was[2], q[0], 0.4) : q[0]];
      if (shade) out.push(was && was.length > 3 ? ease(was[3], tilt(ev), 0.25) : r2(tilt(ev)));
      return out;
    };
    const pts = [[r1(p[0]), r1(p[1]), ...extra(e)]];
    let last = pts[0], rest = p, raw = null, joins = null;
    g.fine = true;
    g.item = { t: 'ink', color: hl ? set.hl : set.ink, w: width(tool), pts }; if (hl) g.item.hl = true; if (tool === 'pencil') g.item.pencil = true;
    if (set.dash[tool]) g.item.dash = set.dash[tool];
    const wait = () => { clearTimeout(g.timer); g.timer = setTimeout(tidy, 480); };
    // The pen rests at the end of a stroke: replace the stroke with the shape it was meant to be.
    const tidy = () => {
      if (!g || pts.length < 3 || pts.some(q => q[3] > 0.25)) return;
      const prev = slide().items[slide().items.length - 1];   // the shaft, when an arrow is drawn in two strokes
      const shaft = hl || !prev || prev.hl || prev.poly ? null : prev.t === 'ink' ? S.stem(prev.pts) : prev.sh && prev.sh.a && !prev.sh.h ? prev.sh : null;
      const sh = S.recognize([...pts, rest], { lineOnly: hl, before: shaft }); if (!sh) return;
      const from = rest, sh0 = sh; raw = g.item;
      if (sh.joined) { joins = prev; delete sh.joined; doc = withItems(slide().items.filter(i => i !== prev)); drawBase(); }
      if (hl) { g.item = { ...g.item, pts: [sh.a, sh.b].map(q => q.map(r1)) }; g.move = q => { g.item = { ...g.item, pts: [g.item.pts[0], q.map(r1)] }; }; }
      else {
        g.item = { t: 'shape', color: set.ink, w: raw.w, sh, fill: false }; if (raw.dash) g.item.dash = raw.dash;
        const end = sh0.a && (hypot(from[0] - sh0.a[0], from[1] - sh0.a[1]) < hypot(from[0] - sh0.b[0], from[1] - sh0.b[1]) ? 'a' : 'b');
        g.move = q => {
          const d = [q[0] - from[0], q[1] - from[1]]; if (hypot(...d) < 6 / px && !g.pulled) return; g.pulled = true;
          g.item = { ...g.item, sh: end ? S.drag(sh0, end, [sh0[end][0] + d[0], sh0[end][1] + d[1]], 0) : S.pull(sh0, from, q, 20) };
        };
      }
      drawLive();
    };
    wait();
    g.move = (q, ev) => {
      if (hypot(q[0] - rest[0], q[1] - rest[1]) > 4 / px) { rest = q; wait(); }
      if (hypot(q[0] - last[0], q[1] - last[1]) < 1.6) return;
      const k = 0.65, n = [r1(last[0] + (q[0] - last[0]) * k), r1(last[1] + (q[1] - last[1]) * k), ...extra(ev, last)];
      pts.push(n); last = n;
    };
    g.up = (q, ev) => {
      if (g.item.sh) {                 // undo first brings back what was drawn by hand
        const it = g.item, items = g.was.slides[cur].items, id = uid(); doc = g.was; g.done = true; g.item = null;
        commit(withItems([...items, { id: uid(), ...raw }])); sel = new Set([id]); commit(withItems([...items.filter(i => i !== joins), { id, ...it }]));
        return;
      }
      if (g.item.pts === pts) {
        const it = !hl && ev.timeStamp - g.t < 350 && g.far < 4 && hit(...g.p0, 8 / px);   // a tap on a shape brings its handles back
        if (it && it.sh && !it.grp) { g.done = true; g.item = null; sel = new Set([it.id]); return; }
        if (pts.length > 1) pts.push([r1(q[0]), r1(q[1]), ...last.slice(2)]);
      }
      finish(g.item);
    };
  }

  function startShape(p) {
    const w = width('shape'), k = set.kind;
    g.move = (q, ev) => {
      if (!g.item && g.far < 6) return;
      const sh = S.make(k, p, q, { h: 14 + 3 * w, least: 12, even: ev.shiftKey });
      if (sh.h) sh.h = min(sh.h, 0.45 * hypot(sh.b[0] - sh.a[0], sh.b[1] - sh.a[1]) + 1);
      g.item = { t: 'shape', color: set.ink, w, sh, fill: set.fill && !sh.a }; if (set.dash.shape) g.item.dash = set.dash.shape;
    };
    g.up = () => { if (g.item) { finish(g.item, true); return; } const it = hit(...p, 10 / px); if (it && it.sh && !it.grp) sel = new Set([it.id]); };
  }

  function startErase(p) {
    let last = p; g.erasing = true; g.fine = true;
    const r = width('eraser') / 2, kept = plays();
    const rub = q => {
      const n = max(1, Math.ceil(hypot(q[0] - last[0], q[1] - last[1]) / (r / 2))), path = Array.from({ length: n }, (_, i) => [last[0] + (q[0] - last[0]) * (i + 1) / n, last[1] + (q[1] - last[1]) * (i + 1) / n]);
      last = q; let changed = false;
      const items = slide().items.flatMap(it => {
        if (it.t === 'pic' || kept.has(it.fg) || !path.some(c => touches(it, c[0], c[1], r))) return [it];   // pictures are deleted with the select tool
        if (set.whole || it.t === 'text' || it.t === 'eq') { changed = true; return []; }
        const line = outline(it), pts = [line[0]], far = [it.off || 0];   // extra points, so that a cut falls where the eraser is
        line.forEach((b, i) => {
          if (!i) return;
          const a = line[i - 1], l = hypot(b[0] - a[0], b[1] - a[1]), m = max(1, Math.ceil(l / 3)), from = far[far.length - 1];
          for (let j = 1; j <= m; j++) { pts.push(j === m ? b : [r1(a[0] + (b[0] - a[0]) * j / m), r1(a[1] + (b[1] - a[1]) * j / m), ...b.slice(2)]); far.push(from + l * j / m); }
        });
        const parts = [[]], starts = [];
        pts.forEach((a, i) => {
          const now = parts[parts.length - 1];
          if (path.some(c => hypot(c[0] - a[0], c[1] - a[1]) < r + it.w / 2)) { if (now.length) parts.push([]); } else { if (!now.length) starts.push(far[i]); now.push(a); }
        });
        const left = parts.map((a, i) => [a, starts[i]]).filter(a => a[0].length > 1);
        if (left.length === 1 && left[0][0].length === pts.length) return [it];
        changed = true;
        return left.map(([a, off]) => {
          const o = { id: uid(), t: 'ink', color: it.color, w: it.w, pts: a };
          for (const k of ['hl', 'pencil', 'poly', 'dash']) if (it[k]) o[k] = it[k];
          if (it.grp) o.grp = it.grp; if (it.fg) o.fg = it.fg; if (it.sh) o.poly = true; if (o.dash) o.off = r1(off);
          return o;
        });
      });
      slide().items.forEach(a => {     // what is left of a figure keeps how it was made
        if (!a.fig || items.includes(a)) return; const i = items.findIndex(x => x.fg === a.fg); if (i >= 0) items[i] = { ...items[i], fig: a.fig };
      });
      if (changed) { doc = withItems(items); drawBase(); }
    };
    g.move = rub; rub(p);
  }

  const near = p => handles().find(h => hypot(h.x - p[0], h.y - p[1]) < (g && g.touch ? 20 : HANDLE) / px);
  function hint(p) { live.style.cursor = near(p) ? 'pointer' : hit(...p, 6 / px) ? 'move' : 'default'; }
  function startSelect(p, e) {
    const h = near(p), s = one(), mouse = e.pointerType === 'mouse';
    tapped = null;
    const from = () => g.was.slides[cur].items;
    const live2 = fn => { doc = withItems(from().map(i => (sel.has(i.id) ? fn(i) : i))); drawBase(); };
    if (h && s) {
      g.move = q => live2(i => ({ ...i, sh: h.id === 'move' ? S.shift(i.sh, q[0] - p[0], q[1] - p[1]) : h.id === 'turn' ? S.turn(i.sh, S.angle(S.center(i.sh), p, q)) : S.drag(i.sh, h.id, q, 6) }));
      return;
    }
    if (h && h.id === 'turn') {
      const b = boxOf(picked()), c = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; g.bare = true;
      g.move = q => { let a = S.angle(c, p, q); const n = Math.round(a / (Math.PI / 4)) * Math.PI / 4; if (abs(a - n) < 0.052) a = n; live2(i => turned(i, a, c)); };
      return;
    }
    if (h) {
      const all = handles(), o = all[(all.indexOf(h) + 2) % 4], d0 = hypot(h.x - o.x, h.y - o.y);
      g.move = q => { const f = max(0.1, ((q[0] - o.x) * (h.x - o.x) + (q[1] - o.y) * (h.y - o.y)) / (d0 * d0)); live2(i => scaled(i, f, [o.x, o.y])); };
      return;
    }
    const drag = () => { let far = false; g.move = q => { const dx = q[0] - p[0], dy = q[1] - p[1]; if (!far && hypot(dx, dy) < 3 / px) return; far = true; live2(i => moved(i, dx, dy)); }; };
    const it = hit(...p, (mouse ? 6 : 12) / px), had = sel.size;
    const b = sel.size ? boxOf(picked()) : null, m = 8 / px;
    const all = it ? whole([it]) : new Set();
    const choose = () => { if (it && e.shiftKey) { const off = sel.has(it.id); all.forEach(i => (off ? sel.delete(i) : sel.add(i))); } else sel = new Set(all); if (!it && (!had || clip)) tapped = p; };
    if (b && !e.shiftKey && p[0] > b[0] - m && p[0] < b[2] + m && p[1] > b[1] - m && p[1] < b[3] + m) { drag(); g.up = () => { if (g.far < 4) choose(); }; return; }
    // The mouse picks up any mark at once. A pen or finger does so with text, pictures and groups; over lines and shapes it draws a loop.
    if (it && !e.shiftKey && (mouse || it.grp || BOXED[it.t])) { sel = all; refreshBar(); drag(); return; }
    const kept = e.shiftKey ? [...sel] : [], trail = [p];
    g.move = q => {
      if (g.far < 4) return;
      const rect = [p, [q[0], p[1]], q, [p[0], q[1]]]; trail.push(q); g.loop = rect;
      if (!mouse) {                    // a line drawn straight across encloses nothing: then the box between its ends
        const area = trail.reduce((n, a, i) => { const c = trail[(i + 1) % trail.length]; return n + a[0] * c[1] - c[0] * a[1]; }, 0) / 2;
        if (abs(area) >= 0.08 * ((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2)) g.loop = trail;
      }
      if (sel.size > kept.length) sel = new Set(kept);
    };
    g.up = () => { if (g.loop) sel = new Set([...kept, ...whole(within(g.loop))]); else choose(); };
  }
  function startLaser(p) { const put = (q, first) => { laser.push([q[0], q[1], performance.now(), first]); }; put(p, true); g.move = q => put(q); }

  /* ---------- text ---------- */
  let ed = null;                       // { el, item?, x, y, size, color }
  // Only a focus set in the tap itself shows the iPad's keyboard: the box opens in the touchend, or in the click of a mouse.
  let textAt = null;
  function startText() { g.up = q => { textAt = q; }; }
  function openTapped() { const q = textAt; textAt = null; if (!q || set.tool !== 'text') return; const it = hit(...q, 4 / px); it && it.t === 'eq' ? openEq(it) : it && it.t === 'text' ? openText(it) : openText(null, q); }
  live.addEventListener('click', openTapped);
  function openText(it, p) {
    endText(); sel = new Set(); tapped = null;
    const size = it ? it.size : width('text'), el = document.createElement('textarea');
    ed = { el, item: it, size, color: it ? it.color : set.ink, x: it ? it.x : max(10, p[0]), y: it ? it.y : max(0, p[1] - size * 0.6) };
    el.setAttribute('aria-label', 'Text'); el.value = it ? it.text : ''; el.spellcheck = false; el.wrap = 'off';
    el.oninput = placeText;
    el.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') { endText(); live.focus(); } };
    slideEl.append(el); placeText(); drawBase(); drawLive(); refreshSel(); el.focus();
  }
  function placeText() {
    const { el, x, y, size, color } = ed, lines = el.value.split('\n');
    Object.assign(el.style, { transform: ed.item && ed.item.a ? `rotate(${ed.item.a}rad)` : '', left: x * px + 'px', top: y * px + 'px', font: FONT(size * px), lineHeight: '1.25', color, width: (max(size, ...lines.map(t => textWidth(t, size))) + size * 0.6) * px + 'px', height: lines.length * size * 1.25 * px + 1 + 'px' });
  }
  function wrap(text, room, size) {    // breaks lines that would run off the slide
    return text.split('\n').flatMap(line => {
      const out = []; let now = '';
      for (const word of line.split(/(?<= )/)) { if (now && textWidth((now + word).trimEnd(), size) > room) { out.push(now.trimEnd()); now = ''; } now += word; }
      return [...out, now];
    }).join('\n');
  }
  function endText() {
    if (!ed) return;
    const { el, item, x, y, size, color } = ed; ed = null; el.remove(); window.scrollTo(0, 0);   // the iPad keyboard may have pushed the page up
    const text = wrap(el.value.replace(/\r/g, '').replace(/\s+$/, ''), W - x - 20, size), items = slide().items;
    if (item) {
      if (!text) editItems(items.filter(i => i !== item));
      else if (text !== item.text || size !== item.size || color !== item.color) editItems(items.map(i => (i === item ? { ...i, text, size, color } : i)));
      else refresh();
    } else if (text) addItem({ t: 'text', x: r1(x), y: r1(y), size, color, text }); else refresh();
  }

  /* ---------- pictures ---------- */
  // Kept apart from the board, which only names them, so that saving a stroke does not write every picture again.
  const loose = new Set();             // pictures and PDFs that could not be stored and live only in this page
  const pics = new Map();              // name -> { im, type, bytes }, or null while it is read
  const picDb = new Promise((ok, no) => { const r = indexedDB.open('slide-writer-pics', 2); r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('pics')) r.result.createObjectStore('pics'); }; r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); }; r.onerror = () => no(r.error); });
  picDb.catch(() => {});
  const shelf = async (mode, how) => { const q = how((await picDb).transaction('pics', mode).objectStore('pics')); return new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); };
  async function imageOf(blob) { const im = new Image(); im.src = URL.createObjectURL(blob); await im.decode(); return im; }
  function picOf(id) {
    if (!pics.has(id)) {
      pics.set(id, null);
      shelf('readonly', s => s.get(id)).then(async v => { if (!v) return; pics.set(id, { im: await imageOf(new Blob([v.bytes], { type: v.type })), ...v }); painted = null; thumbs.forEach(t => { if (t.s && t.s.items.some(i => i.src === id)) t.s = null; }); refresh(); }).catch(() => {});
    }
    return pics.get(id);
  }
  // Every picture is drawn anew: at most 2000 pixels long, upright, and in a format that goes into the PDF as it is.
  async function addPic(blob) {
    const im = await imageOf(blob), f = min(1, 2000 / max(im.naturalWidth, im.naturalHeight)), cv = document.createElement('canvas');
    cv.width = max(1, Math.round(im.naturalWidth * f)); cv.height = max(1, Math.round(im.naturalHeight * f));
    const c = cv.getContext('2d', { willReadFrequently: true }); c.imageSmoothingQuality = 'high'; c.drawImage(im, 0, 0, cv.width, cv.height); URL.revokeObjectURL(im.src);
    const px4 = c.getImageData(0, 0, cv.width, cv.height).data; let clear = false; for (let i = 3; i < px4.length && !clear; i += 4) clear = px4[i] < 255;
    const to = t => new Promise(ok => cv.toBlob(ok, t, 0.92)); let out = await to('image/png'); if (!clear && out.size > 6e5) out = await to('image/jpeg');
    const id = 'p' + Date.now().toString(36) + uid(), v = { type: out.type, bytes: await out.arrayBuffer() };
    pics.set(id, { im: await imageOf(out), ...v });
    try { await shelf('readwrite', s => s.put(v, id)); } catch (e) { loose.add(id); toast('This browser could not store the picture. It is gone when you close the page.', true); }
    return id;
  }
  async function insertPic(blob, at) {
    let id; try { id = await addPic(blob); } catch (e) { toast('That picture could not be read.', true); return; }
    const im = pics.get(id).im, q = window.devicePixelRatio || 1, f = min(0.6 * W / im.naturalWidth, 0.7 * H / im.naturalHeight, max(1, 1 / px / q)), w = im.naturalWidth * f, h = im.naturalHeight * f;
    endText(); if (set.tool !== 'select') pickTool('select'); tapped = null;
    const c = at || [W / 2, H / 2], it = { id: uid(), t: 'pic', src: id, x: max(0, min(W - w, c[0] - w / 2)), y: max(0, min(H - h, c[1] - h / 2)), w, h };
    sel = new Set([it.id]); editItems([...slide().items, it]);
  }
  const tidyPics = async () => { const l = await listBoards(); if (l.some(x => !Array.isArray(x.uses))) return; const used = new Set([...l.flatMap(x => x.uses), ...usesOf(doc)]); for (const id of await shelf('readonly', s => s.getAllKeys())) if (!used.has(id) && !pics.has(id) && !books.has(id)) await shelf('readwrite', s => s.delete(id)); };

  /* ---------- pages of a PDF ---------- */
  // The file is stored next to the pictures. Its pages are drawn by pdf.js, loaded with the first PDF, one at a time and at the
  // size they are shown. An iPad gives a page little memory for canvases, so only the last few large ones are kept.
  const books = new Map();             // name -> a promise of { bytes, pdf }
  const drawn = new Map(), queue = []; // drawn: 'name page size' -> canvas, or null when it failed
  const ROOM = 6;
  let reader = null, busy = false, round = 0;
  async function readPdf(bytes) {
    reader = reader || import('../vendor/pdf.min.js').then(m => { m.GlobalWorkerOptions.workerSrc = new URL('vendor/pdf.worker.min.js', document.baseURI).href; return m; });
    try { await reader; } catch (e) { reader = null; throw e; }
    return (await reader).getDocument({ data: new Uint8Array(bytes.slice(0)), isEvalSupported: false, standardFontDataUrl: new URL('vendor/standard_fonts/', document.baseURI).href }).promise;
  }
  function bookOf(id) {
    if (!books.has(id)) books.set(id, shelf('readonly', s => s.get(id)).then(async v => { if (!v) throw new Error('not stored'); return { bytes: v.bytes, pdf: await readPdf(v.bytes) }; }));
    return books.get(id);
  }
  function forget(d) {                 // another board is opened: lets go of the pictures and PDFs it does not use
    const use = new Set([...usesOf(d), ...loose]); round++; queue.length = 0; drawn.forEach(c => { if (c) c.width = 0; }); drawn.clear();
    for (const [id, b] of books) if (!use.has(id)) { books.delete(id); b.then(x => x.pdf.loadingTask.destroy()).catch(() => {}); }
    for (const [id, v] of pics) if (!use.has(id)) { pics.delete(id); if (v) URL.revokeObjectURL(v.im.src); }
  }
  async function renderPage({ src, page }, width) {
    const p = await (await bookOf(src)).pdf.getPage(page), one = p.getViewport({ scale: 1 }), viewport = p.getViewport({ scale: width / one.width }), cv = document.createElement('canvas');
    cv.width = Math.round(viewport.width); cv.height = Math.round(viewport.height);
    await p.render({ canvasContext: cv.getContext('2d'), viewport }).promise; p.cleanup(); return cv;
  }
  // The picture of a page about this many pixels wide: a canvas, null when it cannot be read, or undefined while it is drawn.
  function pageOf({ src, page }, width, small) {
    const key = `${src} ${page} ${small ? 'small' : 'big'}`, have = drawn.get(key);
    if (have === null || (have && (small || abs(have.width - width) <= 2))) { drawn.delete(key); drawn.set(key, have); return have; }
    const job = queue.find(j => j.key === key); if (job) { job.width = width; job.t = Date.now(); } else queue.push({ key, src, page, width, small, t: Date.now() });
    work(); return have || drawn.get(`${src} ${page} small`) || undefined;   // a smaller one until then
  }
  function ahead() {                   // the pages before and after, so that turning a page shows it at once
    [cur + 1, cur - 1].forEach(i => { const s = doc.slides[i]; if (s && s.pdf) { const [w, h] = sizeOfSlide(s), r = $('stage').getBoundingClientRect(), a = sizeOfSlide(slide()); if (r.width && w === a[0] && h === a[1]) pageOf(s.pdf, base.width); } });
  }
  async function work() {
    if (busy) return; busy = true;
    const now = () => { const s = slide().pdf; return s ? `${s.src} ${s.page} big` : ''; };
    while (queue.length) {
      const i = max(0, queue.findIndex(j => j.key === now())), j = queue.splice(i, 1)[0], r = round; let cv = null;
      if (!j.small && !doc.slides.slice(max(0, cur - 1), cur + 2).some(s => s.pdf && `${s.pdf.src} ${s.pdf.page} big` === j.key)) continue;   // the person has gone on
      try { cv = await renderPage(j, j.width); } catch (e) { if (r === round) console.error(e); }
      if (r !== round) { if (cv) cv.width = 0; continue; }     // another board is open by now
      const old = drawn.get(j.key); if (old) old.width = 0;
      drawn.delete(j.key); drawn.set(j.key, cv);
      const big = [...drawn.keys()].filter(k => k.endsWith('big') && k !== now()); while (big.length >= ROOM) { const k = big.shift(), c = drawn.get(k); if (c) c.width = 0; drawn.delete(k); }
      if (j.key === now()) { painted = null; drawBase(); ahead(); }
      if (j.small) for (const t of thumbs.values()) if (t.bare && t.s.pdf && t.s.pdf.src === j.src && t.s.pdf.page === j.page) { t.near = true; paintThumb(t); if (t.s === doc.slides[0] && t.s !== face.s) savePlace(); }
    }
    busy = false;
  }
  // Reads and stores a PDF and returns a slide for each page.
  async function addBook(bytes) {
    const pdf = await readPdf(bytes), id = 'd' + Date.now().toString(36) + uid(), slides = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const v = (await pdf.getPage(n)).getViewport({ scale: 1 }), f = min(1600 / v.width, 900 / v.height);
      slides.push({ ...newSlide(), size: [r1(v.width * f), r1(v.height * f), 1 / f], pdf: { src: id, page: n } });
    }
    books.set(id, Promise.resolve({ bytes, pdf }));
    try { await shelf('readwrite', s => s.put({ type: 'application/pdf', bytes }, id)); } catch (e) { loose.add(id); toast('This browser could not store the PDF. Its pages are gone when you close this page.', true); }
    return { id, slides };
  }
  async function openPdf(f) {
    let book; toast('Reading the PDF…', true);
    try { book = await addBook(await f.arrayBuffer()); }
    catch (e) { console.error(e); toast(e.name === 'PasswordException' ? 'This PDF needs a password. Save a copy without one, then open that.' : 'That PDF could not be read.', true); return; }
    $('toast').hidden = true;
    const how = await whereTo(true); if (how !== 'add' && how !== 'new' && how !== 'here') { books.delete(book.id); return; }
    const title = f.name.replace(/\.pdf$/i, '').slice(0, 120) || 'Untitled board'; sel = new Set();
    if (how === 'add') { const s = doc.slides.slice(); s.splice(cur + 1, 0, ...book.slides); commit({ ...doc, slides: s }, cur + 1); }
    else if (how === 'here') commit({ title: doc.title === 'Untitled board' ? title : doc.title, slides: book.slides }, 0);
    else await newBoard({ title, slides: book.slides });
  }

  /* ---------- copy and paste ---------- */
  let clip = null, leftAt = 0;         // clip = { items, slide, n, t }; leftAt = when the window was last left: the system clipboard may be newer
  window.addEventListener('blur', () => { leftAt = Date.now(); });
  function copy() { if (sel.size) clip = { items: picked(), slide: slide().id, n: 0, t: Date.now() }; }
  function place(items, dx, dy) { const names = {}, add = items.map(i => { const o = { ...moved(i, dx, dy), id: uid() }; for (const k of ['grp', 'fg']) if (o[k]) o[k] = names[k + o[k]] = names[k + o[k]] || uid(); return o; }); endText(); if (set.tool !== 'select') pickTool('select'); tapped = null; sel = new Set(add.map(i => i.id)); editItems([...slide().items, ...add]); }
  const duplicate = () => { if (sel.size) place(picked(), 24, 24); };
  function pasteClip(at) {
    if (clip.slide === slide().id || clip.n) clip.n++;
    const b = boxOf(clip.items); at ? place(clip.items, at[0] - (b[0] + b[2]) / 2, at[1] - (b[1] + b[3]) / 2) : place(clip.items, 24 * clip.n, 24 * clip.n);
  }
  const selectAll = () => { pickTool('select'); sel = new Set(slide().items.map(i => i.id)); refresh(); };
  const PICTYPE = /^image\/(png|jpeg|webp|gif|bmp|heic|heif)$/;
  document.addEventListener('paste', e => {
    if (document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const f = [...(e.clipboardData ? e.clipboardData.items : [])].find(i => i.kind === 'file' && PICTYPE.test(i.type)), own = clip && (clip.t > leftAt || !f);
    if (own) { e.preventDefault(); pasteClip(); } else if (f) { e.preventDefault(); insertPic(f.getAsFile()); }
  });
  async function pasteAny() {          // the button: the browser may ask before it shows the clipboard
    const at = tapped; if (clip && clip.t > leftAt) { pasteClip(at); return; }
    let items = null; try { items = await navigator.clipboard.read(); } catch (e) { /* not allowed, or not there */ }
    for (const i of items || []) { const t = i.types.find(x => PICTYPE.test(x)); if (t) { insertPic(await i.getType(t), at); return; } }
    if (clip) pasteClip(at); else toast('Nothing to paste yet. Copy marks or a picture first.', true);
  }

  /* ---------- equations (js/eq.js) ---------- */
  const setting = new Set(), eqDrawn = new WeakMap();      // equations being set; the operations of each item
  function eqOps(it) {
    let o = eqDrawn.get(it); if (o) return o;
    const e = window.Eq.get(it.tex);
    if (e) { o = window.Eq.place(e, it.x, it.y, it.size, it.a, it.color); eqDrawn.set(it, o); return o; }
    if (e === undefined && !setting.has(it.tex)) {
      setting.add(it.tex);
      window.Eq.make(it.tex).catch(x => console.error(x)).then(() => { setting.delete(it.tex); if (setting.size) return; painted = null; thumbs.forEach(t => { if (t.s && t.s.items.some(i => i.t === 'eq')) t.s = null; }); refresh(); });
    }
    return [{ text: [it.tex.replace(/\s+/g, ' ').slice(0, 60)], x: it.x, y: it.y, a: it.a || 0, size: 16, color: '#7a7f87' }];     // until it is set, or when it cannot be
  }
  const readyEqs = d => Promise.all([...new Set(d.slides.flatMap(s => s.items.filter(i => i.t === 'eq').map(i => i.tex)))].map(t => window.Eq.make(t).catch(() => {})));
  let eqItem = null, eqNow = null, eqTurn = 0;             // the equation that is edited; the one in the preview, and its number
  function drawEq(cv, e, most) {                           // in the middle of a canvas
    const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); if (!e) return;
    const z = min(most, 0.92 * cv.width / e.w, 0.86 * cv.height / e.h); paint(c, window.Eq.place(e, (cv.width - e.w * z) / 2, (cv.height - e.h * z) / 2, z, 0, '#1b1b1f'));
  }
  async function previewEq() {
    const n = ++eqTurn, tex = $('eText').value, known = window.Eq.list.find(x => x.tex === tex); eqNow = null; $('eAdd').disabled = true; let e = null, bad = '';
    document.querySelectorAll('#eList button').forEach(b => b.setAttribute('aria-pressed', !!known && b.dataset.title === known.title));
    if (tex.trim()) { try { e = await window.Eq.make(tex); } catch (x) { bad = x.message; } }
    if (n !== eqTurn) return;
    $('eNote').textContent = bad || (known ? known.note : ''); $('eNote').classList.toggle('err', !!bad);
    if (!bad) drawEq($('eView'), e, 88); if (e) { eqNow = { tex, e }; $('eAdd').disabled = false; }
  }
  function openEq(it) {
    endText(); closePop(); eqItem = it && it.t === 'eq' ? it : null; const box = $('eList');
    if (!box.children.length) {
      let name = ''; const jobs = [];
      window.Eq.list.forEach(q => {
        if (q.group !== name) { name = q.group; const h = document.createElement('h3'); h.textContent = name; box.append(h); }
        const b = make('button', '', '', () => { $('eText').value = q.tex; previewEq(); }), cv = document.createElement('canvas'), t = make('span'); b.type = 'button'; b.dataset.title = q.title; cv.width = 480; cv.height = 110; t.textContent = q.title; b.append(cv, t); box.append(b); jobs.push([q, cv]);
      });
      window.Eq.load().then(async () => { for (const [q, cv] of jobs) { drawEq(cv, await window.Eq.make(q.tex), 40); await new Promise(ok => setTimeout(ok, 0)); } }).catch(e => { box.replaceChildren(); $('eNote').textContent = e.message; $('eNote').classList.add('err'); });
      $('eKeys').replaceChildren(...window.Eq.KEYS.map(([label, tex]) => { const b = make('button', 'tb', tex.trim().replace('|', '') || 'New line', () => typeEq(tex)); b.type = 'button'; b.textContent = label; b.onpointerdown = b.onmousedown = e => e.preventDefault(); return b; }));
    }
    if (eqItem) $('eText').value = eqItem.tex;
    $('eAdd').textContent = eqItem ? 'Change' : 'Add to slide'; $('dEq').showModal(); previewEq();
  }
  function typeEq(tex) {               // puts a piece at the cursor, around what is selected; | is where the cursor goes
    const t = $('eText'), a = t.selectionStart, b = t.selectionEnd, i = tex.indexOf('|'), inner = i < 0 ? '' : t.value.slice(a, b), put = tex.replace('|', () => inner);
    t.setRangeText(put, a, b, 'end'); if (i >= 0) { const p = inner ? (/\{\}$/.test(tex) ? a + put.length - 1 : a + put.length) : a + i; t.setSelectionRange(p, p); } t.focus(); previewEq();
  }
  function addEq() {
    if (!eqNow) return; const { tex, e } = eqNow, was = eqItem && slide().items.find(i => i.id === eqItem.id); $('dEq').close();
    if (set.tool !== 'select') pickTool('select'); tapped = null;
    if (was) { sel = new Set([was.id]); if (was.tex !== tex) editItems(slide().items.map(i => (i === was ? { ...i, tex, em: [e.w, e.h] } : i))); else refresh(); return; }
    const size = min(width('text'), 0.92 * W / e.w, 0.9 * H / e.h), it = { id: uid(), t: 'eq', color: set.ink, size, x: r1((W - e.w * size) / 2), y: r1((H - e.h * size) / 2), tex, em: [e.w, e.h] };
    sel = new Set([it.id]); editItems([...slide().items, it]);
  }

  /* ---------- aerodynamics figures (js/aero.js) ---------- */
  const values = {};                   // what was typed for each figure
  let figure = 'airfoil', made = null;
  const marksOn = marks => marks.map(m => ({ id: uid(), color: m.c, ...(m.dash ? { dash: m.dash } : {}), ...(m.pts ? { t: 'ink', poly: true, w: m.w, pts: m.pts, ...(m.fill ? { fill: true } : {}), ...(m.area ? { area: true } : {}) }
    : m.arrow ? { t: 'shape', w: m.w, fill: false, sh: { k: 'arrow', a: m.arrow[0], b: m.arrow[1], h: min(0.4 * hypot(m.arrow[1][0] - m.arrow[0][0], m.arrow[1][1] - m.arrow[0][1]), 9 + 2.6 * m.w) } }
      : { t: 'text', x: m.x, y: m.y, size: m.size, text: m.text }) }));
  function figureItems(id, values) {   // a figure as grouped items in the middle of the slide
    const { marks, note, v } = window.Aero.build(id, values, textWidth), grp = uid(), fg = uid();
    let items = marksOn(marks).map(i => ({ ...i, grp, fg })); if (Object.keys(v).length) items[0].fig = { id, v, o: [0, 0], k: 1, a: 0 };
    if (window.Aero.list.find(t => t.id === id).play) return { note, items };      // drawn for the whole slide
    const b = boxOf(items), f = min(1, 0.9 * W / (b[2] - b[0]), 0.89 * H / (b[3] - b[1]));
    if (f < 1) items = items.map(i => scaled(i, f, [0, 0]));
    const c = boxOf(items); return { note, items: items.map(i => moved(i, (W - c[0] - c[2]) / 2, (H - c[1] - c[3]) / 2)) };
  }

  // The names of the playgrounds on this slide. The eraser and Clear slide take the writing on them, not them.
  const plays = () => new Set(slide().items.filter(i => i.fig && window.Aero.list.find(t => t.id === i.fig.id).play).map(i => i.fg));

  /* Changing the values of a figure on the slide. The figure is made anew from its values and put where it was, so its origin,
     size and angle stay. One move of a slider is one step for undo. */
  let tune = null;                     // { fg, id, within, sync, next?, was?, at?, timer?, note }
  const figOf = fg => (fg ? slide().items.find(i => i.fig && i.fg === fg) : undefined);
  function figPicked() { const f = new Set(picked().map(i => i.fg).filter(Boolean)), [fg] = f; return f.size === 1 && figOf(fg) ? fg : null; }
  function remade(it, v, asIs) {             // { items, note, bad }: the figure of the item it, with the values v
    const f = it.fig, t = window.Aero.list.find(x => x.id === f.id); let marks, note, bad = false, fig, flow = null, tip = null, handles = null;
    if (t.play && t.play.carry && !asIs) v = t.play.carry(v, f.v);
    try { const b = window.Aero.build(f.id, v, textWidth, f.held || []); marks = b.marks; note = b.note; flow = b.flow; tip = b.tip; handles = b.handles; fig = { ...f, v: b.v, ...(b.held.length ? { held: b.held } : {}) }; }
    catch (e) { if (!e.theory) throw e; note = e.message; bad = true; marks = window.Aero.refuse(f.id, v, note, textWidth); fig = { ...f, v }; }
    const k = f.look || {}, put = i => {
      let o = scaled(i, f.k, [0, 0]); if (f.a) o = turned(o, f.a, [0, 0]); o = { ...moved(o, ...f.o), fg: it.fg, ...(it.grp ? { grp: it.grp } : {}) };
      if (k.color && !bad) o.color = k.color; if (o.t === 'ink' && k.w) o.w = k.w; if (o.t === 'shape' && k.sw) o.w = k.sw;
      if (k.dash != null && o.t !== 'text' && !bad) { delete o.dash; if (k.dash) o.dash = k.dash; } return o;
    };
    let items = marksOn(marks).map(put);
    if (tune && tune.within) {         // a figure that was on the slide stays on it, if need be smaller; its own place is kept for the next value
      const b = boxOf(items), z = min(1, (W - 8) / (b[2] - b[0]), (H - 8) / (b[3] - b[1])); if (z < 1) items = items.map(i => scaled(i, z, f.o));
      const c = boxOf(items), dx = max(0, 4 - c[0]) + min(0, W - 4 - c[2]), dy = max(0, 4 - c[1]) + min(0, H - 4 - c[3]); if (dx || dy) items = items.map(i => moved(i, dx, dy));
    }
    items[0] = { ...items[0], fig }; return { items, note, bad, flow, tip, handles };
  }
  function tuneTo(name, x) {
    if (!tune || g) return; const it = figOf(tune.fg); if (!it) return; endRun();
    if (!tune.next) requestAnimationFrame(() => retune());
    if (!tune.guide) tune.text = '';
    tune.next = { ...(tune.next || it.fig.v), [name]: x };
  }
  function retune() {
    if (!tune || !tune.next) return; const v = tune.next, asIs = tune.asIs; tune.asIs = false; const it = figOf(tune.fg); tune.next = null; if (!it) return;
    let m; try { m = remade(it, v, asIs); } catch (e) { say(e.message + ' The figure is unchanged.', true); return; }
    if (!tune.was) { tune.was = doc; tune.at = cur; }
    const old = slide().items, first = old.findIndex(i => i.fg === tune.fg), had = old.some(i => i.fg === tune.fg && sel.has(i.id)), rest = old.filter(i => i.fg !== tune.fg);
    doc = withItems([...rest.slice(0, first), ...m.items, ...rest.slice(first)]); if (had) m.items.forEach(i => sel.add(i.id));
    tune.flow = m.flow; tune.tip = m.tip; if (!m.bad) tune.handles = m.handles; $('selbar').hidden = true; drawBase(); drawLive(); tell(m.note, m.bad);
    clearTimeout(tune.timer); if (!tune.run) tune.timer = setTimeout(settle, 900);
  }
  function settle(drop) {              // the end of a change: one step for undo. drop = without a value that is still to be drawn
    if (!tune) return; endRun(); if (drop === true) tune.next = null; else retune();
    clearTimeout(tune.timer); const { was, at } = tune; if (!was) return;
    tune.was = null; undo.push({ doc: was, cur: at }); if (undo.length > 300) undo.shift(); redo = []; refresh(); save();
  }
  // Plays a run of a playground: through [{ set, s }], to the values set in s seconds; then says a line.
  function play(path, label) {
    if (!tune) return; settle(); const me = tune, run = me.run = { label }; let i = 0, from = figOf(me.fg).fig.v, t0 = performance.now(); runButtons();
    const step = t => {
      if (tune !== me || me.run !== run) return; if (g) { requestAnimationFrame(step); return; }
      const it = figOf(me.fg); if (!it) return;
      const { set: to, s } = path[i], k = s ? min(1, (t - t0) / 1000 / s) : 1, v = { ...from };
      for (const n in to) v[n] = k === 1 ? to[n] : typeof to[n] === 'number' ? from[n] + (to[n] - from[n]) * k : from[n];
      me.next = v; me.asIs = path[i].asIs; retune(); if (k === 1) { from = figOf(me.fg).fig.v; t0 = t; if (++i === path.length) { settle(); return; } }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  function endRun() { if (tune && tune.run) { tune.run = null; runButtons(); refreshSoon(); } }
  const refreshSoon = () => { const me = tune; setTimeout(() => { if (tune === me && !me.run && me.was) settle(); }, 0); };
  function runButtons() { document.querySelectorAll('#tRuns button').forEach(b => { const on = !!(tune && tune.run && tune.run.label === b.dataset.name); b.textContent = on ? 'Stop' : b.dataset.name; b.setAttribute('aria-pressed', on); }); }
  // What only playgrounds have: runs, a tutorial, questions for the class, two cases to compare, tap to explain and moving specks.
  function setMore(t) {
    $('tMore').hidden = !t.play; if (!t.play) return; const { runs = [], steps = [], lesson: l = [] } = t.play;
    $('tRuns').replaceChildren(...runs.map(r => { const b = make('button', 'tb', '', () => { const on = tune.run && tune.run.label === r.name; settle(); if (on) return; tune.text = ''; play(r.path(figOf(tune.fg).fig.v), r.name); }); b.dataset.name = b.textContent = r.name; return b; }));
    const s = $('tAsk'), first = document.createElement('option'); first.value = ''; first.textContent = 'Ask the class…'; s.replaceChildren(first, ...steps.map((q, i) => { const o = document.createElement('option'); o.value = i; o.textContent = `${i + 1}. ${q.name}`; return o; }));
    s.onchange = () => { const q = steps[s.value]; s.value = ''; if (q) question(q); }; tune.steps = steps; tune.lesson = l; buttons();
  }
  function buttons() {                 // which of them show: while a question or the tutorial is open, only what it needs
    if (!tune || !tune.steps) return; const it = figOf(tune.fg); if (!it) return; const ref = it.fig.v.ref, on = !!tune.guide;
    $('tFlow').parentNode.hidden = !!window.Aero.list.find(t => t.id === it.fig.id).play.still; $('tRuns').hidden = on; $('tLesson').hidden = on || !tune.lesson.length; $('tAsk').hidden = on || !tune.steps.length; $('tCmp').hidden = on; $('tGuide').hidden = !on;
    $('tCmp').setAttribute('aria-pressed', !!ref); $('tCmp').textContent = ref ? 'Stop comparing' : 'Compare'; $('tSwap').hidden = !ref; if (ref) $('tSwap').textContent = `Change ${it.fig.v.tag === 'A' ? 'B' : 'A'}`;
  }
  const tell = (note, bad) => (tune && tune.text && !bad ? say(tune.text) : say(note, bad));
  const bare = v => { const o = { ...v }; delete o.ref; delete o.tag; return o; };
  function jump(v) { tune.next = v; tune.asIs = true; retune(); settle(); }      // to values that are right as they are
  // To the values of a question or a step of the tutorial. from = where it begins; vs = keep that beside the result, as case A.
  function toCase(q, begun) {
    const only = window.Aero.list.find(t => t.id === figOf(tune.fg).fig.id).play.glide; let v = bare(figOf(tune.fg).fig.v); if (q.from && !begun) v = { ...v, ...q.from };
    jump(q.vs ? { ...v, ref: v, tag: 'B' } : v); const n = Object.fromEntries(Object.entries(q.set).filter(([k, x]) => typeof x === 'number' && x !== v[k] && (!only || only.includes(k))));
    play([...(Object.keys(n).length ? [{ set: n, s: 1.2 }] : []), { set: q.set, s: 0, asIs: !!only }], '');
  }
  function guide(...list) { tune.guide = true; $('tGuide').replaceChildren(...list); buttons(); }
  function endGuide() { settle(); tune.guide = false; tune.text = ''; buttons(); tune.shown = null; refreshTune(); }
  const act = (text, fn, look = '') => { const b = make('button', 'tb ' + look, '', fn); b.textContent = text; return b; };
  function question(q) {               // first the guess, then the answer on the slide
    settle(); jump({ ...bare(figOf(tune.fg).fig.v), ...q.from }); tune.text = q.ask; say(q.ask);
    const show = i => {
      settle(); picks.forEach((b, j) => { b.disabled = true; if (j === q.right) b.classList.add('yes'); else if (j === i) b.classList.add('no'); }); see.replaceWith(act('Close', endGuide, 'main'));
      tune.text = (i == null ? '' : i === q.right ? 'Right. ' : 'Not this one. ') + q.then; say(tune.text); toCase(q, true);
    };
    const picks = q.pick.map((p, i) => act(p, () => show(i))), see = act('Show it', () => show()); guide(...picks, see);
  }
  function lesson(i) {
    const l = tune.lesson, q = l[i], n = make('span'); settle(); n.textContent = `${i + 1} of ${l.length}`; tune.text = q.say; say(q.say);
    const back = act('Back', () => lesson(i - 1)), next = i < l.length - 1 ? act('Next', () => lesson(i + 1), 'main') : act('Finish', endGuide, 'main'); back.disabled = !i;
    guide(back, n, next, ...(i < l.length - 1 ? [act('Leave', endGuide)] : [])); toCase(q); next.focus({ preventScroll: true });
  }
  // Two cases. The one shown is changed by the sliders; the other, ref, stays behind it in gray.
  function compare() { settle(); tune.text = ''; const v = figOf(tune.fg).fig.v; jump(v.ref ? bare(v) : { ...v, ref: v, tag: 'B' }); if (!v.ref) say('Case A is kept in gray. Move the sliders: they change case B.'); }
  function swap() { settle(); const v = figOf(tune.fg).fig.v; jump({ ...v.ref, ref: bare(v), tag: v.tag === 'A' ? 'B' : 'A' }); }

  /* Tap to explain: a card at the point with the equation and its numbers. tune.tip(x, y) in js/play.js says what is there. */
  let asks = false, tip = null, tipTurn = 0;               // tip = { p, tex, e }: the point on the slide and its equation
  function tapping(on) { if (asks === on) return; asks = on; $('tTap').setAttribute('aria-pressed', on); live.classList.toggle('ask', on); if (on) say('Tap a point: the flow, a shock, a curve or a number in the table.'); else { noTip(); if (tune) { tune.shown = null; refreshTune(); } } }
  function noTip() { tip = null; tipTurn++; $('tip').hidden = $('tipDot').hidden = true; }
  async function explain(p = tip && tip.p) {
    if (!p) return; const it = tune && figOf(tune.fg), n = ++tipTurn; if (!it || !tune.tip) { noTip(); return; }
    const q = tune.tip(...intoFig(p, it.fig)); if (!q) { noTip(); return; }
    let e = null; try { e = await window.Eq.make(q.tex); } catch (x) { console.error(x); } if (n !== tipTurn) return;
    tip = { p, tex: q.tex, e }; $('tipName').textContent = q.title; $('tipSay').textContent = q.say || ''; $('tipKeep').hidden = !e; const cv = $('tipEq'), card = $('tip'); cv.hidden = !e; card.hidden = $('tipDot').hidden = false; card.style.left = card.style.top = 0;
    if (e) { const z = min(19, (min(540, W * px * 0.9) - 28) / e.w), r = window.devicePixelRatio || 1; cv.style.width = e.w * z + 'px'; cv.style.height = e.h * z + 8 + 'px'; cv.width = Math.ceil(e.w * z * r); cv.height = Math.ceil((e.h * z + 8) * r); const c = cv.getContext('2d'); paint(c, window.Eq.place(e, 0, 4 * r, z * r, 0, getComputedStyle(card).color)); }
    const s = q.at ? turnFig(q.at, it.fig) : p;
    const x = s[0] * px, y = s[1] * px, w = card.offsetWidth, h = card.offsetHeight, up = y - h - 18; $('tipDot').style.left = x + 'px'; $('tipDot').style.top = y + 'px';
    card.style.left = max(4, min(W * px - w - 4, x - w / 2)) + 'px'; card.style.top = (up >= 4 ? up : y + 18 + h <= H * px - 4 ? y + 18 : max(4, H * px - h - 4)) + 'px';
    if (up < 4 && y + 18 + h > H * px - 4) card.style.left = (x > W * px / 2 ? max(4, x - w - 18) : min(W * px - w - 4, x + 18)) + 'px';
  }
  function keepTip() {                 // the equation, as one to move and change like any other
    if (!tip || !tip.e) return; const { p, tex, e } = tip, size = min(26, 0.9 * W / e.w), w = e.w * size, h = e.h * size; tapping(false); if (set.tool !== 'select') pickTool('select');
    const it = { id: uid(), t: 'eq', color: '#1b1b1f', size, x: r1(max(10, min(W - w - 10, p[0] - w / 2))), y: r1(max(10, min(H - h - 40, 690))), tex, em: [e.w, e.h] }; sel = new Set([it.id]); editItems([...slide().items, it]);
  }

  /* Specks that move with the flow of a playground, while its panel is open. They are only on the screen. */
  let specks = null, moving = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  function stir() { if (specks || !tune || !tune.flow || !moving) return; specks = { list: [], t: 0, n: 0 }; requestAnimationFrame(drift); }
  function drift(t) {
    const cv = $('flow'), c = cv.getContext('2d'), f = tune && moving && tune.flow, it = f && figOf(tune.fg);
    if (!it) { cv.width = cv.height = 0; specks = null; return; }
    requestAnimationFrame(drift); if (document.hidden || (g && specks.n++ % 3)) return;      // writing comes first
    if (cv.width !== base.width || cv.height !== base.height) { cv.width = base.width; cv.height = base.height; }
    const dt = min(0.05, (t - specks.t) / 1000 || 0), [x0, y0, y1] = f.inlet || [], N = 170, any = Math.random, born = f.box ? () => ({ x: f.box[0] + (f.box[2] - f.box[0]) * any(), y: f.box[1] + (f.box[3] - f.box[1]) * any(), on: 0, left: 1 + 4 * any() }) : () => ({ x: x0, y: y0 + (y1 - y0) * any(), on: any() * 0.2 }); specks.t = t;
    const go = (p, h) => { const a = f.at(p.x, p.y); if (!a) return false; const b = f.at(p.x + a[0] * h / 2, p.y + a[1] * h / 2) || a; p.u = b; p.x += b[0] * h; p.y += b[1] * h; return f.box ? (p.left -= h) > 0 : p.x < f.out; };
    if (!specks.list.length) for (let i = 0; i < N; i++) { const p = born(), k = Math.random() * 320; for (let j = 0; j < k; j++) if (!go(p, 0.05)) Object.assign(p, born()); specks.list.push(p); }
    const { o, k, a } = it.fig, q = cv.width / W; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.scale(q, q); c.translate(...o); c.rotate(a); c.scale(k, k);
    c.strokeStyle = '#1c7a3a'; c.lineWidth = 3.4; c.lineCap = 'round'; c.globalAlpha = 0.6; c.beginPath();
    for (const p of specks.list) { if (p.on > 0) { p.on -= dt; continue; } if (!go(p, dt)) { Object.assign(p, born()); continue; } c.moveTo(p.x - p.u[0] * 0.045, p.y - p.u[1] * 0.045); c.lineTo(p.x, p.y); }
    c.stroke();
  }

  function openPlays() {
    endText(); closePop(); const box = $('pList');
    if (!box.children.length) window.Aero.list.filter(t => t.play).forEach(t => {
      const b = make('button', 'bd', '', () => { $('dPlay').close(); addPlay(t.id); }), cv = document.createElement('canvas'), n = make('strong'), d = make('span'); b.type = 'button'; b.dataset.id = t.id; cv.className = 'bd-p'; cv.width = 640; cv.height = 360; n.textContent = t.name; d.textContent = t.play.about; b.append(cv, n, d); box.append(b);
      setTimeout(() => paint(start(cv, true), figureItems(t.id).items.flatMap(itemOps)), 0);
    });
    $('dPlay').showModal();
  }
  function addPlay(id) {               // on this slide when it is empty, else on a new one
    settle(); endText(); if (set.tool !== 'select' && !writes.includes(set.tool)) pickTool('select'); sel = new Set();
    const { items } = figureItems(id), s = slide(), here = !s.items.length && !s.pdf && !s.size;
    if (here) editItems(items); else { const l = doc.slides.slice(); l.splice(cur + 1, 0, { ...newSlide('blank'), items }); commit({ ...doc, slides: l }, cur + 1); }
    openTune(items[0].fg);
  }
  function say(t, bad) { const n = $('tNote'); n.textContent = t; n.classList.toggle('err', !!bad); }
  function openTune(fg) {
    const it = figOf(fg); if (!it) return; settle(); endText(); closePop(); const t = window.Aero.list.find(x => x.id === it.fig.id), b = boxOf(slide().items.filter(i => i.fg === fg)), sync = [];
    tune = { fg, id: slide().id, sync, text: '', within: b[0] > -4 && b[1] > -4 && b[2] < W + 4 && b[3] < H + 4 }; $('tName').textContent = t.name; setMore(t);
    $('tParams').replaceChildren(...t.params.filter(p => !p.hidden).map(p => {
      const box = make('div', 'tp'), name = make('span'), now = () => figOf(fg).fig.v[p.name]; name.textContent = p.label;
      const add = (tag, type) => { const el = document.createElement(tag); if (type) el.type = type; el.setAttribute('aria-label', p.label); return el; };
      if (p.of || p.name === 'code') {
        const top = make('div', 'tt'); box.append(top); top.append(name);
        const el = add('select'), text = p.name === 'code' ? add('input', 'text') : null, options = p.of ? p.of.map(o => [o, o]) : [['', 'NACA'], ...known.map(k => [k, k.slice(1)])];
        options.forEach(([k, l]) => { const o = document.createElement('option'); o.value = k; o.textContent = l; el.append(o); });
        if (text) { text.inputMode = 'numeric'; text.maxLength = 5; text.size = 6; text.autocomplete = 'off'; text.setAttribute('aria-label', 'NACA number'); text.onchange = () => { tuneTo(p.name, text.value); settle(); }; }
        el.onchange = () => { tuneTo(p.name, el.value || p.v); settle(); }; if (!text || known.length) box.append(el); if (text) box.append(text);
        sync.push(() => { const x = now(); if (!text) { el.value = x; return; } el.value = x[0] === '@' ? x : ''; text.hidden = x[0] === '@'; if (!text.hidden) text.value = x; });
      } else if (typeof p.v === 'boolean') {
        const l = document.createElement('label'), el = add('input', 'checkbox'); l.append(el, name); box.append(l); el.onchange = () => { tuneTo(p.name, el.checked); settle(); }; sync.push(() => { el.checked = now(); });
      } else if (p.text) {
        const el = add('input', 'text'); box.append(name, el); el.onchange = () => { tuneTo(p.name, el.value); settle(); }; sync.push(() => { el.value = now(); });
      } else {
        const [lo, hi, st] = p.slide || [p.lo, p.hi, p.step], el = add('input', 'number'), bar = add('input', 'range'), top = make('div', 'tt'), row = make('div', 'tt'); el.min = p.lo; el.max = p.hi; el.step = 'any'; bar.min = lo; bar.max = hi; bar.step = st;
        const step = d => { const x = max(p.lo, min(p.hi, +(+now() + d * st).toFixed(4))); tuneTo(p.name, x); settle(); }, less = make('button', 'tb', 'Less ' + p.label, () => step(-1)), more = make('button', 'tb', 'More ' + p.label, () => step(1));
        less.textContent = '−'; more.textContent = '+'; top.append(name, el); row.append(less, bar, more); box.append(top, row);
        bar.oninput = () => { el.value = bar.value; tuneTo(p.name, +bar.value); }; bar.onchange = () => settle(); el.onchange = () => { tuneTo(p.name, el.value === '' ? NaN : +el.value); settle(); };
        sync.push(() => { el.value = bar.value = now(); });
      }
      return box;
    }));
    $('tune').hidden = false; sel = new Set(); refresh();     // the frame around the figure would be in the way
  }
  function closeTune() { settle(); noTip(); tapping(false); tune = null; $('tune').hidden = true; refreshSel(); drawLive(); }
  // After any change of the board: the panel shows the values of its figure, and closes when that is gone.
  function refreshTune() {
    if (!tune || tune.was || g) return; const it = slide().id === tune.id && figOf(tune.fg); if (!it) { clearTimeout(tune.timer); noTip(); tapping(false); tune = null; $('tune').hidden = true; return; }
    if (tune.shown === it.fig.v) return; tune.shown = it.fig.v; tune.sync.forEach(f => f());
    try { const b = window.Aero.build(it.fig.id, it.fig.v, textWidth, it.fig.held); tune.flow = b.flow; tune.tip = b.tip; tune.handles = b.handles; tell(b.note); if (b.handles) liveSoon(); } catch (e) { tune.flow = tune.tip = null; say(e.message, true); }
    buttons(); explain(); stir();
  }
  function picture(cv, items) { const b = boxOf(items), c = start(cv, true), k = min(1.6, 1504 / (b[2] - b[0]), 828 / (b[3] - b[1])); c.translate(800, 450); c.scale(k, k); c.translate(-(b[0] + b[2]) / 2, -(b[1] + b[3]) / 2); paint(c, items.flatMap(itemOps)); }
  function preview() {
    const say = $('aNote'); made = null;
    try { made = figureItems(figure, values[figure]); picture($('aView'), made.items); say.textContent = made.note; say.classList.remove('err'); }
    catch (e) { start($('aView'), true); say.textContent = e.message; say.classList.add('err'); }
    $('aAdd').disabled = !made;
  }
  /* Airfoils loaded from coordinates stay on this device: { name: text }. */
  let foils = {}; try { foils = JSON.parse(localStorage.getItem('slide-writer-foils')) || {}; } catch (e) { /* none */ }
  const known = [];                    // the values to use for them, '@' and the name
  Object.keys(foils).forEach(n => { try { known.push(window.Aero.load(n, foils[n])); } catch (e) { /* not an airfoil any more */ } });
  function foilField(input, v, p) {    // a NACA number, or one of the loaded airfoils
    const row = make('span', 'step'), more = make('button', 'tb', '', openFoil), now = v[p.name] || p.v; more.type = 'button'; more.textContent = 'Load coordinates';
    if (known.length) {
      const s = document.createElement('select'); s.setAttribute('aria-label', 'Airfoil');
      [['', 'NACA number'], ...known.map(k => [k, k.slice(1)])].forEach(([k, t]) => { const o = document.createElement('option'); o.value = k; o.textContent = t; s.append(o); });
      s.value = now[0] === '@' ? now : ''; s.onchange = () => { v[p.name] = s.value || p.v; pickFigure(figure); }; row.append(s);
    }
    if (now[0] !== '@') row.append(input);
    row.append(more); return row;
  }
  function openFoil() { $('fName').value = ''; $('fText').value = ''; $('fErr').textContent = ''; $('dFoil').showModal(); }
  async function readFoil(f) {
    if (!f) return; $('fErr').textContent = '';
    if (f.size > 500000) { $('fErr').textContent = 'This file is too large for a list of coordinates.'; return; }
    $('fText').value = await f.text(); if (!$('fName').value) $('fName').value = f.name.replace(/\.[^.]*$/, '').slice(0, 40);
  }
  function useFoil() {
    let code; const text = $('fText').value;
    try { code = window.Aero.load($('fName').value, text); } catch (e) { $('fErr').textContent = e.message; return; }
    if (!known.includes(code)) known.push(code);
    foils[code.slice(1)] = text; try { localStorage.setItem('slide-writer-foils', JSON.stringify(foils)); } catch (e) { /* kept until the page closes */ }
    values[figure].code = code; $('dFoil').close(); pickFigure(figure);
  }
  function pickFigure(id) {
    figure = id; const t = window.Aero.list.find(x => x.id === id), v = values[id] = values[id] || {};
    $('aName').textContent = t.name;
    document.querySelectorAll('#aList button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === id));
    $('aParams').replaceChildren(...t.params.map(p => {
      const l = document.createElement(p.name === 'code' ? 'div' : 'label'), name = make('span'); name.textContent = p.label;
      const el = document.createElement(p.of ? 'select' : 'input'), now = v[p.name] != null ? v[p.name] : p.v;
      if (p.of) p.of.forEach(o => { const x = document.createElement('option'); x.textContent = o; el.append(x); });
      else if (typeof p.v === 'boolean') { el.type = 'checkbox'; el.checked = now; }
      else if (p.text) { el.type = 'text'; el.size = 9; el.autocomplete = 'off'; if (p.name === 'code') { el.inputMode = 'numeric'; el.maxLength = 5; } }
      else { el.type = 'number'; el.min = p.lo; el.max = p.hi; el.step = 'any'; }
      if (el.type !== 'checkbox') el.value = now;
      el.oninput = () => { v[p.name] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? (el.value === '' ? NaN : +el.value) : el.value; preview(); };
      l.append(name);
      if (el.type === 'number') {       // buttons, because an iPad has no arrows in a number field
        const step = d => { const x = max(p.lo, min(p.hi, +((+el.value || 0) + d * p.step).toFixed(4))); el.value = x; el.oninput(); }, row = make('span', 'step'), less = make('button', 'tb', 'Less ' + p.label, () => step(-1)), more = make('button', 'tb', 'More ' + p.label, () => step(1));
        less.type = more.type = 'button'; less.textContent = '−'; more.textContent = '+'; row.append(less, el, more); l.append(row);
      } else if (p.name === 'code') { l.className = 'field'; el.setAttribute('aria-label', 'NACA number'); l.append(foilField(el, v, p)); } else l.append(el);
      return l;
    }));
    preview();
  }
  function openAero() {
    endText(); closePop(); const box = $('aList');
    if (!box.children.length) {
      let group = '';
      window.Aero.list.filter(t => !t.play).forEach(t => {
        if (t.group !== group) { group = t.group; const h = document.createElement('h3'); h.textContent = group; box.append(h); }
        const b = make('button', '', '', () => { pickFigure(t.id); }), cv = document.createElement('canvas'), n = make('span'); b.type = 'button'; cv.width = 240; cv.height = 135; n.textContent = t.name; b.dataset.id = t.id; b.append(cv, n); box.append(b);
        setTimeout(() => { const f = figureItems(t.id); picture(cv, f.items.map(i => (i.w ? { ...i, w: i.w * 1.8 } : i))); }, 0);
      });
    }
    $('dAero').showModal(); pickFigure(figure);
  }
  function addFigure() {
    if (!made) return;
    const items = figureItems(figure, values[figure]).items; $('dAero').close();
    if (set.tool !== 'select') pickTool('select'); tapped = null; sel = new Set(items.map(i => i.id)); editItems([...slide().items, ...items]);
  }

  /* ---------- saving in this browser, files, PDF ---------- */
  /* The database holds each board as { doc, cur } under 'b:' and its name; 'index', a list of { id, title, at, n, uses, pic }
     to show them without reading them all (at = when last changed, n = slides, uses = the pictures and PDFs it needs); and
     'open', the board to start with. Version 2: a page from before there were several boards can no longer write here. */
  const db = new Promise((ok, no) => {
    const r = indexedDB.open('slide-writer', 2);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('boards')) r.result.createObjectStore('boards'); };
    r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); }; r.onerror = () => no(r.error);
  });
  let dbNow = null; db.then(d => { dbNow = d; }).catch(() => {});
  // Runs fn(store, out) in one transaction and gives out when all of it is written.
  async function boards(mode, fn) {
    const t = (dbNow || await db).transaction('boards', mode), out = {}, end = new Promise((ok, no) => { t.oncomplete = () => ok(out); t.onerror = t.onabort = () => no(t.error); });
    fn(t.objectStore('boards'), out); return end;
  }
  const status = t => { if ($('saved').textContent !== t) $('saved').textContent = t; };
  let list = null, listed;              // the index in memory, so that the last save of a closing page needs no reading
  const listReady = new Promise(ok => { listed = ok; });
  let board = uid(), stored = false, changed = 0;       // the open board: its name, whether it is in the database, when it was changed
  let saveT = 0, saving = 0, face = { s: null, pic: '' };
  const usesOf = d => [...new Set(d.slides.flatMap(s => [...(s.items || []).filter(i => i.t === 'pic').map(i => i.src), ...(s.pdf ? [s.pdf.src] : [])]))];
  function faceOf(d) {                 // a small picture of the first slide
    const t = thumbs.get(d.slides[0].id);
    if (t && t.s === d.slides[0] && t.s !== face.s) {
      if (t.bare && t.s.pdf) pageOf(t.s.pdf, t.cv.width, true);     // comes with a later save
      else face = { s: t.s, pic: t.cv.toDataURL('image/jpeg', 0.75) };
    }
    return face.pic;
  }
  function save() { changed = Date.now(); if (!canSave) return; status('Saving…'); clearTimeout(saveT); saveT = setTimeout(saveNow, 400); }
  function savePlace() { if (canSave && stored && !saveT) saveT = setTimeout(saveNow, 1500); }     // which slide is shown
  async function saveNow() {
    clearTimeout(saveT); saveT = 0; if (!canSave) return false;
    saving++; if (!list) await listReady;
    const d = doc, id = board, me = { id, title: d.title, at: changed, n: d.slides.length, uses: usesOf(d), pic: faceOf(d) };
    try {
      const l = [...list.filter(x => x.id !== id), me];
      const end = boards('readwrite', s => { s.put({ doc: d, cur }, 'b:' + id); s.put(id, 'open'); s.put(l, 'index'); if (s.transaction.commit) s.transaction.commit(); }); list = l; await end; if (d === doc) aside.clear();
      if (id === board) { stored = true; if (d === doc) status('Saved on this device'); }
      return true;
    } catch (e) { status('Not saved. Use Save copy.'); return false; } finally { saving--; }
  }
  // The browser may end a closing page before the database has stored the last change. So the board is also put aside here,
  // which is done at once, and the next start takes it if it is newer than what the database has.
  const aside = {
    put() { try { localStorage.setItem('slide-writer-aside', JSON.stringify({ id: board, at: changed, doc, cur })); } catch (e) { /* no room or no storage */ } },
    get() { try { return JSON.parse(localStorage.getItem('slide-writer-aside')); } catch (e) { return null; } },
    clear() { try { localStorage.removeItem('slide-writer-aside'); } catch (e) { /* no storage */ } }
  };
  const flush = () => { settle(); if (ed) endText(); if (canSave && (saveT || saving)) aside.put(); if (saveT) saveNow(); };
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

  /* ---------- several boards ---------- */
  const isEmpty = d => d.slides.every(s => !s.items.length && !s.pdf);
  async function leave() {             // makes sure that the open board is written; false when it cannot be
    settle(); endText(); closePop(); if (g) stop(true);
    while (saveT) if (!(await saveNow())) { toast('This board could not be saved, so it stays open. Use Save copy, then make room by deleting a board.', true); return false; }
    return true;
  }
  function enter(id, d, at, inDb, when) {
    board = id; stored = inDb; changed = when || Date.now(); undo = []; redo = []; sel = new Set(); tapped = null; painted = null; face = { s: null, pic: '' }; $('toast').hidden = true; status('');
    forget(d); doc = d; cur = max(0, min(at | 0, d.slides.length - 1)); refresh();
  }
  async function newBoard(d) { if (!(await leave())) return false; enter(uid(), d || newDoc(), 0, false); if (d) save(); return true; }
  async function openBoard(id) {
    if (id === board) return true;
    if (!(await leave())) return false;
    try {
      const r = await boards('readonly', (s, o) => { const a = s.get('b:' + id); a.onsuccess = () => { o.v = a.result; }; });
      const d = clean(r.v.doc), me = (await listBoards()).find(x => x.id === id) || {}; enter(id, d, r.v.cur, true, me.at); face.pic = me.pic || '';
    } catch (e) { console.error(e); toast('That board could not be opened.', true); return false; }
    if (canSave) boards('readwrite', s => s.put(id, 'open')).catch(() => {});
    return true;
  }
  async function dropBoard(id) {       // its pictures and PDFs go when the app next starts, see tidyPics
    if (id === board) { clearTimeout(saveT); saveT = 0; }
    const l = list.filter(x => x.id !== id); await boards('readwrite', s => { s.delete('b:' + id); s.put(l, 'index'); }); list = l;
    if (id !== board) return;
    const next = (await listBoards())[0]; enter(uid(), newDoc(), 0, false); if (next) await openBoard(next.id);
  }
  async function twinBoard(id) {
    const me = list.find(x => x.id === id), to = uid(), title = me.title.slice(0, 114) + ' copy', l = [...list, { ...me, id: to, title, at: Date.now() }];
    await boards('readwrite', s => { const a = s.get('b:' + id); a.onsuccess = () => { s.put({ ...a.result, doc: { ...a.result.doc, title } }, 'b:' + to); s.put(l, 'index'); }; }); list = l;
  }
  // Only one tab writes, so the list in memory is right there; another tab reads it anew.
  const listBoards = async () => (canSave && list ? list.slice() : (await boards('readonly', (s, o) => { const q = s.get('index'); q.onsuccess = () => { o.l = q.result || []; }; })).l).sort((a, b) => b.at - a.at);
  const when = t => { const d = new Date(t), now = new Date(), day = d.toDateString() === now.toDateString(); return day ? 'Today, ' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString([], { month: 'short', day: 'numeric', ...(d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) }); };
  let asking = null;                   // the board that is about to be deleted
  async function showBoards() {
    let l = []; try { l = await listBoards(); } catch (e) { $('bErr').textContent = 'This browser does not let the page store boards. Use Save copy to keep your work.'; }
    const act = fn => async () => { asking = null; try { await fn(); } catch (e) { console.error(e); $('bErr').textContent = 'That did not work. Your boards are unchanged.'; } showBoards(); };
    $('bList').replaceChildren(...l.map(x => {
      const li = document.createElement('li'), b = make('button', 'bd', '', async () => { if (await openBoard(x.id)) $('dBoards').close(); }), im = document.createElement(x.pic ? 'img' : 'span'), t = make('b'), n = make('span'), row = make('div', 'bd-a'), here = x.id === board;
      b.type = 'button'; im.className = 'bd-p'; if (x.pic) { im.src = x.pic; im.alt = ''; } t.textContent = x.title; n.textContent = `${x.n} ${x.n === 1 ? 'slide' : 'slides'} · ${here ? 'open now' : when(x.at)}`; b.append(im, t, n); if (here) b.setAttribute('aria-current', 'true');
      const put = (k, label, fn, cls) => { const a = make('button', cls || 'ib', label, fn); a.type = 'button'; if (cls) a.textContent = k; else a.innerHTML = icon(k); a.disabled = !canSave; row.append(a); };
      if (asking === x.id) { put('Delete', `Delete ${x.title} for good`, act(() => dropBoard(x.id)), 'tb bad'); put('Keep', 'Keep this board', () => { asking = null; showBoards(); }, 'tb'); }
      else { put('copy', `Duplicate ${x.title}`, act(() => twinBoard(x.id))); put('trash', `Delete ${x.title}`, () => { asking = x.id; showBoards(); }); }
      li.append(b, row); return li;
    }));
    $('bNone').hidden = l.length > 0;
  }
  async function openBoards() { settle(); endText(); closePop(); asking = null; $('bErr').textContent = ''; if (saveT) await saveNow(); await showBoards(); if (!$('dBoards').open) $('dBoards').showModal(); }

  // A board read from a file: keep only what the app understands.
  function clean(v) {
    if (!v || !Array.isArray(v.slides) || !v.slides.length) throw new Error('not a board');
    const num = x => { if (typeof x !== 'number' || !isFinite(x) || abs(x) > 1e5) throw new Error('bad number'); return x; }, pt = q => [num(q[0]), num(q[1])], pos = x => max(0.1, num(x));
    const color = c => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#1b1b1f');
    const shape = s => {
      if (['line', 'arrow', 'arc'].includes(s.k)) { const o = { k: s.k, a: pt(s.a), b: pt(s.b) }; if (s.s) o.s = num(s.s); if (s.h) o.h = num(s.h); return o; }
      if (s.k === 'poly') { const o = { k: 'poly', p: s.p.slice(0, 4).map(pt) }; if (o.p.length < 3) throw new Error('bad shape'); if (s.t) o.t = num(s.t); return o; }
      if (s.k === 'rect' || s.k === 'ellipse') return { k: s.k, c: pt(s.c), r: [pos(s.r[0]), pos(s.r[1])], t: num(s.t || 0) };
      throw new Error('bad shape');
    };
    const figure = f => {              // null for a figure that this version does not have
      const t = window.Aero.list.find(x => x.id === f.id), k = f.look || {}; if (!t || !f.v) return null;
      const read = from => { const v = {}; t.params.forEach(p => { const x = from[p.name]; v[p.name] = typeof x !== typeof p.v ? p.v : typeof x === 'string' ? x.slice(0, 60) : typeof x === 'number' ? max(p.lo, min(p.hi, num(x))) : x; }); return v; }, v = read(f.v);
      if (t.play && f.v.ref) { v.ref = read(f.v.ref); v.tag = f.v.tag === 'A' ? 'A' : 'B'; }
      return { id: t.id, v, ...(Array.isArray(f.held) ? { held: f.held.slice(0, 4).map(x => (x == null ? null : num(x))) } : {}), o: pt(f.o), k: max(0.001, num(f.k)), a: num(f.a),
        ...(f.look ? { look: { ...(k.color ? { color: color(k.color) } : {}), ...(k.w ? { w: pos(k.w) } : {}), ...(k.sw ? { sw: pos(k.sw) } : {}), ...(['', 'dash', 'dot'].includes(k.dash) ? { dash: k.dash } : {}) } } : {}) };
    };
    const item = i => {
      const o = { id: uid(), t: i.t, color: color(i.color) };
      if (i.t === 'ink') { Object.assign(o, { w: pos(i.w), pts: i.pts.map(q => (q.length > 2 ? [...pt(q), ...q.slice(2, 4).map(num)] : pt(q))) }); for (const k of ['hl', 'pencil', 'poly', 'area']) if (i[k]) o[k] = true; if (i.off) o.off = num(i.off); if (i.poly && i.fill) o.fill = true; if (!o.pts.length) throw new Error('empty stroke'); }
      else if (i.t === 'shape') Object.assign(o, { w: pos(i.w), sh: shape(i.sh), fill: !!i.fill });
      else if (i.t === 'text') Object.assign(o, { x: num(i.x), y: num(i.y), size: pos(i.size), text: String(i.text), ...(i.a ? { a: num(i.a) } : {}) });
      else if (i.t === 'eq') Object.assign(o, { x: num(i.x), y: num(i.y), size: pos(i.size), tex: String(i.tex).slice(0, 5000), em: [pos(i.em[0]), pos(i.em[1])], ...(i.a ? { a: num(i.a) } : {}) });
      else if (i.t === 'pic') { delete o.color; Object.assign(o, { src: String(i.src), x: num(i.x), y: num(i.y), w: pos(i.w), h: pos(i.h), ...(i.a ? { a: num(i.a) } : {}) }); }
      else throw new Error('unknown item');
      if (i.grp) o.grp = String(i.grp).slice(0, 20);
      if (i.fg) o.fg = String(i.fg).slice(0, 20);
      if (o.fg && i.fig) { const f = figure(i.fig); if (f) o.fig = f; }
      if (o.w && ['dash', 'dot'].includes(i.dash)) o.dash = i.dash;
      return o;
    };
    const size = z => { const [w, h, k] = z.map(num); if (!(w >= 1 && w <= 1600.5 && h >= 1 && h <= 900.5 && k > 0 && k < 1000)) throw new Error('bad size'); return [w, h, k]; };
    return { title: String(v.title || 'Untitled board').slice(0, 120), slides: v.slides.map(s => ({ id: uid(), paper: PAPER[s.paper] ? s.paper : 'blank', ...(s.size ? { size: size(s.size) } : {}), ...(s.pdf ? { pdf: { src: String(s.pdf.src), page: max(1, num(s.pdf.page) | 0) } } : {}), items: (s.items || []).map(item) })) };
  }
  const fileName = ext => (doc.title.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').trim() || 'board') + ext;
  // On an iPad or iPhone the share sheet saves to Files, AirDrop, Mail or a notes app; elsewhere it is a normal download.
  const IOS = /iP(ad|hone|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  async function deliver(blob, name) {
    if (IOS && navigator.canShare) {
      const files = [new File([blob], name, { type: blob.type })];
      if (navigator.canShare({ files })) {
        try { await navigator.share({ files }); return; } catch (e) { if (e.name === 'AbortError') return; }   // closed by the person
      }
    }
    download(blob, name);
  }
  function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
  const usedPics = d => [...new Set(d.slides.flatMap(s => s.items.filter(i => i.t === 'pic').map(i => i.src)))];
  // A picture may still be on its way from storage.
  async function readyPics(d) { for (let n = 0; n < 60 && usedPics(d).some(id => !picOf(id)); n++) await new Promise(ok => setTimeout(ok, 50)); }
  const usedBooks = d => [...new Set(d.slides.filter(s => s.pdf).map(s => s.pdf.src))];
  const base64 = bytes => { let b = ''; const u = new Uint8Array(bytes); for (let i = 0; i < u.length; i += 32768) b += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(b); };
  const unbase64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
  async function saveCopy() {
    endText(); await readyPics(doc);
    const files = {}, pdfs = {}; usedPics(doc).forEach(id => { const v = pics.get(id); if (v) files[id] = `data:${v.type};base64,${base64(v.bytes)}`; });
    for (const id of usedBooks(doc)) { try { pdfs[id] = base64((await bookOf(id)).bytes); } catch (e) { toast('The PDF behind these slides is missing, so the copy holds only your writing.', true); } }
    return deliver(new Blob([JSON.stringify({ app: 'slide-writer', version: 2, ...doc, pics: files, pdfs })], { type: 'application/json' }), fileName('.slides.json'));
  }
  // Where an opened file goes: 'here' when nothing is written yet, otherwise 'new' or, for a PDF, 'add' as the person likes.
  function whereTo(pdf) {
    endText(); if (isEmpty(doc)) return Promise.resolve('here'); if (!pdf) return Promise.resolve('new');
    const d = $('dWhere'); d.returnValue = 'cancel'; d.showModal();
    return new Promise(ok => d.addEventListener('close', () => ok(d.returnValue), { once: true }));
  }
  async function openFile(f) {
    if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') { openPdf(f); return; }
    let next; try {
      const v = JSON.parse(await f.text()), names = {}; next = clean(v);
      for (const id of usedPics(next)) { const m = /^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/=]+)$/.exec((v.pics || {})[id] || ''); if (m) names[id] = await addPic(new Blob([unbase64(m[2])], { type: m[1] })); }
      next.slides.forEach(s => { s.items = s.items.filter(i => i.t !== 'pic' || names[i.src]).map(i => (i.t === 'pic' ? { ...i, src: names[i.src] } : i)); });
      const ids = {}; for (const id of usedBooks(next)) if (typeof (v.pdfs || {})[id] === 'string') ids[id] = await addBook(unbase64(v.pdfs[id]).buffer);
      next.slides = next.slides.map(s => { if (!s.pdf) return s; const b = ids[s.pdf.src], o = b && b.slides[s.pdf.page - 1]; if (o) return { ...s, size: o.size, pdf: o.pdf }; const t = { ...s }; delete t.pdf; return t; });
    } catch (e) { toast('That file is not a PDF or a Slide Writer board.', true); return; }
    if (await whereTo() === 'here') { sel = new Set(); commit(next, 0); } else await newBoard(next);
  }
  async function exportPdf() {
    const which = document.querySelector('[name=which]:checked').value, err = $('pdfErr'); err.hidden = true;
    let list = which === 'one' ? [slide()] : doc.slides;
    if (which === 'all' && $('skip').checked) list = list.filter(s => s.items.length || s.pdf);
    if (!list.length) { err.textContent = 'Every slide is empty. Write something first, or include empty slides.'; err.hidden = false; return; }
    $('goPdf').disabled = true;
    try {
      await readyPics({ slides: list }); await readyEqs({ slides: list });
      const page = s => { const [w, h, k] = sizeOfSlide(s); return { ops: slideOps(s), w, h, k, ...(s.pdf || {}) }; }, find = {}, job = { title: doc.title, font: FONT, pages: list.map(page), grain: grainOf, grainSize: GRAIN, picture: id => find[id] || pics.get(id) }, files = {}, on = usedBooks({ slides: list });
      for (const id of on) files[id] = (await bookOf(id)).bytes;
      let pdf, flat = false;
      try { pdf = await window.SlidePdf.make(job, files); }
      catch (e) {                      // a protected or damaged PDF: its pages go in as pictures
        if (!on.length) throw e; console.error(e); flat = true;
        for (const p of job.pages) if (p.src) {
          const cv = await renderPage(p, 2000), id = `${p.src} ${p.page}`; if (!find[id]) { const b = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', 0.92)); find[id] = { im: { naturalWidth: cv.width, naturalHeight: cv.height }, type: 'image/jpeg', bytes: await b.arrayBuffer() }; } cv.width = 0;
          p.ops = [{ pic: id, x: 0, y: 0, W: p.w, H: p.h }, ...p.ops]; delete p.src;
        }
        pdf = await window.SlidePdf.make(job);
      }
      $('dPdf').close(); if (flat) toast('This PDF is protected or damaged, so its pages were exported as pictures.', true);
      await deliver(pdf, fileName(on.length ? ' with notes.pdf' : '.pdf'));
    }
    catch (e) { console.error(e); err.textContent = 'The PDF could not be made. Your slides are unchanged.'; err.hidden = false; }
    $('goPdf').disabled = false;
  }

  /* ---------- buttons and keys ---------- */
  $('bPanel').onclick = () => { const off = document.body.classList.toggle('nopanel'); $('bPanel').setAttribute('aria-expanded', !off); };
  $('title').oninput = () => { doc = { ...doc, title: $('title').value.trim() || 'Untitled board' }; document.title = `${doc.title} · Slide Writer`; save(); };
  $('title').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') live.focus(); };
  $('paper').onchange = () => { const v = $('paper').value; endText(); commit({ ...doc, slides: doc.slides.map((s, i) => (i === cur ? { ...s, paper: v } : s)) }); live.focus(); };
  $('bBoards').onclick = openBoards;
  $('bNew').onclick = async () => { if (await newBoard()) { $('dBoards').close(); live.focus(); } };
  $('bOpen').onclick = () => $('file').click();
  $('file').onchange = () => { const f = $('file').files[0]; $('file').value = ''; if (f) openFile(f); };
  $('bSave').onclick = saveCopy;
  $('bPdf').onclick = () => { endText(); $('pdfErr').hidden = true; $('dPdf').showModal(); };
  document.querySelectorAll('[name=which]').forEach(r => { r.onchange = () => { $('skipL').hidden = r.value === 'one'; }; });
  $('goPdf').onclick = exportPdf;
  $('bAdd').onclick = $('bAdd2').onclick = addSlide;
  $('bPrev').onclick = () => go(cur - 1); $('bNext').onclick = () => go(cur + 1);
  $('bUndo').onclick = () => travel(undo, redo); $('bRedo').onclick = () => travel(redo, undo);
  $('bTrash').onclick = trash;
  $('toast').lastChild.onclick = () => { $('toast').hidden = true; onToast ? onToast() : travel(undo, redo); };
  $('bStyle').onclick = togglePop;
  $('tDone').onclick = closeTune; $('tTap').onclick = () => tapping(!asks); $('tLesson').onclick = () => lesson(0); $('tCmp').onclick = compare; $('tSwap').onclick = swap; $('tipKeep').onclick = keepTip; $('tipShut').onclick = noTip; $('tFlow').checked = moving; $('tFlow').onchange = () => { moving = $('tFlow').checked; stir(); }; $('bPlay').onclick = openPlays; $('bAero').onclick = openAero; $('aAdd').onclick = addFigure; $('fUse').onclick = useFoil; $('fPick').onclick = () => $('fFile').click(); $('fFile').onchange = e => { readFoil(e.target.files[0]); e.target.value = ''; };
  $('bEq').onclick = () => openEq(); $('eAdd').onclick = addEq; $('eText').oninput = previewEq;
  $('bPic').onclick = () => $('picFile').click();
  $('picFile').onchange = () => { const f = $('picFile').files[0]; $('picFile').value = ''; if (f) insertPic(f); };
  $('bFinger').onclick = () => { fingers = !fingers; refreshBar(); };
  // Clicking a color or a size while typing must not take the focus out of the text.
  for (const id of ['opts', 'pop']) for (const t of ['pointerdown', 'mousedown']) $(id).addEventListener(t, e => { if (ed) e.preventDefault(); });
  document.addEventListener('pointerdown', e => { if (!e.target.closest('#pop, #bar, #live, textarea')) closePop(); });

  // Full screen hides everything but the slide and the tools. On iPads the browser's own full screen closes when you
  // swipe down, which a pen stroke can do, so there only the layout changes.
  function full(on) {
    document.body.classList.toggle('full', on); fit();
    $('bFull').setAttribute('aria-pressed', on);
    if (on && !IOS && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
    if (!on && document.fullscreenElement) document.exitFullscreen();
  }
  $('bFull').onclick = () => full(!document.body.classList.contains('full'));
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) full(false); });

  document.addEventListener('keydown', e => {
    if (document.querySelector('dialog[open]') || (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && !(e.target.type === 'range' && !/^(Arrow|Page|Home|End)/.test(e.key)))) return;
    const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey, done = () => e.preventDefault();
    if (mod) {
      if (k === 'z') { done(); e.shiftKey ? travel(redo, undo) : travel(undo, redo); }
      else if (k === 'y') { done(); travel(redo, undo); }
      else if (k === 's') { done(); saveCopy(); }
      else if (k === 'a') { done(); selectAll(); }
      else if ((k === 'c' || k === 'x') && sel.size) { done(); copy(); if (k === 'x') trash(); }
      else if (k === 'd' && sel.size) { done(); duplicate(); }
      return;
    }
    if (e.altKey || g) { if (g && k === 'escape') stop(true); return; }
    const step = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
    if (step && sel.size) { done(); const n = e.shiftKey ? 20 : 4; commit(changePicked(i => moved(i, step[0] * n, step[1] * n))); }
    else if (k === 'pagedown' || k === 'arrowright' || k === 'arrowdown') { done(); go(cur + 1); }
    else if (k === 'pageup' || k === 'arrowleft' || k === 'arrowup') { done(); go(cur - 1); }
    else if ((k === 'delete' || k === 'backspace') && sel.size) { done(); trash(); }
    else if (k === 'escape') { if (!pop.hidden) closePop(); else if (tapped) { tapped = null; refreshSel(); } else if (sel.size) { sel = new Set(); refresh(); } else if (tune) closeTune(); else if (document.body.classList.contains('full')) full(false); }
    else if (k === 'n') addSlide();
    else if (k === 'f') full(!document.body.classList.contains('full'));
    else if (KEYS[k]) { done(); pickTool('shape'); pickKind(KEYS[k]); }
    else if (k === 'i') $('bPic').click();
    else if (k === 'm') { done(); openAero(); }
    else if (k === 'q') { done(); openEq(); }
    else { const t = Object.keys(TOOLS).find(t => TOOLS[t][1].toLowerCase() === k); if (t) { done(); pickTool(t); if (t === 'shape') togglePop(); } }
  });

  /* ---------- without a network ---------- */
  // sw.js keeps a whole version of the app on the device. A newer one is fetched beside it when there is a network, and used
  // from the next start, or at once when the person taps Reload.
  async function offline() {
    if (!('serviceWorker' in navigator) || !/^http/.test(location.protocol)) return;
    let asked = false; const sw = navigator.serviceWorker, had = !!sw.controller;
    sw.addEventListener('controllerchange', () => { if (asked) location.reload(); });
    const use = async w => { if (!(await leave())) return; asked = true; w.postMessage('use'); };
    try {
      const r = await sw.register('sw.js', { updateViaCache: 'none' });
      if (r.waiting && had && !undo.length && !saveT) { use(r.waiting); return; }
      const offer = w => toast('A new version of Slide Writer is ready.', false, 'Reload', () => use(w));
      const watch = w => { if (w) w.addEventListener('statechange', () => { if (w.state === 'installed' && sw.controller) offer(w); }); };
      if (r.waiting && had) offer(r.waiting);
      watch(r.installing); r.addEventListener('updatefound', () => watch(r.installing));
      let last = Date.now(); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 36e5) { last = Date.now(); r.update().catch(() => {}); } });
      await sw.ready; $('bNet').textContent = 'This device can open Slide Writer without Wi-Fi.';
    } catch (e) { /* not available, such as in a private window: the app then needs a network to open */ }
  }

  /* ---------- start ---------- */
  async function lock() {              // one tab at a time writes to the saved board
    if (!navigator.locks) return true;
    return new Promise(ok => { navigator.locks.request('slide-writer', { ifAvailable: true }, l => { ok(!!l); return l ? new Promise(() => {}) : undefined; }).catch(() => ok(true)); });
  }
  (async () => {
    if (window.innerWidth < 900) $('bPanel').click();
    new ResizeObserver(fit).observe($('stage'));
    canSave = await lock(); $('lockNote').hidden = canSave;
    try {
      // The one board from before there were several becomes the first in the list.
      const kept = canSave && aside.get(), r = await boards('readwrite', (s, o) => {
        const a = s.get('index'), b = s.get('current'), c = s.get('open');
        c.onsuccess = () => {
          o.open = c.result; o.l = a.result || []; const v = b.result;
          const add = (id, v, at) => { s.put({ doc: v.doc, cur: v.cur }, 'b:' + id); s.put(o.l = [...o.l.filter(x => x.id !== id), { id, title: v.doc.title || 'Untitled board', at, n: v.doc.slides.length, uses: usesOf(v.doc), pic: '' }], 'index'); };
          if (v) { const id = uid(); add(id, v, Date.now()); s.delete('current'); if (!o.open) s.put(o.open = id, 'open'); }
          if (kept && !o.l.some(x => x.id === kept.id && x.at >= kept.at)) { add(kept.id, kept, kept.at); s.put(o.open = kept.id, 'open'); }
        };
      });
      if (kept) aside.clear();
      list = r.l; listed();
      if (r.open && !undo.length && !stored && !saveT) { const l = await listBoards(); await openBoard(l.some(x => x.id === r.open) ? r.open : (l[0] || { id: board }).id); }
      if (stored && !face.pic) savePlace();
      if (canSave) tidyPics().catch(() => {});
    } catch (e) { console.error(e); if (!list) list = []; listed(); }   // storage is off: start with an empty board
    const link = window.Aero.list.find(t => t.play && '#' + t.id === location.hash);      // a link such as .../slide-writer/#lowspeed opens a playground
    refresh(); if (link) { history.replaceState(null, '', location.pathname + location.search); addPlay(link.id); } offline();
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  })();
})();
