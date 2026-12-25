/* The methods of the graduate playgrounds, without a page and without drawing: the SVD of snapshots, dynamic mode
   decomposition, and a small physics-informed network that is trained here.
     Learn.svd(X)               X = list of snapshots, each a list of values: { G, s, V, U(j) }, G = X^T X
     Learn.dmd(X, G, r, dt)     { list, at(t), U(j), mode(q, part) }, see below
     Learn.eig(A)               eigenvalues and right eigenvectors of a real square matrix (rows): [{ l: [re, im], v }]
     Learn.random(seed)         numbers in 0..1 that are the same each time; Learn.normal(seed) with mean 0 and variance 1
     Learn.train(o)             a training run: { upTo(step), at(step), hist } */
(function (root) {
  'use strict';
  const { abs, sqrt, hypot, max, min, exp, tanh, log, cos, PI } = Math;
  const random = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const normal = seed => { const r = random(seed); return () => sqrt(-2 * log(1 - r())) * cos(2 * PI * r()); };

  /* ---------- the network ---------- */
  /* u(x) = w3 . tanh(W2 tanh(w1 X + b1) + b2) + b3 with X = 2x - 1, two hidden layers of W units, for
        u' - u''/Pe = 0 on 0 < x < 1, u(0) = 0, u(1) = 1.
     The derivatives in x are carried through the layers with the values, and the gradient of the loss runs back
     through all three, written out by hand. Adam does the steps. With o.find, log Pe is one more unknown. */
  const EXACT = (x, Pe) => Math.expm1(Pe * x) / Math.expm1(Pe), RATE = 0.01, END = 0.0005;
  function train(o) {
    const W = o.W, P = 2 * W + W * W + W + W + 1, L = P + 1, p = new Float64Array(L), g = new Float64Array(L), m = new Float64Array(L), q = new Float64Array(L), rnd = random(o.seed * 7919 + 13), all = o.steps, every = o.every;
    const w1 = 0, b1 = W, w2 = 2 * W, b2 = w2 + W * W, w3 = b2 + W, b3 = w3 + W, draw = k => k * (2 * rnd() - 1);
    for (let i = 0; i < W; i++) { p[w1 + i] = draw(3); p[b1 + i] = draw(2); p[w3 + i] = draw(sqrt(3 / W)); } for (let i = 0; i < W * W; i++) p[w2 + i] = draw(sqrt(3 / W)); p[P] = log(o.guess || 1);
    const a = new Float64Array(W), da = new Float64Array(W), dd = new Float64Array(W), c = new Float64Array(W), dc = new Float64Array(W), d2 = new Float64Array(W), z1 = new Float64Array(W), z2 = new Float64Array(W), A0 = new Float64Array(W), A1 = new Float64Array(W), A2 = new Float64Array(W);
    const net = (p, x) => {              // [u, u', u''] at x
      const X = 2 * x - 1; let u = p[b3], u1 = 0, u2 = 0;
      for (let i = 0; i < W; i++) { const w = p[w1 + i], t = tanh(w * X + p[b1 + i]), s = 1 - t * t; a[i] = t; da[i] = s * w * 2; dd[i] = -2 * t * s * w * w * 4; }
      for (let j = 0; j < W; j++) {
        let z = p[b2 + j], y = 0, k = 0; const r = w2 + j * W; for (let i = 0; i < W; i++) { const w = p[r + i]; z += w * a[i]; y += w * da[i]; k += w * dd[i]; }
        const t = tanh(z), s = 1 - t * t, w = p[w3 + j]; z1[j] = y; z2[j] = k; c[j] = t; dc[j] = s * y; d2[j] = s * k - 2 * t * s * y * y; u += w * t; u1 += w * dc[j]; u2 += w * d2[j];
      }
      return [u, u1, u2];
    };
    const back = (x, e0, e1, e2) => {    // adds the gradient of e0 u + e1 u' + e2 u'' at the x of the last net()
      const X = 2 * x - 1; g[b3] += e0; A0.fill(0); A1.fill(0); A2.fill(0);
      for (let j = 0; j < W; j++) {
        const t = c[j], s = 1 - t * t, y = z1[j], k = z2[j], w = p[w3 + j]; g[w3 + j] += e0 * t + e1 * dc[j] + e2 * d2[j];
        const ds = -2 * t * s, gz = w * (e0 * s + e1 * ds * y + e2 * (ds * k - 2 * (s * s + t * ds) * y * y)), gy = w * (e1 * s - 4 * e2 * t * s * y), gk = w * e2 * s, r = w2 + j * W;
        g[b2 + j] += gz; for (let i = 0; i < W; i++) { const v = p[r + i]; g[r + i] += gz * a[i] + gy * da[i] + gk * dd[i]; A0[i] += gz * v; A1[i] += gy * v; A2[i] += gk * v; }
      }
      for (let i = 0; i < W; i++) {
        const t = a[i], s = 1 - t * t, y = 2 * p[w1 + i], ds = -2 * t * s, gz = A0[i] * s + A1[i] * ds * y - 2 * A2[i] * (s * s + t * ds) * y * y, gy = A1[i] * s - 4 * A2[i] * t * s * y; g[b1 + i] += gz; g[w1 + i] += gz * X + 2 * gy;
      }
    };
    const N = o.eq ? o.N : 0, D = o.data || [], loss = grad => {      // the parts of the loss, and its gradient in g
      if (grad) g.fill(0); const k = exp(-p[P]), nu = o.find ? k : 1 / o.Pe; let r2 = 0, b = 0, d = 0;
      for (let i = 0; i < N; i++) { const x = (i + 0.5) / N, [, u1, u2] = net(p, x), r = u1 - nu * u2; r2 += r * r / N; if (grad) { back(x, 0, 2 * r / N, -2 * r * nu / N); if (o.find) g[P] += 2 * r * nu * u2 / N; } }
      if (N) [[0, 0], [1, 1]].forEach(([x, v]) => { const e = net(p, x)[0] - v; b += e * e; if (grad) back(x, 2 * o.lam * e, 0, 0); });
      D.forEach(([x, v]) => { const e = net(p, x)[0] - v, k = 1 / D.length; d += e * e * k; if (grad) back(x, 2 * o.lam * e * k, 0, 0); });
      return { eq: r2, ends: b, data: d, sum: r2 + o.lam * (b + d) };
    };
    const kept = [], hist = []; let step = 0;
    const keep = () => { kept.push(Float64Array.from(p)); hist.push(loss(false)); };
    keep();
    const upTo = n => {
      n = min(all, n);
      while (step < n) {
        loss(true); step++; const lr = RATE * (END / RATE) ** (step / all), fast = lr * sqrt(1 - 0.999 ** step) / (1 - 0.9 ** step);
        for (let i = 0; i < (o.find ? L : P); i++) { const e = g[i], f = i === P ? 5 * fast : fast; m[i] += 0.1 * (e - m[i]); q[i] += 0.001 * (e * e - q[i]); p[i] -= f * m[i] / (sqrt(q[i]) + 1e-8); }
        if (step % every === 0) keep();
      }
    };
    return { upTo, hist, every, count: P + (o.find ? 1 : 0), loss, g, p, step: () => step, at: n => { upTo(n); const w = kept[Math.round(n / every)]; return { u: x => net(w, x), Pe: exp(w[P]), ...hist[Math.round(n / every)] }; } };
  }
  /* ---------- snapshots ---------- */
  // Eigenvalues (largest first) and vectors of a symmetric matrix, by Jacobi rotations. A = rows; vectors in the columns of V.
  function symmetric(A) {
    const n = A.length, a = A.map(r => Float64Array.from(r)), V = a.map((_, i) => Float64Array.from({ length: n }, (_, j) => +(i === j)));
    for (let turn = 0; turn < 30; turn++) {
      let off = 0, all = 0; for (let i = 0; i < n; i++) { all += a[i][i] ** 2; for (let j = 0; j < i; j++) off += a[i][j] ** 2; } if (off <= 1e-30 * all) break;
      for (let p = 0; p < n - 1; p++) for (let q = p + 1; q < n; q++) {
        const h = a[p][q]; if (abs(h) < 1e-300) continue; const z = (a[q][q] - a[p][p]) / (2 * h), t = (z < 0 ? -1 : 1) / (abs(z) + sqrt(z * z + 1)), c = 1 / sqrt(t * t + 1), s = t * c, ap = a[p], aq = a[q];
        for (let k = 0; k < n; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = c * x - s * y; a[k][q] = s * x + c * y; }
        for (let k = 0; k < n; k++) { const x = ap[k], y = aq[k]; ap[k] = c * x - s * y; aq[k] = s * x + c * y; const v = V[k], u = v[p], w = v[q]; v[p] = c * u - s * w; v[q] = s * u + c * w; }
      }
    }
    const o = a.map((_, i) => i).sort((i, j) => a[j][j] - a[i][i]); return { l: o.map(i => max(0, a[i][i])), V: V.map(r => o.map(i => r[i])) };
  }
  const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], over = (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; }, less = (a, b) => [a[0] - b[0], a[1] - b[1]];      // complex numbers [re, im]
  function csolve(A, b) {              // a complex linear system, with row exchanges
    const n = b.length, m = A.map((r, i) => [...r.map(z => z.slice()), b[i].slice()]);
    for (let i = 0; i < n; i++) {
      let p = i; for (let r = i + 1; r < n; r++) if (hypot(...m[r][i]) > hypot(...m[p][i])) p = r; [m[i], m[p]] = [m[p], m[i]]; if (hypot(...m[i][i]) < 1e-300) m[i][i] = [1e-300, 0];
      for (let r = i + 1; r < n; r++) { const q = over(m[r][i], m[i][i]); if (q[0] || q[1]) for (let c = i; c <= n; c++) m[r][c] = less(m[r][c], mul(q, m[i][c])); }
    }
    const x = []; for (let i = n - 1; i >= 0; i--) { let s = m[i][n]; for (let c = i + 1; c < n; c++) s = less(s, mul(m[i][c], x[c])); x[i] = over(s, m[i][i]); } return x;
  }
  // Eigenvalues of a real square matrix by the QR algorithm with shifts, in complex numbers; the vectors by inverse iteration.
  function eig(A) {
    const n = A.length, size = max(1e-300, ...A.map(r => hypot(...r))); let H = A.map(r => r.map(x => [x, 0])), k = n; const out = [];
    for (let turn = 0; k > 0; turn++) {
      if (k === 1 || H[k - 1].slice(0, k - 1).reduce((s, z) => s + hypot(...z), 0) < 1e-13 * size) { out.push(H[--k][k]); H = H.slice(0, k).map(r => r.slice(0, k)); turn = 0; continue; }
      if (turn > 500) throw new Error('eig did not converge');
      const [a, b, c, d] = [H[k - 2][k - 2], H[k - 2][k - 1], H[k - 1][k - 2], H[k - 1][k - 1]], half = [(a[0] + d[0]) / 2, (a[1] + d[1]) / 2], e = less(mul(half, half), less(mul(a, d), mul(b, c))), R = sqrt(hypot(...e)), th = Math.atan2(e[1], e[0]) / 2, root = [R * cos(th), R * Math.sin(th)], one = [half[0] + root[0], half[1] + root[1]], two = less(half, root);
      const mu = turn % 11 === 10 ? [d[0] + 0.4 * size * cos(turn), d[1] + 0.4 * size * cos(3 * turn)] : hypot(...less(one, d)) < hypot(...less(two, d)) ? one : two, Q = [], S = H.map((r, i) => r.map((z, j) => (i === j ? less(z, mu) : z)));      // Q = columns, by Gram-Schmidt done twice
      const Rm = H.map(() => H.map(() => [0, 0]));
      for (let j = 0; j < k; j++) { let v = S.map(r => r[j]); for (let again = 0; again < 2; again++) for (let i = 0; i < j; i++) { let s = [0, 0]; for (let r = 0; r < k; r++) { const z = mul([Q[i][r][0], -Q[i][r][1]], v[r]); s[0] += z[0]; s[1] += z[1]; } Rm[i][j] = [Rm[i][j][0] + s[0], Rm[i][j][1] + s[1]]; v = v.map((z, r) => less(z, mul(s, Q[i][r]))); } let l = hypot(...v.flat()); if (l < 1e-15 * size) { l = 0; v = v.map((_, r) => [+(r === j), 0]); for (let i = 0; i < j; i++) { let s = [0, 0]; for (let r = 0; r < k; r++) { const z = mul([Q[i][r][0], -Q[i][r][1]], v[r]); s[0] += z[0]; s[1] += z[1]; } v = v.map((z, r) => less(z, mul(s, Q[i][r]))); } const w = hypot(...v.flat()) || 1; v = v.map(z => [z[0] / w, z[1] / w]); } else v = v.map(z => [z[0] / l, z[1] / l]); Rm[j][j] = [l, 0]; Q.push(v); }
      H = Rm.map((r, i) => H.map((_, j) => { const s = i === j ? mu.slice() : [0, 0]; for (let q = i; q < k; q++) { const z = mul(r[q], Q[j][q]); s[0] += z[0]; s[1] += z[1]; } return s; }));
    }
    const start = random(5), first = A.map(() => [start() - 0.5, start() - 0.5]);
    return out.map((l, i) => { const near = [l[0] + 1e-9 * size * (1 + i), l[1] + 0.7e-9 * size * (1 + i)], M = A.map((r, a) => r.map((x, b) => (a === b ? less([x, 0], near) : [x, 0]))); let v = first; for (let j = 0; j < 3; j++) { v = csolve(M, v); const s = hypot(...v.flat()); v = v.map(z => [z[0] / s, z[1] / s]); } return { l, v }; });
  }
  // Snapshots x_0 ... x_(m-1), arrays of n numbers a time dt apart. SVD of all of them, through the m x m matrix X^T X.
  const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
  const mix = (X, w) => { const o = new Float64Array(X[0].length); w.forEach((k, j) => { if (k) { const x = X[j]; for (let i = 0; i < o.length; i++) o[i] += k * x[i]; } }); return o; };
  function svd(X) {
    const m = X.length, G = X.map(() => new Float64Array(m)); for (let i = 0; i < m; i++) for (let j = 0; j <= i; j++) G[i][j] = G[j][i] = dot(X[i], X[j]);
    const { l, V } = symmetric(G), s = l.map(sqrt), modes = []; return { G, s, V, U: j => modes[j] || (modes[j] = mix(X, V.map(r => r[j] / s[j]))) };
  }
  /* Dynamic mode decomposition: the r x r matrix A = U^T X2 V S^-1 that takes one snapshot to the next in the first r left
     singular vectors U of X1 = [x_0 ... x_(m-2)], with X2 = [x_1 ... x_(m-1)]. Eigenvalues l and modes U w. The amplitudes b
     fit all the snapshots by least squares: sum over k of |U^T x_k - W L^k b|^2 is smallest. */
  function dmd(X, G, r, dt) {
    const m = X.length - 1, { l, V } = symmetric(G.slice(0, m).map(q => q.slice(0, m))), s = l.map(sqrt); r = min(r, s.filter(x => x > 1e-7 * s[0]).length);
    const R = [...Array(r).keys()], A = R.map(i => R.map(j => { let z = 0; for (let p = 0; p < m; p++) { let y = 0; for (let q = 0; q < m; q++) y += G[p][q + 1] * V[q][j]; z += V[p][i] * y; } return z / (s[i] * s[j]); })), e = eig(A);
    const c = X.map((_, k) => R.map(i => { let z = 0; for (let p = 0; p < m; p++) z += V[p][i] * G[p][k]; return z / s[i]; }));      // U^T x_k
    const M = R.map(() => R.map(() => [0, 0])), h = R.map(() => [0, 0]), pw = e.map(() => [1, 0]), in_ = e.map(p => e.map(q => p.v.reduce((a, z, i) => { const y = mul([z[0], -z[1]], q.v[i]); return [a[0] + y[0], a[1] + y[1]]; }, [0, 0])));
    c.forEach(x => { R.forEach(p => { let y = [0, 0]; e[p].v.forEach((z, i) => { y[0] += z[0] * x[i]; y[1] -= z[1] * x[i]; }); const d = [pw[p][0], -pw[p][1]]; y = mul(d, y); h[p][0] += y[0]; h[p][1] += y[1]; R.forEach(q => { const z = mul(mul(d, pw[q]), in_[p][q]); M[p][q][0] += z[0]; M[p][q][1] += z[1]; }); }); e.forEach((q, i) => { pw[i] = mul(pw[i], q.l); }); });
    const b = csolve(M, h), basis = R.map(j => null), U = j => basis[j] || (basis[j] = mix(X.slice(0, m), V.map(q => q[j] / s[j])));
    const list = e.map((q, i) => ({ l: q.l, v: q.v, b: b[i], a: hypot(...b[i]), grow: log(max(1e-300, hypot(...q.l))) / dt, f: Math.atan2(q.l[1], q.l[0]) / (2 * PI * dt) })).sort((p, q) => +q.a.toPrecision(6) - +p.a.toPrecision(6) || q.f - p.f);
    return { r, A, list, U, s, at: t => R.map(i => list.reduce((z, q) => { const g = exp(q.grow * t), th = 2 * PI * q.f * t, y = mul(mul(q.b, q.v[i]), [g * cos(th), g * Math.sin(th)]); return z + y[0]; }, 0)), mode: (q, part) => mix(R.map(U), q.v.map(z => z[part])) };      // at(t) = the coefficients of the real field in U
  }
  root.Learn = { random, normal, train, EXACT, symmetric, eig, svd, dmd, mix, dot };
})(typeof window !== 'undefined' ? window : globalThis);
