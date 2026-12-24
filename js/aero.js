/* Figures for aerodynamics classes, computed from the governing relations. No page, no drawing: each figure is a list of
   marks in slide units (y down), which app.js turns into ordinary lines, arrows and text.
     { pts, c, w, dash, fill }    a line through points      { arrow: [from, to], c, w }      { x, y, text, size, c }
   Airfoils: NACA 4-digit series with a closed trailing edge; pressures from a linear-vortex panel method (Kuethe and Chow),
   inviscid and incompressible. Supersonic figures: exact oblique-shock and Prandtl-Meyer relations for a calorically perfect
   gas with gamma = 1.4. A figure that has no solution throws an Error with a message for the reader. */
(function (root) {
  'use strict';
  const { sin, cos, tan, asin, atan, atan2, sqrt, abs, PI, log, hypot, min, max } = Math;
  const G = 1.4, rad = d => d * PI / 180, deg = r => r * 180 / PI;
  const K = '#1b1b1f', BLUE = '#1f55b5', RED = '#c8202c', GREEN = '#1c7a3a', ORANGE = '#d2600a', GRAY = '#7a7f87';
  const no = m => { throw new Error(m); };
  const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const fx = (v, d) => (abs(v) < 0.5 * 10 ** -d ? 0 : v).toFixed(d).replace('-', '−');
  function solve(f, a, b) {            // the root between a and b, by bisection
    let fa = f(a); for (let i = 0; i < 80; i++) { const m = (a + b) / 2, v = f(m); if ((v > 0) === (fa > 0)) { a = m; fa = v; } else b = m; }
    return (a + b) / 2;
  }

  /* ---------- gas dynamics ---------- */
  const T0 = M => 1 + (G - 1) / 2 * M * M, p0 = M => T0(M) ** (G / (G - 1));                       // total to static
  const areaRatio = M => ((2 / (G + 1)) * T0(M)) ** ((G + 1) / (2 * (G - 1))) / M;                // A/A*
  const machOf = (A, sup) => (sup ? solve(M => areaRatio(M) - A, 1, 60) : solve(M => areaRatio(M) - A, 1e-4, 1));
  const pShock = Mn => 1 + 2 * G / (G + 1) * (Mn * Mn - 1);
  const mShock = Mn => sqrt((1 + (G - 1) / 2 * Mn * Mn) / (G * Mn * Mn - (G - 1) / 2));
  const p0Shock = Mn => { const M2 = mShock(Mn); return pShock(Mn) * p0(M2) / p0(Mn); };
  const turn = (M, b) => atan(2 / tan(b) * (M * M * sin(b) ** 2 - 1) / (M * M * (G + cos(2 * b)) + 2));   // theta-beta-M
  const mu = M => asin(1 / M);
  function betaMax(M) { const m2 = M * M; return asin(sqrt(((G + 1) / 4 * m2 - 1 + sqrt((G + 1) * (1 + (G - 1) / 2 * m2 + (G + 1) / 16 * m2 * m2))) / (G * m2))); }
  function shock(M, th) {              // the weak oblique shock: { b, M, p }, p = p2/p1; null when it is detached
    if (th < 1e-9) return { b: mu(M), M, p: 1 };
    const bm = betaMax(M); if (th > turn(M, bm)) return null;
    const b = solve(x => turn(M, x) - th, mu(M), bm), Mn = M * sin(b);
    return { b, M: mShock(Mn) / sin(b - th), p: pShock(Mn) };
  }
  const nu = M => { const k = sqrt((G + 1) / (G - 1)), r = sqrt(M * M - 1); return k * atan(r / k) - atan(r); };
  function fan(M, th) {                // Prandtl-Meyer expansion through th
    const v = nu(M) + th; if (v >= (sqrt((G + 1) / (G - 1)) - 1) * PI / 2 - 0.02) return null;
    const M2 = solve(x => nu(x) - v, 1, 400); return { M: M2, p: p0(M) / p0(M2) };
  }
  const wave = (M, th) => (th >= 0 ? shock(M, th) : fan(M, -th));     // th > 0 turns the flow into itself
  const needShock = (M, th) => shock(M, th) || no(`The shock is detached: at M = ${fx(M, 2)} the largest turn is ${fx(deg(turn(M, betaMax(M))), 1)}°.`);
  const needFan = (M, th) => fan(M, th) || no('The flow cannot expand through such a large angle.');

  /* Shock-expansion theory for a diamond (half angle e; e = 0 is a flat plate) at angle of attack a. */
  function diamond(M, a, e) {
    const one = (th, name) => { const w = wave(M, th) || (th > 0 ? no(`The shock on the ${name} side is detached. Raise the Mach number or lower the angles.`) : no('The expansion is too strong.')); return w; };
    const f1 = one(e - a, 'upper'), f3 = one(e + a, 'lower');
    if (min(f1.M, f3.M) <= 1.0001) no('The flow behind the shock is subsonic, so shock-expansion theory does not apply.');
    const e2 = needFan(f1.M, 2 * e), e4 = needFan(f3.M, 2 * e);
    const f2 = { M: e2.M, p: f1.p * e2.p }, f4 = { M: e4.M, p: f3.p * e4.p };
    // Behind the trailing edge both sides have one direction, d (up is positive), and one pressure.
    const up = -a - e, lo = -a + e;    // directions of the rear faces
    const pu = d => { const w = wave(f2.M, d - up); return w ? f2.p * w.p : Infinity; }, pl = d => { const w = wave(f4.M, lo - d); return w ? f4.p * w.p : Infinity; };
    const d = solve(x => { const u = pu(x), l = pl(x); return u === Infinity ? 1 : l === Infinity ? -1 : u - l; }, -0.8, 0.8);
    const t = tan(e), q = G / 2 * M * M;
    const cn = ((f3.p - f1.p) + (f4.p - f2.p)) / 2 / q, ca = (f1.p + f3.p - f2.p - f4.p) * t / 2 / q;
    return { f: [f1, f2, f3, f4], d, up, lo, cp: [f1, f2, f3, f4].map(v => (v.p - 1) / q), cl: cn * cos(a) - ca * sin(a), cd: cn * sin(a) + ca * cos(a) };
  }

  /* ---------- airfoils ---------- */
  function naca(code) {
    if (!/^\d{4}$/.test(code)) no('Type a NACA number with four digits, such as 2412.');
    const m = +code[0] / 100, p = +code[1] / 10, t = +code.slice(2) / 100;
    if (t < 0.01 || t > 0.4) no('Choose a thickness, the last two digits, from 01 to 40.');
    if (m > 0 && !p) no('A cambered airfoil needs a camber position: the second digit cannot be 0.');
    const yc = x => (!m ? 0 : x < p ? m / (p * p) * (2 * p * x - x * x) : m / ((1 - p) ** 2) * (1 - 2 * p + 2 * p * x - x * x));
    const dy = x => (!m ? 0 : x < p ? 2 * m / (p * p) * (p - x) : 2 * m / ((1 - p) ** 2) * (p - x));
    const yt = x => 5 * t * (0.2969 * sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
    const side = (x, s) => { const a = atan(dy(x)); return [x - s * yt(x) * sin(a), yc(x) + s * yt(x) * cos(a)]; };
    // from the trailing edge along the lower side to the nose and back along the upper side
    const outline = n => { const X = range(n / 2 + 1, i => (1 + cos(2 * PI * i / n)) / 2); return [...X.map(x => side(x, -1)), ...X.slice(0, -1).reverse().map(x => side(x, 1))]; };
    return { m, p, t, yc, side, outline };
  }
  const cache = {};
  function panels(code, alpha) {       // alpha in radians
    const key = code + '|' + alpha; if (cache[key]) return cache[key];
    const N = 140, P = naca(code).outline(N), X = P.map(q => q[0]), Y = P.map(q => q[1]), mid = [];
    for (let j = 0; j < N; j++) { const dx = X[j + 1] - X[j], dy = Y[j + 1] - Y[j]; mid.push({ x: (X[j] + X[j + 1]) / 2, y: (Y[j] + Y[j + 1]) / 2, s: hypot(dx, dy), th: atan2(dy, dx) }); }
    // influence of panel j on a point (x, y), on the direction th: [n1, n2, t1, t2] for the strengths at its two ends
    const act = (x, y, th, j) => {
      const { s: S, th: tj } = mid[j], dx = x - X[j], dy = y - Y[j];
      const A = -dx * cos(tj) - dy * sin(tj), B = dx * dx + dy * dy, C = sin(th - tj), D = cos(th - tj), E = dx * sin(tj) - dy * cos(tj);
      const F = log(1 + S * (S + 2 * A) / B), g = atan2(E * S, B + A * S), P1 = dx * sin(th - 2 * tj) + dy * cos(th - 2 * tj), Q = dx * cos(th - 2 * tj) - dy * sin(th - 2 * tj);
      const n2 = D + 0.5 * Q * F / S - (A * C + D * E) * g / S, t2 = C + 0.5 * P1 * F / S + (A * D - C * E) * g / S;
      return [0.5 * D * F + C * g - n2, n2, 0.5 * C * F - D * g - t2, t2];
    };
    const M = range(N + 1, () => new Float64Array(N + 2)), T = range(N, () => new Float64Array(N + 1));
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) { const v = i === j ? [-1, 1, PI / 2, PI / 2] : act(mid[i].x, mid[i].y, mid[i].th, j); M[i][j] += v[0]; M[i][j + 1] += v[1]; T[i][j] += v[2]; T[i][j + 1] += v[3]; }
      M[i][N + 1] = sin(mid[i].th - alpha);
    }
    M[N][0] = M[N][N] = 1;             // Kutta condition
    for (let c = 0; c <= N; c++) {     // Gauss elimination with pivoting
      let b = c; for (let r = c + 1; r <= N; r++) if (abs(M[r][c]) > abs(M[b][c])) b = r;
      [M[c], M[b]] = [M[b], M[c]];
      for (let r = c + 1; r <= N; r++) { const f = M[r][c] / M[c][c]; if (f) for (let k = c; k <= N + 1; k++) M[r][k] -= f * M[c][k]; }
    }
    const g = new Float64Array(N + 1);
    for (let r = N; r >= 0; r--) { let s = M[r][N + 1]; for (let k = r + 1; k <= N; k++) s -= M[r][k] * g[k]; g[r] = s / M[r][r]; }
    const pts = mid.map((m, i) => { let V = cos(m.th - alpha); for (let j = 0; j <= N; j++) V += T[i][j] * g[j]; return { x: m.x, y: m.y, th: m.th, s: m.s, cp: 1 - V * V, up: i >= N / 2 }; });
    let cx = 0, cy = 0; pts.forEach(q => { cx += q.cp * q.s * sin(q.th); cy -= q.cp * q.s * cos(q.th); });
    let gam = 0; mid.forEach((m, j) => { gam += (g[j] + g[j + 1]) / 2 * m.s; });
    const at = (x, y) => { let u = cos(alpha), v = sin(alpha); for (let j = 0; j < N; j++) { const a = act(x, y, 0, j), b = act(x, y, PI / 2, j); u += a[2] * g[j] + a[3] * g[j + 1]; v += b[2] * g[j] + b[3] * g[j + 1]; } return [u, v]; };
    const keys = Object.keys(cache); if (keys.length > 20) delete cache[keys[0]];
    return (cache[key] = { pts, at, outline: P, cl: cy * cos(alpha) - cx * sin(alpha), clGamma: 4 * PI * gam });
  }

  /* ---------- drawing ---------- */
  let measure = (t, size) => t.length * size * 0.55;
  class Fig {
    constructor() { this.m = []; }
    line(pts, o) { if (pts.length > 1) this.m.push({ pts: pts.map(q => [q[0], q[1]]), c: K, w: 4.5, ...o }); return this; }
    arrow(a, b, o) { if (hypot(b[0] - a[0], b[1] - a[1]) > 3) this.m.push({ arrow: [a, b], c: K, w: 4.5, ...o }); return this; }
    double(a, b, o) { const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; return this.arrow(c, a, o).arrow(c, b, o); }
    dot(p, o) { return this.line(range(13, i => [p[0] + 3.5 * cos(i * PI / 6), p[1] + 3.5 * sin(i * PI / 6)]), { w: 8, ...o }); }
    // text centered on y; at = 0 left, 0.5 centered, 1 right. "C_p" and "p_{0,1}" have subscripts.
    text(x, y, t, o = {}) {
      const size = o.size || 30, c = o.c || K, parts = t.split(/(_\{[^}]*\}|_.)/).filter(Boolean).map(s => (s[0] === '_' && s.length > 1 ? { s: s[1] === '{' ? s.slice(2, -1) : s[1], z: size * 0.7, d: size * 0.32 } : { s, z: size, d: 0 }));
      const w = parts.map(p => measure(p.s, p.z)); let at = x - (o.at == null ? 0.5 : o.at) * w.reduce((a, b) => a + b, 0);
      parts.forEach((p, i) => { this.m.push({ x: at, y: y - size * 0.62 + p.d + (size - p.z) * 0.6, text: p.s, size: p.z, c }); at += w[i]; });
      return this;
    }
    arc(c, r, a, b, o) { const n = max(8, Math.ceil(abs(b - a) * 18)); return this.line(range(n + 1, i => { const t = a + (b - a) * i / n; return [c[0] + r * cos(t), c[1] - r * sin(t)]; }), { w: 2.5, ...o }); }   // angles counterclockwise
    wall(a, b, o) {                    // a wall from a to b with hatching on its right-hand side, seen along a-b
      const l = hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = Math.floor(l / 26), s = o && o.flip ? -1 : 1;
      this.line([a, b], { w: 7 }); const h = [];
      for (let i = 0; i < n; i++) { const p = [a[0] + u[0] * (i + 0.6) * 26, a[1] + u[1] * (i + 0.6) * 26]; h.push([p, [p[0] - u[0] * 14 - s * u[1] * 16, p[1] - u[1] * 14 + s * u[0] * 16]]); }
      h.forEach(q => this.line(q, { w: 2.5, c: GRAY })); return this;
    }
    // axes with ticks; returns the function from values to slide units
    axes({ x, y, w, h, xr, yr, xt = [], yt = [], xl, yl, dx = 1, dy = 1, zero, grid, base }) {
      const P = (a, b) => [x + (a - xr[0]) / (xr[1] - xr[0]) * w, y + h - (b - yr[0]) / (yr[1] - yr[0]) * h], floor = base == null ? yr[0] : base, y0 = P(0, floor)[1];
      if (grid) { xt.forEach(v => this.line([P(v, yr[0]), P(v, yr[1])], { w: 1.2, c: '#c9ced4' })); yt.forEach(v => this.line([P(xr[0], v), P(xr[1], v)], { w: 1.2, c: '#c9ced4' })); }
      this.arrow([x, y0], [x + w + 34, y0], { w: 3 }).arrow([x, y + h], [x, y - 34], { w: 3 });
      if (zero) this.line([P(xr[0], 0), P(xr[1], 0)], { w: 2, c: GRAY, dash: 'dash' });
      xt.forEach(v => { const q = P(v, floor); this.line([q, [q[0], q[1] + 9]], { w: 3 }); if (!(base != null && v === xr[0])) this.text(q[0], q[1] + 28, fx(v, dx), { size: 24 }); });
      yt.forEach(v => { const q = P(xr[0], v); this.line([q, [q[0] - 9, q[1]]], { w: 3 }); this.text(q[0] - 16, q[1], fx(v, dy), { size: 24, at: 1 }); });
      if (xl) this.text(x + w + 44, y0, xl, { at: 0 }); if (yl) this.text(x, y - 56, yl);
      return P;
    }
  }
  const cut = (p, step) => p.filter((q, i) => i % step === 0 || i === p.length - 1);
  const poly = (p, c, a, s) => p.map(([x, y]) => [c[0] + s * (x * cos(a) + y * sin(a)), c[1] - s * (y * cos(a) - x * sin(a))]);   // airfoil units, turned nose up by a
  const BODY = { fill: true, w: 5 };
  // Streamlines by a second-order Runge-Kutta march; vel gives [u, v], inside says when to stop.
  function stream(vel, p, end, h, inside) {
    const out = [p]; let q = p;
    for (let i = 0; i < 1500; i++) {
      const a = vel(...q), l = hypot(...a) || 1e-9, m = [q[0] + h / 2 * a[0] / l, q[1] + h / 2 * a[1] / l], b = vel(...m), k = hypot(...b) || 1e-9;
      q = [q[0] + h * b[0] / k, q[1] + h * b[1] / k]; if (inside && inside(...q)) break; out.push(q); if (end(q)) break;
    }
    return out;
  }
  const num = (name, label, v, lo, hi, step) => ({ name, label, v, lo, hi, step });
  const CODE = { name: 'code', label: 'NACA', v: '2412', text: true }, ALPHA = (v, lo = -12, hi = 16) => num('a', 'α, degrees', v, lo, hi, 1), MACH = (v, lo = 1.05) => num('M', 'Mach number', v, lo, 20, 0.1);
  const list = [];
  const add = (id, group, name, params, make) => list.push({ id, group, name, params, make });
  const AIR = 'Airfoils', POT = 'Wings and incompressible flow', SUP = 'Shocks and expansions', DUCT = 'Nozzles and charts';

  add('airfoil', AIR, 'Airfoil', [CODE, ALPHA(0), { name: 'chord', label: 'Chord line', v: false }, { name: 'camber', label: 'Camber line', v: false }], (f, v) => {
    const n = naca(v.code), a = rad(v.a), at = p => poly(p, [0, 0], a, 760);
    f.line(at(n.outline(100)), BODY);
    if (v.chord) f.line(at([[0, 0], [1, 0]]), { w: 2.5, dash: 'dash' });
    if (v.camber && n.m) f.line(at(range(41, i => [i / 40, n.yc(i / 40)])), { w: 2.5, c: RED });
    return `NACA ${v.code}`;
  });
  add('names', AIR, 'Airfoil nomenclature', [{ ...CODE, v: '4415' }], (f, v) => {
    const n = naca(v.code), at = p => poly(p, [0, 0], 0, 900), one = (x, y) => at([[x, y]])[0];
    f.line(at(n.outline(100)), BODY).line(at([[0, 0], [1, 0]]), { w: 3, dash: 'dash' });
    if (n.m) f.line(at(range(41, i => [i / 40, n.yc(i / 40)])), { w: 3, c: RED });
    let u = one(...n.side(0.3, 1)), l = one(...n.side(0.3, -1)); f.double(u, l, { w: 3, c: BLUE });
    f.text(u[0], u[1] - 60, 'Maximum thickness', { c: BLUE }).line([[u[0], u[1] - 38], [u[0], u[1] - 6]], { w: 2, c: BLUE });
    if (n.m) { const q = one(0.62, n.yc(0.62)); f.line([q, [q[0] + 70, q[1] - 110]], { w: 2, c: RED }).text(q[0] + 80, q[1] - 126, 'Mean camber line', { c: RED, at: 0 }); }
    const c = one(0.72, 0); f.line([c, [c[0] + 30, c[1] + 82]], { w: 2 }).text(c[0] + 36, c[1] + 100, 'Chord line', { at: 0 });
    f.text(-16, 0, 'Leading edge', { at: 1 }).text(916, 0, 'Trailing edge', { at: 0 });
    f.double([0, 190], [900, 190], { w: 3 }).text(450, 222, 'Chord, c');
    return n.m ? `Camber ${fx(n.m * 100, 0)}% of the chord at ${fx(n.p, 1)}c, thickness ${fx(n.t * 100, 0)}% at 0.3c.` : `Symmetric, thickness ${fx(n.t * 100, 0)}% at 0.3c.`;
  });
  add('forces', AIR, 'Forces on an airfoil', [CODE, ALPHA(10, 0, 25), num('ld', 'L/D', 2.5, 0.5, 20, 0.5)], (f, v) => {
    const a = rad(v.a), S = 760, o = [0, 0], at = p => poly(p, o, a, S), q = at([[0.25, 0]])[0], L = 320, D = L / v.ld, N = L * cos(a) + D * sin(a), A = -L * sin(a) + D * cos(a);
    f.line(at(naca(v.code).outline(100)), BODY).line(at([[-0.26, 0], [1.05, 0]]), { w: 2.5, dash: 'dash' });
    const n = [sin(a), -cos(a)], t = [cos(a), sin(a)], to = (x, y) => [q[0] + x, q[1] + y];
    f.arrow([-480, 0], [-300, 0], { c: GREEN }).text(-390, -30, 'V_∞', { c: GREEN }).line([[-215, 0], [0, 0]], { w: 2, c: GRAY, dash: 'dash' });
    if (v.a > 2) f.arc(o, 165, PI - a, PI).text(-185, -165 * tan(a / 2), 'α', { at: 1 });
    const Np = to(N * n[0], N * n[1]), Ap = to(A * t[0], A * t[1]);
    f.arrow(q, Np, { c: BLUE }).text(Np[0], Np[1] - 26, 'N', { c: BLUE });
    if (abs(A) > 6) f.arrow(q, Ap, { c: BLUE }).text(Ap[0] + (A > 0 ? 14 : -14), Ap[1] + 26, 'A', { c: BLUE, at: A > 0 ? 0 : 1 });
    f.arrow(q, to(0, -L), { c: RED }).text(q[0] - 14, q[1] - L - 6, 'L', { c: RED, at: 1 }).arrow(q, to(D, 0), { c: RED }).text(q[0] + D + 14, q[1] - 14, 'D', { c: RED, at: 0 });
    f.arrow(q, to(D, -L), { w: 6 }).text(q[0] + D + 8, q[1] - L - 10, 'R', { at: 0 }).dot(q);
    f.text(q[0] - 22, q[1] + 34, 'c/4', { at: 1, size: 26 });
    return `N = L cos α + D sin α and A = −L sin α + D cos α. Drawn to scale for L/D = ${v.ld}${A < 0 ? '; A points forward here' : ''}.`;
  });
  add('flow', AIR, 'Streamlines around an airfoil', [CODE, ALPHA(8)], (f, v) => {
    const a = rad(v.a), s = panels(v.code, a), S = 520, back = ([x, y]) => [S * (x * cos(a) + y * sin(a)), -S * (y * cos(a) - x * sin(a))];
    const vel = (X, Y) => { const [u, w] = s.at(X * cos(a) - Y * sin(a), X * sin(a) + Y * cos(a)); return [u * cos(a) + w * sin(a), w * cos(a) - u * sin(a)]; };
    const body = s.outline.map(back).map(q => [q[0] / S, -q[1] / S]);
    range(12, i => -0.6 + i * 0.1 + 0.02).forEach(y => { const l = stream(vel, [-0.55, y], q => q[0] > 1.55, 0.015); const near = l.some(q => body.some(b => hypot(q[0] - b[0], q[1] - b[1]) < 0.022));
      if (!near) f.line(cut(l, 4).map(q => [q[0] * S, -q[1] * S]), { w: 3, c: GREEN }); });   // one that grazes the body cannot be marched accurately
    f.line(s.outline.map(back), BODY).arrow([-440, 0], [-310, 0], { c: GREEN }).text(-375, -30, 'V_∞', { c: GREEN });
    return `Inviscid and incompressible, from a panel method: c_l = ${fx(s.cl, 3)}. No separation is modeled.`.replace('c_l', 'cl');
  });
  function cpAxes(f, top, low) {
    const step = top - low > 9 ? 2 : top - low > 4.5 ? 1 : 0.5, yt = []; for (let y = low; y <= top + 1e-9; y += step) yt.push(+y.toFixed(2));
    const P = f.axes({ x: 0, y: 0, w: 680, h: 420, xr: [0, 1], yr: [low, top], xt: [0, 0.2, 0.4, 0.6, 0.8, 1], yt: [], xl: 'x/c', yl: 'C_p', zero: true });
    yt.forEach(y => { const q = P(0, y); f.line([q, [q[0] - 9, q[1]]], { w: 3 }).text(-16, q[1], fx(-y, 1), { size: 24, at: 1 }); });   // −Cp upward
    return P;
  }
  add('cp', AIR, 'Pressure distribution, Cp', [CODE, ALPHA(6)], (f, v) => {
    const s = panels(v.code, rad(v.a)), up = s.pts.filter(q => q.up), lo = s.pts.filter(q => !q.up).reverse(), most = max(...s.pts.map(q => -q.cp));
    const P = cpAxes(f, max(1, Math.ceil(most * 2 + 0.2) / 2), -1), go = l => l.map(q => P(q.x, -q.cp));
    f.line(go(up), { c: BLUE }).line(go(lo), { c: RED });
    const pick = (l, x) => l.reduce((b, q) => (abs(q.x - x) < abs(b.x - x) ? q : b)), a = pick(up, 0.55), b = pick(lo, 0.55), hi = -a.cp >= -b.cp;
    f.text(P(a.x, 0)[0], P(0, -a.cp)[1] + (hi ? -34 : 36), 'Upper surface', { c: BLUE, size: 26, at: hi ? 0.15 : 0.5 }).text(P(b.x, 0)[0], P(0, -b.cp)[1] + (hi ? 32 : -30), 'Lower surface', { c: RED, size: 26 });
    f.line(poly(naca(v.code).outline(80), [0, 560], 0, 680), BODY);
    return `NACA ${v.code} at α = ${String(v.a).replace("-", "−")}°: cl = ${fx(s.cl, 3)}, lowest Cp = ${fx(-most, 2)}. Inviscid and incompressible, from a panel method. Negative Cp is up.`;
  });
  add('arrows', AIR, 'Pressure arrows on an airfoil', [CODE, ALPHA(6)], (f, v) => {
    const a = rad(v.a), s = panels(v.code, a), S = 720, at = p => poly(p, [0, 0], a, S), most = max(...s.pts.map(q => abs(q.cp))), k = min(0.16, 0.36 / most);
    f.line(at(s.outline), BODY);
    [true, false].forEach(up => {
      let last = null; const side = s.pts.filter(q => q.up === up); if (!up) side.reverse();
      side.forEach(q => {
        if (last && hypot(q.x - last.x, q.y - last.y) < 0.045) return; last = q;
        const n = [-sin(q.th), cos(q.th)], far = [q.x + n[0] * k * abs(q.cp), q.y + n[1] * k * abs(q.cp)], [p, e] = at([[q.x, q.y], far]);   // outline runs clockwise: n points out
        q.cp < 0 ? f.arrow(p, e, { w: 3, c: BLUE }) : f.arrow(e, p, { w: 3, c: RED });
      });
    });
    return `Length is proportional to |Cp|. Blue points away from the surface where p < p∞, red points toward it where p > p∞. cl = ${fx(s.cl, 3)}.`;
  });
  add('cpaxes', AIR, 'Empty Cp axes', [num('top', 'Largest −Cp', 3, 1, 10, 0.5)], (f, v) => { cpAxes(f, v.top, -1); return 'Axes to draw a pressure distribution on, with negative Cp up.'; });

  add('wing', POT, 'Elliptic lift distribution', [], f => {
    const b = 380, H = 230, e = x => -H * sqrt(max(0, 1 - (x / b) ** 2));
    f.line(range(81, i => { const x = -b * cos(PI * i / 80); return [x, e(x)]; }), { c: BLUE });
    range(13, i => -b + (i + 1) * b / 7).forEach(x => f.arrow([x, 0], [x, e(x)], { w: 3, c: BLUE }));
    f.line([[-b, 0], [b, 0]], { w: 9 }).text(-b, 36, '−b/2').text(b, 36, 'b/2').arrow([0, 0], [0, -H - 70], { w: 3 }).text(20, -H - 60, 'Γ(y)', { at: 0 }).text(-16, -H - 24, 'Γ_0', { at: 1 }).arrow([b + 20, 0], [b + 90, 0], { w: 3 }).text(b + 104, 0, 'y', { at: 0 });
    return 'Γ(y) = Γ₀ √(1 − (2y/b)²): constant downwash and the least induced drag, C_L²/(πAR).'.replace('C_L', 'CL');
  });
  add('cylinder', POT, 'Flow over a cylinder', [num('k', 'Γ / (4πV∞R)', 0, 0, 2, 0.1)], (f, v) => {
    const k = v.k, R = 130, vel = (x, y) => { const r2 = x * x + y * y; return [1 - (x * x - y * y) / (r2 * r2) + 2 * k * y / r2, -2 * x * y / (r2 * r2) - 2 * k * x / r2]; };
    range(14, i => -2.6 + i * 0.4).forEach(y => { const l = stream(vel, [-3.2, y], q => q[0] > 3.2 || q[0] < -3.4 || abs(q[1]) > 4, 0.03, (a, b) => a * a + b * b < 1); if (l.length > 60) f.line(cut(l, 4).map(q => [q[0] * R, -q[1] * R]), { w: 3, c: GREEN }); });
    f.line(range(73, i => [R * cos(i * PI / 36), R * sin(i * PI / 36)]), BODY);
    (k <= 1 ? [[sqrt(1 - k * k), -k], [-sqrt(1 - k * k), -k]] : [[0, -k - sqrt(k * k - 1)]]).forEach(p => f.dot([p[0] * R, -p[1] * R], { c: RED }));
    f.arrow([-570, 0], [-450, 0], { c: GREEN }).text(-510, -30, 'V_∞', { c: GREEN }); if (k) f.text(0, 0, 'Γ', { size: 40 });
    return `Potential flow, clockwise circulation. Red: stagnation point${k < 1 ? 's' : ''}${k > 1 ? ', off the surface' : ''}. Lift per unit span is ρV∞Γ.`;
  });
  add('cylcp', POT, 'Cp around a cylinder', [num('k', 'Γ / (4πV∞R)', 0, 0, 1, 0.1)], (f, v) => {
    const cp = t => 1 - (2 * sin(t) + 2 * v.k) ** 2, low = Math.floor(1 - 4 * (1 + v.k) ** 2), st = low < -8 ? 3 : 1, yt = []; for (let y = 1; y >= low; y -= st) yt.push(y);
    const P = f.axes({ x: 0, y: 0, w: 680, h: 400, xr: [0, 360], yr: [low, 1], xt: [0, 90, 180, 270, 360], yt, dx: 0, dy: 0, xl: 'θ, degrees', yl: 'C_p', zero: true });
    f.line(range(121, i => P(i * 3, cp(i * PI / 60))), { c: BLUE });
    return 'Cp = 1 − (2 sin θ + Γ/(2πV∞R))², with θ counterclockwise from the rear stagnation point of the non-lifting flow.';
  });
  add('basic', POT, 'Elementary flows', [{ name: 'kind', label: 'Flow', v: 'Source', of: ['Source', 'Sink', 'Vortex', 'Doublet', 'Source in a stream'] }], (f, v) => {
    const c = { c: GREEN, w: 3 };
    if (v.kind === 'Source' || v.kind === 'Sink') { range(12, i => i * PI / 6).forEach(t => { const a = [26 * cos(t), 26 * sin(t)], b = [240 * cos(t), 240 * sin(t)]; v.kind === 'Source' ? f.arrow(a, b, c) : f.arrow(b, a, c); }); f.dot([0, 0]); return v.kind === 'Source' ? 'Vr = Λ/(2πr), Vθ = 0' : 'Vr = −|Λ|/(2πr), Vθ = 0'; }
    if (v.kind === 'Vortex') { [50, 100, 160, 230].forEach(r => { f.arc([0, 0], r, 0, 2 * PI, c); f.arrow([-8, -r], [14, -r], { ...c, w: 4 }); }); f.dot([0, 0]).text(26, 0, 'Γ', { at: 0 }); return 'Vθ = −Γ/(2πr), Vr = 0. Γ is positive clockwise.'; }
    if (v.kind === 'Doublet') { [50, 95, 150].forEach(r => { [1, -1].forEach(s => { f.line(range(49, i => [r * sin(i * PI / 24), s * (r - r * cos(i * PI / 24))]), c); f.arrow([8, s * 2 * r], [-14, s * 2 * r], { ...c, w: 4 }); }); }); f.dot([0, 0]); return 'ψ = −(κ/2π) sin θ / r: circles tangent to the x-axis at the origin.'; }
    // half body: stagnation point at x = -1, asymptotic half width pi (in units of Λ/(2πV∞))
    const S = 80, vel = (x, y) => { const r2 = x * x + y * y; return [1 + x / r2, y / r2]; };
    f.line([...range(60, i => { const t = 0.42 + (PI - 0.42) * i / 60, r = (PI - t) / sin(t); return [r * cos(t) * S, -r * sin(t) * S]; }), [-S, 0], ...range(60, i => { const t = PI - (PI - 0.42) * (i + 1) / 60, r = (PI - t) / sin(t); return [r * cos(t) * S, r * sin(t) * S]; })], { w: 5 });
    [0.35, 1, 1.8, 2.7, 3.6].forEach(y => [1, -1].forEach(s => f.line(cut(stream(vel, [-5, s * y], q => q[0] > 6, 0.05), 3).map(q => [q[0] * S, -q[1] * S]), c)));
    f.dot([0, 0]).dot([-S, 0], { c: RED }).arrow([-540, 0], [-430, 0], { c: GREEN }).text(-485, -30, 'V_∞', { c: GREEN });
    return 'Rankine half body. The stagnation point (red) is Λ/(2πV∞) ahead of the source; the body is Λ/V∞ wide far downstream.';
  });
  add('layer', POT, 'Boundary layer profiles', [{ name: 'kind', label: 'Profile', v: 'Both', of: ['Laminar', 'Turbulent', 'Both'] }], (f, v) => {
    let s = [0, 0, 0.332057], u = [[0, 0]]; const h = 0.01, D = s => [s[1], s[2], -s[0] * s[2] / 2], go = (s, k, t) => s.map((x, i) => x + k[i] * t);   // Blasius: 2f''' + f f'' = 0
    let edge = 0; for (let i = 1; i <= 800; i++) { const a = D(s), b = D(go(s, a, h / 2)), c = D(go(s, b, h / 2)), d = D(go(s, c, h)); s = s.map((x, j) => x + h / 6 * (a[j] + 2 * b[j] + 2 * c[j] + d[j])); u.push([i * h, s[1]]); if (!edge && s[1] >= 0.99) edge = i * h; }
    const lam = y => { const e = y * edge / h, i = Math.floor(e); return u[i][1] + (u[min(800, i + 1)][1] - u[i][1]) * (e - i); }, tur = y => min(1, y ** (1 / 7)), H = 300, U = 330;
    const plot = (x, fn, c, name) => {
      f.line([[x, 0], [x, -H * 1.3]], { w: 2.5 }).line(range(66, i => { const y = i < 25 ? (i / 25) ** 3 * 0.1 : 0.1 + (i - 25) / 40 * 1.2; return [x + U * fn(y), -y * H]; }), { c });
      [0.08, 0.2, 0.35, 0.5, 0.65, 0.8, 1, 1.2].forEach(y => f.arrow([x, -y * H], [x + U * fn(y), -y * H], { w: 3, c }));
      f.text(x + U / 2, -H * 1.3 - 34, name, { c });
    };
    const both = v.kind === 'Both', W = both ? 900 : 440;
    if (v.kind !== 'Turbulent') plot(0, lam, BLUE, 'Laminar (Blasius)'); if (v.kind !== 'Laminar') plot(both ? 450 : 0, tur, RED, 'Turbulent (1/7 power)');
    f.line([[-30, -H], [W - 40, -H]], { w: 2.5, dash: 'dash' }).text(-40, -H, 'δ', { at: 1 }).wall([-40, 0], [W - 20, 0]);
    return `u/Ue over y/δ. Laminar: the Blasius solution for a flat plate, δ = ${fx(edge, 2)} x/√Re at 0.99 Ue. Turbulent: u/Ue = (y/δ)^(1/7).`;
  });

  add('cone', SUP, 'Mach waves from a moving source', [num('M', 'Mach number', 2, 0, 5, 0.1)], (f, v) => {
    const T = v.M > 1 ? 560 / v.M : 210;        // radius of the oldest circle; the source moves to the left
    range(5, i => (i + 1) / 5).forEach(t => { f.arc([v.M * T * t, 0], T * t, 0, 2 * PI, { w: 3, c: BLUE }); f.dot([v.M * T * t, 0], { w: 3, c: GRAY }); });
    f.dot([0, 0], { c: RED }).arrow([-16, 0], [-120, 0], { c: RED }).text(-68, 32, 'V', { c: RED });
    if (v.M > 1) { const m = mu(v.M), l = v.M * T * cos(m) * 1.12; [1, -1].forEach(s => f.line([[0, 0], [l * cos(m), s * l * sin(m)]], { c: RED })); f.line([[0, 0], [v.M * T, 0]], { w: 2, dash: 'dash', c: GRAY }).arc([0, 0], 110, 0, m).text(124, -110 * tan(m / 2) - 4, 'μ', { at: 0 }); return `Mach angle μ = arcsin(1/M) = ${fx(deg(m), 1)}°.`; }
    return v.M === 1 ? 'At M = 1 the sound waves pile up at the source.' : 'Below M = 1 the sound waves run ahead of the source.';
  });
  add('normal', SUP, 'Normal shock', [MACH(2)], (f, v) => {
    const M = v.M, M2 = mShock(M), p = pShock(M), r = (G + 1) * M * M / ((G - 1) * M * M + 2);
    f.wall([-420, 150], [420, 150]).wall([-420, -150], [420, -150], { flip: true }).line([[0, -146], [0, 146]], { c: RED, w: 9 });
    [-70, 70].forEach(y => { f.arrow([-370, y], [-370 + 280, y], { c: GREEN }).arrow([80, y], [80 + 280 / r, y], { c: GREEN }); });   // lengths as u1 and u2 = u1 rho1/rho2
    f.text(-230, 0, `M_1 = ${fx(M, 2)}`).text(230, 0, `M_2 = ${fx(M2, 3)}`);
    return `p₂/p₁ = ${fx(p, 3)}, ρ₂/ρ₁ = ${fx(r, 3)}, T₂/T₁ = ${fx(p / r, 3)}, p₀₂/p₀₁ = ${fx(p0Shock(M), 4)}. Arrows are to scale: u₂/u₁ = ${fx(1 / r, 3)}.`;
  });
  add('oblique', SUP, 'Oblique shock at a corner', [MACH(2), num('th', 'θ, degrees', 15, 1, 45, 1)], (f, v) => {
    const th = rad(v.th), s = needShock(v.M, th), L = 460, H = 400, k = min(L / cos(s.b), H / sin(s.b));
    f.wall([-380, 0], [0, 0]).wall([0, 0], [L * cos(th), -L * sin(th)]).line([[0, 0], [k * cos(s.b), -k * sin(s.b)]], { c: RED, w: 6 });
    [70, 150, 230].forEach(y => { const x = y / tan(s.b), l = max(60, (L - x) * 0.9 / cos(th)); if (x < L - 40) f.line([[-380, -y], [x, -y]], { w: 3, c: GREEN }).arrow([x, -y], [x + l * cos(th), -y - l * sin(th)], { w: 3, c: GREEN }); });
    f.line([[0, 0], [L, 0]], { w: 2, dash: 'dash', c: GRAY }).arc([0, 0], 250, 0, th).text(264, -250 * tan(th / 2), 'θ', { at: 0 }).arc([0, 0], 180, 0, s.b).text(138 * cos((s.b + th) / 2), -138 * sin((s.b + th) / 2), 'β');
    f.text(-250, -290, `M_1 = ${fx(v.M, 2)}`).text(L * cos(th) + 24, -L * sin(th) - 20, `M_2 = ${fx(s.M, 2)}`, { at: 0 });
    return `Weak shock: β = ${fx(deg(s.b), 2)}°, M₂ = ${fx(s.M, 4)}, p₂/p₁ = ${fx(s.p, 4)}. Largest turn at this Mach number: ${fx(deg(turn(v.M, betaMax(v.M))), 1)}°.`;
  });
  add('expansion', SUP, 'Expansion fan at a corner', [MACH(2), num('th', 'θ, degrees', 20, 1, 60, 1)], (f, v) => {
    const th = rad(v.th), s = needFan(v.M, th), a = mu(v.M), b = mu(s.M) - th, L = 380;
    f.wall([-380, 0], [0, 0]).wall([0, 0], [L * cos(th), L * sin(th)]).line([[0, 0], [L, 0]], { w: 2, dash: 'dash', c: GRAY });
    range(6, i => a + (b - a) * i / 5).forEach((t, i) => f.line([[0, 0], [430 * cos(t), -430 * sin(t)]], { w: i % 5 ? 2.5 : 5, c: BLUE }));
    // streamlines: r = r0 * exp(...) inside the fan, integrated from the local Mach number
    [60, 140].forEach(y => {
      let p, way = th; p = [y / tan(a), y]; const l = [[-380, y], p], n = 60;
      for (let i = 0; i < n; i++) { const V = nu(v.M) + th * (i + 0.5) / n, M = solve(x => nu(x) - V, 1, 400), dir = -th * (i + 0.5) / n, next = (nu(v.M) + th * (i + 1) / n), M1 = solve(x => nu(x) - next, 1, 400), ray = mu(M1) - th * (i + 1) / n, c = cos(dir), d = sin(dir), k = (p[0] * sin(ray) - p[1] * cos(ray)) / (d * cos(ray) - c * sin(ray)); if (p[0] + k * c > 440) { way = -dir; p = [440, p[1] + (440 - p[0]) * tan(dir)]; l.push(p); break; } p = [p[0] + k * c, p[1] + k * d]; l.push(p); }
      f.line(cut(l, 3).map(q => [q[0], -q[1]]), { w: 3, c: GREEN }).arrow([p[0], -p[1]], [p[0] + 110 * cos(way), -p[1] + 110 * sin(way)], { w: 3, c: GREEN });
    });
    f.arc([0, 0], 300, -th, 0).text(314, 300 * tan(th / 2), 'θ', { at: 0 }).text(-250, -250, `M_1 = ${fx(v.M, 2)}`).text(L * cos(th) + 30, L * sin(th) - 10, `M_2 = ${fx(s.M, 2)}`, { at: 0 });
    return `ν₂ = ν₁ + θ: M₂ = ${fx(s.M, 4)}, p₂/p₁ = ${fx(s.p, 4)}. Fan from μ₁ = ${fx(deg(a), 1)}° to μ₂ = ${fx(deg(mu(s.M)), 1)}°, each measured from the local flow.`;
  });
  add('reflect', SUP, 'Shock reflection from a wall', [MACH(3), num('th', 'θ, degrees', 12, 1, 30, 1)], (f, v) => {
    const th = rad(v.th), a = needShock(v.M, th), b = shock(a.M, th) || no(`No regular reflection: at M₂ = ${fx(a.M, 2)} the flow cannot turn back through ${v.th}°. A Mach reflection forms.`), H = 300;
    const x = H / tan(a.b), r = b.b - th;                                       // the reflected shock's angle to the wall
    const n = H / (tan(r) + tan(th)), top = min(n, 560), end = max(x + top, 520);   // where it meets the wedge surface
    f.wall([-240, 0], [0, 0]).wall([0, 0], [end * 0.98, -end * 0.98 * tan(th)]).wall([-240, -H], [end, -H], { flip: true });
    const y1 = tan(a.b), X = H / y1, meet = (H + X * tan(r)) / (tan(r) + tan(th));   // reflected: y = H - (x - X) tan r; wedge: y = x tan th
    f.line([[0, 0], [X, -H]], { c: RED, w: 6 }).line([[X, -H], [min(meet, end), -(H - (min(meet, end) - X) * tan(r))]], { c: RED, w: 6 });
    f.text(-130, -H / 2, `M_1 = ${fx(v.M, 2)}`).text((X + meet) / 3, -(H + meet * tan(th)) / 3, `M_2 = ${fx(a.M, 2)}`, { size: 26 }).text(max(meet, X) + 20, -H * 0.8, `M_3 = ${fx(b.M, 2)}`, { size: 26, at: 0 });
    return `β₁ = ${fx(deg(a.b), 1)}°, then β₂ = ${fx(deg(b.b), 1)}° from the flow in region 2, or Φ = β₂ − θ = ${fx(deg(r), 1)}° from the wall. p₃/p₁ = ${fx(a.p * b.p, 2)}.`;
  });
  const DIA = [MACH(3), ALPHA(5, 0, 25), num('e', 'Half angle ε, degrees', 10, 0, 25, 1)];
  add('diamond', SUP, 'Supersonic diamond or flat plate', DIA, (f, v) => {
    const a = rad(v.a), e = rad(v.e), s = diamond(v.M, a, e), S = 420, at = p => poly(p, [0, 0], a, S), h = tan(e) / 2, [le, up, te, lo] = at([[0, 0], [0.5, h], [1, 0], [0.5, -h]]);
    const ray = (o, t, o2) => f.line([o, [o[0] + 300 * cos(t), o[1] - 300 * sin(t)]], o2);
    // the wave at o that turns flow of Mach M from direction d0 to d1; side = 1 above the body, -1 below
    const put = (o, M, d0, d1, side) => {
      const th = side * (d1 - d0), w = wave(M, th); if (!w || abs(th) < 1e-6) { if (v.a || v.e) ray(o, d0 + side * mu(M), { w: 2.5, dash: 'dash', c: GRAY }); return; }
      if (th > 0) { ray(o, d0 + side * w.b, { c: RED, w: 5 }); return; }
      const p = d0 + side * mu(M), q = d1 + side * mu(w.M); range(5, i => p + (q - p) * i / 4).forEach(t => ray(o, t, { c: BLUE, w: 2.5 }));
    };
    const [f1, f2, f3, f4] = s.f;
    put(le, v.M, 0, e - a, 1); put(le, v.M, 0, -a - e, -1);
    if (v.e) { put(up, f1.M, e - a, -a - e, 1); put(lo, f3.M, -a - e, e - a, -1); }
    put(te, f2.M, s.up, s.d, 1); put(te, f4.M, s.lo, s.d, -1);
    if (v.a) f.line([te, [te[0] + 300 * cos(s.d), te[1] - 300 * sin(s.d)]], { w: 2.5, dash: 'dash' });
    f.line(v.e ? [le, up, te, lo, le] : [le, te], v.e ? BODY : { w: 8 }).arrow([-330, 0], [-170, 0], { c: GREEN }).text(-250, -32, `M_∞ = ${fx(v.M, 2)}`, { c: GREEN });
    const P = s.f.map(q => fx(q.p, 2));
    return `cl = ${fx(s.cl, 4)}, cd = ${fx(s.cd, 4)}. p/p∞: ${v.e ? `upper front ${P[0]}, upper rear ${P[1]}, lower front ${P[2]}, lower rear ${P[3]}` : `upper ${P[0]}, lower ${P[2]}`}. Red: shocks. Blue: expansions. Dashed: slip line.`;
  });
  add('diacp', SUP, 'Cp on a diamond or flat plate', DIA, (f, v) => {
    const s = diamond(v.M, rad(v.a), rad(v.e)), c = s.cp, top = max(0.1, Math.ceil(max(...c.map(q => -q)) * 10 + 0.3) / 10), low = min(-0.1, -Math.ceil(max(...c) * 10 + 0.3) / 10), step = top - low > 0.9 ? 0.2 : 0.1;
    const P = f.axes({ x: 0, y: 0, w: 680, h: 420, xr: [0, 1], yr: [low, top], xt: [0, 0.2, 0.4, 0.6, 0.8, 1], xl: 'x/c', yl: 'C_p', zero: true });
    for (let y = Math.ceil(low / step - 1e-9) * step; y <= top + 1e-9; y += step) { const q = P(0, y); f.line([q, [-9, q[1]]], { w: 3 }).text(-16, q[1], fx(-y, 1), { size: 24, at: 1 }); }
    const draw = (a, b, col, name, front) => { f.line(abs(a - b) < 1e-9 ? [P(0, -a), P(1, -a)] : [P(0, -a), P(0.5, -a), P(0.5, -b), P(1, -b)], { c: col }); f.text(P(front ? 0.24 : 0.76, 0)[0], P(0, front ? -a : -b)[1] - 26, name, { c: col, size: 26 }); };
    draw(c[0], c[1], BLUE, 'Upper surface'); draw(c[2], c[3], RED, 'Lower surface', true);
    return `Cp: upper front ${fx(c[0], 4)}, upper rear ${fx(c[1], 4)}, lower front ${fx(c[2], 4)}, lower rear ${fx(c[3], 4)}. cl = ${fx(s.cl, 4)}, cd = ${fx(s.cd, 4)}. Negative Cp is up.`;
  });

  add('nozzle', DUCT, 'Converging-diverging nozzle', [num('ar', 'Exit area ratio, Ae/At', 2.5, 1.1, 10, 0.1), num('pb', 'Back pressure, pB/p0', 0.6, 0.01, 0.99, 0.01)], (f, v) => {
    const xt = 0.35, area = x => (x < xt ? 1 + 1.2 * (1 - cos(PI * (x - xt) / xt)) / 2 : 1 + (v.ar - 1) * (1 - cos(PI * (x - xt) / (1 - xt))) / 2);
    const Me1 = machOf(v.ar, false), Me6 = machOf(v.ar, true), p1 = 1 / p0(Me1), p6 = 1 / p0(Me6), p5 = p6 * pShock(Me6), n = 80, W = 680;
    let star = 1, xs = null, loss = 1, say;
    if (v.pb >= p1) { star = v.ar / areaRatio(sqrt(2 / (G - 1) * (v.pb ** (-(G - 1) / G) - 1))); say = 'Subsonic everywhere; the throat is not choked.'; }
    else if (v.pb > p5) {              // a normal shock where the exit pressure equals the back pressure
      const exit = A => { const l = p0Shock(machOf(A, true)); return l / p0(machOf(v.ar * l, false)); };
      const As = solve(A => exit(A) - v.pb, 1 + 1e-9, v.ar), M = machOf(As, true); loss = p0Shock(M); xs = solve(x => area(x) - As, xt, 1);
      say = `Normal shock in the diverging part at A/At = ${fx(As, 3)}, M₁ = ${fx(M, 3)}.`;
    } else say = v.pb > p6 * 1.005 ? 'Supersonic to the exit; overexpanded, with oblique shocks outside.' : v.pb < p6 * 0.995 ? 'Supersonic to the exit; underexpanded, with expansion fans outside.' : 'Design condition: perfectly expanded.';
    const p = x => { const A = area(x) / star; if (v.pb >= p1 || x <= xt) return 1 / p0(machOf(max(1, A), false)); return xs != null && x > xs ? loss / p0(machOf(max(1, A * loss), false)) : 1 / p0(machOf(A, true)); };
    const big = max(2.2, v.ar), hh = x => 95 * area(x) / big, X = [...range(n + 1, i => i / n), xt].sort((a, b) => a - b), side = s => X.map(x => [x * W, -200 + s * hh(x)]);
    f.line(side(-1), { w: 6 }).line(side(1), { w: 6 }).line([[-30, -200], [W + 30, -200]], { w: 2, dash: 'dash', c: GRAY }).arrow([-130, -200], [-40, -200], { c: GREEN }).text(-85, -232, 'p_0, T_0').text(W + 44, -200, 'p_B', { at: 0 });
    const P = f.axes({ x: 0, y: 0, w: W, h: 330, xr: [0, 1], yr: [0, 1], yt: [0, 0.2, 0.4, 0.6, 0.8, 1], xl: 'x', yl: 'p/p_0' });
    f.line([P(xt, 0), [xt * W, -200 + hh(xt)]], { w: 2, dash: 'dash', c: GRAY }).text(xt * W, 352, 'Throat', { size: 24 });
    f.line(X.map(x => P(x, 1 / p0(machOf(area(x), false)))), { w: 2.5, dash: 'dash', c: GRAY }).line(X.filter(x => x >= xt).map(x => P(x, 1 / p0(machOf(area(x), true)))), { w: 2.5, dash: 'dash', c: GRAY });
    if (xs != null) { const a = X.filter(x => x < xs), M = machOf(area(xs), true), u = P(xs, 1 / p0(M)), d = P(xs, pShock(M) / p0(M)); f.line([...a.map(x => P(x, p(x))), u], { c: BLUE }).line([u, d], { c: RED, w: 6 }).line([d, ...X.filter(x => x > xs).map(x => P(x, p(x)))], { c: BLUE }).line([[xs * W, -200 - hh(xs)], [xs * W, -200 + hh(xs)]], { c: RED, w: 6 }); }
    else f.line(X.map(x => P(x, p(x))), { c: BLUE });
    f.dot(P(1, v.pb), { c: ORANGE });
    return `${say} Limits of pB/p₀: choked below ${fx(p1, 3)}, shock at the exit at ${fx(p5, 3)}, design ${fx(p6, 4)}.`;
  });
  add('chart', DUCT, 'θ–β–M chart', [{ name: 'Ms', label: 'Mach numbers', v: '1.5, 2, 3, 5', text: true }], (f, v) => {
    const Ms = v.Ms.split(/[,;\s]+/).filter(Boolean).map(Number); if (!Ms.length || Ms.length > 8 || Ms.some(M => !(M > 1.01 && M <= 50))) no('Type up to eight Mach numbers above 1, such as 1.5, 2, 3.');
    const P = f.axes({ x: 0, y: 0, w: 720, h: 460, xr: [0, 50], yr: [0, 90], xt: range(6, i => i * 10), yt: range(10, i => i * 10), dx: 0, dy: 0, xl: 'θ, deg', yl: 'β, degrees', grid: true });
    Ms.forEach(M => {
      const bm = betaMax(M), a = mu(M), go = (x, y, n) => range(n + 1, i => { const b = x + (y - x) * i / n; return P(deg(max(0, turn(M, b))), deg(b)); });
      f.line(go(a, bm, 30), { c: BLUE }).line(go(bm, PI / 2, 30), { c: BLUE, w: 3, dash: 'dash' }); const q = P(deg(turn(M, bm)), deg(bm)); f.text(q[0] + 8, q[1] + 24, String(M), { size: 24, at: 0, c: BLUE });
    });
    f.line(range(80, i => { const M = 1 + 0.002 * 24500 ** (i / 79), b = betaMax(M); return P(deg(turn(M, b)), deg(b)); }), { c: RED, w: 3 });
    return 'Solid: weak shocks. Dashed: strong shocks. Red: the largest deflection at each Mach number; beyond it the shock is detached.';
  });
  add('area', DUCT, 'Area ratio and Mach number', [num('A', 'A/A*', 2, 1, 10, 0.1)], (f, v) => {
    const P = f.axes({ x: 0, y: 0, w: 680, h: 400, xr: [0, 4], yr: [0, 11], xt: [0, 1, 2, 3, 4], yt: [0, 2, 4, 6, 8, 10], dx: 0, dy: 0, xl: 'M', yl: 'A/A*' }), lo = machOf(11, false), a = machOf(v.A, false), b = machOf(v.A, true);
    f.line(range(160, i => { const M = lo * (4 / lo) ** (i / 159); return P(M, areaRatio(M)); }), { c: BLUE }).line([P(0, v.A), P(min(4, max(b, 1)), v.A)], { w: 2.5, dash: 'dash', c: ORANGE }).dot(P(a, v.A), { c: ORANGE }); if (b <= 4) f.dot(P(b, v.A), { c: ORANGE });
    return `A/A* = ${fx(v.A, 1)}: M = ${fx(a, 4)} (subsonic) or M = ${fx(b, 4)} (supersonic).`;
  });
  add('axes', DUCT, 'Empty axes', [], f => { f.arrow([0, 0], [640, 0]).arrow([0, 0], [0, -400]).text(664, 0, 'x', { at: 0 }).text(0, -430, 'y'); return 'Plain axes to sketch any curve on.'; });

  function build(id, values, widthOf) {
    if (widthOf) measure = widthOf;
    const t = list.find(x => x.id === id), v = {};
    t.params.forEach(p => {
      let x = values && values[p.name] != null ? values[p.name] : p.v;
      if (p.lo != null) { x = Number(x); if (!isFinite(x) || x < p.lo || x > p.hi) no(`${p.label} must be from ${p.lo} to ${p.hi}.`.replace(/-/g, '−')); }
      v[p.name] = typeof x === 'string' ? x.trim() : x;
    });
    const f = new Fig(), note = t.make(f, v); return { marks: f.m, note };
  }
  root.Aero = { list, build, calc: { shock, fan, nu, mu, diamond, panels, naca, machOf, areaRatio, pShock, mShock, p0Shock, turn, betaMax } };
  if (typeof module !== 'undefined') module.exports = root.Aero;
})(typeof window !== 'undefined' ? window : globalThis);
