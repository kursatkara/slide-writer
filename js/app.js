/* Slide Writer: write and draw on blank slides.
   Everything on a slide is an item in slide units (1600 x 900), so it looks the same at any window size and in the PDF:
     { t: 'ink',   color, w, hl?, pts: [[x, y, pressure?]] }     pen, or highlighter when hl is set
     { t: 'shape', color, w, fill, sh }                          sh = geometry, see js/ink-shapes.js
     { t: 'text',  color, size, x, y, text }
   The board is never changed in place. Each edit makes a new one, so undo only has to keep the old ones. */
(function () {
  'use strict';
  const W = 1600, H = 900, S = window.InkShapes, $ = id => document.getElementById(id);
  const { abs, hypot, max, min } = Math;
  const FONT = size => `${size}px Helvetica, Arial, "Liberation Sans", sans-serif`;
  const base = $('base'), live = $('live'), slideEl = $('slide');
  const uid = () => Math.random().toString(36).slice(2, 10);
  const newSlide = paper => ({ id: uid(), paper: paper || 'blank', items: [] });
  const newDoc = () => ({ title: 'Untitled board', slides: [newSlide()] });

  let doc = newDoc(), cur = 0, sel = new Set(), undo = [], redo = [], canSave = true;
  const slide = () => doc.slides[cur];

  /* ---------- tools and their settings ---------- */
  const INKS = [['Black', '#1b1b1f'], ['Blue', '#1f55b5'], ['Red', '#c8202c'], ['Green', '#1c7a3a'], ['Purple', '#6a32c9'], ['Orange', '#d2600a']];
  const LIGHTS = [['Yellow', '#ffe45c'], ['Green', '#a8f0a0'], ['Blue', '#a5dcff'], ['Pink', '#ffb8d9'], ['Orange', '#ffcf94'], ['Purple', '#d9c4ff']];
  const TOOLS = {
    select: ['Select and move', 'V'], pen: ['Pen: hold still at the end of a stroke to clean up a shape', 'P'], hl: ['Highlighter', 'H'], eraser: ['Eraser', 'E'],
    line: ['Line', 'L'], arrow: ['Arrow', 'A'], rect: ['Rectangle', 'R'], ellipse: ['Ellipse', 'O'], tri: ['Triangle', 'G'], text: ['Text', 'T'], laser: ['Laser pointer', 'K']
  };
  const SHAPES = ['line', 'arrow', 'rect', 'ellipse', 'tri'];
  const WIDTHS = { ink: [2.5, 4.5, 8], hl: [18, 30, 46], eraser: [20, 44, 90], text: [28, 40, 60] };
  const set = { tool: 'pen', ink: '#1b1b1f', hl: '#ffe45c', w: { ink: 1, hl: 1, eraser: 1, text: 1 }, fill: false, whole: false };
  try {
    const v = JSON.parse(localStorage.getItem('slide-writer-tools') || '{}');
    if (INKS.some(c => c[1] === v.ink)) set.ink = v.ink;
    if (LIGHTS.some(c => c[1] === v.hl)) set.hl = v.hl;
    for (const k in set.w) if (v.w && [0, 1, 2].includes(v.w[k])) set.w[k] = v.w[k];
    set.fill = !!v.fill; set.whole = !!v.whole;
  } catch (e) { /* storage unavailable */ }
  const keep = () => { try { localStorage.setItem('slide-writer-tools', JSON.stringify(set)); } catch (e) { /* storage unavailable */ } };
  const picked = () => slide().items.filter(i => sel.has(i.id));
  // Which group of settings the toolbar shows: that of the tool, or of what is selected.
  function kind() {
    if (set.tool === 'select') { const p = picked(); return !p.length ? null : p.every(i => i.t === 'text') ? 'text' : p.every(i => i.hl) ? 'hl' : 'ink'; }
    return ['hl', 'eraser', 'text'].includes(set.tool) ? set.tool : set.tool === 'laser' ? null : 'ink';
  }
  const width = k => WIDTHS[k][set.w[k]];

  /* ---------- items as drawing operations, shared by the screen and the PDF ---------- */
  const r1 = v => Math.round(v * 10) / 10;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const quad = (s, q, e) => ['C', s[0] + (q[0] - s[0]) * 2 / 3, s[1] + (q[1] - s[1]) * 2 / 3, e[0] + (q[0] - e[0]) * 2 / 3, e[1] + (q[1] - e[1]) * 2 / 3, e[0], e[1]];
  function inkOps(it) {
    const p = it.pts, look = { stroke: it.color, multiply: !!it.hl }, out = [];
    if (p.length === 1) return [{ ...look, w: it.w, d: [['M', ...p[0].slice(0, 2)], ['L', p[0][0] + 0.02, p[0][1]]] }];
    const wide = q => (q.length > 2 ? max(0.5, Math.round(it.w * (0.35 + 1.3 * q[2]) * 4) / 4) : it.w);
    let op = null, at = p[0];
    const piece = (w, seg) => {        // a new path only where the thickness changes
      if (!op || op.w !== w) { op = { ...look, w, d: [['M', at[0], at[1]]] }; out.push(op); }
      op.d.push(seg);
    };
    for (let i = 1; i < p.length - 1; i++) { const m = mid(p[i], p[i + 1]); piece(wide(p[i]), quad(at, p[i], m)); at = m; }
    const e = p[p.length - 1]; piece(wide(e), ['L', e[0], e[1]]);
    return out;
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
    const out = [{ d, w: it.w, stroke: it.color }];
    if (it.fill && !s.a) out.unshift({ d, fill: it.color, alpha: true });
    return out;
  }
  const itemOps = it => (it.t === 'ink' ? inkOps(it) : it.t === 'shape' ? shapeOps(it) : [{ text: it.text.split('\n'), x: it.x, y: it.y, size: it.size, color: it.color }]);
  const PAPER = {
    blank: () => [],
    ruled: () => Array.from({ length: 14 }, (_, i) => ({ d: [['M', 0, 90 + i * 56], ['L', W, 90 + i * 56]], w: 1.2, stroke: '#cfdde8' })),
    grid: () => [...Array.from({ length: 39 }, (_, i) => [['M', (i + 1) * 40, 0], ['L', (i + 1) * 40, H]]), ...Array.from({ length: 22 }, (_, i) => [['M', 0, (i + 1) * 40], ['L', W, (i + 1) * 40]])]
      .map(d => ({ d, w: 1, stroke: '#d5e3dd' }))
  };
  const slideOps = s => [...PAPER[s.paper](), ...s.items.flatMap(itemOps)];

  function paint(c, ops) {
    c.lineCap = c.lineJoin = 'round';
    for (const o of ops) {
      if (o.text) { c.font = FONT(o.size); c.fillStyle = o.color; o.text.forEach((t, i) => c.fillText(t, o.x, o.y + o.size * (0.97 + 1.25 * i))); continue; }
      c.beginPath();
      for (const [k, ...v] of o.d) k === 'M' ? c.moveTo(...v) : k === 'L' ? c.lineTo(...v) : k === 'C' ? c.bezierCurveTo(...v) : c.closePath();
      c.globalCompositeOperation = o.multiply ? 'multiply' : 'source-over';
      if (o.fill) { c.globalAlpha = o.alpha ? 0.15 : 1; c.fillStyle = o.fill; c.fill(); c.globalAlpha = 1; }
      if (o.stroke) { c.lineWidth = o.w; c.strokeStyle = o.stroke; c.stroke(); }
    }
    c.globalCompositeOperation = 'source-over';
  }

  /* ---------- geometry of items ---------- */
  const ruler = document.createElement('canvas').getContext('2d');
  const textWidth = (t, size) => { ruler.font = FONT(size); return ruler.measureText(t).width; };
  const outline = it => (it.t === 'ink' ? it.pts : S.path(it.sh));
  function box(it) {
    if (it.t === 'text') { const l = it.text.split('\n'); return [it.x, it.y, it.x + max(...l.map(t => textWidth(t, it.size))), it.y + l.length * it.size * 1.25]; }
    const b = [Infinity, Infinity, -Infinity, -Infinity], h = it.w / 2;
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
    if (it.t === 'text') return true;
    const p = outline(it);
    if (it.fill && it.sh && !it.sh.a && inside(x, y, p)) return true;
    return p.length === 1 ? hypot(x - p[0][0], y - p[0][1]) <= r + it.w / 2 : p.some((q, i) => i && segDist(x, y, p[i - 1], q) <= r + it.w / 2);
  }
  const hit = (x, y, r) => slide().items.slice().reverse().find(i => touches(i, x, y, r));
  const moved = (it, dx, dy) => (it.t === 'ink' ? { ...it, pts: it.pts.map(p => [r1(p[0] + dx), r1(p[1] + dy), ...p.slice(2)]) } : it.t === 'shape' ? { ...it, sh: S.shift(it.sh, dx, dy) } : { ...it, x: it.x + dx, y: it.y + dy });
  function scaled(it, f, o) {
    const x = v => o[0] + (v - o[0]) * f, y = v => o[1] + (v - o[1]) * f;
    return it.t === 'ink' ? { ...it, w: it.w * f, pts: it.pts.map(p => [x(p[0]), y(p[1]), ...p.slice(2)]) } : it.t === 'shape' ? { ...it, sh: S.scale(it.sh, f, o) } : { ...it, x: x(it.x), y: y(it.y), size: it.size * f };
  }

  /* ---------- changing the board ---------- */
  function show(next, to = cur) { doc = next; cur = max(0, min(to, doc.slides.length - 1)); refresh(); save(); }
  function remember(was, at) { undo.push({ doc: was, cur: at }); if (undo.length > 300) undo.shift(); redo = []; }
  function commit(next, to = cur) { remember(doc, cur); show(next, to); }
  const withItems = items => ({ ...doc, slides: doc.slides.map((s, i) => (i === cur ? { ...s, items } : s)) });
  const editItems = items => commit(withItems(items));
  const addItem = it => editItems([...slide().items, { id: uid(), ...it }]);
  const changePicked = fn => withItems(slide().items.map(i => (sel.has(i.id) ? fn(i) : i)));
  function travel(from, to) {
    endText(); if (g) stop(true);
    const s = from.pop(); if (!s) return;
    to.push({ doc, cur }); sel = new Set(); show(s.doc, s.cur);
  }
  function go(i) { endText(); if (g) stop(true); if (i < 0 || i >= doc.slides.length) return; cur = i; sel = new Set(); refresh(); }
  function addSlide() { endText(); sel = new Set(); const s = doc.slides.slice(); s.splice(cur + 1, 0, newSlide(slide().paper)); commit({ ...doc, slides: s }, cur + 1); }
  function copySlide() { endText(); const s = doc.slides.slice(); s.splice(cur + 1, 0, { ...slide(), id: uid() }); sel = new Set(); commit({ ...doc, slides: s }, cur + 1); }
  function moveSlide(d) { endText(); const s = doc.slides.slice(), j = cur + d; if (j < 0 || j >= s.length) return; [s[cur], s[j]] = [s[j], s[cur]]; commit({ ...doc, slides: s }, j); }
  function deleteSlide() {
    endText(); sel = new Set(); const s = doc.slides.filter((_, i) => i !== cur);
    commit({ ...doc, slides: s.length ? s : [newSlide(slide().paper)] }); toast('Slide deleted');
  }
  function trash() {
    endText();
    if (sel.size) { const left = slide().items.filter(i => !sel.has(i.id)); sel = new Set(); editItems(left); }
    else if (slide().items.length) { editItems([]); toast('Slide cleared'); }
  }
  let toastT = 0;
  function toast(msg, plain) { const t = $('toast'); t.firstChild.textContent = msg; t.lastChild.hidden = !!plain; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 6000); }

  /* ---------- the screen ---------- */
  let px = 1;                          // CSS pixels per slide unit
  function fit() {
    const r = $('stage').getBoundingClientRect(), gap = document.body.classList.contains('full') ? 0 : r.width < 700 ? 8 : 22;
    px = max(0.05, min((r.width - 2 * gap) / W, (r.height - 2 * gap) / H));
    const q = window.devicePixelRatio || 1;
    slideEl.style.width = W * px + 'px'; slideEl.style.height = H * px + 'px';
    for (const c of [base, live]) { c.width = Math.round(W * px * q); c.height = Math.round(H * px * q); }
    drawBase(); drawLive(); if (ed) placeText();
  }
  function start(cv, fill) {
    const c = cv.getContext('2d'); c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    if (fill) { c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); } else c.clearRect(0, 0, W, H);
    return c;
  }
  function drawBase() { const c = start(base, true), s = slide(); paint(c, slideOps(ed && ed.item ? { ...s, items: s.items.filter(i => i !== ed.item) } : s)); }
  const one = () => { const p = picked(); return p.length === 1 && p[0].t === 'shape' ? p[0] : null; };
  const HANDLE = 9;                    // px
  function handles() {                 // of the selection, in slide units
    if (!sel.size) return [];
    const s = one();
    if (s) return S.handles(s.sh, 30 / px, [0, 0, W, H]).filter(h => h.id !== 'move');
    const b = boxOf(picked()), m = 8 / px;
    return [{ id: 'nw', x: b[0] - m, y: b[1] - m }, { id: 'ne', x: b[2] + m, y: b[1] - m }, { id: 'se', x: b[2] + m, y: b[3] + m }, { id: 'sw', x: b[0] - m, y: b[3] + m }];
  }
  let laser = [], laserOn = false, hover = null;
  function drawLive() {
    const c = start(live);
    live.classList.toggle('mul', !!(g && g.item && g.item.hl));
    if (g && g.item) paint(c, itemOps(g.item));
    if (set.tool === 'select' && sel.size && !ed) {
      const hs = handles(), u = 1 / px, s = one();
      c.strokeStyle = '#175e54'; c.fillStyle = '#fff'; c.lineWidth = 1.2 * u;
      if (!s || !s.sh.a) { c.setLineDash([5 * u, 4 * u]); c.beginPath(); hs.slice(0, 4).forEach(h => c.lineTo(h.x, h.y)); c.closePath(); c.stroke(); c.setLineDash([]); }
      c.lineWidth = 2 * u;
      hs.forEach(h => { c.beginPath(); c.arc(h.x, h.y, 5.5 * u, 0, 7); c.fill(); c.stroke(); if (h.id === 'turn') { c.beginPath(); c.arc(h.x, h.y, 9.5 * u, -0.6, 3.8); c.stroke(); } });
    }
    if (g && g.frame) { c.strokeStyle = '#175e54'; c.fillStyle = '#175e5418'; c.lineWidth = 1 / px; const [x, y, X, Y] = g.frame; c.fillRect(x, y, X - x, Y - y); c.strokeRect(x, y, X - x, Y - y); }
    if (hover && (set.tool === 'eraser' || (g && g.erasing))) { c.strokeStyle = '#555'; c.lineWidth = 1.3 / px; c.beginPath(); c.arc(hover[0], hover[1], width('eraser') / 2, 0, 7); c.stroke(); }
    if (laser.length) {
      const t = performance.now(); c.lineCap = 'round';
      laser.forEach((p, i) => { const a = max(0, 1 - (t - p[2]) / 700); if (i && !p[3]) { c.strokeStyle = `rgba(230,20,30,${a})`; c.lineWidth = 2 + 6 * a; c.beginPath(); c.moveTo(laser[i - 1][0], laser[i - 1][1]); c.lineTo(p[0], p[1]); c.stroke(); } });
    }
    if (hover && set.tool === 'laser') { c.fillStyle = '#e6141e'; c.beginPath(); c.arc(hover[0], hover[1], 7, 0, 7); c.fill(); }
  }
  let frameAsked = false;
  function liveSoon() {
    if (frameAsked) return; frameAsked = true;
    requestAnimationFrame(() => { frameAsked = false; const t = performance.now(); laser = laser.filter(p => t - p[2] < 700); drawLive(); if (laser.length) liveSoon(); });
  }

  const ICON = {
    select: '<path d="M6 3l12 9-5.4 1L10 19z"/>', pen: '<path d="M4 20l1-4L16.5 4.500a2 2 0 0 1 3 3L8 19z M14.500 6.500l3 3"/>', hl: '<path d="M9 14l-3 3 1.500 1.500H11l1-1.500z M9 14L17 5l3 3-8 9 M4 21h16"/>',
    eraser: '<path d="M8 20l-4.500-4.500a1.500 1.500 0 0 1 0-2L13 4l7 7-9 9z M8.500 8.500l7 7 M11 20h9"/>', line: '<path d="M5 19L19 5"/>', arrow: '<path d="M5 19L19 5 M10 5h9v9"/>', rect: '<rect x="4" y="6" width="16" height="12"/>',
    ellipse: '<ellipse cx="12" cy="12" rx="9" ry="7"/>', tri: '<path d="M12 5l8.500 14h-17z"/>', text: '<path d="M5 7V5h14v2 M12 5v14 M9 19h6"/>', laser: '<circle cx="12" cy="12" r="3" fill="currentColor"/><path d="M12 3v3 M12 18v3 M3 12h3 M18 12h3"/>',
    panel: '<rect x="3" y="5" width="18" height="14" rx="1.500"/><path d="M9 5v14"/>', full: '<path d="M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5"/>', prev: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>', add: '<path d="M12 5v14 M5 12h14"/>',
    undo: '<path d="M8 5L4 9l4 4 M4 9h10a5.500 5.500 0 0 1 0 11h-4"/>', redo: '<path d="M16 5l4 4-4 4 M20 9H10a5.500 5.500 0 0 0 0 11h4"/>', trash: '<path d="M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13 M10 11v5 M14 11v5"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="1.500"/><path d="M16 8V4H4v12h4"/>', up: '<path d="M6 14l6-6 6 6"/>', down: '<path d="M6 10l6 6 6-6"/>'
  };
  const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
  function make(tag, cls, label, fn) { const b = document.createElement(tag); b.className = cls; if (label) { b.setAttribute('aria-label', label); b.title = label; } if (fn) b.onclick = fn; return b; }
  document.querySelectorAll('[data-i]').forEach(b => { b.innerHTML = icon(b.dataset.i); });
  for (const k in TOOLS) { const b = make('button', 'ib', `${TOOLS[k][0]} (${TOOLS[k][1]})`, () => pickTool(k)); b.innerHTML = icon(k); b.dataset.tool = k; $('tools').append(b); }

  function pickTool(k) { endText(); if (g) stop(true); set.tool = k; if (k !== 'select') sel = new Set(); hover = null; keep(); refreshBar(); drawLive(); }
  function pickColor(k, c) {
    set[k === 'hl' ? 'hl' : 'ink'] = c; keep();
    if (ed) { ed.color = c; placeText(); } else if (sel.size) commit(changePicked(i => (!!i.hl === (k === 'hl') ? { ...i, color: c } : i)));
    refreshBar();
  }
  function pickWidth(k, n) {
    set.w[k] = n; keep(); const w = WIDTHS[k][n];
    if (ed) { ed.size = w; placeText(); } else if (sel.size) commit(changePicked(i => (i.t === 'text' ? (k === 'text' ? { ...i, size: w } : i) : !!i.hl === (k === 'hl') ? { ...i, w } : i)));
    refreshBar();
  }
  function refreshBar() {
    const k = kind(), p = picked();
    document.querySelectorAll('#tools button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === set.tool));
    live.style.cursor = { select: 'default', text: 'text', eraser: 'none', laser: 'none' }[set.tool] || 'crosshair';
    $('colors').replaceChildren(...(!k || k === 'eraser' ? [] : k === 'hl' ? LIGHTS : INKS).map(([name, c]) => {
      const b = make('button', 'sw', name, () => pickColor(k, c)), i = document.createElement('i'); i.style.background = c; b.append(i);
      b.setAttribute('aria-pressed', p.length ? p.every(q => q.color === c) : c === (k === 'hl' ? set.hl : set.ink)); return b;
    }));
    $('widths').replaceChildren(...(k ? [0, 1, 2] : []).map(n => {
      const b = make('button', 'sw', ['Small', 'Medium', 'Large'][n], () => pickWidth(k, n)), i = document.createElement('i'), d = [5, 9, 15][n]; i.style.width = i.style.height = d + 'px'; b.append(i);
      const w = WIDTHS[k][n]; b.setAttribute('aria-pressed', p.length ? p.every(q => (q.t === 'text' ? q.size : q.w) === w) : set.w[k] === n); return b;
    }));
    const closed = p.filter(i => i.sh && !i.sh.a);
    $('bFill').hidden = !(['rect', 'ellipse', 'tri'].includes(set.tool) || closed.length);
    $('bFill').setAttribute('aria-pressed', closed.length ? closed.every(i => i.fill) : set.fill);
    $('bFinger').hidden = !penSeen; $('bFinger').setAttribute('aria-pressed', fingers);
    $('bWhole').hidden = set.tool !== 'eraser'; $('bWhole').setAttribute('aria-pressed', set.whole);
    $('bUndo').disabled = !undo.length; $('bRedo').disabled = !redo.length; $('bTrash').disabled = !slide().items.length;
    $('bTrash').title = sel.size ? 'Delete selection (Delete)' : 'Clear slide';
    $('count').textContent = `${cur + 1} / ${doc.slides.length}`;
    $('bPrev').disabled = !cur; $('bNext').disabled = cur === doc.slides.length - 1;
    $('paper').value = slide().paper;
    if (document.activeElement !== $('title')) $('title').value = doc.title;
    document.title = `${doc.title} · Slide Writer`;
  }

  // Small pictures of the slides. A slide object that has not changed keeps its picture.
  const thumbs = new Map();
  let shown = '';
  function refreshThumbs() {
    const ids = new Set(doc.slides.map(s => s.id));
    for (const id of thumbs.keys()) if (!ids.has(id)) thumbs.delete(id);
    doc.slides.forEach(s => {
      let t = thumbs.get(s.id);
      if (!t) {
        t = { li: document.createElement('li'), n: make('span', 'th-n'), b: make('button', 'th', '', () => go(doc.slides.findIndex(x => x.id === s.id))), cv: document.createElement('canvas') };
        t.cv.width = 320; t.cv.height = 180; t.b.append(t.cv); t.li.append(t.n, t.b); thumbs.set(s.id, t);
      }
      if (t.s !== s) { t.s = s; paint(start(t.cv, true), slideOps(s)); }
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
    drawBase(); drawLive(); refreshBar(); if (!g) refreshThumbs();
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

  live.addEventListener('pointerdown', e => {
    if (e.pointerType === 'pen') { sawPen(); if (g && g.touch) stop(true); }
    if (g || (e.pointerType === 'mouse' && e.button) || (e.pointerType === 'touch' && !fingers)) return;
    e.preventDefault(); live.focus({ preventScroll: true });
    if (ed) { endText(); if (set.tool === 'text') return; }
    live.setPointerCapture(e.pointerId);
    const p = at(e), tool = e.pointerType === 'pen' && e.buttons & 32 ? 'eraser' : set.tool;
    g = { id: e.pointerId, touch: e.pointerType === 'touch', p0: p, was: doc, at: cur };
    hover = p;
    ({ pen: startInk, hl: startInk, eraser: startErase, select: startSelect, laser: startLaser, text: startText }[tool] || startShape)(p, e, tool);
    drawLive();
  });
  live.addEventListener('pointermove', e => {
    if (e.pointerType !== 'touch' || g) hover = at(e);
    if (g && g.id === e.pointerId) {
      const list = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      (g.fine && list.length ? list : [e]).forEach(c => g.move && g.move(at(c), c));
    } else if (!g && set.tool === 'select') hint(hover);
    if (g || set.tool === 'eraser' || set.tool === 'laser') liveSoon();
  });
  live.addEventListener('pointerup', e => { if (g && g.id === e.pointerId) { if (g.up) g.up(at(e), e); stop(); } });
  live.addEventListener('pointercancel', e => { if (g && g.id === e.pointerId) stop(true); });
  live.addEventListener('pointerleave', () => { if (!g) { hover = null; liveSoon(); } });
  live.addEventListener('contextmenu', e => e.preventDefault());
  // Without this, Scribble on the iPad holds back or drops short Apple Pencil strokes.
  live.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  live.addEventListener('dblclick', e => { const p = at(e), it = hit(...p, 6 / px); if (set.tool === 'select' && it && it.t === 'text') openText(it); });

  function stop(cancel) {
    const x = g; g = null; clearTimeout(x.timer);
    if (cancel) doc = x.was;
    else if (doc !== x.was && !x.done) { remember(x.was, x.at); }
    if (x.touch) hover = null;
    refresh(); if (doc !== x.was) save();
  }
  const finish = it => { g.done = true; g.item = null; addItem(it); };

  function startInk(p, e, tool) {
    const hl = tool === 'hl', pts = [[r1(p[0]), r1(p[1]), ...pressure(e)]];
    let last = pts[0], rest = p;
    g.fine = true;
    g.item = { t: 'ink', color: hl ? set.hl : set.ink, w: width(hl ? 'hl' : 'ink'), pts }; if (hl) g.item.hl = true;
    const wait = () => { clearTimeout(g.timer); g.timer = setTimeout(tidy, 480); };
    // The pen rests at the end of a stroke: replace the stroke with the shape it was meant to be.
    const tidy = () => {
      if (!g || pts.length < 3) return;
      const sh = S.recognize(pts, { lineOnly: hl }); if (!sh) return;
      const from = rest, sh0 = sh;
      if (hl) { g.item = { ...g.item, pts: [sh.a, sh.b].map(q => q.map(r1)) }; g.move = q => { g.item = { ...g.item, pts: [g.item.pts[0], q.map(r1)] }; }; }
      else {
        g.item = { t: 'shape', color: set.ink, w: g.item.w, sh, fill: false };
        g.move = q => { if (hypot(q[0] - from[0], q[1] - from[1]) > 6 / px) g.item = { ...g.item, sh: sh0.a ? S.shift(sh0, q[0] - from[0], q[1] - from[1]) : S.pull(sh0, from, q, 20) }; };
      }
      drawLive();
    };
    g.move = (q, ev) => {
      if (hypot(q[0] - rest[0], q[1] - rest[1]) > 4 / px) { rest = q; wait(); }
      if (hypot(q[0] - last[0], q[1] - last[1]) < 1.6) return;
      const k = 0.65, n = [r1(last[0] + (q[0] - last[0]) * k), r1(last[1] + (q[1] - last[1]) * k)], pr = pressure(ev);
      if (last.length > 2) n.push(pr.length ? Math.round((last[2] * 0.6 + pr[0] * 0.4) * 100) / 100 : last[2]);
      pts.push(n); last = n;
    };
    g.up = q => {
      if (g.item.pts === pts && pts.length > 1) pts.push([r1(q[0]), r1(q[1]), ...last.slice(2)]);
      finish(g.item);
    };
  }

  function startShape(p, e, tool) {
    const w = width('ink');
    g.move = (q, ev) => {
      let dx = q[0] - p[0], dy = q[1] - p[1], sh; const len = hypot(dx, dy);
      if (len < 4 / px) { g.item = null; return; }
      if (tool === 'line' || tool === 'arrow') {
        let b = S.level(p, q, 2.5);
        if (ev.shiftKey) { const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * Math.PI / 4; b = [p[0] + len * Math.cos(a), p[1] + len * Math.sin(a)]; }
        sh = { k: tool, a: p, b }; if (tool === 'arrow') sh.h = min(0.4 * len, 16 + 3 * w);
      } else {
        if (ev.shiftKey) { const m = max(abs(dx), abs(dy)); dx = m * (dx < 0 ? -1 : 1); dy = m * (dy < 0 ? -1 : 1); }
        const c = [p[0] + dx / 2, p[1] + dy / 2], r = [max(1, abs(dx) / 2), max(1, abs(dy) / 2)];
        sh = tool === 'tri' ? { k: 'poly', p: [[c[0], c[1] - r[1]], [c[0] + r[0], c[1] + r[1]], [c[0] - r[0], c[1] + r[1]]] } : { k: tool, c, r, t: 0 };
      }
      g.item = { t: 'shape', color: set.ink, w, sh, fill: set.fill && !sh.a };
    };
    g.up = () => { if (g.item) finish(g.item); };
  }

  function startErase(p) {
    let last = p; g.erasing = true; g.fine = true;
    const r = width('eraser') / 2;
    const rub = q => {
      const n = max(1, Math.ceil(hypot(q[0] - last[0], q[1] - last[1]) / (r / 2))), path = Array.from({ length: n }, (_, i) => [last[0] + (q[0] - last[0]) * (i + 1) / n, last[1] + (q[1] - last[1]) * (i + 1) / n]);
      last = q; let changed = false;
      const items = slide().items.flatMap(it => {
        if (!path.some(c => touches(it, c[0], c[1], r))) return [it];
        if (set.whole || it.t !== 'ink') { changed = true; return []; }
        const pts = [it.pts[0]];       // extra points, so that a cut falls where the eraser is
        it.pts.forEach((b, i) => { if (!i) return; const a = it.pts[i - 1], m = max(1, Math.ceil(hypot(b[0] - a[0], b[1] - a[1]) / 3)); for (let j = 1; j <= m; j++) pts.push(j === m ? b : [r1(a[0] + (b[0] - a[0]) * j / m), r1(a[1] + (b[1] - a[1]) * j / m), ...b.slice(2)]); });
        const parts = [[]];
        for (const a of pts) path.some(c => hypot(c[0] - a[0], c[1] - a[1]) < r + it.w / 2) ? parts[parts.length - 1].length && parts.push([]) : parts[parts.length - 1].push(a);
        const left = parts.filter(a => a.length > 1);
        if (left.length === 1 && left[0].length === pts.length) return [it];
        changed = true; return left.map(a => ({ ...it, id: uid(), pts: a }));
      });
      if (changed) { doc = withItems(items); drawBase(); }
    };
    g.move = rub; rub(p);
  }

  const near = p => handles().find(h => hypot(h.x - p[0], h.y - p[1]) < (g && g.touch ? 20 : HANDLE) / px);
  function hint(p) { live.style.cursor = near(p) ? 'pointer' : hit(...p, 6 / px) ? 'move' : 'default'; }
  function startSelect(p, e) {
    const h = near(p), s = one();
    const from = () => g.was.slides[cur].items;
    const live2 = fn => { doc = withItems(from().map(i => (sel.has(i.id) ? fn(i) : i))); drawBase(); };
    if (h && s) {
      g.move = q => live2(i => ({ ...i, sh: h.id === 'turn' ? S.turn(i.sh, S.angle(S.center(i.sh), p, q)) : S.drag(i.sh, h.id, q, 6) }));
      return;
    }
    if (h) {
      const all = handles(), o = all[(all.indexOf(h) + 2) % 4], d0 = hypot(h.x - o.x, h.y - o.y);
      g.move = q => { const f = max(0.1, ((q[0] - o.x) * (h.x - o.x) + (q[1] - o.y) * (h.y - o.y)) / (d0 * d0)); live2(i => scaled(i, f, [o.x, o.y])); };
      return;
    }
    const it = hit(...p, (g.touch ? 14 : 6) / px);
    if (it) {
      if (e.shiftKey) { sel.has(it.id) ? sel.delete(it.id) : sel.add(it.id); refreshBar(); return; }
      if (!sel.has(it.id)) { sel = new Set([it.id]); refreshBar(); }
      let far = false;
      g.move = q => { const dx = q[0] - p[0], dy = q[1] - p[1]; if (!far && hypot(dx, dy) < 3 / px) return; far = true; live2(i => moved(i, dx, dy)); };
      return;
    }
    const kept = e.shiftKey ? [...sel] : []; sel = new Set(kept); refreshBar();
    g.move = q => {
      g.frame = [min(p[0], q[0]), min(p[1], q[1]), max(p[0], q[0]), max(p[1], q[1])];
      sel = new Set([...kept, ...slide().items.filter(i => { const b = box(i); return b[0] >= g.frame[0] && b[1] >= g.frame[1] && b[2] <= g.frame[2] && b[3] <= g.frame[3]; }).map(i => i.id)]);
    };
  }
  function startLaser(p) { const put = (q, first) => { laser.push([q[0], q[1], performance.now(), first]); }; put(p, true); g.move = q => put(q); }

  /* ---------- text ---------- */
  let ed = null;                       // { el, item?, x, y, size, color }
  // The box opens in the click that follows the tap: iPads show the keyboard only for a focus set there.
  let textAt = null;
  function startText() { g.up = q => { textAt = q; }; }
  live.addEventListener('click', () => {
    const q = textAt; textAt = null; if (!q || set.tool !== 'text') return;
    const it = hit(...q, 4 / px); it && it.t === 'text' ? openText(it) : openText(null, q);
  });
  function openText(it, p) {
    endText(); sel = new Set();
    const size = it ? it.size : width('text'), el = document.createElement('textarea');
    ed = { el, item: it, size, color: it ? it.color : set.ink, x: it ? it.x : max(10, p[0]), y: it ? it.y : max(0, p[1] - size * 0.6) };
    el.setAttribute('aria-label', 'Text'); el.value = it ? it.text : ''; el.spellcheck = false; el.wrap = 'off';
    el.oninput = placeText;
    el.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') { endText(); live.focus(); } };
    slideEl.append(el); placeText(); drawBase(); drawLive(); el.focus();
  }
  function placeText() {
    const { el, x, y, size, color } = ed, lines = el.value.split('\n');
    Object.assign(el.style, { left: x * px + 'px', top: y * px + 'px', font: FONT(size * px), lineHeight: '1.25', color, width: (max(size, ...lines.map(t => textWidth(t, size))) + size * 0.6) * px + 'px', height: lines.length * size * 1.25 * px + 1 + 'px' });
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

  /* ---------- saving in this browser, files, PDF ---------- */
  const db = new Promise((ok, no) => { const r = indexedDB.open('slide-writer', 1); r.onupgradeneeded = () => r.result.createObjectStore('boards'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  db.catch(() => {});
  const status = t => { if ($('saved').textContent !== t) $('saved').textContent = t; };
  let saveT = 0;
  function save() { if (!canSave) return; status('Saving…'); clearTimeout(saveT); saveT = setTimeout(saveNow, 400); }
  async function saveNow() {
    clearTimeout(saveT); saveT = 0; const d = doc;
    try {
      const t = (await db).transaction('boards', 'readwrite'); t.objectStore('boards').put({ doc: d, cur }, 'current');
      await new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); });
      if (d === doc) status('Saved in this browser');
    } catch (e) { status('Not saved. Use Save copy.'); }
  }
  const flush = () => { if (ed) endText(); if (saveT) saveNow(); };
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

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
    const item = i => {
      const o = { id: uid(), t: i.t, color: color(i.color) };
      if (i.t === 'ink') { Object.assign(o, { w: pos(i.w), pts: i.pts.map(q => (q.length > 2 ? [...pt(q), num(q[2])] : pt(q))) }); if (i.hl) o.hl = true; if (!o.pts.length) throw new Error('empty stroke'); }
      else if (i.t === 'shape') Object.assign(o, { w: pos(i.w), sh: shape(i.sh), fill: !!i.fill });
      else if (i.t === 'text') Object.assign(o, { x: num(i.x), y: num(i.y), size: pos(i.size), text: String(i.text) });
      else throw new Error('unknown item');
      return o;
    };
    return { title: String(v.title || 'Untitled board').slice(0, 120), slides: v.slides.map(s => ({ id: uid(), paper: PAPER[s.paper] ? s.paper : 'blank', items: (s.items || []).map(item) })) };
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
  function saveCopy() { endText(); return deliver(new Blob([JSON.stringify({ app: 'slide-writer', version: 1, ...doc })], { type: 'application/json' }), fileName('.slides.json')); }
  function mayReplace() {
    endText();
    if (doc.slides.every(s => !s.items.length)) return Promise.resolve(true);
    const d = $('dReplace'); d.returnValue = 'cancel'; d.showModal();
    return new Promise(ok => d.addEventListener('close', async () => { if (d.returnValue === 'save') await saveCopy(); ok(d.returnValue === 'go' || d.returnValue === 'save'); }, { once: true }));
  }
  async function openFile(f) {
    let next; try { next = clean(JSON.parse(await f.text())); } catch (e) { toast('That file is not a Slide Writer board.', true); return; }
    if (await mayReplace()) { sel = new Set(); commit(next, 0); }
  }
  async function exportPdf() {
    const which = document.querySelector('[name=which]:checked').value, err = $('pdfErr'); err.hidden = true;
    let list = which === 'one' ? [slide()] : doc.slides;
    if (which === 'all' && $('skip').checked) list = list.filter(s => s.items.length);
    if (!list.length) { err.textContent = 'Every slide is empty. Write something first, or include empty slides.'; err.hidden = false; return; }
    $('goPdf').disabled = true;
    try { const pdf = await window.SlidePdf.make({ title: doc.title, font: FONT, pages: list.map(slideOps) }); $('dPdf').close(); await deliver(pdf, fileName('.pdf')); }
    catch (e) { console.error(e); err.textContent = 'The PDF could not be made. Your slides are unchanged.'; err.hidden = false; }
    $('goPdf').disabled = false;
  }

  /* ---------- buttons and keys ---------- */
  $('bPanel').onclick = () => { const off = document.body.classList.toggle('nopanel'); $('bPanel').setAttribute('aria-expanded', !off); };
  $('title').oninput = () => { doc = { ...doc, title: $('title').value.trim() || 'Untitled board' }; document.title = `${doc.title} · Slide Writer`; save(); };
  $('title').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') live.focus(); };
  $('paper').onchange = () => { const v = $('paper').value; endText(); commit({ ...doc, slides: doc.slides.map((s, i) => (i === cur ? { ...s, paper: v } : s)) }); live.focus(); };
  $('bNew').onclick = async () => { if (await mayReplace()) { sel = new Set(); commit(newDoc(), 0); } };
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
  $('toast').lastChild.onclick = () => { $('toast').hidden = true; travel(undo, redo); };
  $('bFill').onclick = () => {
    const v = $('bFill').getAttribute('aria-pressed') !== 'true'; set.fill = v; keep();
    if (sel.size) commit(changePicked(i => (i.sh && !i.sh.a ? { ...i, fill: v } : i))); refreshBar();
  };
  $('bFinger').onclick = () => { fingers = !fingers; refreshBar(); };
  $('bWhole').onclick = () => { set.whole = !set.whole; keep(); refreshBar(); };
  // Clicking a color or a size while typing must not take the focus out of the text.
  $('opts').addEventListener('pointerdown', e => { if (ed) e.preventDefault(); });
  $('opts').addEventListener('mousedown', e => { if (ed) e.preventDefault(); });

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

  let clip = [];
  document.addEventListener('keydown', e => {
    if (document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey, done = () => e.preventDefault();
    if (mod) {
      if (k === 'z') { done(); e.shiftKey ? travel(redo, undo) : travel(undo, redo); }
      else if (k === 'y') { done(); travel(redo, undo); }
      else if (k === 's') { done(); saveCopy(); }
      else if (k === 'a') { done(); pickTool('select'); sel = new Set(slide().items.map(i => i.id)); refresh(); }
      else if ((k === 'c' || k === 'x') && sel.size) { done(); clip = picked(); if (k === 'x') trash(); }
      else if ((k === 'v' && clip.length) || (k === 'd' && sel.size)) {
        done(); const add = (k === 'd' ? picked() : clip).map(i => ({ ...moved(i, 24, 24), id: uid() }));
        if (k === 'v') clip = add; if (set.tool !== 'select') pickTool('select'); sel = new Set(add.map(i => i.id)); editItems([...slide().items, ...add]);
      }
      return;
    }
    if (e.altKey || g) { if (g && k === 'escape') stop(true); return; }
    const step = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
    if (step && sel.size) { done(); const n = e.shiftKey ? 20 : 4; commit(changePicked(i => moved(i, step[0] * n, step[1] * n))); }
    else if (k === 'pagedown' || k === 'arrowright' || k === 'arrowdown') { done(); go(cur + 1); }
    else if (k === 'pageup' || k === 'arrowleft' || k === 'arrowup') { done(); go(cur - 1); }
    else if ((k === 'delete' || k === 'backspace') && sel.size) { done(); trash(); }
    else if (k === 'escape') { if (sel.size) { sel = new Set(); refresh(); } else if (document.body.classList.contains('full')) full(false); }
    else if (k === 'n') addSlide();
    else if (k === 'f') full(!document.body.classList.contains('full'));
    else { const t = Object.keys(TOOLS).find(t => TOOLS[t][1].toLowerCase() === k); if (t) { done(); pickTool(t); } }
  });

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
      const r = (await db).transaction('boards').objectStore('boards').get('current');
      const v = await new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
      if (v && !undo.length) { doc = clean(v.doc); cur = max(0, min(v.cur | 0, doc.slides.length - 1)); }
    } catch (e) { /* nothing saved yet, or storage is off: start with an empty board */ }
    refresh();
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  })();
})();
