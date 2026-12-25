/* Figures for aerodynamics classes, computed from the governing relations. No page, no drawing: each figure is a list of
   marks in slide units (y down), which app.js turns into ordinary lines, arrows and text.
     { pts, c, w, dash, fill, area }    a line through points; area = only its inside, in a flat color      { arrow: [from, to], c, w }      { x, y, text, size, c }
   Airfoils: NACA 4- and 5-digit series and loaded coordinates, with a closed trailing edge; pressures from a linear-vortex panel method (Kuethe and Chow),
   inviscid and incompressible. Supersonic figures: exact oblique-shock and Prandtl-Meyer relations for a calorically perfect
   gas with gamma = 1.4. A figure that has no solution throws an Error with a message for the reader; one with theory = true
   is about values outside the range of the theory, not about a wrong entry, and refuse() makes a figure that says so. */
(function (root) {
  'use strict';
  const { sin, cos, tan, asin, atan, atan2, sqrt, abs, PI, log, hypot, min, max } = Math;
  const G = 1.4, rad = d => d * PI / 180, deg = r => r * 180 / PI;
  const K = '#1b1b1f', BLUE = '#1f55b5', RED = '#c8202c', GREEN = '#1c7a3a', ORANGE = '#d2600a', GRAY = '#7a7f87';
  const no = m => { throw new Error(m); }, beyond = m => { throw Object.assign(new Error(m), { theory: true }); };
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
  function shock(M, th) {              // the weak oblique shock: { b, M, p }, p = p2/p1; null when it is detached or the flow is subsonic
    if (M <= 1) return null;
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
  const needShock = (M, th) => shock(M, th) || beyond(`The shock is detached: at M = ${fx(M, 2)} the largest turn is ${fx(deg(turn(M, betaMax(M))), 1)}°.`);
  const needFan = (M, th) => fan(M, th) || beyond('The flow cannot expand through such a large angle.');

  /* Shock-expansion theory for a diamond (half angle e; e = 0 is a flat plate) at angle of attack a. */
  function diamond(M, a, e) {
    const one = (th, name) => { const w = wave(M, th) || (th > 0 ? beyond(`The shock on the ${name} side is detached. Raise the Mach number or lower the angles.`) : beyond('The expansion is too strong.')); return w; };
    const f1 = one(e - a, 'upper'), f3 = one(e + a, 'lower');
    if (min(f1.M, f3.M) <= 1.0001) beyond('The flow behind the shock is subsonic, so shock-expansion theory does not apply.');
    const e2 = needFan(f1.M, 2 * e), e4 = needFan(f3.M, 2 * e);
    const f2 = { M: e2.M, p: f1.p * e2.p }, f4 = { M: e4.M, p: f3.p * e4.p };
    // Behind the trailing edge both sides have one direction, d (up is positive), and one pressure.
    const up = -a - e, lo = -a + e;    // directions of the rear faces
    const pu = d => { const w = wave(f2.M, d - up); return w ? f2.p * w.p : Infinity; }, pl = d => { const w = wave(f4.M, lo - d); return w ? f4.p * w.p : Infinity; };
    const d = solve(x => { const u = pu(x), l = pl(x); return u === Infinity ? 1 : l === Infinity ? -1 : u - l; }, -0.8, 0.8);
    if (!(abs(pu(d) - pl(d)) < 1e-6 * (pu(d) + pl(d)))) beyond('The shock at the trailing edge is detached. Raise the Mach number or lower the angles.');
    const t = tan(e), q = G / 2 * M * M;
    const cn = ((f3.p - f1.p) + (f4.p - f2.p)) / 2 / q, ca = (f1.p + f3.p - f2.p - f4.p) * t / 2 / q;
    return { f: [f1, f2, f3, f4], d, up, lo, cp: [f1, f2, f3, f4].map(v => (v.p - 1) / q), cl: cn * cos(a) - ca * sin(a), cd: cn * sin(a) + ca * cos(a) };
  }

  /* ---------- airfoils ---------- */
  // NACA 5-digit camber lines at a design lift coefficient of 0.3 (Jacobs and Pinkerton): [m, k1, k2/k1], by the second and third digits
  const FIVE = { 10: [0.058, 361.4], 20: [0.126, 51.64], 30: [0.2025, 15.957], 40: [0.29, 6.643], 50: [0.391, 3.23], 21: [0.13, 51.99, 0.000764], 31: [0.217, 15.793, 0.00677], 41: [0.318, 6.52, 0.0303], 51: [0.441, 3.191, 0.1355] };
  function camber(code) {              // [height, slope] of the camber line, as functions of x
    if (code.length === 4) {
      const m = +code[0] / 100, p = +code[1] / 10;
      if (!m) return [() => 0, () => 0];
      if (!p) no('A cambered airfoil needs a camber position: the second digit cannot be 0.');
      return [x => (x < p ? m / (p * p) * (2 * p * x - x * x) : m / ((1 - p) ** 2) * (1 - 2 * p + 2 * p * x - x * x)), x => (x < p ? 2 * m / (p * p) * (p - x) : 2 * m / ((1 - p) ** 2) * (p - x))];
    }
    const c = FIVE[+code.slice(1, 3)]; if (!c || !+code[0]) no('This five-digit number is not in the series. The first digit is 1 to 9, and the next two are 10, 20, 30, 40 or 50, or 21, 31, 41 or 51 for a reflexed camber line. Example: 23012.');
    const [m, k1, q] = c, k = k1 / 6 * +code[0] / 2, z = q ? q * (1 - m) ** 3 : 0;
    if (q) return [x => k * ((x < m ? 1 : q) * (x - m) ** 3 - z * x - m ** 3 * x + m ** 3), x => k * ((x < m ? 3 : 3 * q) * (x - m) ** 2 - z - m ** 3)];
    return [x => (x < m ? k * (x ** 3 - 3 * m * x * x + m * m * (3 - m) * x) : k * m ** 3 * (1 - x)), x => (x < m ? k * (3 * x * x - 6 * m * x + m * m * (3 - m)) : -k * m ** 3)];
  }
  function naca(code) {
    if (!/^\d{4,5}$/.test(code)) no('Type a NACA number with four or five digits, such as 2412 or 23012.');
    const t = +code.slice(-2) / 100; if (t < 0.01 || t > 0.4) no('Choose a thickness, the last two digits, from 01 to 40.');
    const [yc, dy] = camber(code), yt = x => 5 * t * (0.2969 * sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
    const side = (x, s) => { const a = atan(dy(x)); return [x - s * yt(x) * sin(a), yc(x) + s * yt(x) * cos(a)]; };
    // from the trailing edge along the lower side to the nose and back along the upper side
    const outline = n => { const X = range(n / 2 + 1, i => (1 + cos(2 * PI * i / n)) / 2); return [...X.map(x => side(x, -1)), ...X.slice(0, -1).reverse().map(x => side(x, 1))]; };
    return about({ label: 'NACA ' + code, yc, side, outline, t, tx: 0.3 });
  }
  function about(n) {                  // the largest camber and where it is
    n.m = 0; n.p = 0; for (let i = 1; i < 400; i++) { const y = n.yc(i / 400); if (abs(y) > abs(n.m)) { n.m = y; n.p = i / 400; } }
    if (abs(n.m) < 2e-4) n.m = 0;
    return n;
  }

  /* Airfoils from coordinate files: Selig order (trailing edge, upper side, nose, lower side) or Lednicer order (the number of
     points on each side, then both sides from the nose back). The chord is the x-axis of the file. */
  const loaded = {};
  function spline(t, y) {              // natural cubic spline through (t, y)
    const n = t.length, m = new Float64Array(n), u = new Float64Array(n);
    for (let i = 1; i < n - 1; i++) { const h = t[i] - t[i - 1], k = t[i + 1] - t[i], g = h / (h + k), q = g * m[i - 1] + 2; m[i] = (g - 1) / q; u[i] = (6 * ((y[i + 1] - y[i]) / k - (y[i] - y[i - 1]) / h) / (h + k) - g * u[i - 1]) / q; }
    m[n - 1] = 0; for (let i = n - 2; i >= 0; i--) m[i] = m[i] * m[i + 1] + u[i];
    return x => { let a = 0, b = n - 1; while (b - a > 1) { const c = (a + b) >> 1; if (t[c] > x) b = c; else a = c; } const h = t[b] - t[a], A = (t[b] - x) / h, B = (x - t[a]) / h; return A * y[a] + B * y[b] + ((A ** 3 - A) * m[a] + (B ** 3 - B) * m[b]) * h * h / 6; };
  }
  function parse(text) {               // { name, pts }: from the trailing edge along the lower side to the nose and back along the upper side
    let name = '', q = [], blocks = [];
    const NUM = /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/;
    text.split(/\r\n|\r|\n/).forEach(l => {
      const w = l.trim().split(/[\s,;]+/).filter(Boolean);
      if (w.length >= 2 && NUM.test(w[0]) && NUM.test(w[1])) q.push([+w[0], +w[1]]); else if (w.length) { if (!q.length && !blocks.length && !name) name = l.trim(); } else if (q.length) { blocks.push(q); q = []; }
    });
    blocks.push(q); q = blocks.flat(); if (q.length < 10) no('This needs at least 10 lines with an x and a y on each.');
    if (q.length > 2000) no('This has more than 2000 points. Use fewer.');
    const [a, b] = q[0];
    if (a > 1.5 && b > 1.5 && a + b === q.length - 1) { const up = q.slice(1, a + 1), lo = q.slice(a + 1); q = [...up.reverse(), ...lo]; }   // Lednicer order
    q = q.filter((p, i) => !i || hypot(p[0] - q[i - 1][0], p[1] - q[i - 1][1]) > 1e-9);
    const xs = q.map(p => p[0]), x0 = min(...xs), c = max(...xs) - x0, y0 = (q[0][1] + q[q.length - 1][1]) / 2; if (!(c > 0)) no('All points have the same x.');
    q = q.map(p => [(p[0] - x0) / c, (p[1] - y0) / c]);
    const i = q.findIndex(p => p[0] === 0); if (i < 3 || q.length - i < 4) no('The points must run from the trailing edge around the nose and back to the trailing edge.');
    if (q[0][0] < 0.9 || q[q.length - 1][0] < 0.9) no('The points must start and end at the trailing edge.');
    if (q.some((p, k) => k && (k <= i ? p[0] > q[k - 1][0] + 0.01 : p[0] < q[k - 1][0] - 0.01))) no('The points are out of order: x must fall to the nose and then rise again.');
    const mean = l => { let s = 0; l.forEach((p, k) => { if (k) s += (p[1] + l[k - 1][1]) / 2 * abs(p[0] - l[k - 1][0]); }); return s; };
    if (mean(q.slice(0, i + 1)) > mean(q.slice(i))) q.reverse();
    return { name, pts: q };
  }
  function foilFrom(name, pts) {
    let q = pts.map(p => p.slice()); const e = q.length - 1, gap = q[e][1] - q[0][1], nose = q.findIndex(p => p[0] === 0);
    q = q.map(([x, y], i) => [x, y + (i < nose ? 1 : -1) * gap / 2 * x]);                          // close a blunt trailing edge
    const xe = (q[0][0] + q[e][0]) / 2, ye = (q[0][1] + q[e][1]) / 2; q[0] = [xe, ye]; q[e] = [xe, ye];
    const s = [0]; for (let i = 1; i <= e; i++) s.push(s[i - 1] + max(1e-9, hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1])));
    const X = spline(s, q.map(p => p[0])), Y = spline(s, q.map(p => p[1]));
    let a = s[nose - 1], b = s[nose + 1]; for (let i = 0; i < 60; i++) { const u = a + (b - a) / 3, w = b - (b - a) / 3; if (X(u) < X(w)) b = w; else a = u; }
    const S = (a + b) / 2, L = s[e], at = t => [X(t), Y(t)];
    const outline = n => [...range(n / 2 + 1, i => at(S * (1 - cos(2 * PI * i / n)) / 2)), ...range(n / 2, i => at(S + (L - S) * (1 - cos(2 * PI * (i + 1) / n)) / 2))];
    const fine = outline(400), lo = fine.slice(0, 201).reverse(), up = fine.slice(200);
    const read = (l, x) => { let i = 1; while (i < l.length - 1 && l[i][0] < x) i++; const [p, r] = [l[i - 1], l[i]], d = r[0] - p[0]; return abs(d) < 1e-12 ? r[1] : p[1] + (r[1] - p[1]) * max(0, min(1, (x - p[0]) / d)); };
    let t = 0, tx = 0; for (let i = 1; i < 200; i++) { const x = i / 200, d = read(up, x) - read(lo, x); if (d < -1e-3) no('The upper and lower sides cross.'); if (d > t) { t = d; tx = x; } }
    if (t < 0.005) no('This airfoil is too thin to compute.');
    return about({ label: name, yc: x => (read(up, x) + read(lo, x)) / 2, side: (x, k) => [x, read(k > 0 ? up : lo, x)], outline, t, tx });
  }
  function load(name, text) {          // returns the value to use as the airfoil: '@' and the name
    const g = parse(text), n = (name || g.name || 'My airfoil').trim().slice(0, 40), code = '@' + n, f = foilFrom(n, g.pts);
    [cache, bases].forEach(o => Object.keys(o).forEach(k => delete o[k])); panels.check(f); loaded[code] = f; return code;
  }
  const foil = code => (code[0] === '@' ? loaded[code] || no('This airfoil is not loaded on this device.') : naca(code));
  function zeroLift(n) {               // thin airfoil theory: alpha at zero lift, (2/pi) times the integral of tan(theta/2) dz
    let s = 0, z = n.yc(0); const N = 2000;
    for (let i = 0; i < N; i++) { const y = n.yc((1 - cos(PI * (i + 1) / N)) / 2); s += tan(PI * (i + 0.5) / N / 2) * (y - z); z = y; }
    return 2 / PI * s;
  }
  /* The panel strengths are linear in the free stream, so an airfoil is solved once, for a stream along x and one along y.
     Any angle of attack is then a sum of the two, which is quick enough to follow a slider. */
  const cache = {}, bases = {};
  const few = (o, n) => { const k = Object.keys(o); if (k.length > n) delete o[k[0]]; };
  function basis(airfoil) {
    const N = airfoil.panels || 140, P = airfoil.outline(N), X = P.map(q => q[0]), Y = P.map(q => q[1]), mid = [];
    for (let j = 0; j < N; j++) { const dx = X[j + 1] - X[j], dy = Y[j + 1] - Y[j], th = atan2(dy, dx); mid.push({ x: (X[j] + X[j + 1]) / 2, y: (Y[j] + Y[j + 1]) / 2, s: hypot(dx, dy), th, c: cos(th), n: sin(th), c2: cos(2 * th), n2: sin(2 * th) }); }
    // influence of panel j on a point (x, y), on the direction th: [n1, n2, t1, t2] for the strengths at its two ends
    const act = (x, y, th, j) => {
      const { s: S, th: tj } = mid[j], dx = x - X[j], dy = y - Y[j];
      const A = -dx * cos(tj) - dy * sin(tj), B = dx * dx + dy * dy, C = sin(th - tj), D = cos(th - tj), E = dx * sin(tj) - dy * cos(tj);
      const F = log(1 + S * (S + 2 * A) / B), g = atan2(E * S, B + A * S), P1 = dx * sin(th - 2 * tj) + dy * cos(th - 2 * tj), Q = dx * cos(th - 2 * tj) - dy * sin(th - 2 * tj);
      const n2 = D + 0.5 * Q * F / S - (A * C + D * E) * g / S, t2 = C + 0.5 * P1 * F / S + (A * D - C * E) * g / S;
      return [0.5 * D * F + C * g - n2, n2, 0.5 * C * F - D * g - t2, t2];
    };
    const M = range(N + 1, () => new Float64Array(N + 3)), T = range(N, () => new Float64Array(N + 1));
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) { const v = i === j ? [-1, 1, PI / 2, PI / 2] : act(mid[i].x, mid[i].y, mid[i].th, j); M[i][j] += v[0]; M[i][j + 1] += v[1]; T[i][j] += v[2]; T[i][j + 1] += v[3]; }
      M[i][N + 1] = mid[i].n; M[i][N + 2] = -mid[i].c;
    }
    M[N][0] = M[N][N] = 1;             // Kutta condition
    for (let c = 0; c <= N; c++) {     // Gauss elimination with pivoting
      let b = c; for (let r = c + 1; r <= N; r++) if (abs(M[r][c]) > abs(M[b][c])) b = r;
      [M[c], M[b]] = [M[b], M[c]];
      for (let r = c + 1; r <= N; r++) { const f = M[r][c] / M[c][c]; if (f) for (let k = c; k <= N + 2; k++) M[r][k] -= f * M[c][k]; }
    }
    const G = [1, 2].map(m => {        // the strengths for each stream
      const g = new Float64Array(N + 1);
      for (let r = N; r >= 0; r--) { let s = M[r][N + m]; for (let k = r + 1; k <= N; k++) s -= M[r][k] * g[k]; g[r] = s / M[r][r]; }
      return g;
    });
    const V = G.map((g, m) => mid.map((q, i) => { let v = m ? q.n : q.c; for (let j = 0; j <= N; j++) v += T[i][j] * g[j]; return v; }));   // along each panel
    return { N, P, X, Y, mid, G, V };
  }
  function panels(code, alpha, given) {   // alpha in radians
    const key = code + '|' + alpha; if (!given && cache[key]) return cache[key];
    let b = !given && bases[code]; if (given) b = given.base; if (!b) { b = basis(given || foil(code)); if (given) given.base = b; else { bases[code] = b; few(bases, 12); } }
    const { N, X, Y, mid, G, V } = b, ca = cos(alpha), sa = sin(alpha), g = G[0].map((q, j) => q * ca + G[1][j] * sa);
    const pts = mid.map((m, i) => { const v = V[0][i] * ca + V[1][i] * sa; return { x: m.x, y: m.y, th: m.th, s: m.s, cp: 1 - v * v, up: i >= N / 2 }; });
    let cx = 0, cy = 0; pts.forEach(q => { cx += q.cp * q.s * sin(q.th); cy -= q.cp * q.s * cos(q.th); });
    let gam = 0; mid.forEach((m, j) => { gam += (g[j] + g[j + 1]) / 2 * m.s; });
    const at = (x, y) => {             // the velocity at a point: act() for th = 0 and th = 90 degrees, tangential parts only
      let u = ca, v = sa;
      for (let j = 0; j < N; j++) {
        const { s: S, c, n, c2, n2 } = mid[j], dx = x - X[j], dy = y - Y[j], A = -dx * c - dy * n, B = dx * dx + dy * dy, E = dx * n - dy * c;
        const F = log(1 + S * (S + 2 * A) / B) / 2, h = atan2(E * S, B + A * S), p = dx * c2 + dy * n2, q = dy * c2 - dx * n2;
        const u2 = -n + (q * F + (A * c + n * E) * h) / S, v2 = c + (p * F + (A * n - c * E) * h) / S;
        u += (-n * F - c * h - u2) * g[j] + u2 * g[j + 1]; v += (c * F - n * h - v2) * g[j] + v2 * g[j + 1];
      }
      return [u, v];
    };
    const out = { pts, at, outline: b.P, cl: cy * ca - cx * sa, clGamma: 4 * PI * gam }; if (given) return out;
    cache[key] = out; few(cache, 20); return out;
  }
  panels.check = f => { const s = panels('', 0.05, f), d = abs(s.cl - s.clGamma); if (!(d < 0.05) || s.pts.some(q => !(abs(q.cp) < 60))) no('The pressure on this airfoil cannot be computed. Check for stray or uneven points.'); };   // lift from the pressures and from the circulation must agree

  /* ---------- drawing ---------- */
  let measure = (t, size) => t.length * size * 0.55;
  class Fig {
    constructor(held) { this.m = []; this.held = held; this.next = held ? held.slice() : []; }
    // The end of an axis. While values are changed on a slide the axis must not follow every step, or the curve would seem to
    // stand still: it then changes only when the curve no longer fits or has become small. held[i] is how far axis i reached before.
    reach(i, x) { if (!this.held) return x; const h = this.held[i]; return (this.next[i] = h != null && h >= x - 1e-9 && x > h / 3 ? h : level(x)); }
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
    key(x, y, rows) { rows.forEach(([t, o], i) => this.line([[x, y + i * 40], [x + 56, y + i * 40]], o).text(x + 70, y + i * 40, t, { at: 0, size: 26, c: o.c })); return this; }
    box(p, o) { return this.line([...p, p[0]], { w: 3, dash: 'dash', c: ORANGE, ...o }); }   // a control volume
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
  const level = x => { const k = 10 ** Math.floor(Math.log10(x)); return +(k * [1, 1.5, 2, 3, 4, 6, 8, 10].find(m => m * k >= x - 1e-9)).toPrecision(3); };
  const nice = x => { const k = 10 ** Math.floor(Math.log10(x)), m = x / k; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * k; };
  const ticks = (a, b, st) => range(Math.floor((b - a) / st + 1e-6) + 1, i => +(a + i * st).toFixed(6));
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
  let flat = null;
  function blasius() {                 // 2f''' + f f'' = 0: u/Ue at steps h of eta, the 0.99 edge, and the displacement and momentum thicknesses, all in x/sqrt(Re)
    if (flat) return flat;
    let s = [0, 0, 0.332057], u = [[0, 0]], edge = 0, d1 = 0, d2 = 0; const h = 0.01, D = s => [s[1], s[2], -s[0] * s[2] / 2], go = (s, k, t) => s.map((x, i) => x + k[i] * t);
    for (let i = 1; i <= 800; i++) { const a = D(s), b = D(go(s, a, h / 2)), c = D(go(s, b, h / 2)), d = D(go(s, c, h)), o = s[1]; s = s.map((x, j) => x + h / 6 * (a[j] + 2 * b[j] + 2 * c[j] + d[j])); u.push([i * h, s[1]]); if (!edge && s[1] >= 0.99) edge = i * h; d1 += h * (2 - o - s[1]) / 2; d2 += h * (o * (1 - o) + s[1] * (1 - s[1])) / 2; }
    return (flat = { u, h, edge, d1, d2 });
  }
  const num = (name, label, v, lo, hi, step, slide) => ({ name, label, v, lo, hi, step, slide });   // slide = [from, to, step] of its slider, where that differs
  const CODE = { name: 'code', label: 'Airfoil', v: '2412', text: true }, ALPHA = (v, lo = -12, hi = 16) => num('a', 'α, degrees', v, lo, hi, 1, [lo, hi, 0.5]), MACH = (v, lo = 1.05) => num('M', 'Mach number', v, lo, 20, 0.1, [lo, 5, 0.05]);
  const list = [];
  const add = (id, group, name, params, make) => list.push({ id, group, name, params, make });
  const AIR = 'Airfoils', WING = 'Wings', POT = 'Incompressible flow', VOL = 'Control volumes', SUP = 'Shocks and expansions', DUCT = 'Nozzles and charts';

  add('airfoil', AIR, 'Airfoil', [CODE, ALPHA(0), { name: 'chord', label: 'Chord line', v: false }, { name: 'camber', label: 'Camber line', v: false }], (f, v) => {
    const n = foil(v.code), a = rad(v.a), at = p => poly(p, [0, 0], a, 760);
    f.line(at(n.outline(100)), BODY);
    if (v.chord) f.line(at([[0, 0], [1, 0]]), { w: 2.5, dash: 'dash' });
    if (v.camber && n.m) f.line(at(range(41, i => [i / 40, n.yc(i / 40)])), { w: 2.5, c: RED });
    return `${n.label}, thickness ${fx(n.t * 100, 1)}%${n.m ? `, camber ${fx(n.m * 100, 1)}%` : ', symmetric'}.`;
  });
  add('names', AIR, 'Airfoil nomenclature', [{ ...CODE, v: '4415' }], (f, v) => {
    const n = foil(v.code), at = p => poly(p, [0, 0], 0, 900), one = (x, y) => at([[x, y]])[0];
    f.line(at(n.outline(100)), BODY).line(at([[0, 0], [1, 0]]), { w: 3, dash: 'dash' });
    if (n.m) f.line(at(range(41, i => [i / 40, n.yc(i / 40)])), { w: 3, c: RED });
    let u = one(...n.side(n.tx, 1)), l = one(...n.side(n.tx, -1)); f.double(u, l, { w: 3, c: BLUE });
    f.text(u[0], u[1] - 60, 'Maximum thickness', { c: BLUE }).line([[u[0], u[1] - 38], [u[0], u[1] - 6]], { w: 2, c: BLUE });
    if (n.m) { const q = one(0.62, n.yc(0.62)); f.line([q, [q[0] + 70, q[1] - 110]], { w: 2, c: RED }).text(q[0] + 80, q[1] - 126, 'Mean camber line', { c: RED, at: 0 }); }
    const c = one(0.72, 0); f.line([c, [c[0] + 30, c[1] + 82]], { w: 2 }).text(c[0] + 36, c[1] + 100, 'Chord line', { at: 0 });
    f.text(-16, 0, 'Leading edge', { at: 1 }).text(916, 0, 'Trailing edge', { at: 0 });
    f.double([0, 190], [900, 190], { w: 3 }).text(450, 222, 'Chord, c');
    return n.m ? `Camber ${fx(n.m * 100, 1)}% of the chord at ${fx(n.p, 2)}c, thickness ${fx(n.t * 100, 1)}% at ${fx(n.tx, 2)}c.` : `Symmetric, thickness ${fx(n.t * 100, 1)}% at ${fx(n.tx, 2)}c.`;
  });
  add('forces', AIR, 'Forces on an airfoil', [CODE, ALPHA(10, 0, 25), num('ld', 'L/D', 2.5, 0.5, 20, 0.5)], (f, v) => {
    const a = rad(v.a), S = 760, o = [0, 0], at = p => poly(p, o, a, S), q = at([[0.25, 0]])[0], L = 320, D = L / v.ld, N = L * cos(a) + D * sin(a), A = -L * sin(a) + D * cos(a);
    f.line(at(foil(v.code).outline(100)), BODY).line(at([[-0.26, 0], [1.05, 0]]), { w: 2.5, dash: 'dash' });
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
    return `Inviscid and incompressible, from a panel method: c_l = ${fx(s.cl, 3)}. No separation is modeled.${stalls(v)}`.replace('c_l', 'cl');
  });
  const stalls = v => (abs(v.a) > 12 ? ' At such an angle most real airfoils have stalled, which inviscid theory cannot show.' : '');
  function cpAxes(f, top, low) {
    const step = top - low > 9 ? 2 : top - low > 4.5 ? 1 : 0.5, yt = []; for (let y = low; y <= top + 1e-9; y += step) yt.push(+y.toFixed(2));
    const P = f.axes({ x: 0, y: 0, w: 680, h: 420, xr: [0, 1], yr: [low, top], xt: [0, 0.2, 0.4, 0.6, 0.8, 1], yt: [], xl: 'x/c', yl: 'C_p', zero: true });
    yt.forEach(y => { const q = P(0, y); f.line([q, [q[0] - 9, q[1]]], { w: 3 }).text(-16, q[1], fx(-y, 1), { size: 24, at: 1 }); });   // −Cp upward
    return P;
  }
  add('cp', AIR, 'Pressure distribution, Cp', [CODE, ALPHA(6)], (f, v) => {
    const s = panels(v.code, rad(v.a)), up = s.pts.filter(q => q.up), lo = s.pts.filter(q => !q.up).reverse(), most = max(...s.pts.map(q => -q.cp));
    const P = cpAxes(f, f.reach(0, max(1, Math.ceil(most * 2 + 0.2) / 2)), -1), go = l => l.map(q => P(q.x, -q.cp));
    f.line(go(up), { c: BLUE }).line(go(lo), { c: RED });
    const pick = (l, x) => l.reduce((b, q) => (abs(q.x - x) < abs(b.x - x) ? q : b)), a = pick(up, 0.55), b = pick(lo, 0.55), hi = -a.cp >= -b.cp;
    f.text(P(a.x, 0)[0], P(0, -a.cp)[1] + (hi ? -34 : 36), 'Upper surface', { c: BLUE, size: 26, at: hi ? 0.15 : 0.5 }).text(P(b.x, 0)[0], P(0, -b.cp)[1] + (hi && P(0, -b.cp)[1] < 365 ? 32 : -30), 'Lower surface', { c: RED, size: 26 });
    f.line(poly(foil(v.code).outline(80), [0, 560], 0, 680), BODY);
    return `${foil(v.code).label} at α = ${String(v.a).replace("-", "−")}°: cl = ${fx(s.cl, 3)}, lowest Cp = ${fx(-most, 2)}. Inviscid and incompressible, from a panel method. Negative Cp is up.${stalls(v)}`;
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
    return `Length is proportional to |Cp|. Blue points away from the surface where p < p∞, red points toward it where p > p∞. cl = ${fx(s.cl, 3)}, inviscid.${stalls(v)}`;
  });
  add('cla', AIR, 'Lift curve, cl and α', [CODE, { name: 'thin', label: 'Thin airfoil theory', v: true }, { name: 'stall', label: 'Stall (illustrative)', v: true }, num('top', 'cl,max for the stall', 1.6, 0.5, 3, 0.1)], (f, v) => {
    const n = foil(v.code), A = panels(v.code, 0).clGamma, B = (panels(v.code, 0.1).clGamma - A * cos(0.1)) / sin(0.1), a0 = -atan(A / B), cl = a => A * cos(a) + B * sin(a), t0 = zeroLift(n);
    const lo = -10, hi = 20, top = max(2, Math.ceil(v.top * 2 + 0.5) / 2), low = min(-0.5, Math.floor(cl(rad(-8)) * 2) / 2), to = c => a0 + asin(c / hypot(A, B));   // to: the angle at a given lift
    const P = f.axes({ x: 0, y: 0, w: 640, h: 440, xr: [lo, hi], yr: [low, top], xt: ticks(lo, hi, 5), yt: ticks(low, top, 0.5), dx: 0, dy: 1, xl: 'α, degrees', yl: 'c_l', zero: true }), Q = a => P(deg(a), cl(a));
    const c1 = v.stall ? 0.8 * v.top : top, a1 = min(rad(hi), to(c1)), rows = [['Panel method, inviscid', { c: BLUE }]];
    if (v.thin) { const e = min(rad(hi), t0 + top / (2 * PI)), s = max(rad(lo), t0 + low / (2 * PI)); f.line([s, e].map(a => P(deg(a), 2 * PI * (a - t0))), { c: GREEN, w: 3, dash: 'dash' }); rows.push(['Thin airfoil theory', { c: GREEN, w: 3, dash: 'dash' }]); }
    f.line(range(31, i => { const s = max(rad(lo), to(low)); return Q(s + (a1 - s) * i / 30); }), { c: BLUE });
    let say = '';
    if (v.stall) {                     // a parabola that leaves the inviscid curve smoothly and peaks at cl,max
      const k = A * -sin(a1) + B * cos(a1), as = a1 + 2 * (v.top - cl(a1)) / k, y = a => v.top - (v.top - cl(a1)) * ((a - as) / (as - a1)) ** 2, end = min(rad(hi), as + (as - a1) * 1.2);
      if (deg(a1) < hi) f.line(range(31, i => { const a = a1 + (end - a1) * i / 30; return P(deg(a), y(a)); }), { c: RED, dash: 'dash' }); rows.push(['Stall, illustrative', { c: RED, dash: 'dash' }]);
      const q = P(deg(as), v.top); if (deg(as) < hi) { f.line([[0, q[1]], q], { w: 2, dash: 'dash', c: GRAY }).text(16, q[1] - 24, 'c_{l,max}', { size: 26, at: 0 }); }
      say = ` The stall is a sketch that peaks at the cl,max you set; it is not computed.`;
    }
    const z = P(deg(a0), 0); f.dot(z).text(z[0] - 12, z[1] - 28, 'α_{L=0}', { size: 26, at: 1 }).key(730, 60, rows);
    return `${n.label}, inviscid: slope ${fx(B, 2)} per rad (${fx(rad(B), 3)} per degree), zero lift at ${fx(deg(a0), 2)}°.${v.thin ? ` Thin airfoil theory: 2π per rad, ${fx(deg(t0), 2)}°.` : ''}${say}`;
  });
  add('cpaxes', AIR, 'Empty Cp axes', [num('top', 'Largest −Cp', 3, 1, 10, 0.5)], (f, v) => { cpAxes(f, v.top, -1); return 'Axes to draw a pressure distribution on, with negative Cp up.'; });

  add('wing', WING, 'Elliptic lift distribution', [], f => {
    const b = 380, H = 230, e = x => -H * sqrt(max(0, 1 - (x / b) ** 2));
    f.line(range(81, i => { const x = -b * cos(PI * i / 80); return [x, e(x)]; }), { c: BLUE });
    range(13, i => -b + (i + 1) * b / 7).forEach(x => f.arrow([x, 0], [x, e(x)], { w: 3, c: BLUE }));
    f.line([[-b, 0], [b, 0]], { w: 9 }).text(-b, 36, '−b/2').text(b, 36, 'b/2').arrow([0, 0], [0, -H - 70], { w: 3 }).text(20, -H - 60, 'Γ(y)', { at: 0 }).text(-16, -H - 24, 'Γ_0', { at: 1 }).arrow([b + 20, 0], [b + 90, 0], { w: 3 }).text(b + 104, 0, 'y', { at: 0 });
    return 'Γ(y) = Γ₀ √(1 − (2y/b)²): constant downwash and the least induced drag, C_L²/(πAR).'.replace('C_L', 'CL');
  });
  add('horseshoe', WING, 'Horseshoe vortex and downwash', [{ name: 'w', label: 'Downwash arrows', v: true }], (f, v) => {
    const b = 560, L = 640, P = (x, y, z) => [x * 0.94 + y * 0.52, x * 0.2 - y * 0.5 - z], s = b / 2;   // x downstream, y to the right wing tip, z up
    const go = (p, q, o) => { const m = [p[0] + (q[0] - p[0]) * 0.55, p[1] + (q[1] - p[1]) * 0.55]; f.line([p, q], { w: 6, ...o }).arrow([p[0] + (q[0] - p[0]) * 0.45, p[1] + (q[1] - p[1]) * 0.45], m, { w: 6, ...o }); };
    go(P(L, -s, 0), P(0, -s, 0), { c: BLUE }); go(P(0, -s, 0), P(0, s, 0), { c: BLUE }); go(P(0, s, 0), P(L, s, 0), { c: BLUE });
    // the sense of rotation: right-handed about the arrows on the vortex
    const ring = pt => { const l = range(31, i => pt(-0.3 + i / 30 * 1.7 * PI)); f.line(l.slice(0, -4), { w: 3 }).arrow(l[26], l[30], { w: 3 }); };
    ring(t => P(L * 0.8, s + 44 * cos(t), 44 * sin(t))); ring(t => P(L * 0.8, -s + 44 * cos(t), -44 * sin(t)));
    if (v.w) [-0.8, -0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.8].forEach(e => f.arrow(P(0, e * s, 0), P(0, e * s, -42 / (1 - e * e)), { w: 3, c: RED }));
    const c = P(0, 0, 0), t = P(L, s, 0), u = P(L, -s, 0); f.text(c[0] - 34, c[1] - 34, 'Γ').text(t[0] + 14, t[1], 'Γ', { at: 0 }).text(u[0] + 14, u[1], 'Γ', { at: 0 });
    if (v.w) { const q = P(0, -0.8 * s, -42 / 0.36); f.text(q[0] - 14, q[1] + 6, 'w(y)', { c: RED, at: 1 }); }
    const d = P(L * 0.62, s, 0), e = P(L * 0.5, -s, 0), B = P(0, s, 0); f.text(d[0], d[1] - 62, 'Trailing vortex').text(e[0] - 10, e[1] + 44, 'Trailing vortex').text(B[0] - 20, B[1] - 20, 'Bound vortex', { at: 1 });
    [-0.75, 0.35].forEach((y, i) => { const p = P(-330, y * s, 0), q = P(-190, y * s, 0); f.arrow(p, q, { c: GREEN }); if (i) f.text((p[0] + q[0]) / 2 - 10, (p[1] + q[1]) / 2 - 36, 'V_∞', { c: GREEN }); });
    return 'Along the bound vortex w(y) = −(Γ/4π) b / ((b/2)² − y²): −Γ/(πb) at midspan and unbounded at the tips. The arrows are to scale. L = ρV∞Γb.';
  });
  add('downwash', WING, 'Downwash along the span', [{ name: 'ell', label: 'Elliptic lift distribution', v: true }], (f, v) => {
    const P = f.axes({ x: 0, y: 0, w: 680, h: 400, xr: [-1, 1], yr: [-8, 0], xt: [-1, -0.5, 0, 0.5, 1], yt: [-8, -6, -4, -2, 0], dy: 0, xl: '2y/b', yl: 'w / (Γ_0/πb)' }), e = sqrt(1 - 1 / 8);
    f.line(range(81, i => { const y = e * sin(PI / 2 * (i / 40 - 1)); return P(y, -1 / (1 - y * y)); }), { c: BLUE });
    if (v.ell) f.line([P(-1, -PI / 2), P(1, -PI / 2)], { c: RED, dash: 'dash' });
    f.key(200, 250, [['One horseshoe vortex', { c: BLUE }], ...(v.ell ? [['Elliptic distribution', { c: RED, dash: 'dash' }]] : [])]);
    return `One horseshoe vortex: w = −(Γ₀/πb) / (1 − (2y/b)²).${v.ell ? ' Elliptic distribution with the same Γ₀ at midspan: w = −Γ₀/(2b), constant.' : ''} At the lifting line, which is the wing.`;
  });
  add('induced', WING, 'Induced angle and induced drag', [{ ...CODE }, num('a', 'α, degrees', 14, 6, 20, 1, [6, 20, 0.5]), num('i', 'αi, degrees', 6, 2, 12, 1, [2, 12, 0.5])], (f, v) => {
    if (v.i >= v.a) beyond('Choose αi smaller than α, so that the wing still makes lift.');
    const a = rad(v.a), i = rad(v.i), S = 640, q = [0, 0], at = p => poly(p.map(([x, y]) => [x - 0.25, y]), q, a, S), ray = (r, t) => [r * cos(t), -r * sin(t)];
    f.line(at(foil(v.code).outline(100)), BODY);
    [[PI, GREEN], [PI - i, BLUE], [PI - a, K]].forEach(([t, c]) => f.line([q, ray(620, t)], { w: 2.5, dash: 'dash', c })); f.line(at([[0, 0], [1, 0]]), { w: 2.5, dash: 'dash' });
    const lab = (r, t0, t1, t, c, tm = (t0 + t1) / 2) => { f.arc(q, r, PI - t1, PI - t0, { c }); const m = ray(r + 14, PI - tm); f.text(m[0], m[1], t, { at: 1, c, size: 28 }); };
    lab(410, 0, i, 'α_i', BLUE); lab(300, i, a, 'α_{eff}', K); lab(530, 0, a, 'α', K, (i + a) / 2);
    const V = 230, o = [-960, -40]; f.arrow(o, [o[0] + V, o[1]], { c: GREEN }).text(o[0] + V / 2, o[1] - 30, 'V_∞', { c: GREEN }).arrow([o[0] + V, o[1]], [o[0] + V, o[1] + V * tan(i)], { c: RED }).text(o[0] + V + 16, o[1] + V * tan(i) / 2, 'w', { c: RED, at: 0 }).arrow(o, [o[0] + V, o[1] + V * tan(i)], { c: BLUE }).text(o[0] + V / 2, o[1] + V * tan(i) + 26, 'Local wind', { c: BLUE, size: 26 });
    const L = 330, e = ray(L, PI / 2 - i), u = [0, e[1]]; f.line([q, u], { w: 2.5, dash: 'dash', c: GRAY }).arrow(q, e, { w: 6, c: BLUE }).text(e[0] + 16, e[1] + 24, 'L′', { c: BLUE, at: 0 }).arrow(u, e, { c: RED }).text(e[0] / 2, e[1] - 30, 'D_i′', { c: RED }).dot(q);
    return 'αeff = α − αi and Di′ = L′ sin αi: the lift is normal to the local wind. The angles are drawn larger than usual. For an elliptic distribution αi = CL/(πAR).';
  });
  add('swept', WING, 'Swept wing', [num('s', 'Leading-edge sweep Λ, degrees', 35, 0, 70, 1), num('AR', 'Aspect ratio', 6, 1, 14, 0.5), num('tr', 'Taper ratio ct/cr', 0.4, 0, 1, 0.1, [0, 1, 0.05]), num('M', 'Mach number', 0.85, 0.1, 5, 0.05, [0.1, 3, 0.05])], (f, v) => {
    const L = rad(v.s), s = 330, cr = 4 * s / (v.AR * (1 + v.tr)), x = s * tan(L), ct = v.tr * cr, le = y => [y * tan(L), -y], Mn = v.M * cos(L), far = max(cr, x + ct);
    f.line([[0, 0], [x, -s], [x + ct, -s], [cr, 0], [x + ct, s], [x, s], [0, 0]], BODY).line([[-60, 0], [far + 60, 0]], { w: 2, dash: 'dash', c: GRAY });
    if (v.s) { f.line([[0, 0], [0, -s]], { w: 2.5, dash: 'dash' }); const m = PI / 2 - L / 2; f.arc([0, 0], 235, PI / 2 - L, PI / 2).text(262 * cos(m), -262 * sin(m), 'Λ'); }
    const V = 210, p = le(-s * 0.72), q = [p[0] - V, p[1]], n = [cos(L), -sin(L)], c = [q[0] + V * cos(L) * n[0], q[1] + V * cos(L) * n[1]];   // on the lower half, the normal to the edge points up and downstream
    f.arrow(q, p, { c: GREEN }).text(q[0] - 14, q[1], 'V_∞', { c: GREEN, at: 1 });
    if (v.s) { f.arrow(q, c, { c: RED }).text((q[0] + c[0]) / 2 - 20, (q[1] + c[1]) / 2 - 30, 'V_∞ cos Λ', { c: RED, at: 1, size: 26 }).arrow(c, p, { c: BLUE }); const m = [(c[0] + p[0]) / 2, (c[1] + p[1]) / 2]; f.text(m[0] + 22, m[1] - 6, 'V_∞ sin Λ', { c: BLUE, at: 0, size: 26 }); }
    f.double([far + 100, -s], [far + 100, s], { w: 3 }).text(far + 116, 0, 'b', { at: 0 });
    let say = `Normal to the leading edge: M∞ cos Λ = ${fx(Mn, 2)}.`;
    if (v.M > 1) { const u = mu(v.M), l = min(far + 80, (s + 70) / tan(u)); [1, -1].forEach(k => f.line([[0, 0], [l, k * l * tan(u)]], { c: ORANGE, w: 4, dash: 'dash' })); f.text(l + 10, -l * tan(u) - 14, 'Mach line', { c: ORANGE, at: 0, size: 26 }); say += ` The leading edge is ${Mn < 1 ? 'subsonic: it lies behind the Mach line' : 'supersonic: it lies ahead of the Mach line'} (μ = ${fx(deg(u), 1)}°).`; }
    return `${say} Quarter-chord sweep ${fx(deg(atan(tan(L) - (1 - v.tr) / (v.AR * (1 + v.tr)))), 1)}°. AR = b²/S = ${fx(v.AR, 1)}, drawn to scale.`;
  });
  add('polar', WING, 'Drag polar', [num('d0', 'CD,0', 0.02, 0.002, 0.2, 0.002, [0.002, 0.1, 0.001]), num('AR', 'Aspect ratio', 8, 1, 40, 0.5, [1, 20, 0.5]), num('e', 'Oswald efficiency e', 0.85, 0.3, 1, 0.05, [0.3, 1, 0.01]), num('top', 'Largest CL shown', 1.4, 0.4, 3, 0.1)], (f, v) => {
    const k = 1 / (PI * v.e * v.AR), cd = c => v.d0 + k * c * c, best = sqrt(v.d0 / k), ld = best / (2 * v.d0), far = f.reach(0, cd(v.top)), st = nice(far / 4.5), right = Math.ceil(far / st - 1e-9) * st, top = Math.ceil(v.top / 0.2 + 0.5 - 1e-9) * 0.2;
    const P = f.axes({ x: 0, y: 0, w: 640, h: 440, xr: [0, right], yr: [0, top], xt: ticks(0, right, st), yt: ticks(0, top, top > 2 ? 0.4 : 0.2), dx: max(1, -Math.floor(Math.log10(st) + 1e-9)), dy: 1, xl: 'C_D', yl: 'C_L' });
    f.line(range(61, i => { const c = v.top * i / 60; return P(cd(c), c); }), { c: BLUE }).line([P(v.d0, 0), P(v.d0, v.top)], { w: 2, dash: 'dash', c: GRAY });
    const z = P(v.d0, 0); f.text(z[0] + 14, z[1] - 24, 'C_{D,0}', { at: 0, size: 26 });
    const g = P(cd(v.top * 0.9), v.top * 0.9), h = P(v.d0, v.top * 0.9); if (g[0] - h[0] > 160) f.double(h, g, { w: 2.5, c: RED }).text((g[0] + h[0]) / 2, h[1] - 26, 'C_{D,i}', { c: RED, size: 26 });
    if (best <= v.top) { const m = min(right, top / ld), t = P(2 * v.d0, best); f.line([P(0, 0), P(m, m * ld)], { w: 3, dash: 'dash', c: ORANGE }).dot(t, { c: ORANGE }).text(t[0] + 22, t[1] + 20, '(L/D)_{max}', { c: ORANGE, at: 0, size: 26 }); }
    return `Parabolic model CD = CD,0 + CL²/(πeAR); CD,0 and e are inputs, not computed, and stall is not modeled. (L/D)max = ${fx(ld, 1)} at CL = ${fx(best, 3)}, CD = 2CD,0 = ${fx(2 * v.d0, 3)}${best > v.top ? ' (above the CL shown)' : ''}.`;
  });

  add('cylinder', POT, 'Flow over a cylinder', [num('k', 'Γ / (4πV∞R)', 0, 0, 2, 0.1, [0, 2, 0.05])], (f, v) => {
    const k = v.k, R = 130, vel = (x, y) => { const r2 = x * x + y * y; return [1 - (x * x - y * y) / (r2 * r2) + 2 * k * y / r2, -2 * x * y / (r2 * r2) - 2 * k * x / r2]; };
    range(14, i => -2.6 + i * 0.4).forEach(y => { const l = stream(vel, [-3.2, y], q => q[0] > 3.2 || q[0] < -3.4 || abs(q[1]) > 4, 0.03, (a, b) => a * a + b * b < 1); if (l.length > 60) f.line(cut(l, 4).map(q => [q[0] * R, -q[1] * R]), { w: 3, c: GREEN }); });
    f.line(range(73, i => [R * cos(i * PI / 36), R * sin(i * PI / 36)]), BODY);
    (k <= 1 ? [[sqrt(1 - k * k), -k], [-sqrt(1 - k * k), -k]] : [[0, -k - sqrt(k * k - 1)]]).forEach(p => f.dot([p[0] * R, -p[1] * R], { c: RED }));
    f.arrow([-570, 0], [-450, 0], { c: GREEN }).text(-510, -30, 'V_∞', { c: GREEN }); if (k) f.text(0, 0, 'Γ', { size: 40 });
    return `Potential flow, clockwise circulation. Red: stagnation point${k < 1 ? 's' : ''}${k > 1 ? ', off the surface' : ''}. Lift per unit span is ρV∞Γ.`;
  });
  add('cylcp', POT, 'Cp around a cylinder', [num('k', 'Γ / (4πV∞R)', 0, 0, 1, 0.1, [0, 1, 0.05])], (f, v) => {
    const cp = t => 1 - (2 * sin(t) + 2 * v.k) ** 2, low = -f.reach(0, -Math.floor(1 - 4 * (1 + v.k) ** 2)), st = low < -8 ? 3 : 1, yt = []; for (let y = 1; y >= low; y -= st) yt.push(y);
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
    const { u, h, edge } = blasius();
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

  add('cone', SUP, 'Mach waves from a moving source', [num('M', 'Mach number', 2, 0, 5, 0.1, [0, 5, 0.05])], (f, v) => {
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
  add('oblique', SUP, 'Oblique shock at a corner', [MACH(2), num('th', 'θ, degrees', 15, 1, 45, 1, [1, 45, 0.5])], (f, v) => {
    const th = rad(v.th), s = needShock(v.M, th), L = 460, H = 400, k = min(L / cos(s.b), H / sin(s.b));
    f.wall([-380, 0], [0, 0]).wall([0, 0], [L * cos(th), -L * sin(th)]).line([[0, 0], [k * cos(s.b), -k * sin(s.b)]], { c: RED, w: 6 });
    [70, 150, 230].forEach(y => { const x = y / tan(s.b), l = max(60, (L - x) * 0.9 / cos(th)); if (x < L - 40) f.line([[-380, -y], [x, -y]], { w: 3, c: GREEN }).arrow([x, -y], [x + l * cos(th), -y - l * sin(th)], { w: 3, c: GREEN }); });
    f.line([[0, 0], [L, 0]], { w: 2, dash: 'dash', c: GRAY }).arc([0, 0], 250, 0, th).text(264, -250 * tan(th / 2), 'θ', { at: 0 }).arc([0, 0], 180, 0, s.b).text(138 * cos((s.b + th) / 2), -138 * sin((s.b + th) / 2), 'β');
    f.text(-250, -290, `M_1 = ${fx(v.M, 2)}`).text(L * cos(th) + 24, -L * sin(th) - 20, `M_2 = ${fx(s.M, 2)}`, { at: 0 });
    return `Weak shock: β = ${fx(deg(s.b), 2)}°, M₂ = ${fx(s.M, 4)}, p₂/p₁ = ${fx(s.p, 4)}. Largest turn at this Mach number: ${fx(deg(turn(v.M, betaMax(v.M))), 1)}°.`;
  });
  add('expansion', SUP, 'Expansion fan at a corner', [MACH(2), num('th', 'θ, degrees', 20, 1, 60, 1, [1, 60, 0.5])], (f, v) => {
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
  add('reflect', SUP, 'Shock reflection from a wall', [MACH(3), num('th', 'θ, degrees', 12, 1, 30, 1, [1, 30, 0.5])], (f, v) => {
    const th = rad(v.th), a = needShock(v.M, th), b = shock(a.M, th) || beyond(`No regular reflection: at M₂ = ${fx(a.M, 2)} the flow cannot turn back through ${v.th}°. A Mach reflection forms.`), H = 300;
    const x = H / tan(a.b), r = b.b - th;                                       // the reflected shock's angle to the wall
    const n = H / (tan(r) + tan(th)), top = min(n, 560), end = max(x + top, 520);   // where it meets the wedge surface
    f.wall([-240, 0], [0, 0]).wall([0, 0], [end * 0.98, -end * 0.98 * tan(th)]).wall([-240, -H], [end, -H], { flip: true });
    const y1 = tan(a.b), X = H / y1, meet = (H + X * tan(r)) / (tan(r) + tan(th));   // reflected: y = H - (x - X) tan r; wedge: y = x tan th
    f.line([[0, 0], [X, -H]], { c: RED, w: 6 }).line([[X, -H], [min(meet, end), -(H - (min(meet, end) - X) * tan(r))]], { c: RED, w: 6 });
    const m = min(meet, end); f.text(-130, -H / 2, `M_1 = ${fx(v.M, 2)}`).text((X + m) / 3, -(H + m * tan(th)) / 3, `M_2 = ${fx(a.M, 2)}`, { size: 26 }).text(max(m, X) + 20, -H * 0.8, `M_3 = ${fx(b.M, 2)}`, { size: 26, at: 0 });
    return `β₁ = ${fx(deg(a.b), 1)}°, then β₂ = ${fx(deg(b.b), 1)}° from the flow in region 2, or Φ = β₂ − θ = ${fx(deg(r), 1)}° from the wall. p₃/p₁ = ${fx(a.p * b.p, 2)}.`;
  });
  const DIA = [MACH(3), ALPHA(5, 0, 25), num('e', 'Half angle ε, degrees', 10, 0, 25, 1, [0, 25, 0.5])];
  const waves = (f, v, S = 420) => {
    const a = rad(v.a), e = rad(v.e), s = diamond(v.M, a, e), at = p => poly(p, [0, 0], a, S), h = tan(e) / 2, [le, up, te, lo] = at([[0, 0], [0.5, h], [1, 0], [0.5, -h]]);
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
  };
  add('plate', SUP, 'Flat plate: shock and expansion', [MACH(3), ALPHA(10, 1, 30)], (f, v) => {
    const a = rad(v.a), S = 640, s = diamond(v.M, a, 0), say = waves(f, { ...v, e: 0 }, S), at = (x, y) => poly([[x, y]], [0, 0], a, S)[0], u = at(0.76, 0.06), l = at(0.74, -0.06);
    f.text(u[0], u[1], `M_2 = ${fx(s.f[0].M, 2)}`, { size: 26 }).text(l[0], l[1], `M_3 = ${fx(s.f[2].M, 2)}`, { size: 26 });
    f.line([[0, 0], [290, 0]], { w: 2, dash: 'dash', c: GRAY }); if (v.a >= 6) f.arc([0, 0], 235, -a, 0).text(247, 235 * tan(a / 2), 'α', { at: 0, size: 26 });
    return say.replace('upper', 'upper side').replace('lower', 'lower side');
  });
  add('diamond', SUP, 'Supersonic diamond airfoil', DIA, waves);
  add('diacp', SUP, 'Cp on a diamond (ε = 0: flat plate)', DIA, (f, v) => {
    const s = diamond(v.M, rad(v.a), rad(v.e)), c = s.cp, top = f.reach(0, max(0.1, Math.ceil(max(...c.map(q => -q)) * 10 + 0.3) / 10)), low = -f.reach(1, max(0.1, Math.ceil(max(...c) * 10 + 0.3) / 10)), step = top - low > 2.5 ? 0.5 : top - low > 0.9 ? 0.2 : 0.1;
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
  const force = { w: 3, c: BLUE };
  add('cvwake', VOL, 'Airfoil drag from the wake', [num('d', 'Largest velocity deficit', 0.5, 0.05, 0.9, 0.05, [0.05, 0.9, 0.01]), num('w', 'Wake half-width, % of chord', 35, 5, 60, 5, [5, 60, 1])], (f, v) => {
    // wake u = V(1 - d cos²(πy/2w)) for |y| < w; the upper and lower sides are streamlines, so the exit is taller by the lost mass flow
    const c = 230, w = v.w / 100 * c, H = 190, W = 760, U = 170, E = H + v.d * w / 2, u = y => (abs(y) < w ? 1 - v.d * cos(PI * y / 2 / w) ** 2 : 1), top = k => range(31, i => [W * i / 30, k * (H + (E - H) * (1 - cos(PI * i / 30)) / 2)]);
    f.box([...top(-1), ...top(1).reverse()]).line(poly(naca('0012').outline(80), [220, 0], 0, c), BODY);
    range(9, i => H * (i / 4 - 1) * 0.92).forEach(y => f.arrow([-U, y], [0, y], { w: 3, c: GREEN }));
    range(13, i => E * (i / 6 - 1) * 0.94).forEach(y => f.arrow([W, y], [W + U * u(y), y], { w: 3, c: GREEN })); f.line(range(81, i => { const y = E * (i / 40 - 1); return [W + U * u(y), y]; }), { c: GREEN });
    f.text(-U / 2, -H - 40, 'V_∞', { c: GREEN }).text(W + U / 2, -E - 40, 'u_2(y)', { c: GREEN }).text(W / 2, -E - 34, 'Streamline', { c: ORANGE, size: 26 }).text(W / 2, E + 34, 'Streamline', { c: ORANGE, size: 26 }).text(26, -H + 40, '1', { c: ORANGE }).text(W - 26, -E + 40, '2', { c: ORANGE });
    f.arrow([220 + c + 6, 0], [220 + c + 110, 0], { w: 6, c: RED }).text(220 + c + 60, -32, 'D′', { c: RED });
    return `D′ = ∫ ρ u₂ (V∞ − u₂) dy, with p = p∞ on the whole boundary. The wake shape is a model, a cos² deficit; as drawn, cd = ${fx(2 * w / c * (v.d - 0.75 * v.d * v.d), 3)}.`;
  });
  add('cvplate', VOL, 'Flat plate boundary layer', [], f => {
    const B = blasius(), W = 720, d = 170, H = 250, U = 170, lam = y => { const e = min(799, y / d * B.edge / B.h), i = Math.floor(e); return B.u[i][1] + (B.u[i + 1][1] - B.u[i][1]) * (e - i); };
    f.wall([0, 0], [W + 30, 0]).box([[0, -4], [0, -H], [W, -H], [W, -4]]).line(range(41, i => { const x = (i / 40) ** 2; return [x * W, -d * sqrt(x)]; }), { w: 3, c: BLUE });
    range(6, i => -H * (i + 0.5) / 6).forEach(y => f.arrow([-U, y], [0, y], { w: 3, c: GREEN }));
    range(9, i => H * (i + 0.5) / 9).forEach(y => f.arrow([W, -y], [W + U * lam(y), -y], { w: 3, c: GREEN })); f.line(range(51, i => { const y = H * i / 50; return [W + U * lam(y), -y]; }), { c: GREEN });
    [0.2, 0.4, 0.6, 0.8].forEach(x => f.arrow([x * W, -H - 6], [x * W + 60, -H - 34], { w: 3, c: GREEN }));
    f.text(-U / 2, -H - 26, 'U', { c: GREEN }).text(W + U / 2, -H - 30, 'u(y)', { c: GREEN }).text(W * 0.55, -d * sqrt(0.55) - 28, 'δ(x)', { c: BLUE }).text(W / 2, -H - 66, 'Mass leaves: ρUδ*', { c: GREEN, size: 26 }).arrow([W * 0.62, -32], [W * 0.46, -32], { c: RED, w: 5 }).text(W * 0.44, -34, 'D′ on the fluid', { c: RED, at: 1, size: 26 });
    return `D′ = ρU²θ, with θ = ∫ (u/U)(1 − u/U) dy at the exit. Blasius: δ = ${fx(B.edge, 2)}, δ* = ${fx(B.d1, 3)}, θ = ${fx(B.d2, 3)}, all times x/√Re. The height is exaggerated.`;
  });
  add('cvtube', VOL, 'Stream tube', [num('A', 'Area ratio A2/A1', 0.5, 0.2, 2, 0.1, [0.2, 2, 0.05])], (f, v) => {
    const m = max(1, v.A), h1 = 170 / m, h2 = h1 * v.A, W = 620, U = 150 * min(1, v.A) ** 0.5, h = x => h1 + (h2 - h1) * (1 - cos(PI * x)) / 2, V2 = 1 / v.A, side = k => range(31, i => [W * i / 30, k * h(i / 30)]);
    f.line(side(-1), { w: 6 }).line(side(1), { w: 6 }).box([...range(31, i => [W * i / 30, 9 - h(i / 30)]), ...range(31, i => [W * (1 - i / 30), h(1 - i / 30) - 9])]);
    [-0.6, 0, 0.6].forEach(y => f.arrow([-U - 8, y * h1], [-8, y * h1], { c: GREEN }).arrow([W + 8, y * h2], [W + 8 + U * V2, y * h2], { c: GREEN }));
    f.line([[-20, 0], [W + 20, 0]], { w: 2, dash: 'dash', c: GRAY }).text(70, -h1 / 2, 'A_1, p_1', { c: ORANGE }).text(W - 76, -h2 / 2, 'A_2, p_2', { c: ORANGE }).text(-U / 2 - 8, -h1 - 30, 'V_1', { c: GREEN }).text(W + 8 + U * V2 / 2, -h2 - 30, 'V_2', { c: GREEN });
    return `Steady, incompressible and inviscid, uniform at each station: V₂/V₁ = A₁/A₂ = ${fx(V2, 2)} and (p₂ − p₁)/(½ρV₁²) = ${fx(1 - V2 * V2, 2)}. Arrows are to scale. Heights are drawn in proportion to the areas.`;
  });
  add('cvshock', VOL, 'Normal shock', [], f => {
    f.line([[0, -210], [0, 210]], { c: RED, w: 9 }).box([[-130, -150], [130, -150], [130, 150], [-130, 150]]);
    f.arrow([-430, 0], [-150, 0], { c: GREEN }).arrow([150, 0], [270, 0], { c: GREEN }).text(-290, -34, 'u_1', { c: GREEN }).text(210, -34, 'u_2', { c: GREEN });
    [-90, 90].forEach(y => f.arrow([-210, y], [-134, y], force).arrow([250, y], [134, y], force)); f.text(-224, 90, 'p_1', { c: BLUE, at: 1 }).text(264, 90, 'p_2', { c: BLUE, at: 0 });
    f.text(-290, -190, 'ρ_1, T_1, M_1 > 1').text(290, -190, 'ρ_2, T_2, M_2 < 1');
    return 'ρ₁u₁ = ρ₂u₂, p₁ + ρ₁u₁² = p₂ + ρ₂u₂², h₁ + u₁²/2 = h₂ + u₂²/2. The control volume moves with the shock. Not to scale.';
  });

  add('axes', DUCT, 'Empty axes', [], f => { f.arrow([0, 0], [640, 0]).arrow([0, 0], [0, -400]).text(664, 0, 'x', { at: 0 }).text(0, -430, 'y'); return 'Plain axes to sketch any curve on.'; });

  // held: how far the axes reached before, see reach(). Gives the marks, a note, the values used and how far the axes reach now.
  function build(id, values, widthOf, held) {
    if (widthOf) measure = widthOf;
    const t = list.find(x => x.id === id), read = from => {
      const v = {}; t.params.forEach(p => {
        let x = from && from[p.name] != null ? from[p.name] : p.v;
        if (p.lo != null) { x = Number(x); if (!isFinite(x) || x < p.lo || x > p.hi) no(`${p.label} must be from ${p.lo} to ${p.hi}.`.replace(/-/g, '−')); }
        v[p.name] = typeof x === 'string' ? x.trim() : x;
      }); return v;
    }, v = read(values);
    if (t.play && values && values.ref) { v.ref = read(values.ref); v.tag = values.tag === 'A' ? 'A' : 'B'; }      // a second case, to compare with
    const f = new Fig(held), note = t.make(f, v); return { marks: f.m, note, v, held: f.next, flow: f.flow, tip: f.tip, handles: f.handles };
  }
  // In place of a figure whose values the theory does not cover: a frame as large as the usual figure, with the values and the reason.
  function refuse(id, values, message, widthOf) {
    const t = list.find(x => x.id === id), b = [Infinity, Infinity, -Infinity, -Infinity], f = new Fig(), see = (x, y) => { b[0] = min(b[0], x); b[1] = min(b[1], y); b[2] = max(b[2], x); b[3] = max(b[3], y); };
    build(id, {}, widthOf).marks.forEach(m => (m.pts || m.arrow || [[m.x, m.y], [m.x + measure(m.text, m.size), m.y + m.size]]).forEach(q => see(...q)));
    const x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2, wide = (b[2] - b[0]) * 0.86, lines = [''];
    message.split(' ').forEach(w => { const l = lines[lines.length - 1], n = l ? l + ' ' + w : w; if (l && measure(n, 30) > wide) lines.push(w); else lines[lines.length - 1] = n; });
    const set = t.params.filter(p => p.lo != null).map(p => p.label.replace(', degrees', '') + ' = ' + String(values[p.name] != null ? values[p.name] : p.v).replace('-', '−') + (/degrees/.test(p.label) ? '°' : '')).join(', ');
    f.box([[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]], { c: GRAY });
    const top = y - (lines.length * 40 + 50) / 2 + 20; f.text(x, top, set, { size: 30 }); lines.forEach((l, i) => f.text(x, top + 56 + i * 40, l, { c: RED }));
    return f.m;
  }
  const order = [AIR, WING, POT, VOL, SUP, DUCT]; list.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
  // for js/play.js
  const kit = { G, K, BLUE, RED, GREEN, ORANGE, GRAY, BODY, rad, deg, range, fx, solve, stream, cut, ticks, nice, stalls, num, CODE, T0, p0, add: t => list.push(t) };
  root.Aero = { kit, list, build, refuse, load, calc: { foil, zeroLift, blasius, shock, fan, nu, mu, diamond, panels, naca, machOf, areaRatio, pShock, mShock, p0Shock, turn, betaMax } };
  if (typeof module !== 'undefined') module.exports = root.Aero;
})(typeof window !== 'undefined' ? window : globalThis);
