/* Playgrounds: whole experiments that fill a slide, to run in class and write over. Each is a figure as in js/aero.js, in
   slide units (1600 x 900), with a few things more:
     play: { about, steps, lesson, runs, carry, glide }
       steps   questions to put to the class: { name, ask, pick, right, from, set, then, vs }; pick = the guesses, right = the
               number of the right one, from = the values it begins with, set = the values that show the answer, vs = true
               to keep the first values beside the answer, as case A
       still   true when there are no moving specks
       lesson  the steps of a short tutorial: { say, set, from, vs }
       runs    what the buttons play: { name, path(v) } gives [{ set, s }], values to go to and in how many seconds
       glide   the only values that a question or the tutorial changes little by little; the others are then set at once
       carry   (v, was) => v, for what depends on the values before, such as whether a tunnel has started
     f.flow = { at(x, y), inlet: [x, top, bottom], out }   the velocity in units per second, for the moving specks; at() gives
              null outside the flow. With box: [x0, y0, x1, y1] instead of inlet and out they start anywhere in it and live a few seconds
     f.handles = [{ name, x, y, to(x, y) }]      points to drag: to() gives the new value of the parameter for a point on the slide
     f.tip = (x, y) => ({ title, tex, say, at })  what a tap at a point explains: the equation with its numbers; null for nothing;
              at = the point it is about, when that is not where the tap was
     v.ref = the values of a second case, drawn in gray behind the one of v, with v.tag = 'A' or 'B' for the one of v
   No page and no drawing here. */
(function (root) {
  'use strict';
  const A = root.Aero, C = A.calc, { G, nice, K, BLUE, RED, GREEN, ORANGE, GRAY, BODY, rad, deg, range, fx, solve, stream, cut, stalls, num, CODE, T0, p0, add } = A.kit;
  const { sin, cos, tan, sqrt, abs, PI, min, max, hypot } = Math;
  const ease = t => (1 - cos(PI * max(0, min(1, t)))) / 2, slope = (t, l) => (t > 0 && t < 1 ? PI * sin(PI * t) / 2 / l : 0);
  const terms = (f, t) => f.text(30, 880, 'Model: ' + t, { at: 0, size: 20, c: GRAY });      // what is left out stays on the slide
  // The table of values, a line every 40 units: [name, value, color]. With a second case there are two columns, A and B.
  const rows = (f, x, y, list, v, other) => {
    const two = !!other, size = two ? 22 : 26, far = x + 460, near = x + 330, mine = !two || v.tag === 'B' ? far : near;
    if (two) f.text(near, y - 36, 'A', { at: 1, size: 26, c: v.tag === 'A' ? BLUE : GRAY }).text(far, y - 36, 'B', { at: 1, size: 26, c: v.tag === 'B' ? BLUE : GRAY });
    list.forEach(([name, value, c], i) => { f.text(x, y + i * 40, name, { at: 0, size, c: c || K }); f.text(mine, y + i * 40, value, { at: 1, size, c: c || K }); if (two) f.text(mine === far ? near : far, y + i * 40, other[i][1], { at: 1, size, c: GRAY }); });
  };
  const OLD = { c: GRAY, dash: 'dash', w: 3 };             // the lines of the second case
  const tx = String.raw, n = (x, d) => (abs(x) < 0.5 * 10 ** -d ? 0 : x).toFixed(d), sci = x => { const e = Math.floor(Math.log10(abs(x))); return `${n(x / 10 ** e, 2)}\\times10^{${e}}`; };      // numbers for the equations
  const wrap = (f, x, y, words, o) => words.forEach((t, i) => f.text(x, y + i * 34, t, { at: 0, size: 26, ...o }));

  /* ---------- a low-speed wind tunnel ---------- */
  // Air at 15 °C and 1 atm, incompressible: V2 = sqrt(2 dp / (rho (1 - (A2/A1)^2))) from Bernoulli and continuity.
  const RHO = 1.225, NU = 1.4607e-5, SOUND = 340.29, ATM = 101325, WATER = 998, GRAV = 9.80665, CHORD = 0.3;
  function lowSpeed(dp, cr) {
    const V = sqrt(2 * dp / (RHO * (1 - 1 / (cr * cr)))), q = RHO * V * V / 2; let exact = 0;
    if (dp > 0) {                      // the same reading with compressible isentropic flow from the room at 1 atm, to know the error of the formula
      const drop = M => { const a = C.areaRatio(M) * cr; return ATM * (1 / p0(C.machOf(a, false)) - 1 / p0(M)); }, M = solve(x => drop(x) - dp, 1e-5, 0.999);
      exact = M * SOUND / sqrt(T0(M));
    }
    return { V, V1: V / cr, q, M: V / SOUND, Re: V * CHORD / NU, mm: dp / (WATER * GRAV) * 1000, exact };
  }
  const LOW = { x: [60, 240, 420, 800, 1010], y: 200, h: 92, c: 170, at: 545 };
  add({
    id: 'lowspeed', group: 'Playgrounds', name: 'Low-speed wind tunnel',
    params: [num('dp', 'Pressure drop p₁ − p₂, Pa', 550, 0, 8000, 10, [0, 8000, 10]), num('cr', 'Contraction ratio A₁/A₂', 9, 1.5, 16, 0.5), num('a', 'α, degrees', 4, -8, 14, 0.5), { ...CODE }],
    play: {
      about: 'Set the test-section speed with the contraction and the pressure drop, read the water manometer, and turn an airfoil in the flow.',
      runs: [
        { name: 'Start the fan', path: v => [{ set: { dp: 0 }, s: 0 }, { set: { dp: v.dp || 550 }, s: 4 }] },
        { name: 'Sweep α', path: v => [{ set: { a: -4 }, s: 1 }, { set: { a: 12 }, s: 6 }, { set: { a: v.a }, s: 1.5 }] }
      ],
      steps: [
        { name: 'Twice the reading', ask: 'The manometer reads 56 mm of water at 30 m/s. The reading doubles. What is the speed now?', pick: ['30 m/s', '43 m/s', '60 m/s'], right: 1, from: { dp: 550, cr: 9, a: 4 }, set: { dp: 1100, cr: 9, a: 4 }, vs: true, then: 'About 43 m/s: V grows with the square root of the pressure drop.' },
        { name: 'A smaller contraction', ask: 'Same pressure drop, but the contraction ratio falls from 9 to 1.5. What does the test-section speed do?', pick: ['It rises', 'It stays', 'It falls'], right: 0, from: { dp: 550, cr: 9, a: 4 }, set: { dp: 550, cr: 1.5, a: 4 }, vs: true, then: 'It rises, from 30 to 40 m/s. V₂² = 2Δp/ρ + V₁², and with a small contraction the air already arrives fast.' },
        { name: 'Twice the speed', ask: 'We go from 30 to 60 m/s at the same α. What happens to the lift and to the Cp curve?', pick: ['Lift ×2, same Cp', 'Lift ×4, same Cp', 'Lift ×4, Cp ×4'], right: 1, from: { dp: 550, cr: 9, a: 4 }, set: { dp: 2200, cr: 9, a: 4 }, vs: true, then: 'The lift is four times as large, because q is. The two Cp curves fall on each other: here Cp does not depend on the speed.' },
        { name: 'Zero lift', ask: 'At which angle does a NACA 2412 make no lift?', pick: ['Below zero', 'At zero', 'Above zero'], right: 0, from: { code: '2412', a: 4, dp: 550, cr: 9 }, set: { code: '2412', a: -2, dp: 550, cr: 9 }, then: 'Below zero, near −2°: camber makes lift at α = 0. Now type 0012 as the airfoil and try again.' },
        { name: 'Too fast', ask: 'Up to what speed may we treat air as incompressible?', pick: ['About 30 m/s', 'About 100 m/s', 'About 340 m/s'], right: 1, from: { dp: 550, cr: 9, a: 0 }, set: { dp: 7000, cr: 9, a: 0 }, then: 'The usual limit is M = 0.3, about 100 m/s. Beyond it the density changes too much, and the formula reads low.' }
      ],
      lesson: [
        { say: 'A fan pulls air through the tunnel. With the fan off nothing moves, so both water columns stand level.', set: { dp: 0, cr: 9, a: 0, code: '0012' } },
        { say: 'Fan on. The same air must pass a section nine times smaller, so it moves nine times faster there, and its pressure falls. The water shows the drop.', set: { dp: 550, cr: 9, a: 0, code: '0012' } },
        { say: 'Bernoulli and continuity turn that drop into a speed: V₂ = √(2Δp / ρ(1 − (A₂/A₁)²)). Use Tap to explain on the water column to see the numbers.', set: { dp: 1100, cr: 9, a: 0, code: '0012' } },
        { say: 'The airfoil is symmetric and level, so the Cp curves of its two sides coincide and it makes no lift. Now turn it to 6°.', set: { dp: 1100, cr: 9, a: 0, code: '0012' } },
        { say: 'At 6° the upper side has suction and the curves part. The area between them is the lift coefficient. Case A, in gray, is the level airfoil.', from: { dp: 1100, cr: 9, a: 0, code: '0012' }, set: { dp: 1100, cr: 9, a: 6, code: '0012' }, vs: true },
        { say: 'Lift per span is q·c·cl. Twice the pressure drop doubles q and the lift, while the Cp curve stays. That is why tunnel data are given as coefficients.', from: { dp: 1100, cr: 9, a: 6, code: '0012' }, set: { dp: 2200, cr: 9, a: 6, code: '0012' }, vs: true }
      ]
    },
    make(f, v) {
      const s = lowSpeed(v.dp, v.cr), a = rad(v.a), { y: Y, x: X, h, c, at: nose } = LOW, h1 = h + 70 * (sqrt(v.cr) - 1) / 3 + 8, h3 = h + 48, AD = 2.6;
      // k = 1 in the settling chamber and 0 in the test section; the area follows from it, and so does the drawn height
      const zone = x => (x < X[2] ? [1 - ease((x - X[1]) / (X[2] - X[1])), h1, v.cr, -slope((x - X[1]) / (X[2] - X[1]), X[2] - X[1])] : [ease((x - X[3]) / (X[4] - X[3])), h3, AD, slope((x - X[3]) / (X[4] - X[3]), X[4] - X[3])]);
      const H = x => { const [k, e] = zone(x); return h + (e - h) * k; }, area = x => { const [k, , e] = zone(x); return 1 + (e - 1) * k; }, dH = x => { const [, e, , d] = zone(x); return (e - h) * d; };
      const P = C.panels(v.code, a), foil = C.foil(v.code), turn = ([x, y]) => [nose + c * (0.25 + (x - 0.25) * cos(a) + y * sin(a)), Y - c * (y * cos(a) - (x - 0.25) * sin(a))], out = foil.outline(100).map(turn);
      const inside = (x, y) => { let r = false; for (let i = 0, j = out.length - 1; i < out.length; j = i++) if ((out[i][1] > y) !== (out[j][1] > y) && x < (out[j][0] - out[i][0]) * (y - out[i][1]) / (out[j][1] - out[i][1]) + out[i][0]) r = !r; return r; };
      const vel = (x, y) => {          // relative to V2, y down. The airfoil's field fades towards the walls and the ends of the test section.
        if (x < X[2] || x > X[3]) return [1 / area(x), (y - Y) / H(x) * dH(x) / area(x)];
        const p = (x - nose) / c - 0.25, q = -(y - Y) / c, [u, w] = P.at(0.25 + p * cos(a) - q * sin(a), p * sin(a) + q * cos(a)), e = ((y - Y) / h) ** 2, k = max(0, 1 - e * e) * ease((x - X[2]) / 90) * ease((X[3] - x) / 90);
        return [1 + (u * cos(a) + w * sin(a) - 1) * k, -(w * cos(a) - u * sin(a)) * k];
      };
      if (v.dp > 0) range(9, i => Y + h1 * (i - 4) / 4.6 + 2).forEach(y => { const l = stream(vel, [X[0], y], q => q[0] > X[4], 9, inside); if (l[l.length - 1][0] > X[4] && !l.some(q => out.some(b => hypot(q[0] - b[0], q[1] - b[1]) < 4))) f.line(cut(l, 2), { w: 2, c: GREEN }); });
      const side = k => range(76, i => { const x = X[0] + (X[4] - X[0]) * i / 75; return [x, Y + k * (H(x) + 4)]; });
      const old = v.ref && { ...v.ref, s: lowSpeed(v.ref.dp, v.ref.cr), P: C.panels(v.ref.code, rad(v.ref.a)) };
      if (old && (old.a !== v.a || old.code !== v.code)) { const b = rad(old.a); f.line(C.foil(old.code).outline(100).map(([x, y]) => [nose + c * (0.25 + (x - 0.25) * cos(b) + y * sin(b)), Y - c * (y * cos(b) - (x - 0.25) * sin(b))]), OLD); }
      f.line(side(-1), { w: 7 }).line(side(1), { w: 7 }).line(out, BODY);
      f.line([[X[4] + 26, Y - h3 + 8], [X[4] + 26, Y + h3 - 8]], { w: 9, c: GRAY }).line([[X[4] + 26, Y], [X[4] + 50, Y]], { w: 14, c: GRAY }).text(X[4] + 26, Y + h3 + 32, 'Fan', { size: 26 });
      f.text(X[1] / 2 + 30, Y - h1 - 30, 'Settling chamber', { size: 26 }).text((X[2] + X[3]) / 2, Y - h - 34, 'Test section', { size: 26 }).text((X[3] + X[4]) / 2 + 20, Y - h3 - 30, 'Diffuser', { size: 26 });
      f.text(64, Y + h1 + 32, 'A_1, V_1', { at: 0, size: 26 }).text(X[3] - 12, Y + h + 32, 'A_2, V_2', { at: 1, size: 26 });
      // the U-tube: water stands higher on the side of the lower pressure
      const l = 200, r = 330, top = 455, bot = 800, px = 0.34 * s.mm, mid = 630, col = [[l, mid + px / 2], [r, mid - px / 2]], w = 15;
      f.line([[l, Y + H(l) + 8], [l, top], [l, bot], [r, bot], [r, top], [r, top - 40], [450, top - 40], [450, Y + h + 8]], { w: 2.5, c: GRAY });
      f.line([[l - w, top], [l - w, bot + w], [r + w, bot + w], [r + w, top]], { w: 3 }).line([[l + w, top], [l + w, bot - w], [r - w, bot - w], [r - w, top]], { w: 3 });
      f.line([col[0], [l, bot], [r, bot], col[1]], { w: 24, c: '#8db9f0' });
      if (px > 2) col.forEach(q => f.line([[q[0] + 18, q[1]], [430, q[1]]], { w: 2, c: BLUE, dash: 'dash' })); if (px > 16) f.double([415, mid + px / 2], [415, mid - px / 2], { w: 3, c: BLUE });
      f.text(442, mid, `Δh = ${fx(s.mm, s.mm < 100 ? 1 : 0)} mm of water`, { at: 0, c: BLUE, size: 28 }).text(l - 26, top + 14, 'p_1', { at: 1 }).text(r + 26, top + 14, 'p_2', { at: 0 });
      f.text(442, mid + 44, 'Δp = ρ_w g Δh', { at: 0, c: BLUE, size: 26 });
      // pressures on the airfoil
      const up = P.pts.filter(q => q.up), lo = P.pts.filter(q => !q.up).reverse(), most = max(...P.pts.map(q => -q.cp), ...(old ? old.P.pts.map(q => -q.cp) : [])), hi = f.reach(0, max(1, Math.ceil(most * 2 + 0.2) / 2)), st = hi > 8 ? 4 : hi > 4 ? 2 : hi > 2 ? 1 : 0.5;
      const Q = f.axes({ x: 1150, y: 100, w: 350, h: 240, xr: [0, 1], yr: [-1, hi], xt: [0, 0.5, 1], yt: [], xl: 'x/c', yl: 'C_p', zero: true });
      for (let y = -1; y <= hi + 1e-9; y += st) { const q = Q(0, y); f.line([q, [q[0] - 9, q[1]]], { w: 3 }).text(q[0] - 16, q[1], fx(-y, 1), { size: 22, at: 1 }); }
      if (old) [true, false].forEach(u => f.line(old.P.pts.filter(q => q.up === u).map(q => Q(q.x, -q.cp)), OLD));
      f.line(up.map(q => Q(q.x, -q.cp)), { c: BLUE }).line(lo.map(q => Q(q.x, -q.cp)), { c: RED }).text(1500, 90, 'Upper surface', { c: BLUE, size: 24, at: 1 }).text(1500, 124, 'Lower surface', { c: RED, size: 24, at: 1 });
      const fast = s.M > 0.3, L = s.q * CHORD * P.cl, facts = (s, P) => { const L = s.q * CHORD * P.cl; return [['Test-section speed V_2', `${fx(s.V, 1)} m/s`, BLUE], ['Settling chamber V_1', `${fx(s.V1, 1)} m/s`], ['Dynamic pressure q', `${big(s.q)} Pa`], ['Mach number', fx(s.M, 3), s.M > 0.3 ? RED : K], ['Reynolds number', `${fx(s.Re / 1e6, 2)} million`], ['c_l, inviscid', fx(P.cl, 3)], ['Lift per meter of span', `${big(L).replace('-', '−')} N/m`, BLUE]]; }, big = n => Math.round(n).toString().replace(/\B(?=(\d{3})+$)/g, ',');
      rows(f, 1080, 440, facts(s, P), v, old && facts(old.s, old.P));
      if (fast) wrap(f, 1080, 736, ['Above M = 0.3: air is no longer', `incompressible. V_2 reads ${fx((1 - s.V / s.exact) * 100, 1)}% low.`], { c: RED });
      if (v.dp > 0) f.flow = { at: (x, y) => { if (abs(y - Y) > H(x) + 2 || inside(x, y)) return null; const q = vel(x, y), z = 60 + 6.5 * s.V; return [q[0] * z, q[1] * z]; }, inlet: [X[0], Y - h1 + 4, Y + h1 - 4], out: X[4] };
      // what a tap explains
      const V2 = n(s.V, 1), V1 = n(s.V1, 1), qq = n(s.q, 0), dp = n(v.dp, 0), speed = () => ({ title: 'Speed in the test section', tex: tx`V_2=\sqrt{\frac{2\,\Delta p}{\rho\,[1-(A_2/A_1)^2]}}=\sqrt{\frac{2(${dp})}{1.225\,[1-(1/${v.cr})^2]}}=${V2}\ \text{m/s}`, say: 'Bernoulli between the settling chamber and the test section, with continuity for V₁.' });
      const skin = q => { const r = sqrt(max(0, 1 - q.cp)); return { title: `${q.up ? 'Upper' : 'Lower'} surface, x/c = ${fx(q.x, 2)}`, tex: tx`C_p=1-\left(\frac{V}{V_2}\right)^2=1-${n(r, 2)}^2=${n(q.cp, 2)}\\ p-p_2=C_p\,q=${n(q.cp, 2)}\times ${qq}=${n(q.cp * s.q, 0)}\ \text{Pa}`, say: q.cp < 0 ? `The air passes here at ${fx(r * s.V, 1)} m/s, faster than V₂, so the pressure is below p₂.` : `The air passes here at ${fx(r * s.V, 1)} m/s, slower than V₂, so the pressure is above p₂.` }; };
      const table = [speed, () => ({ title: 'Speed in the settling chamber', tex: tx`V_1=V_2\,\frac{A_2}{A_1}=\frac{${V2}}{${v.cr}}=${V1}\ \text{m/s}`, say: 'Continuity: the same volume of air passes every section.' }),
        () => ({ title: 'Dynamic pressure', tex: tx`q=\tfrac12\rho V_2^2=\tfrac12(1.225)(${V2})^2=${qq}\ \text{Pa}`, say: 'With a large contraction ratio, q is almost the pressure drop itself.' }),
        () => ({ title: 'Mach number', tex: tx`M=\frac{V_2}{a}=\frac{${V2}}{340.3}=${n(s.M, 3)}`, say: fast ? `Above 0.3 the density changes too much: the exact speed is ${fx(s.exact, 1)} m/s.` : 'Below 0.3 the density changes by less than 5%, so the flow is treated as incompressible.' }),
        () => ({ title: 'Reynolds number', tex: tx`Re=\frac{V_2\,c}{\nu}=\frac{${V2}\times 0.30}{1.46\times10^{-5}}=${s.Re > 0 ? sci(s.Re) : 0}`, say: 'A small model must match the Reynolds number of the full size for its drag and stall to carry over.' }),
        () => ({ title: 'Lift coefficient', tex: tx`c_l\approx\int_0^1\left(C_{p,l}-C_{p,u}\right)\,\dd\!\left(\tfrac{x}{c}\right),\qquad c_l=${n(P.cl, 3)}`, say: 'The area between the two Cp curves, for a small α. The number is from the whole pressure distribution of an inviscid panel method.' }),
        () => ({ title: 'Lift per meter of span', tex: tx`L'=q\,c\,c_l=${qq}\times 0.30\times(${n(P.cl, 3)})=${n(L, 0)}\ \text{N/m}`, say: 'Lift grows with q, so with the square of the speed.' })];
      f.tip = (x, y) => {
        if (x >= 1070 && y > 415 && y < 720) return table[max(0, min(6, Math.round((y - 440) / 40)))]();
        if (x > 1110 && y < 385) { const [ax] = Q(0, 0), k = max(0, min(1, (x - ax) / 350)), near = l => l.reduce((a, b) => (abs(b.x - k) < abs(a.x - k) ? b : a)), a = near(up), b = near(lo); const q = abs(Q(0, -a.cp)[1] - y) < abs(Q(0, -b.cp)[1] - y) ? a : b; return { ...skin(q), at: Q(q.x, -q.cp) }; }
        if (y > 430 && x > 150 && x < 760) return { title: 'Water manometer', tex: tx`\Delta h=\frac{\Delta p}{\rho_w\,g}=\frac{${dp}}{998\times 9.81}=${n(s.mm / 1000, 4)}\ \text{m}=${n(s.mm, 1)}\ \text{mm}`, say: 'The water stands higher on the side of the lower pressure, p₂.' };
        if (x < X[0] || x > X[4] + 60 || abs(y - Y) > H(min(x, X[4])) + 45) return null;
        if (x > X[2] && x < X[3]) { const at = P.pts.map(q => [q, turn([q.x, q.y])]).reduce((a, b) => (hypot(b[1][0] - x, b[1][1] - y) < hypot(a[1][0] - x, a[1][1] - y) ? b : a)); return inside(x, y) || hypot(at[1][0] - x, at[1][1] - y) < 22 ? skin(at[0]) : speed(); }
        if (x < X[1]) return table[1]();
        const A = area(min(x, X[4])), V = s.V / A; return { title: x < X[2] ? 'In the contraction' : 'In the diffuser', tex: tx`V=V_2\,\frac{A_2}{A}=\frac{${V2}}{${n(A, 2)}}=${n(V, 1)}\ \text{m/s}\\ p-p_2=\tfrac12\rho\left(V_2^2-V^2\right)=${n(s.q - RHO * V * V / 2, 0)}\ \text{Pa}`, say: x < X[2] ? 'The area falls, so the speed rises and the pressure drops.' : 'The area grows, so the speed falls and the pressure recovers. A real diffuser must open slowly, or the flow separates.' };
      };
      terms(f, 'incompressible, no losses, inviscid airfoil (no stall), wall effect on the airfoil left out. Heights and airfoil not to scale.');
      return `V₂ = √(2Δp / ρ(1 − (A₂/A₁)²)) = ${fx(s.V, 1)} m/s, with ρ = 1.225 kg/m³. No losses, and no effect of the walls on the airfoil. Chord 0.30 m; heights and airfoil are not to scale. cl is from an inviscid panel method.${stalls(v)}`;
    }
  });

  /* ---------- a supersonic wind tunnel ---------- */
  /* Quasi-one-dimensional and inviscid, gamma = 1.4, areas over the first throat. The same model as the lesson "Starting a
     wind tunnel" of the MAE 3293 course site: the diffuser ends at 1.5 times the test-section area, where the pressure is p_B. */
  const AD = 1.5, sub = a => C.machOf(max(1, a), false), sup = a => C.machOf(max(1, a), true), X = [0, 0.1, 0.32, 0.55, 0.68, 1];
  // a normal shock at Mach number Ms and subsonic flow from there to the exit: exit pressure over p0, and the new sonic area
  const after = (Ms, Ad, star = 1) => { const l = C.p0Shock(Ms), s2 = star / l; return { q: l / p0(sub(Ad / s2)), s2 }; };
  const tunnels = {};
  function limits(M, r2) {             // the pressure ratios p0/pB at which this tunnel changes
    const key = M + '|' + r2; if (tunnels[key]) return tunnels[key];
    const Ae = C.areaRatio(M), Ad = AD * Ae, need = 1 / C.p0Shock(M), can = r2 >= need - 1e-9;
    const most = can ? M : solve(m => 1 / C.p0Shock(m) - r2, 1, M);                                  // where the second throat chokes
    const k = Object.keys(tunnels); if (k.length > 60) delete tunnels[k[0]];
    return (tunnels[key] = { Ae, Ad, need, can, most, choke: p0(sub(Ad)), start: 1 / after(most, Ad).q, run: 1 / after(sup(r2), Ad).q, blow: 1 / after(sup(Ad), Ad).q });
  }
  function state(v) {                  // where the shocks are
    const k = limits(v.M, v.r2), q = 1 / v.P, s = { ...k };
    if (v.mid) { const x = X[2] + (X[4] - X[2]) * v.mid; return { ...s, is: 'moving', x }; }
    if (v.on) { if (v.P <= k.blow) { const a = solve(a => after(sup(a), k.Ad).q - q, v.r2, k.Ad), m = sup(a); return { ...s, is: 'started', a2: a, m2: m, s3: 1 / C.p0Shock(m) }; } return { ...s, is: 'blown' }; }
    if (v.P <= k.choke) { const m = sqrt(5 * (v.P ** (2 / 7) - 1)); return { ...s, is: 'subsonic', star: m > 0 ? k.Ad / C.areaRatio(m) : 0 }; }
    if (v.P <= k.start) { const m = solve(m => after(m, k.Ad).q - q, 1, k.most); return { ...s, is: 'starting', m1: m, s2: 1 / C.p0Shock(m) }; }
    // the second throat is choked: the first shock stays, and a second one stands in the diffuser
    const l = C.p0Shock(k.most), q2 = q / l, end = m => { const n = C.p0Shock(m); return n / p0(sub(k.Ad / (v.r2 / n))); }, far = end(sup(k.Ad / v.r2)); s.m1 = k.most; s.s2 = v.r2;
    if (q2 > far) { const a = solve(a => end(sup(a / v.r2)) - q2, v.r2, k.Ad), m = sup(a / v.r2); return { ...s, is: 'unstarted', a2: a, m2: m, s3: v.r2 / C.p0Shock(m) }; }
    return { ...s, is: 'unstarted' };
  }
  const cosine = (t, a, b) => a + (b - a) * ease(t), back = (A, a, b) => Math.acos(max(-1, min(1, 1 - 2 * (A - a) / (b - a)))) / PI;
  function duct(v) {                   // the area, Mach number and total pressure along the tunnel, x from 0 to 1
    const s = state(v), { Ae, Ad } = s, r2 = v.r2, seg = (x, i) => (x - X[i]) / (X[i + 1] - X[i]);
    const area = x => (x < X[1] ? cosine(seg(x, 0), max(2, 0.9 * Ae), 1) : x < X[2] ? cosine(seg(x, 1), 1, Ae) : x < X[3] ? Ae : x < X[4] ? cosine(seg(x, 3), Ae, r2) : cosine(seg(x, 4), r2, Ad));
    const x1 = s.is === 'moving' ? s.x : s.m1 ? (s.m1 >= v.M - 1e-9 ? X[2] : X[1] + (X[2] - X[1]) * back(C.areaRatio(s.m1), 1, Ae)) : null, x2 = s.a2 ? X[4] + (X[5] - X[4]) * back(s.a2, r2, Ad) : null;
    if (s.is === 'moving') { s.m1 = sup(area(s.x)); s.s2 = 1 / C.p0Shock(s.m1); }
    const mach = x => {
      const a = area(x); if (s.is === 'subsonic') return s.star ? sub(a / s.star) : 0; if (x <= X[1]) return sub(a);
      if (s.is === 'started' || s.is === 'blown') return x2 != null && x >= x2 ? sub(a / s.s3) : sup(a);
      if (x < x1) return sup(a); if (s.is !== 'unstarted' || x <= X[4]) return sub(a / s.s2); return x2 != null && x >= x2 ? sub(a / s.s3) : sup(a / s.s2);
    };
    const total = x => { let t = 1; if (x1 != null && x >= x1) t /= s.s2; if (x2 != null && x >= x2) t = 1 / s.s3; return t; };
    return { s, area, mach, total, x1, x2, test: mach((X[2] + X[3]) / 2) };
  }
  const SAY = {
    still: ['No flow', 'There is no pressure difference to drive the tunnel. Raise p₀/pB.'],
    subsonic: ['Subsonic: the first throat is not choked', 'The tunnel works like a venturi: fastest at the throats, slow in the test section.'],
    starting: ['Starting: a normal shock stands in the nozzle', 'The first throat is choked. The shock moves downstream and grows stronger as p₀/pB rises; the test section behind it is subsonic.'],
    unstarted: ['Not started: the second throat is too small', 'The second throat has choked, so the shock is stuck in the nozzle however high p₀/pB goes. Open the second throat.'],
    moving: ['The shock runs through the test section', 'A snapshot: no steady position exists here, and the pace shown is not computed.'],
    started: ['Started: the shock has been swallowed', 'The test section is supersonic and the shock stands in the diffuser. The tunnel keeps running down to the minimum running p₀/pB, below the value that started it.'],
    blown: ['Started: supersonic to the exit', 'The shock has left the diffuser. The tunnel runs, but p₀ is higher than it needs to be.']
  };
  const tint = M => { const t = M <= 1 ? 1 - M : min(1, (M - 1) / 3), a = M <= 1 ? [244, 248, 255] : [255, 240, 214], b = M <= 1 ? [188, 213, 250] : [247, 150, 110], k = M <= 1 ? 1 - t : t; return '#' + a.map((q, i) => Math.round((M <= 1 ? b[i] + (q - b[i]) * k : q + (b[i] - q) * k)).toString(16).padStart(2, '0')).join(''); };
  // Waves of a diamond at zero angle of attack: { rays: [[from, angle, kind]], top } for the upper half, y up from the axis; null where the shock is detached.
  function model(M, e, c, wall) {
    const t = tan(e) * c / 2; let d; try { d = C.diamond(M, 0, e); } catch (x) { if (!x.theory) throw x; return null; }
    const [f1, f2] = d.f, b1 = C.shock(M, e).b, last = C.shock(f2.M, e - d.d).b - e, mu = m => Math.asin(1 / m), a = mu(f1.M) + e, b = mu(f2.M) - e;
    const cross = (x0, y0, p, x1, y1, q) => {   // the height where two rays meet
      const D = cos(p) * sin(q) - sin(p) * cos(q); if (abs(D) < 1e-9) return Infinity; const k = ((x1 - x0) * sin(q) - (y1 - y0) * cos(q)) / D; return k > 0 ? y0 + k * sin(p) : Infinity; };
    const top = min(wall, 0.96 * cross(0, 0, b1, c / 2, t, a), 0.96 * cross(c / 2, t, b, c, 0, last));
    return { d, b1, last, a, b, t, top, rays: [[[0, 0], b1, 's'], ...range(5, i => [[c / 2, t], a + (b - a) * i / 4, 'f']), [[c, 0], last, 's']] };
  }
  add({
    id: 'supersonic', group: 'Playgrounds', name: 'Supersonic wind tunnel',
    params: [num('P', 'Pressure ratio p₀/pB', 1.6, 1, 60, 0.05, [1, 12, 0.02]), num('M', 'Design Mach number', 2.5, 1.5, 4, 0.05), num('r2', 'Second throat At₂/At₁', 2.1, 1, 8, 0.05, [1, 8, 0.01]), num('e', 'Model half angle, degrees', 8, 0, 25, 1),
      { name: 'plot', label: 'Plot', v: 'Pressure', of: ['Pressure', 'Mach number'] }, { name: 'on', label: 'Started', v: false, hidden: true }, { ...num('mid', 'Shock on its way', 0, 0, 1, 0.01), hidden: true }],
    play: {
      about: 'Start a tunnel with two throats: raise the pressure, watch the shock pass the test section, then see how far the pressure can drop before it comes back.',
      carry(v, was) {                  // whether the tunnel has started depends on what was done before
        const o = { ...v }; o.r2 = min(o.r2, Math.floor(98 * C.areaRatio(o.M)) / 100); if (was && was.M !== o.M) o.on = false; if (o.mid) return o;
        const k = limits(o.M, o.r2); if (o.on && o.P < k.run - 1e-9) o.on = false; else if (!o.on && k.can && o.P >= k.start) o.on = true; return o;
      },
      runs: [
        { name: 'Start up', path: v => { const k = limits(v.M, v.r2); return [{ set: { P: 1, on: false }, s: 0.3 }, { set: { P: +(k.start * 0.999).toFixed(3) }, s: 6 }, ...(k.can ? [{ set: { mid: 1 }, s: 1.6 }, { set: { mid: 0, P: Math.ceil(k.start * 20) / 20, on: true }, s: 0 }, { set: { P: Math.ceil(k.start * 21.6) / 20 }, s: 1.2 }] : [{ set: { P: +(k.start * 1.35).toFixed(2) }, s: 3 }])]; } },
        { name: 'Shut down', path: v => { const k = limits(v.M, v.r2); return [...(v.on ? [{ set: { P: Math.ceil(k.run * 1000) / 1000 }, s: 4 }, ...(k.can ? [{ set: { mid: 1 }, s: 0 }, { set: { mid: 0.01 }, s: 1.6 }] : []), { set: { mid: 0, on: false }, s: 0 }] : []), { set: { P: 1 }, s: 3 }]; } }
      ],
      steps: [
        { name: 'Raise the pressure', ask: 'A plain M = 2.5 nozzle needs p₀/pB = 17 to run at its design pressure. What does this tunnel, with a diffuser, need to start?', pick: ['About 2', 'About 17', 'More than 17'], right: 0, from: { M: 2.5, r2: 2.1, P: 1.6, on: false, e: 8 }, set: { M: 2.5, r2: 2.1, P: 2.15, on: true, e: 8 }, then: 'About 2: exactly 2.14, because the diffuser slows the flow and recovers pressure. Press Start up to watch the shock pass.' },
        { name: 'After it has started', ask: 'The tunnel has started. How far can we lower p₀/pB before the shock comes back?', pick: ['Not at all', 'Only to 2.14', 'Below 2.14'], right: 2, from: { M: 2.5, r2: 2.1, P: 2.25, on: true, e: 8 }, set: { M: 2.5, r2: 2.1, P: 1.75, on: true, e: 8 }, then: 'Below 2.14, here to 1.73. The shock now stands near the second throat, where M is lower and the loss smaller. The loop at the right shows it.' },
        { name: 'A second throat too small', ask: 'We close the second throat from 2.1 to 1.8 and start again. Can a very high pressure start the tunnel?', pick: ['Yes, with enough pressure', 'No, never'], right: 1, from: { M: 2.5, r2: 2.1, P: 1.6, on: false, e: 8 }, set: { M: 2.5, r2: 1.8, P: 5, on: false, e: 8 }, then: 'No. The second throat chokes first, and the shock stays in the nozzle. It must be at least 2.00 times the first throat to pass the flow behind the shock.' },
        { name: 'Close it while running', ask: 'The tunnel runs. Now we close the second throat from 2.1 to 1.3. What happens to the pressure ratio it needs to keep running?', pick: ['It rises', 'It stays', 'It falls'], right: 2, from: { M: 2.5, r2: 2.1, P: 1.9, on: true, e: 8 }, set: { M: 2.5, r2: 1.3, P: 1.9, on: true, e: 8 }, vs: true, then: 'It falls from 1.73 to 1.17, because the shock at the throat is weaker. A tunnel with a variable second throat starts open and runs nearly closed.' },
        { name: 'A blunt model', ask: 'We raise the model’s half angle to 25° at M = 2. Do its shocks stay attached?', pick: ['Yes', 'No'], right: 1, from: { M: 2, r2: 1.55, P: 2, e: 8, on: true }, set: { M: 2, r2: 1.55, P: 2, e: 25, on: true }, then: 'No: at M = 2 the largest turn is 23.0°. The shock detaches and stands ahead of the nose.' }
      ],
      lesson: [
        { say: 'Two throats, with the test section between them. At a small p₀/pB the flow is subsonic everywhere, fastest at the throats.', set: { M: 2.5, r2: 2.1, P: 1.03, on: false, e: 8, plot: 'Pressure' } },
        { say: 'More pressure: the first throat chokes and the nozzle turns supersonic, but only up to a normal shock. Behind it the test section is still subsonic.', set: { M: 2.5, r2: 2.1, P: 1.7, on: false, e: 8, plot: 'Pressure' } },
        { say: 'The shock costs total pressure, the dashed orange line. It grows stronger downstream, and is worst just before it enters the test section, at p₀/pB = 2.14.', set: { M: 2.5, r2: 2.1, P: 2.14, on: false, e: 8, plot: 'Pressure' } },
        { say: 'A touch more and the shock runs through the test section into the diffuser. It has been swallowed: the tunnel has started.', set: { M: 2.5, r2: 2.1, P: 2.15, on: true, e: 8, plot: 'Pressure' } },
        { say: 'Now lower the pressure to 1.75. The tunnel still runs, below its starting value, because the shock moves up to the second throat, where M is lower.', set: { M: 2.5, r2: 2.1, P: 1.75, on: true, e: 8, plot: 'Pressure' } },
        { say: 'A smaller second throat would run on even less, but the tunnel could not start: this one is stuck at any pressure. The throat must pass the flow behind the strongest shock.', set: { M: 2.5, r2: 1.8, P: 4, on: false, e: 8, plot: 'Pressure' } }
      ]
    },
    make(f, v) {
      const D = duct(v), { s } = D, L = 84, W = 970, Y = 215, H = 150, px = x => L + W * x, hh = A => H * sqrt(A / s.Ad), N = 100, is = s.is === 'subsonic' && !s.star ? 'still' : s.is, [title, say] = SAY[is], good = is === 'started' || is === 'blown';
      const old = v.ref && duct(v.ref), at = [...new Set([...range(N + 1, i => i / N), ...X, ...[D.x1, D.x2].filter(x => x != null)])].sort((a, b) => a - b), wall = x => hh(D.area(x));
      f.text(L, 24, title, { at: 0, c: is === 'unstarted' ? RED : good ? GREEN : K });
      at.slice(1).forEach((b, i) => { const a = at[i], m = tint(D.mach((a + b) / 2)), z = b < 1 ? 0.8 : 0; f.line([[px(a), Y - wall(a)], [px(b) + z, Y - wall(b)], [px(b) + z, Y + wall(b)], [px(a), Y + wall(a)]], { c: m, w: 0.1, area: true }); });
      [-1, 1].forEach(k => f.line(at.map(x => [px(x), Y + k * (wall(x) + 3)]), { w: 7 }));
      const stand = (x, m) => { const h = wall(x); f.line([[px(x), Y - h], [px(x), Y + h]], { c: RED, w: 7 }).text(px(x), Y - max(...[-0.06, 0, 0.06].map(d => wall(min(1, x + d)))) - 24, `M = ${fx(m, 2)}`, { c: RED, size: 24 }); };
      if (D.x1 != null) stand(D.x1, s.m1); if (D.x2 != null) stand(D.x2, s.m2);
      f.text(px(0.02), Y, 'p_0', { at: 0 }).text(px(1) + 12, Y, 'p_B', { at: 0 });
      [[0.21, 'Nozzle'], [(X[2] + X[3]) / 2, 'Test section'], [0.83, 'Diffuser']].forEach(([x, t]) => f.text(px(x), 392, t, { size: 26 }));
      f.text(px(X[1]), Y + hh(1) + 30, 'A_{t1}', { size: 24 }); f.text(px(X[4]), Y + hh(v.r2) + 30, 'A_{t2}', { size: 24 });
      // the model, and its waves when the flow over it is supersonic
      const xm = (X[2] + X[3]) / 2, c = 110, nx = px(xm) - c / 2, e = rad(v.e), high = D.mach(xm - c / 2 / W - 0.01) > 1.02 && !(is === 'moving' && s.x < xm + c / 2 / W + 0.03), top = hh(s.Ae) - 3, m = high && v.e ? model(v.M, e, c, top) : null, t = v.e ? tan(e) * c / 2 : 0;
      if (m) [1, -1].forEach(k => m.rays.forEach(([o, a, kind]) => { const l = (m.top - o[1]) / sin(a); f.line([[nx + o[0], Y - k * o[1]], [nx + o[0] + l * cos(a), Y - k * (o[1] + l * sin(a))]], kind === 's' ? { c: RED, w: 4 } : { c: BLUE, w: 2 }); }));
      if (v.e) f.line([[nx, Y], [nx + c / 2, Y - t], [nx + c, Y], [nx + c / 2, Y + t], [nx, Y]], { ...BODY, w: 4 });
      if (high && v.e && !m) f.text(px(xm), Y - top + 26, 'Shock detached: not computed', { c: RED, size: 22 });
      // along the tunnel, below it
      const line = (P, fn, o) => { const l = []; at.forEach(x => { if (x === D.x1 || x === D.x2) l.push(P(x, fn(x - 1e-7))); l.push(P(x, fn(x))); }); f.line(l, o); }, press = v.plot === 'Pressure', tall = max(v.M, old ? v.ref.M : 0), big = press ? 1 : tall > 3 ? 4 : tall > 2 ? 3 : 2, y0 = 460;
      const Q = f.axes({ x: L, y: y0, w: W, h: 200, xr: [0, 1], yr: [0, big], yt: press ? [0, 0.25, 0.5, 0.75, 1] : range(big + 1, i => i), dy: press ? 2 : 0, xl: 'x', yl: '' });
      f.text(L + 16, y0 - 28, press ? 'Pressure p/p_0' : 'Mach number', { at: 0, size: 26, c: BLUE }); [X[1], X[4]].forEach(x => f.line([Q(x, 0), Q(x, big)], { w: 2, dash: 'dash', c: GRAY }));
      if (old) { const m = old.mach, pr = x => old.total(x) / p0(m(x)), g = press ? pr : m, l = []; [...new Set([...range(N + 1, i => i / N), ...X, ...[old.x1, old.x2].filter(x => x != null)])].sort((a, b) => a - b).forEach(x => { if (x === old.x1 || x === old.x2) l.push(Q(x, g(x - 1e-7))); l.push(Q(x, g(x))); }); f.line(l, OLD); }
      if (press) { line(Q, D.total, { c: ORANGE, dash: 'dash', w: 3 }); line(Q, x => D.total(x) / p0(D.mach(x)), { c: BLUE }); f.text(L + 220, y0 - 28, 'Total pressure over its value at the inlet', { at: 0, size: 26, c: ORANGE }); if (is !== 'moving' && is !== 'blown' && !(is === 'unstarted' && D.x2 == null)) f.dot(Q(1, 1 / v.P), { c: BLUE }); }
      else { f.line([Q(0, 1), Q(1, 1)], { w: 2, dash: 'dash', c: K }); line(Q, D.mach, { c: BLUE }); }
      // the loop: Mach number in the test section against the pressure ratio
      const end = f.reach(0, max(s.start * 1.3, v.P, ...(old ? [old.s.start * 1.3, v.ref.P] : []))), my = Math.ceil(tall), xt = end > 24 ? 10 : end > 12 ? 5 : end > 5 ? 2 : 1, R = f.axes({ x: 1190, y: 80, w: 320, h: 230, xr: [1, end], yr: [0, my], xt: range(Math.floor((end - 1) / xt + 1e-9) + 1, i => 1 + i * xt), yt: range(my + 1, i => i), dx: 0, dy: 0, xl: '', yl: '' });
      f.text(1190, 34, 'Test-section Mach number', { at: 0, size: 26 }).text(1510, 366, 'p_0/p_B', { at: 1, size: 26 });
      const loop = (v, s, gray) => {
        const low = [...range(12, i => { const P = 1 + (s.choke - 1) * (i / 11) ** 2, m = sqrt(5 * (P ** (2 / 7) - 1)); return R(P, m ? sub(s.Ae / (s.Ad / C.areaRatio(m))) : 0); }), ...range(20, i => { const m = 1 + (s.most - 1) * (i + 1) / 20, a = after(m, s.Ad); return R(1 / a.q, sub(s.Ae / a.s2)); })];
        const jump = R(s.start, v.M), blue = gray ? OLD : { c: BLUE }; f.line(low, blue);
        if (s.can) f.line([low[low.length - 1], jump, R(end, v.M)], blue).arrow([jump[0], (low[low.length - 1][1] + jump[1]) / 2 + 12], [jump[0], (low[low.length - 1][1] + jump[1]) / 2 - 22], blue); else f.line([low[low.length - 1], R(end, sub(s.Ae / v.r2))], blue);
        if (s.can || v.on) {             // the way back
          const a = R(s.run, v.M), under = 1 / s.run < after(s.most, s.Ad).q ? low[low.length - 1][1] : s.run <= s.choke ? R(1, sub(s.Ae / (s.Ad / C.areaRatio(sqrt(5 * (s.run ** (2 / 7) - 1))))))[1] : R(1, sub(s.Ae * C.p0Shock(solve(m => after(m, s.Ad).q - 1 / s.run, 1, s.most))))[1];
          f.line([s.can ? jump : R(end, v.M), a, [a[0], under]], gray ? OLD : { c: RED, dash: 'dash' }).arrow([a[0], (under + a[1]) / 2 - 12], [a[0], (under + a[1]) / 2 + 22], gray ? { c: GRAY, w: 3 } : { c: RED });
        }
      };
      if (old && (old.s.start !== s.start || old.s.run !== s.run)) loop(v.ref, old.s, true); loop(v, s, false);
      if (old && old.s.is !== 'moving') f.dot(R(min(v.ref.P, end), old.test), { c: GRAY, w: 12 });
      if (is !== 'moving') f.dot(R(min(v.P, end), D.test), { c: ORANGE, w: 12 });
      const cd = (D, v) => { const go = v.e && D.mach((X[2] + X[3]) / 2 - c / 2 / W - 0.01) > 1.02 && D.s.is !== 'moving' && model(v.M, rad(v.e), c, 1e3); return go ? fx(go.d.cd, 4) : '–'; };
      const facts = (D, v) => { const { s } = D, run = s.is === 'moving', good = s.is === 'started' || s.is === 'blown'; return [['Test section, M', run ? '' : fx(D.test, 3), good ? GREEN : K], ['p_0/p_B now', run ? '' : fx(v.P, 2), ORANGE], old ? ['p_0/p_B to start', s.can ? fx(s.start, 3) : 'never', BLUE] : [s.can ? 'p_0/p_B to start' : 'p_0/p_B to choke A_{t2}', fx(s.start, 3), BLUE], ['p_0/p_B to keep running', s.can || v.on ? fx(s.run, 3) : 'not started', RED], ['Second throat needed', `${fx(s.need, 3)} A_{t1}`, s.can ? K : RED], ['Test section area', `${fx(s.Ae, 3)} A_{t1}`], ['Model c_d, wave drag', cd(D, v)]]; };
      rows(f, 1130, 440, facts(D, v), v, old && facts(old, v.ref));
      // what a tap explains
      const lost = (m, d = 4) => n(C.p0Shock(m), d), sonic = tx`\frac{A}{A^*}=\frac1M\left(\frac{1+0.2M^2}{1.2}\right)^{3}`;
      const area = u => { const a = D.area(u), M = D.mach(u), t = D.total(u), k = s.is === 'subsonic' ? a / (s.star || 1) : a * t, p = t / p0(M); return { title: `At A = ${fx(a, 2)} times the first throat`, tex: tx`${sonic}=${n(k, 3)}\ \Rightarrow\ M=${n(M, 3)}\\ \frac{p}{p_0}=\frac{p_{0,x}/p_0}{(1+0.2M^2)^{3.5}}=\frac{${n(t, 3)}}{${n(p0(M), 3)}}=${n(p, 3)}`, say: `${M > 1 ? 'The supersonic' : 'The subsonic'} solution. p₀,ₓ is the total pressure here${t < 0.9999 ? '; the shock upstream has lowered it, and A* has grown by the same factor.' : ', still that of the inlet.'}` }; };
      const jumpAt = M => ({ title: `Normal shock at M₁ = ${fx(M, 2)}`, tex: tx`M_2^2=\frac{1+0.2M_1^2}{1.4M_1^2-0.2}\ \Rightarrow\ M_2=${n(C.mShock(M), 3)},\qquad \frac{p_2}{p_1}=1+\tfrac{2.8}{2.4}(M_1^2-1)=${n(1 + 2.8 / 2.4 * (M * M - 1), 2)}\\ \frac{p_{0,2}}{p_{0,1}}=\left[\frac{1.2M_1^2}{1+0.2M_1^2}\right]^{3.5}\left[\frac{2.4}{2.8M_1^2-0.4}\right]^{2.5}=${lost(M)}`, say: `${fx((1 - C.p0Shock(M)) * 100, 1)}% of the total pressure is lost here. That loss sets the pressure ratio the tunnel needs.` });
      const before = 1 / s.start / C.p0Shock(s.most), low2 = C.p0Shock(sup(min(v.r2, s.Ad))), starts = () => (s.can ? { title: 'Pressure ratio to start', tex: tx`\left(\frac{p_0}{p_B}\right)_{\text{start}}=\frac{p_{0,1}}{p_{0,2}}\bigg|_{M=${n(v.M, 2)}}\frac{p_{0,2}}{p_B}=\frac{1}{${lost(v.M)}}\times\frac{1}{${n(before, 4)}}=${n(s.start, 3)}`, say: 'The worst moment: the shock at the entrance of the test section, at the full design Mach number. Behind it the subsonic flow recovers most of what is left.' } : { title: 'Pressure ratio that chokes the second throat', tex: tx`\frac{p_{0,1}}{p_{0,2}}=\frac{A_{t2}}{A_{t1}}=${n(v.r2, 2)}\ \Rightarrow\ M_s=${n(s.most, 3)},\qquad \frac{p_0}{p_B}=${n(s.start, 3)}`, say: 'From here on the shock in the nozzle no longer moves, whatever the pressure. The tunnel cannot start.' });
      const keeps = () => ({ title: 'Pressure ratio to keep running', tex: tx`\frac{A_{t2}}{A_{t1}}=${n(v.r2, 2)}\ \Rightarrow\ M_{t2}=${n(sup(v.r2), 3)},\qquad \left(\frac{p_0}{p_B}\right)_{\text{run}}=\frac{1}{${n(low2, 4)}}\times\frac{1}{${n(1 / s.run / low2, 4)}}=${n(s.run, 3)}`, say: 'After the start the shock may move up to the second throat, where M is lowest. Any lower and it jumps back into the nozzle.' });
      const throat = () => ({ title: 'The second throat', tex: tx`\dot m\propto p_0A^*\ \Rightarrow\ \frac{A_{t2}}{A_{t1}}\ge\frac{p_{0,1}}{p_{0,2}}\bigg|_{M=${n(v.M, 2)}}=\frac{1}{${lost(v.M)}}=${n(s.need, 3)}`, say: `To start, it must pass the flow behind a shock at the design Mach number. Now it is ${fx(v.r2, 2)}: ${s.can ? 'large enough.' : 'too small.'}` });
      const wedge = x => {
        if (!m) return high && v.e ? { title: 'Detached shock', tex: tx`\theta=${v.e}^\circ>\theta_{\max}(M=${n(v.M, 2)})=${n(deg(C.turn(v.M, C.betaMax(v.M))), 1)}^\circ`, say: 'No attached oblique shock turns the flow this much. A curved shock stands ahead of the nose.' } : null;
        const [f1, f2] = m.d.f; return x < nx + c / 2 ? { title: 'Oblique shock from the nose', tex: tx`\tan\theta=2\cot\beta\,\frac{M^2\sin^2\beta-1}{M^2(1.4+\cos2\beta)+2}\\ \theta=${v.e}^\circ\ \Rightarrow\ \beta=${n(deg(m.b1), 1)}^\circ,\quad M_2=${n(f1.M, 2)}`, say: 'The weak solution. The pressure on the front faces is higher than in the test section.' }
          : { title: 'Expansion fan and wave drag', tex: tx`\nu(M_3)=\nu(M_2)+2\varepsilon=${n(deg(C.nu(f1.M)), 1)}^\circ+${n(2 * v.e, 0)}^\circ\ \Rightarrow\ M_3=${n(f2.M, 2)}\\ c_d=${n(m.d.cd, 4)}`, say: 'High pressure on the front faces and low pressure on the back ones: that difference is the wave drag.' };
      };
      const inTest = () => (is === 'moving' ? jumpAt(s.m1) : area((X[2] + X[3]) / 2));
      const table = [inTest, () => ({ title: 'Pressure ratio now', tex: tx`\frac{p_0}{p_B}=${n(v.P, 2)},\qquad p_B=${n(1 / v.P, 3)}\,p_0`, say: 'p₀ is the total pressure at the inlet and p_B the pressure where the diffuser ends.' }), starts, keeps, throat, () => ({ title: 'Test-section area', tex: tx`${sonic},\qquad M=${n(v.M, 2)}\ \Rightarrow\ \frac{A}{A_{t1}}=${n(s.Ae, 3)}`, say: 'The area ratio of the nozzle alone sets the design Mach number.' }), () => wedge(nx + c)];
      f.tip = (x, y) => {
        if (x >= 1120 && y > 415 && y < 725) return table[max(0, min(6, Math.round((y - 440) / 40)))]();
        if (x > 1150 && y < 390) return abs(x - R(s.start, 0)[0]) <= abs(x - R(s.run, 0)[0]) || !(s.can || v.on) ? starts() : keeps();
        const u = (x - L) / W, duct = abs(y - Y) < H + 45; if (is === 'still' || u < -0.03 || u > 1.03 || !(duct || (y > 420 && y < 690))) return null; const at = max(0, min(1, u));
        if (D.x1 != null && abs(u - D.x1) < 0.018) return jumpAt(s.m1); if (D.x2 != null && abs(u - D.x2) < 0.018) return jumpAt(s.m2);
        if (duct && x > nx - 12 && x < nx + c + 40 && abs(y - Y) < 75) { const q = wedge(x); if (q) return q; }
        if (duct && abs(u - X[4]) < 0.03) return throat();
        return area(at);
      };
      // the flow for the specks
      const speed = M => 330 * M / sqrt(T0(M));
      f.flow = is === 'still' ? null : { at: (x, y) => {
        const u = (x - L) / W; if (u < 0 || u > 1) return null; const h = wall(u), M = D.mach(u), q = speed(M), z = (y - Y) / h; if (abs(z) > 1) return null;
        const a = x - nx, b = abs(y - Y), k = y < Y ? -1 : 1; if (v.e && a > 0 && a < c && b < t * (1 - abs(2 * a / c - 1))) return null;
        if (m && a > 0 && b < m.top && a > b / tan(m.b1)) {     // between the waves the flow follows the faces of the model
          const mid = (m.a + m.b) / 2, w = a < c / 2 + (b - t) / tan(mid) ? [m.d.f[0].M, e] : a < c + b / tan(m.last) ? [m.d.f[1].M, -e] : null; if (w) return [speed(w[0]) * cos(w[1]), k * speed(w[0]) * sin(w[1])];
        }
        const g = (wall(min(1, u + 1e-3)) - wall(max(0, u - 1e-3))) / (2e-3 * W); return [q, q * z * g];
      }, inlet: [L, Y - wall(0) + 4, Y + wall(0) - 4], out: L + W };
      terms(f, 'quasi-one-dimensional, inviscid, γ = 1.4, steady at each pressure ratio. A real tunnel needs more pressure. Model blockage left out.');
      return `${say} Quasi-one-dimensional and inviscid; the diffuser ends at 1.5 times the test-section area. Real tunnels need more pressure. The model’s blockage and wave reflections are left out.`;
    }
  });
  /* ---------- a shock tube ---------- */
  /* One-dimensional and inviscid, calorically perfect gases: air (gamma = 1.4) at 15 °C in the driven part, air or helium in the
     driver. A 10 m tube, closed at both ends. The run ends when the head of the expansion reaches the left end or the reflected
     shock meets the contact surface: from then on the waves act on each other, which is not computed. */
  const TUBE = 10, A1 = 340.29, GAS = { Air: { g: 1.4, r: 1 }, Helium: { g: 5 / 3, r: 2077.1 / 287.05 } }, STATES = {};
  function burst(P, tr, gas, at) {     // p4/p1, T4/T1, the driver gas, the place of the diaphragm over the length
    const key = [P, tr, gas, at].join('|'); if (STATES[key]) return STATES[key];
    const { g, r } = GAS[gas], h = (g - 1) / 2, a4 = A1 * sqrt(tr * r * g / G), x0 = at * TUBE, u = m => 2 * A1 / (G + 1) * (m - 1 / m), p21 = m => 1 + 2 * G / (G + 1) * (m * m - 1);
    const most = solve(m => u(m) * h / a4 - 1, 1, 60), Ms = solve(m => p21(m) * (1 - h * u(m) / a4) ** (-g / h) - P, 1, most * (1 - 1e-9));      // the shock tube equation
    const p2 = p21(Ms), t2 = p2 * (2 + (G - 1) * Ms * Ms) / ((G + 1) * Ms * Ms), u2 = u(Ms), W = Ms * A1, a2 = A1 * sqrt(t2), a3 = a4 - h * u2, t3 = tr * (a3 / a4) ** 2;
    const k = Ms / (Ms * Ms - 1) * sqrt(1 + 2 * (G - 1) / (G + 1) ** 2 * (Ms * Ms - 1) * (G + 1 / (Ms * Ms))), Mr = (1 + sqrt(1 + 4 * k * k)) / (2 * k), Wr = Mr * a2 - u2, p5 = p2 * p21(Mr), t5 = t2 * p21(Mr) * (2 + (G - 1) * Mr * Mr) / ((G + 1) * Mr * Mr);
    const hit = (TUBE - x0) / W, head = x0 / a4, meet = (TUBE - x0 + Wr * hit) / (u2 + Wr), end = min(head, meet), old = Object.keys(STATES); if (old.length > 60) delete STATES[old[0]];
    return (STATES[key] = { P, tr, g, h, r, a4, x0, Ms, p2, t2, u2, W, a2, a3, t3, Mr, Wr, p5, t5, hit, head, meet, end, tail: u2 - a3 });
  }
  function gasAt(s, x, t) {            // region, p/p1, T/T1, rho/rho1 and the speed of the gas, at x (m) and t (s)
    const make = (n, p, T, u, r = 1) => ({ n, p, T, u, d: p / T / r }), d = x - s.x0;
    if (t <= 0 ? d < 0 : d < -s.a4 * t) return make(4, s.P, s.tr, 0, s.r); if (t <= 0) return make(1, 1, 1, 0);
    if (d < s.tail * t) { const u = 2 / (s.g + 1) * (s.a4 + d / t), q = 1 - s.h * u / s.a4; return make('fan', s.P * q ** (s.g / s.h), s.tr * q * q, u, s.r); }
    if (d < s.u2 * t) return make(3, s.p2, s.t3, s.u2, s.r);
    if (t < s.hit) return d < s.W * t ? make(2, s.p2, s.t2, s.u2) : make(1, 1, 1, 0);
    return x < TUBE - s.Wr * (t - s.hit) ? make(2, s.p2, s.t2, s.u2) : make(5, s.p5, s.t5, 0);
  }
  function carried(s, x, t) {          // where the gas that was at x is at the time t
    const d = x - s.x0; if (d >= 0) { const a = d / s.W; if (t <= a) return x; const y = x + s.u2 * (t - a); if (t <= s.hit) return y; const b = (TUBE + s.Wr * s.hit - x + s.u2 * a) / (s.u2 + s.Wr); return t < b ? y : x + s.u2 * (b - a); }
    const a = -d / s.a4; if (t <= a) return x; const k = (s.g - 1) / (s.g + 1), c = s.a4 / k, q = s.a4 / s.h, b = a * (c / (q - s.tail)) ** (1 / k);      // x/t = q - c (a/t)^k inside the fan
    return t < b ? s.x0 + t * (q - c * (a / t) ** k) : s.x0 + s.tail * b + s.u2 * (t - b);
  }
  const SHOW = { Pressure: ['p', 'p/p_1', 1], Temperature: ['T', 'T/T_1', 1], Density: ['d', 'ρ/ρ_1', 1], 'Gas speed': ['u', 'u, m/s', 0] };
  add({
    id: 'shocktube', group: 'Playgrounds', name: 'Shock tube',
    params: [num('t', 'Time, % of the run', 45, 0, 100, 1, [0, 100, 0.5]), num('P', 'Pressure ratio p₄/p₁', 10, 1.5, 200, 1, [1.5, 100, 0.5]), num('T', 'Temperature ratio T₄/T₁', 1, 0.5, 4, 0.1), num('at', 'Diaphragm at x/L', 0.6, 0.3, 0.8, 0.05),
      { name: 'gas', label: 'Driver gas', v: 'Air', of: ['Air', 'Helium'] }, { name: 'plot', label: 'Plot', v: 'Pressure', of: Object.keys(SHOW) }],
    play: {
      about: 'Burst a diaphragm between high and low pressure: a shock runs one way and an expansion the other, side by side with the x–t diagram.', still: true,
      runs: [
        { name: 'Burst the diaphragm', path: () => [{ set: { t: 0 }, s: 0 }, { set: { t: 100 }, s: 9 }] },
        { name: 'Raise p₄', path: v => [{ set: { P: 2 }, s: 1 }, { set: { P: 100 }, s: 7 }, { set: { P: v.P }, s: 1.5 }] }
      ],
      steps: [
        { name: 'Behind the shock', ask: 'Air at 10 p₁ on the left, p₁ on the right. The diaphragm bursts. What is the pressure behind the shock?', pick: ['About 3 p₁', 'About 5.5 p₁', '10 p₁'], right: 0, from: { P: 10, T: 1, gas: 'Air', at: 0.6, t: 0, plot: 'Pressure' }, set: { P: 10, T: 1, gas: 'Air', at: 0.6, t: 50, plot: 'Pressure' }, then: 'About 2.8 p₁. The shock raises p₁ and the expansion lowers p₄ until both sides have the same pressure and speed. It lies near √10, not at the mean.' },
        { name: 'Ten times the pressure', ask: 'At p₄/p₁ = 10 the shock Mach number is 1.6. What is it at p₄/p₁ = 100?', pick: ['About 2.4', 'About 5', 'About 16'], right: 0, from: { P: 10, T: 1, gas: 'Air', at: 0.6, t: 45 }, set: { P: 100, T: 1, gas: 'Air', at: 0.6, t: 45 }, vs: true, then: 'Only about 2.4. Much of the pressure is spent on moving the driver gas itself. Even an infinite ratio of cold air gives a limit of 6.2.' },
        { name: 'The contact surface', ask: 'The two gases touch at the contact surface. What is the same on its two sides?', pick: ['p and T', 'p and u', 'T and ρ'], right: 1, from: { P: 10, T: 1, gas: 'Air', at: 0.6, t: 60, plot: 'Pressure' }, set: { P: 10, T: 1, gas: 'Air', at: 0.6, t: 60, plot: 'Temperature' }, then: 'Pressure and speed. The temperature jumps: the shock heated the gas on the right, and the expansion cooled the gas on the left.' },
        { name: 'Helium', ask: 'Same pressure ratio, but the driver gas is helium instead of air. What happens to the shock?', pick: ['Stronger', 'The same', 'Weaker'], right: 0, from: { P: 10, T: 1, gas: 'Air', at: 0.6, t: 80, plot: 'Pressure' }, set: { P: 10, T: 1, gas: 'Helium', at: 0.6, t: 80, plot: 'Pressure' }, vs: true, then: 'Stronger. Sound is three times faster in helium, so it loses less pressure in getting up to speed. Heating the driver gas works in the same way.' },
        { name: 'At the closed end', ask: 'The shock reaches the closed end and reflects. What is the pressure rise there, compared with the first one, p₂ − p₁?', pick: ['The same', 'Twice', 'More than twice'], right: 2, from: { P: 10, T: 1, gas: 'Air', at: 0.6, t: 55, plot: 'Pressure' }, set: { P: 10, T: 1, gas: 'Air', at: 0.6, t: 95, plot: 'Pressure' }, then: 'More than twice. Sound waves double at a wall; a shock does more, because it reflects into gas that is already compressed and hot.' }
      ],
      lesson: [
        { say: 'High pressure on the left, region 4, and low pressure on the right, region 1. A diaphragm holds them apart. Nothing moves yet.', set: { P: 10, T: 1, gas: 'Air', at: 0.6, t: 0, plot: 'Pressure' } },
        { say: 'It bursts. A shock runs right into region 1 and an expansion runs left into region 4. The gray lines move with the gas: they crowd behind the shock.', set: { P: 10, T: 1, gas: 'Air', at: 0.6, t: 40, plot: 'Pressure' } },
        { say: 'In the x–t diagram each wave is a line. A flatter line is a faster wave. The orange line is now; the plot below is the cut along it.', set: { P: 10, T: 1, gas: 'Air', at: 0.6, t: 60, plot: 'Pressure' } },
        { say: 'Pressure is the same in regions 2 and 3, but not the temperature: 2 was heated by the shock and 3 cooled by the expansion. The contact surface lies between.', set: { P: 10, T: 1, gas: 'Air', at: 0.6, t: 60, plot: 'Temperature' } },
        { say: 'At the closed end the gas must stop, so a second shock runs back. Region 5 behind it is at rest, hot and dense. That is where chemistry is measured.', set: { P: 10, T: 1, gas: 'Air', at: 0.6, t: 95, plot: 'Temperature' } },
        { say: 'For a stronger shock use a light or hot driver gas. Case A is air and case B helium, at the same p₄/p₁ and the same time.', from: { P: 10, T: 1, gas: 'Air', at: 0.6, t: 60, plot: 'Pressure' }, set: { P: 10, T: 1, gas: 'Helium', at: 0.6, t: 80, plot: 'Pressure' }, vs: true }
      ]
    },
    make(f, v) {
      const s = burst(v.P, v.T, v.gas, v.at), t = s.end * v.t / 100, old = v.ref && burst(v.ref.P, v.ref.T, v.ref.gas, v.ref.at), to = old && min(t, old.end), L = 90, W = 940, px = x => L + W * x / TUBE, [key, label, rest] = SHOW[v.plot];
      // the tube, shaded by what is plotted
      const wave = s => t => { const l = [s.x0 - s.a4 * t, ...range(9, i => s.x0 + (-s.a4 + (s.tail + s.a4) * (i + 1) / 9) * t), s.x0 + s.u2 * t]; l.push(t < s.hit ? s.x0 + s.W * t : TUBE - s.Wr * (t - s.hit)); return l; };
      const states = s => [gasAt(s, 0, 0), gasAt(s, TUBE, 0), ...(s.end > 0 ? [{ p: s.p2, T: s.t2, d: s.p2 / s.t2, u: s.u2 }, { p: s.p2, T: s.t3, d: s.p2 / s.t3 / s.r, u: s.u2 }, ...(s.hit < s.end ? [{ p: s.p5, T: s.t5, d: s.p5 / s.t5, u: 0 }] : [])] : [])];
      const all = states(s).map(q => q[key]), lo = min(...all), hi = max(...all), hue = q => { const k = v.plot === 'Pressure' || v.plot === 'Density' ? Math.log(q / lo) / Math.log(hi / lo) : (q - lo) / (hi - lo); return '#' + [[240, 246, 255], [247, 150, 110]].reduce((a, b) => a.map((z, i) => Math.round(z + (b[i] - z) * max(0, min(1, k || 0))))).map(z => z.toString(16).padStart(2, '0')).join(''); };
      const ends = t > 0 ? [0, ...wave(s)(t), TUBE] : [0, s.x0, TUBE], y0 = 62, y1 = 158;
      ends.slice(1).forEach((b, i) => { const a = ends[i]; if (b - a < 1e-6) return; f.line([[px(a), y0], [px(b) + 0.6, y0], [px(b) + 0.6, y1], [px(a), y1]], { c: hue(gasAt(s, (a + b) / 2, t)[key]), w: 0.1, area: true }); });
      range(39, i => (i + 1) * TUBE / 40).forEach(x => { const q = px(carried(s, x, t)); f.line([[q, y0 + 14], [q, y1 - 14]], { w: 1.5, c: GRAY }); });
      const front = t < s.hit ? s.x0 + s.W * t : TUBE - s.Wr * (t - s.hit), touch = s.x0 + s.u2 * t;
      if (t > 0) f.line([[px(touch), y0], [px(touch), y1]], { c: GREEN, w: 4, dash: 'dash' }).line([[px(front), y0], [px(front), y1]], { c: RED, w: 6 }); else f.line([[px(s.x0), y0], [px(s.x0), y1]], { w: 6 });
      f.line([[px(0), y0], [px(TUBE), y0], [px(TUBE), y1], [px(0), y1], [px(0), y0], [px(TUBE), y0]], { w: 6 });
      f.text(L, 30, `${v.gas} at ${+v.P.toFixed(1)} p_1`, { at: 0, size: 26 }).text(px(TUBE), 30, 'Air at p_1, 15 °C', { at: 1, size: 26 }).text(px(s.x0), 30, t > 0 ? '' : 'Diaphragm', { size: 26 });
      // x-t diagram
      const top = f.reach(1, max(s.end, old ? old.end : 0) * 1e3 * 1.04), st = nice(top / 3.5), Q = f.axes({ x: L, y: 205, w: W, h: 235, xr: [0, TUBE], yr: [0, top], xt: [], yt: range(Math.floor(top / st + 1e-9) + 1, i => i * st), dy: st < 1 ? 1 : 0, xl: '', yl: '' }), T = s.end * 1e3;
      f.text(L + 16, 196, 't, ms', { at: 0, size: 24 });
      const lines = (s, look) => { const e = s.end, q = (x, t) => Q(x, t * 1e3); range(look ? 2 : 6, i => (look ? i : i / 5)).forEach(i => f.line([q(s.x0, 0), q(s.x0 + (-s.a4 + (s.tail + s.a4) * i) * e, e)], look || { c: BLUE, w: i === 0 || i === 1 ? 4 : 2 })); f.line([q(s.x0, 0), q(s.x0 + s.u2 * e, e)], look || { c: GREEN, w: 4, dash: 'dash' }); f.line(s.hit < e ? [q(s.x0, 0), q(TUBE, s.hit), q(TUBE - s.Wr * (e - s.hit), e)] : [q(s.x0, 0), q(s.x0 + s.W * e, e)], look || { c: RED, w: 5 }); };
      if (old) lines(old, OLD); lines(s); f.line([Q(TUBE, 0), Q(TUBE, top)], { w: 3 }); f.line([Q(0, t * 1e3), Q(TUBE, t * 1e3)], { c: ORANGE, w: 4 });
      const spot = (n, x, tt, c) => { const q = Q(x, tt * 1e3); f.text(q[0], q[1], String(n), { size: 28, c }); }, e = s.end, u = min(e, s.hit);
      spot(4, (s.x0 - s.a4 * e * 0.45) * 0.4, e * 0.4, K); spot(1, s.x0 + (TUBE - s.x0) * 0.8, s.hit < e * 1.6 ? min(e, s.hit) * 0.3 : e * 0.4, K); spot(3, s.x0 + (max(s.tail, -s.a4) + s.u2) / 2 * e * 0.85, e * 0.85, K); spot(2, s.x0 + (s.u2 + s.W) / 2 * u * 0.86, u * 0.86, K); if (s.hit < e * 0.9) spot(5, TUBE - s.Wr * (e - s.hit) * 0.22, s.hit + (e - s.hit) * 0.75, K);
      // the cut at this time
      const roof = f.reach(0, max(hi, ...(old ? states(old).map(q => q[key]) : [])) * 1.05), sy = nice(roof / 3.5), low = 0, R = f.axes({ x: L, y: 510, w: W, h: 215, xr: [0, TUBE], yr: [low, roof], xt: range(6, i => i * 2), yt: range(Math.floor(roof / sy + 1e-9) + 1, i => i * sy), dx: 0, dy: sy < 1 ? 1 : 0, xl: 'x, m', yl: '' });
      f.text(L + 16, 490, label + (v.plot === 'Gas speed' ? '' : `, ${v.plot.toLowerCase()}`), { at: 0, size: 26, c: BLUE });
      const cut = (s, t, look) => { const x = t > 0 ? wave(s)(t) : [s.x0], l = [R(0, gasAt(s, 0, t)[key])]; x.forEach((q, i) => { const jump = t <= 0 || i >= x.length - 2; if (jump) l.push(R(q, gasAt(s, q - 1e-7, t)[key]), R(q, gasAt(s, q + 1e-7, t)[key])); else l.push(R(q, gasAt(s, q, t)[key])); }); l.push(R(TUBE, gasAt(s, TUBE - 1e-9, t)[key])); f.line(l, look); };
      if (old) cut(old, to, OLD); cut(s, t, { c: BLUE });
      const facts = (s, t) => [['Time', `${fx(t * 1e3, 2)} ms`, ORANGE], ['Shock Mach number M_s', fx(s.Ms, 3), RED], ['Shock speed', `${fx(s.W, 0)} m/s`, RED], ['p_2/p_1 = p_3/p_1', fx(s.p2, 2)], ['Gas speed u_2 = u_3', `${fx(s.u2, 0)} m/s`, GREEN], ['T_2/T_1', fx(s.t2, 2)], ['T_3/T_1', fx(s.t3, 2)], ['Reflected: p_5/p_1', fx(s.p5, 2)], ['Reflected: T_5/T_1', fx(s.t5, 2)]];
      rows(f, 1120, 245, facts(s, t), v, old && facts(old, to));
      f.text(1120, 640, 'Shock', { at: 0, size: 24, c: RED }).text(1210, 640, 'Contact surface', { at: 0, size: 24, c: GREEN }).text(1410, 640, 'Expansion', { at: 0, size: 24, c: BLUE });
      const hot = s.hit < s.end ? s.t5 : s.t2; if (hot * 288.15 > 1000) wrap(f, 1120, 692, [`Region ${s.hit < s.end ? 5 : 2} is at ${fx(hot * 288.15, 0)} K here. Above`, 'about 800 K, γ falls and air gets less hot.'], { c: RED, size: 24 });
      // what a tap explains
      const mix = `${v.gas === 'Air' ? '1.4' : '5/3'}`, tubeEq = () => ({ title: `The shock, M_s = ${fx(s.Ms, 2)}`.replace('M_s', 'Mₛ'), tex: tx`\frac{p_4}{p_1}=\frac{p_2}{p_1}\left[1-\frac{\gamma_4-1}{2}\,\frac{u_2}{a_4}\right]^{-\frac{2\gamma_4}{\gamma_4-1}}\\ ${n(s.P, 1)}=${n(s.p2, 3)}\left[1-${n(s.h, 3)}\times\frac{${n(s.u2, 0)}}{${n(s.a4, 0)}}\right]^{-${n(s.g / s.h, 1)}}\ \Rightarrow\ M_s=${n(s.Ms, 3)}`, say: `Solved for the shock whose p₂ and u₂ match the expanded driver gas. It runs at ${fx(s.W, 0)} m/s.` });
      const two = () => ({ title: 'Region 2: behind the shock', tex: tx`\frac{p_2}{p_1}=1+\tfrac{2.8}{2.4}(M_s^2-1)=${n(s.p2, 2)},\qquad u_2=\frac{2a_1}{2.4}\left(M_s-\frac1{M_s}\right)=${n(s.u2, 0)}\ \text{m/s}\\ \frac{T_2}{T_1}=\frac{p_2}{p_1}\,\frac{2+0.4M_s^2}{2.4M_s^2}=${n(s.t2, 3)}`, say: `The shock sets the still gas moving at ${fx(s.u2, 0)} m/s, here M = ${fx(s.u2 / s.a2, 2)}.` });
      const three = () => ({ title: 'Region 3: expanded driver gas', tex: tx`a_3=a_4-\tfrac{\gamma_4-1}{2}\,u_3=${n(s.a4, 0)}-${n(s.h, 3)}\times${n(s.u2, 0)}=${n(s.a3, 0)}\ \text{m/s}\\ \frac{T_3}{T_4}=\left(\frac{a_3}{a_4}\right)^2=${n(s.t3 / s.tr, 3)},\qquad \frac{p_3}{p_4}=\left(\frac{T_3}{T_4}\right)^{\frac{\gamma_4}{\gamma_4-1}}=${n(s.p2 / s.P, 3)}`, say: `Isentropic, γ₄ = ${mix}. The driver gas cools as it expands to the pressure of region 2.` });
      const five = () => ({ title: 'Region 5: behind the reflected shock', tex: tx`\frac{M_r}{M_r^2-1}=\frac{M_s}{M_s^2-1}\sqrt{1+\frac{2(0.4)}{2.4^2}(M_s^2-1)\left(1.4+\frac1{M_s^2}\right)}\ \Rightarrow\ M_r=${n(s.Mr, 3)}\\ \frac{p_5}{p_1}=\frac{p_2}{p_1}\left[1+\tfrac{2.8}{2.4}(M_r^2-1)\right]=${n(s.p5, 2)},\qquad \frac{T_5}{T_1}=${n(s.t5, 2)}`, say: 'The reflected shock has just the strength that brings the gas to rest at the closed end.' });
      const contact = () => ({ title: 'Contact surface', tex: tx`p_3=p_2=${n(s.p2, 2)}\,p_1,\qquad u_3=u_2=${n(s.u2, 0)}\ \text{m/s}\\ T_3=${n(s.t3, 2)}\,T_1\ \ne\ T_2=${n(s.t2, 2)}\,T_1`, say: 'The gases do not mix here. Pressure and speed must match; temperature, density and entropy need not.' });
      const still = q => ({ title: `Region ${q}: not reached yet`, tex: q === 1 ? tx`a_1=\sqrt{\gamma_1R_1T_1}=340\ \text{m/s},\qquad u_1=0` : tx`a_4=a_1\sqrt{\frac{\gamma_4R_4T_4}{\gamma_1R_1T_1}}=${n(s.a4, 0)}\ \text{m/s},\qquad u_4=0`, say: q === 1 ? 'No signal can run ahead of the shock, so this gas is still at rest.' : 'The head of the expansion runs into this gas at the speed of sound a₄. Until then it is at rest.' });
      const fan = (x, t) => { const q = gasAt(s, x, t); return { title: 'Inside the expansion', tex: tx`u=\frac{2}{\gamma_4+1}\left(a_4+\frac{x-x_0}{t}\right)=\frac{2}{${n(s.g + 1, 2)}}\left(${n(s.a4, 0)}${x < s.x0 ? '-' : '+'}${n(abs(x - s.x0) / t, 0)}\right)=${n(q.u, 0)}\ \text{m/s}\\ \frac{p}{p_4}=\left[1-\tfrac{\gamma_4-1}{2}\frac{u}{a_4}\right]^{\frac{2\gamma_4}{\gamma_4-1}}=${n(q.p / s.P, 3)}`, say: 'Everything depends on (x − x₀)/t alone, so the fan only stretches as time goes on.' }; };
      const tell = (x, t) => { if (t < 1e-9) return x < s.x0 ? still(4) : still(1); const near = 0.11; if (abs(x - s.x0 - s.u2 * t) < near) return contact(); const w = t < s.hit ? s.x0 + s.W * t : TUBE - s.Wr * (t - s.hit); if (abs(x - w) < near) return t < s.hit ? tubeEq() : five(); const q = gasAt(s, x, t).n; return q === 2 ? two() : q === 3 ? three() : q === 5 ? five() : q === 'fan' ? fan(x, t) : still(q); };
      const table = [() => ({ title: 'Where the waves are now', tex: tx`x_{\text{shock}}=x_0+M_sa_1t,\qquad x_{\text{contact}}=x_0+u_2t,\qquad x_{\text{head}}=x_0-a_4t\\ t=${n(t * 1e3, 2)}\ \text{ms},\qquad x_0=${n(s.x0, 1)}\ \text{m}`, say: `The run ends at ${fx(s.end * 1e3, 2)} ms, when ${s.head < s.meet ? 'the expansion reaches the left end' : 'the reflected shock meets the contact surface'}.` }), tubeEq, tubeEq, two, two, two, three, five, five];
      f.tip = (x, y) => {
        if (x > 1105 && y > 222 && y < 590) return table[max(0, min(8, Math.round((y - 245) / 40)))](); if (x < L - 8 || x > L + W + 8) return null; const X = max(0, min(TUBE, (x - L) / W * TUBE));
        if (y > y0 - 10 && y < y1 + 10) return tell(X, t); if (y > 200 && y < 445) return tell(X, min(s.end, max(0, (Q(0, 0)[1] - y) / 235 * top / 1e3))); return y > 500 && y < 760 ? tell(X, t) : null;
      };
      terms(f, 'one-dimensional, inviscid, perfect gases with constant γ, instant burst. A 10 m tube; the run stops before waves meet each other.');
      return `Mₛ = ${fx(s.Ms, 2)} from the shock tube equation. The run ends at ${fx(s.end * 1e3, 1)} ms, when ${s.head < s.meet ? 'the expansion reaches the left end' : 'the reflected shock meets the contact surface'}. Real tubes give a weaker shock, because of the walls and the time the diaphragm takes to open.`;
    }
  });

  /* ---------- a finite wing ---------- */
  /* Prandtl's lifting line with thin symmetric sections (slope 2 pi, angles from zero lift), solved for the Fourier series
     Gamma = 2 b V sum A_n sin(n t), y = (b/2) cos t, with odd n at as many points. b = V = 1. C_L is given and the angle follows. */
  const TERMS = 24, wings = {};
  function solveLine(chord) {          // the series for alpha = 1 at every section, and for alpha = |2y/b| (twist)
    const t = range(TERMS, i => (i + 1) * PI / (2 * TERMS)), m = t.map(q => { const k = PI * chord(q) / 2; return [...range(TERMS, j => { const o = 2 * j + 1; return sin(o * q) * (o * k / sin(q) + 1); }), k, k * cos(q)]; });      // the last two columns: the right-hand sides
    for (let i = 0; i < TERMS; i++) { let p = i; for (let r = i + 1; r < TERMS; r++) if (abs(m[r][i]) > abs(m[p][i])) p = r; [m[i], m[p]] = [m[p], m[i]]; for (let r = 0; r < TERMS; r++) if (r !== i) { const q = m[r][i] / m[i][i]; if (q) for (let c = i; c < TERMS + 2; c++) m[r][c] -= q * m[i][c]; } }
    return [0, 1].map(k => m.map((r, i) => r[TERMS + k] / r[i]));
  }
  function wing(v) {
    const key = [v.AR, v.taper, v.twist, v.CL, v.shape].join('|'); if (wings[key]) return wings[key];
    const oval = v.shape === 'Elliptic', chord = t => (oval ? 4 / (PI * v.AR) * sin(t) : 2 / (v.AR * (1 + v.taper)) * (1 - (1 - v.taper) * abs(cos(t)))), [a, b] = solveLine(chord), tw = rad(v.twist);
    const al = (v.CL / (PI * v.AR) - tw * b[0]) / a[0], A = a.map((q, i) => q * al + b[i] * tw), sum = (t, w) => A.reduce((s, q, i) => s + w(2 * i + 1) * q * sin((2 * i + 1) * t), 0);
    const cdi = PI * v.AR * A.reduce((s, q, i) => s + (2 * i + 1) * q * q, 0), gam = t => 2 * sum(t, () => 1), wash = t => (sin(t) < 1e-6 ? A.reduce((s, q, i) => s + (2 * i + 1) ** 2 * q, 0) : sum(t, n => n) / sin(t));
    // the wake far behind, seen along the flow: the plane outside a flat sheet, mapped to the outside of a circle; y right, z up, as fractions of b
    const cross = (y, z) => {
      const q = [4 * (y * y - z * z) - 1, 8 * y * z], r = Math.pow(q[0] * q[0] + q[1] * q[1], 0.25), g = Math.atan2(q[1], q[0]) / 2; let R = [r * cos(g), r * sin(g)]; if (R[0] * y + R[1] * z < 0) R = [-R[0], -R[1]];
      const Z = [2 * y + R[0], 2 * z + R[1]], d = Z[0] * Z[0] + Z[1] * Z[1], I = [Z[0] / d, -Z[1] / d], I2 = [I[0] * I[0] - I[1] * I[1], 2 * I[0] * I[1]]; let P = I2, F = [0, 0];      // P = 1/Z^(n+1)
      A.forEach((q, i) => { const k = (2 * i + 1) * q; F[0] += k * P[1]; F[1] -= k * P[0]; P = [P[0] * I2[0] - P[1] * I2[1], P[0] * I2[1] + P[1] * I2[0]]; });
      const D = [(1 - I2[0]) / 4, -I2[1] / 4], e = D[0] * D[0] + D[1] * D[1]; return [(F[0] * D[0] + F[1] * D[1]) / e, -(F[1] * D[0] - F[0] * D[1]) / e];
    };
    const old = Object.keys(wings); if (old.length > 60) delete wings[old[0]];
    return (wings[key] = { al, A, chord, gam, wash, cross, cdi, e: v.CL ? v.CL * v.CL / (PI * v.AR * cdi) : 1, slope: PI * v.AR * a[0], cl: t => 2 * gam(t) / chord(t), oval });
  }
  const SPAN = { 'Circulation': ['Γ/(bV_∞)', 3], 'Section lift cl': ['c_l', 2], 'Induced angle': ['α_i, degrees', 1] };
  add({
    id: 'finitewing', group: 'Playgrounds', name: 'Finite wing',
    params: [num('AR', 'Aspect ratio b²/S', 8, 4, 20, 0.5), num('taper', 'Taper ratio ct/cr', 0.4, 0.05, 1, 0.05, [0.05, 1, 0.01]), num('CL', 'Lift coefficient CL', 0.5, 0, 1.2, 0.05, [0, 1.2, 0.01]), num('twist', 'Tip twist, degrees', 0, -6, 6, 0.5),
      { name: 'shape', label: 'Planform', v: 'Tapered', of: ['Tapered', 'Elliptic'] }, { name: 'plot', label: 'Plot along the span', v: 'Circulation', of: Object.keys(SPAN) }],
    play: {
      about: 'Change the aspect ratio, taper and twist, and watch the lift along the span, the wake behind the wing and the induced drag.',
      runs: [
        { name: 'Sweep aspect ratio', path: v => [{ set: { AR: 4 }, s: 1 }, { set: { AR: 20 }, s: 6 }, { set: { AR: v.AR }, s: 1.5 }] },
        { name: 'Sweep taper', path: v => [{ set: { shape: 'Tapered', taper: 1 }, s: 1 }, { set: { taper: 0.05 }, s: 6 }, { set: { taper: v.taper }, s: 1.5 }] }
      ],
      steps: [
        { name: 'Twice the aspect ratio', ask: 'The aspect ratio goes from 6 to 12 at the same CL. What happens to the induced drag coefficient?', pick: ['It stays', 'It halves', 'It falls to a quarter'], right: 1, from: { AR: 6, taper: 0.4, twist: 0, CL: 0.5, shape: 'Tapered', plot: 'Induced angle' }, set: { AR: 12, taper: 0.4, twist: 0, CL: 0.5, shape: 'Tapered', plot: 'Induced angle' }, vs: true, then: 'It halves: CDi = CL²/(π e AR). The tips are farther apart, so the downwash on the wing is smaller.' },
        { name: 'Twice the lift', ask: 'The same wing flies at CL = 1.0 instead of 0.5. What happens to the induced drag coefficient?', pick: ['×2', '×4', '×8'], right: 1, from: { AR: 8, taper: 0.4, twist: 0, CL: 0.5, shape: 'Tapered', plot: 'Induced angle' }, set: { AR: 8, taper: 0.4, twist: 0, CL: 1, shape: 'Tapered', plot: 'Induced angle' }, vs: true, then: 'Four times. The lift doubles, and the angle by which the downwash tilts it doubles too. That is why slow flight costs induced drag.' },
        { name: 'The best taper', ask: 'An untwisted wing with straight edges, AR = 8. Which taper ratio gives the least induced drag?', pick: ['1.0, rectangular', 'About 0.4', '0.05, pointed'], right: 1, from: { AR: 8, taper: 1, twist: 0, CL: 0.5, shape: 'Tapered', plot: 'Circulation' }, set: { AR: 8, taper: 0.4, twist: 0, CL: 0.5, shape: 'Tapered', plot: 'Circulation' }, vs: true, then: 'About 0.4: its lift distribution is closest to the elliptic one, the orange dotted line, and e is about 0.99.' },
        { name: 'Where it stalls', ask: 'A strongly tapered wing, taper 0.1. Where does a section reach its stall cl first as the angle grows?', pick: ['At the root', 'Toward the tips', 'Everywhere at once'], right: 1, from: { AR: 8, taper: 0.1, twist: 0, CL: 0.8, shape: 'Tapered', plot: 'Circulation' }, set: { AR: 8, taper: 0.1, twist: 0, CL: 0.8, shape: 'Tapered', plot: 'Section lift cl' }, then: 'Toward the tips, where the ailerons are. The small chord there must carry its share at a high cl. Washout, a negative tip twist, moves the peak inboard.' },
        { name: 'Angle of attack', ask: 'Two wings at the same CL, AR = 5 and AR = 20. Which one needs the larger angle of attack?', pick: ['AR = 5', 'AR = 20', 'The same'], right: 0, from: { AR: 5, taper: 0.4, twist: 0, CL: 0.6, shape: 'Tapered', plot: 'Induced angle' }, set: { AR: 20, taper: 0.4, twist: 0, CL: 0.6, shape: 'Tapered', plot: 'Induced angle' }, vs: true, then: 'AR = 5. The downwash takes away the induced angle αi, and the wing must make up for it. Its lift curve is less steep.' }
      ],
      lesson: [
        { say: 'Seen from behind: air at higher pressure below the wing escapes around the tips to the top. Two vortices trail behind, and between them the air moves down.', set: { AR: 8, taper: 0.4, twist: 0, CL: 0.5, shape: 'Tapered', plot: 'Circulation' } },
        { say: 'More lift needs stronger vortices. The circulation is largest at midspan and falls to zero at the tips; where it changes, vorticity leaves the wing.', set: { AR: 8, taper: 0.4, twist: 0, CL: 1, shape: 'Tapered', plot: 'Circulation' } },
        { say: 'The downwash tilts the wind at each section by αi, plotted below. The lift tilts back with it, and its rearward part is the induced drag.', set: { AR: 8, taper: 0.4, twist: 0, CL: 1, shape: 'Tapered', plot: 'Induced angle' } },
        { say: 'The elliptic wing has the same downwash everywhere. No other flat wing of this span makes this lift with less induced drag: e = 1.', set: { AR: 8, taper: 0.4, twist: 0, CL: 1, shape: 'Elliptic', plot: 'Induced angle' } },
        { say: 'A rectangular wing is loaded too much near the tips: the induced angle rises there, and e falls below 1. Case A is the elliptic wing.', from: { AR: 8, taper: 1, twist: 0, CL: 1, shape: 'Elliptic', plot: 'Induced angle' }, set: { AR: 8, taper: 1, twist: 0, CL: 1, shape: 'Tapered', plot: 'Induced angle' }, vs: true },
        { say: 'The strongest lever is the span. From AR = 8 to 16 the induced drag halves at the same lift. The price is a heavier structure, which is not in this model.', from: { AR: 8, taper: 0.4, twist: 0, CL: 1, shape: 'Tapered', plot: 'Induced angle' }, set: { AR: 16, taper: 0.4, twist: 0, CL: 1, shape: 'Tapered', plot: 'Induced angle' }, vs: true }
      ]
    },
    make(f, v) {
      const s = wing(v), old = v.ref && wing(v.ref), mid = 540, B = 640, px = y => mid + B * y, zv = 158, ts = range(61, i => PI * (1 - i / 60)), th = y => Math.acos(max(-1, min(1, 2 * y)));
      // the wake, from behind
      f.text(60, 26, 'Far behind the wing, looking forward', { at: 0, size: 26 });
      const steps = (y, z, l) => { let q = [y, z]; const out = [q], ds = 0.006; for (let i = 0; i < l; i++) { const a = s.cross(...q), m = hypot(...a) || 1, h = [q[0] + a[0] / m * ds / 2, q[1] + a[1] / m * ds / 2], b = s.cross(...h), k = hypot(...b) || 1; q = [q[0] + b[0] / k * ds, q[1] + b[1] / k * ds]; if (abs(q[1]) > 0.165 || abs(q[0]) > 0.76) return out; out.push(q); if (i > 20 && hypot(q[0] - y, q[1] - z) < ds * 0.8) { out.push([y, z]); return out; } } return out; };
      if (v.CL > 0.005) [0.53, 0.58, 0.64, 0.71].forEach(y => [1, -1].forEach(k => { const l = steps(y, 0, 420).map(q => [px(k * q[0]), zv - B * q[1]]); if (l.length > 8) f.line(l, { w: 2, c: GREEN }); }));
      f.line([[px(-0.5), zv], [px(0.5), zv]], { w: 7 });
      if (v.CL > 0.005) [-0.4, -0.2, 0, 0.2, 0.4].forEach(y => { const l = min(100, 900 * 2 * s.wash(th(y))); f.arrow([px(y), zv + 8], [px(y), zv + 8 + l], { c: BLUE, w: 3.5 }); });
      // the planform, true to scale, with a straight quarter-chord line
      const Yq = 372, form = (s, o) => { const e = ts.map(t => [cos(t) / 2, s.chord(t)]); f.line([...e.map(([y, c]) => [px(y), Yq - c * B / 4]), ...e.slice().reverse().map(([y, c]) => [px(y), Yq + c * B * 3 / 4]), [px(e[0][0]), Yq - e[0][1] * B / 4]], o); };
      form(s, BODY); if (old) form(old, OLD); f.line([[px(-0.5), Yq], [px(0.5), Yq]], { w: 2, dash: 'dash', c: GRAY }).text(px(0.5) + 24, Yq, 'c/4', { at: 0, size: 24, c: GRAY }).text(60, 330, 'Planform', { at: 0, size: 26 });
      // along the span
      const [name, digits] = SPAN[v.plot], pick = s => (v.plot === 'Circulation' ? s.gam : v.plot === 'Induced angle' ? t => deg(s.wash(t)) : s.cl), inner = ts.filter(t => sin(t) > 0.12), use = v.plot === 'Circulation' ? ts : inner, g = pick(s), vals = [...use.map(g), ...(old ? use.map(pick(old)) : [])];
      const hi = f.reach(0, max(v.plot === 'Circulation' ? 0.02 : 0.2, ...vals) * 1.06), lo = -f.reach(1, max(0.001, -min(...vals) * 1.05)), real = min(...vals) < -1e-6, st = nice((hi - (real ? lo : 0)) / 3), Q = f.axes({ x: px(-0.5), y: 652, w: B, h: 165, xr: [-0.5, 0.5], yr: [real ? lo : 0, hi], xt: [-0.5, -0.25, 0, 0.25, 0.5], yt: range(Math.floor(hi / st + 1e-9) + 1, i => i * st), dx: 2, dy: max(0, -Math.floor(Math.log10(st) + 1e-9)), xl: 'y/b', yl: '', zero: real });
      f.text(px(-0.5) + 16, 634, name, { at: 0, size: 26, c: BLUE });
      const flat = t => (v.plot === 'Circulation' ? 2 * v.CL / (PI * v.AR) * sin(t) : v.plot === 'Induced angle' ? deg(v.CL / (PI * v.AR)) : null); if (!s.oval && flat(1) != null) { f.line(use.map(t => Q(cos(t) / 2, flat(t))), { c: ORANGE, dash: 'dot', w: 4 }).text(px(0.5), 634, 'Elliptic loading, same C_L', { at: 1, size: 24, c: ORANGE }); }
      if (old) f.line(use.map(t => Q(cos(t) / 2, pick(old)(t))), OLD); f.line(use.map(t => Q(cos(t) / 2, g(t))), { c: BLUE });
      const facts = (s, v) => [['Lift coefficient C_L', fx(v.CL, 2)], ['Root angle needed α', `${fx(deg(s.al), 2)}°`], ['Induced angle, midspan', `${fx(deg(s.wash(PI / 2)), 2)}°`, BLUE], ['Induced drag C_{D,i}', fx(s.cdi, 5), RED], ['Span efficiency e', v.CL ? fx(s.e, 3) : '–', ORANGE], ['Lift slope, per degree', fx(s.slope * PI / 180, 4)], ['C_L / C_{D,i}', s.cdi > 1e-9 ? fx(v.CL / s.cdi, 0) : '–']];
      rows(f, 1120, 70, facts(s, v), v, old && facts(old, v.ref));
      // the section at midspan: how the downwash tilts the lift. The angles are three times as large as they are.
      const ai = s.wash(PI / 2) * 3, al = s.al * 3, o = [1330, 640], turn = (l, a) => [o[0] + l * cos(a), o[1] - l * sin(a)], c = 230, body = C.foil('0012').outline(60).map(([x, y]) => { const X = (x - 0.25) * c, Z = y * c; return [o[0] + X * cos(al) + Z * sin(al), o[1] + X * sin(al) - Z * cos(al)]; });
      f.line(body, BODY).arrow([o[0] - 250, o[1]], [o[0] - 90, o[1]], { c: GREEN }).text(o[0] - 250, o[1] + 28, 'V_∞', { at: 0, size: 26, c: GREEN });
      f.line([turn(200, 0), turn(-250, 0)], { w: 2, dash: 'dash', c: GRAY }); f.arrow([o[0] - 250 * cos(ai), o[1] - 250 * sin(ai)], [o[0] - 90 * cos(ai), o[1] - 90 * sin(ai)], { c: BLUE });
      if (v.CL > 0.02) { const l = 60 + 90 * v.CL, a = PI / 2 - ai, tip = turn(l, a); f.arrow(o, tip, { c: RED, w: 5 }).line([[o[0], o[1]], [o[0], tip[1]]], { w: 2, dash: 'dash', c: GRAY }).arrow([o[0], tip[1]], tip, { c: RED, w: 3.5 }).text(tip[0] + 14, tip[1], 'D_i', { at: 0, size: 26, c: RED }).text(o[0] - 14, (o[1] + tip[1]) / 2, 'L', { at: 1, size: 28, c: RED }); }
      f.text(o[0] - 250, o[1] - 250 * sin(ai) - 30, 'Local wind', { at: 0, size: 24, c: BLUE }).text(o[0] - 250, 400, 'Midspan section, angles × 3', { at: 0, size: 26 });
      if (v.CL > 0.005) f.flow = { box: [px(-0.74), zv - 118, px(0.74), zv + 118], at: (x, y) => { const Y = (x - mid) / B, z = (zv - y) / B; if (abs(Y) > 0.76 || abs(z) > 0.19) return null; const q = s.cross(Y, z), m = hypot(...q), k = 1300 * min(1, 0.33 / (m + 1e-9)); return [q[0] * k, -q[1] * k]; } };
      // what a tap explains
      const d2 = (x, d) => n(deg(x), d), root = () => ({ title: 'Angle of attack needed', tex: tx`\alpha(y)=\frac{\Gamma(y)}{\pi V_\infty c(y)}+\frac{1}{4\pi V_\infty}\int_{-b/2}^{b/2}\frac{(\mathrm d\Gamma/\mathrm dy')\,\mathrm dy'}{y-y'}\\ \alpha_{\text{root}}=${d2(s.al, 2)}^\circ`, say: 'Prandtl’s lifting-line equation: the effective angle plus the induced angle. Solved here at 24 points for 24 terms of the Fourier series; angles are from zero lift.' });
      const at = (y, what) => { const t = th(y), G2 = s.gam(t), c = s.chord(t), i = s.wash(t); return what === 'w' ? { title: `Induced angle at y/b = ${fx(y, 2)}`, tex: tx`\alpha_i=\frac{w}{V_\infty}=\sum n A_n\frac{\sin n\theta}{\sin\theta}=${d2(i, 2)}^\circ,\qquad y=\tfrac b2\cos\theta`, say: `Elliptic loading at this CL would give ${fx(deg(v.CL / (PI * v.AR)), 2)}° everywhere.` }
        : { title: `Section at y/b = ${fx(y, 2)}`, tex: tx`c_l=\frac{2\Gamma}{V_\infty c}=\frac{2(${n(G2, 4)})}{${n(c, 4)}}=${n(2 * G2 / c, 3)}\\ \alpha_{\text{eff}}=\frac{c_l}{2\pi}=${d2(G2 / c / PI, 2)}^\circ,\qquad \alpha_i=${d2(i, 2)}^\circ`, say: 'Γ is over bV∞ and c over b. The section works like an airfoil at its effective angle.' }; };
      const drag = () => ({ title: 'Induced drag', tex: tx`C_{D,i}=\frac{C_L^2}{\pi e A\!R}=\frac{${n(v.CL, 2)}^2}{\pi(${n(s.e, 3)})(${v.AR})}=${n(s.cdi, 5)}`, say: 'The price of lift on a wing with ends. It has nothing to do with friction, and it comes on top of profile drag.' });
      const table = [() => ({ title: 'Lift coefficient', tex: tx`C_L=\frac{L}{q_\infty S}=\pi A\!R\,A_1=\pi(${v.AR})(${n(s.A[0], 5)})=${n(v.CL, 2)}`, say: 'Only the first term of the series carries lift. All the terms carry induced drag.' }), root, () => at(0, 'w'), drag, () => ({ title: 'Span efficiency', tex: tx`e=\frac{A_1^2}{\sum n A_n^2}=${n(s.e, 3)}`, say: 'One for elliptic loading, less for any other. An airplane’s Oswald efficiency also holds viscous effects and is lower.' }), () => ({ title: 'Lift curve slope', tex: tx`\frac{\mathrm dC_L}{\mathrm d\alpha}=${n(s.slope * PI / 180, 4)}\ \text{per degree},\qquad \left.\frac{2\pi}{1+2/A\!R}\right|_{\text{elliptic}}=${n(2 * PI / (1 + 2 / v.AR) * PI / 180, 4)}`, say: 'An airfoil alone would have 0.1097 per degree. The downwash makes the wing’s curve less steep.' }), () => ({ title: 'Lift over induced drag', tex: tx`\frac{C_L}{C_{D,i}}=\frac{\pi e A\!R}{C_L}=${s.cdi > 1e-9 ? n(v.CL / s.cdi, 0) : tx`\infty`}`, say: 'Profile drag is not in this number, so a real wing stays far below it.' })];
      f.tip = (x, y) => {
        if (x > 1105 && y > 48 && y < 335) return table[max(0, min(6, Math.round((y - 70) / 40)))](); if (x > 1060 && y > 380 && y < 780) return drag(); const Y = (x - mid) / B;
        if (y > 615 && y < 860 && abs(Y) <= 0.5) return v.plot === 'Induced angle' ? at(Y, 'w') : at(max(-0.49, min(0.49, Y)));
        if (y > 300 && y < 620 && abs(Y) < 0.495) { const c = s.chord(th(Y)) * B; if (y > Yq - c / 4 - 14 && y < Yq + c * 3 / 4 + 14) return at(Y); }
        if (y > 40 && y < 285 && abs(Y) < 0.76) return abs(Y) < 0.44 ? { title: 'Downwash behind the wing', tex: tx`w_\infty=2w=2\times${n(s.wash(th(Y)), 4)}\,V_\infty=${n(2 * s.wash(th(Y)), 4)}\,V_\infty`, say: 'Far behind the wing the trailing vortices reach to infinity both ways, so the downwash is twice that at the wing.' } : { title: 'Tip vortex', tex: tx`\Gamma_0=\Gamma(0)=${n(s.gam(PI / 2), 4)}\,bV_\infty,\qquad \mathrm d\Gamma_{\text{wake}}=-\frac{\mathrm d\Gamma}{\mathrm dy}\,\mathrm dy`, say: 'The vorticity leaves along the whole trailing edge, most of it near the tips. In reality this flat sheet rolls up into two vortices.' };
        return null;
      };
      terms(f, 'Prandtl’s lifting line, inviscid, no sweep, no stall, thin symmetric sections. The wake is a flat sheet and does not roll up.');
      return `α = ${fx(deg(s.al), 1)}° at the root gives CL = ${fx(v.CL, 2)}${v.twist ? `; the tips are at ${fx(deg(s.al) + v.twist, 1)}°` : ''}. Angles are from zero lift. The lifting line is good for AR above about 4 and little sweep. Profile drag is not included.`;
    }
  });

  /* ---------- a boundary layer ---------- */
  /* Along a surface with the outer speed ue(s) of inviscid flow; lengths over L, c or D and speeds over V. Laminar: Thwaites, with
     the fits of Cebeci and Bradshaw. Transition: Michel's criterion, a trip, or a laminar separation bubble. Turbulent: Head's
     entrainment method with the Ludwieg-Tillmann friction law; separation at H = 2.4. After laminar separation the layer is taken
     to reattach as a turbulent one when Re_delta* is above 500 there (Owen and Klanfer), else it stays off. On an airfoil the march ends
     at x/c = 0.975, before the inviscid stagnation point of the trailing edge, where the method means nothing. */
  const H1of = H => (H <= 1.6 ? 3.3 + 0.8234 * (H - 1.1) ** -1.287 : 3.3 + 1.5501 * (H - 0.6778) ** -3.064), Hof = h => (h <= 3.32 ? 3 : h >= H1of(1.6) ? 1.1 + (0.8234 / (h - 3.3)) ** (1 / 1.287) : 0.6778 + (1.5501 / (h - 3.3)) ** (1 / 3.064));
  const drag2 = (H, Rt) => 0.246 * 10 ** (-0.678 * H) * max(Rt, 20) ** -0.268;
  function march(line, Re, trip) {     // line = [{ s, x, y, u }] from the start, x = the coordinate that is shown (0 to 1)
    const N = line.length, du = line.map((q, i) => { const a = line[max(0, i - 1)], b = line[min(N - 1, i + 1)]; if (!i || i === N - 1) return (b.u - a.u) / (b.s - a.s); const h = q.s - a.s, k = b.s - q.s; return ((q.u - a.u) / h * k + (b.u - q.u) / k * h) / (h + k); });
    const out = [], nu = 1 / Re, SUB = 6; let I = 0, turn = null, how = '', off = null, bubble = null, t = 0, H = 0, h1 = 0, lam = true;
    const turbulent = (q, why) => { lam = false; turn = q.x; how = why; H = 1.4; h1 = H1of(H); };
    const note = (q, d) => { const Rt = q.u * t * Re; let cf, l = 0; if (lam) { l = max(-0.09, min(0.25, t * t * d * Re)); cf = 2 * (l >= 0 ? 0.22 + 1.57 * l - 1.8 * l * l : 0.22 + 1.402 * l + 0.018 * l / (0.107 + l)) / max(Rt, 1e-9); H = l >= 0 ? 2.61 - 3.75 * l + 5.24 * l * l : 2.088 + 0.0731 / (0.14 + l); } else cf = drag2(H, Rt);
      const L = l < 0 ? 12 * l / 0.09 : 12 * min(1, l / 0.095), d99 = lam ? t / (37 / 315 - L / 945 - L * L / 9072) : t * (h1 + H); out.push({ ...q, d, t, H, cf: max(0, cf), lam, l, L, Rt, Rx: q.u * q.s * Re, d99 }); };
    const flat = line[0].u > 0.5; t = flat ? 0 : sqrt(0.075 * nu / du[0]); note(line[0], du[0]);
    for (let i = 1; i < N && off == null; i++) {
      const a = line[i - 1], b = line[i], ds = (b.s - a.s) / SUB;
      for (let j = 1; j <= SUB; j++) {
        const f = j / SUB, q = { s: a.s + (b.s - a.s) * f, x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, u: a.u + (b.u - a.u) * f }, d = du[i - 1] + (du[i] - du[i - 1]) * f, um = q.u - (b.u - a.u) / SUB / 2;
        if (lam) {
          I += um ** 5 * ds; t = sqrt(0.45 * nu * I / q.u ** 6); if (!flat && i < 2) t = max(t, sqrt(0.075 * nu / du[0])); const Rt = q.u * t * Re, Rx = q.u * q.s * Re;
          if (trip < 1 && q.x >= trip) turbulent(q, 'trip'); else if (t * t * d * Re < -0.09) { if (Rt * 3.55 > 500) { bubble = q.x; turbulent(q, 'bubble'); } else { off = q.x; note(q, d); break; } } else if (Rt > 1.174 * (1 + 22400 / Rx) * Rx ** 0.46 && Rx > 1e4) turbulent(q, 'natural');
        } else {                       // Head, by the midpoint rule
          const go = (t, e, u) => { const h = Hof(e / (u * t)); return [drag2(h, u * t * Re) / 2 - (h + 2) * t / u * d, u * 0.0306 * max(0.02, e / (u * t) - 3) ** -0.6169]; };
          const u0 = q.u - (b.u - a.u) / SUB, e = h1 * u0 * t, k = go(t, e, u0), m = go(t + k[0] * ds / 2, e + k[1] * ds / 2, um), T = t + m[0] * ds; h1 = (e + m[1] * ds) / (q.u * T); t = T; H = Hof(h1); if (H >= 2.4) { off = q.x; note(q, d); break; }
        }
      }
      if (off == null) note(b, du[i]);
    }
    return { out, turn, how, off, bubble, end: out[out.length - 1] };
  }
  const airs = {};
  function around(P, Re, trip) {      // the layers on the upper and the lower side of an airfoil
    const p = P.pts, n = p.length; let z = -1; p.forEach((q, i) => { if (q.x < 0.3 && (z < 0 || q.cp > p[z].cp)) z = i; });
    return [1, -1].map(k => { const l = []; let s = 0; for (let i = z + k; i >= 0 && i < n; i += k) { const q = p[i], b = p[i - k]; s += hypot(q.x - b.x, q.y - b.y); l.push({ s, x: q.x, y: q.y, u: sqrt(max(0, 1 - q.cp)) }); } const o = l[0].s - l[0].u * (l[1].s - l[0].s) / (l[1].u - l[0].u); l.forEach(q => { q.s -= o; }); return march([{ s: 0, x: p[z].x, y: p[z].y, u: 0 }, ...l.filter(q => q.x < 0.975 || q.s < 0.5)], Re, trip); });
  }
  function layer(v) {                  // { top, low, cd, place(x, up) } for a plate, an airfoil or a cylinder
    const key = [v.body, v.code, v.a, v.Re, v.trip].join('|'); if (airs[key]) return airs[key]; const Re = 10 ** v.Re; let top, low = null, cd = null, P = null;
    if (v.body === 'Flat plate') { top = march(range(121, i => { const x = (i / 120) ** 2; return { s: x, x, y: 0, u: 1 }; }), Re, v.trip); cd = 2 * top.end.t; }
    else if (v.body === 'Cylinder') top = march(range(181, i => ({ s: i * PI / 360, x: i / 180, y: 0, u: 2 * sin(i * PI / 180) || 0 })).slice(0, 180), Re, v.trip);
    else {
      P = C.panels(v.code, rad(v.a)); [top, low] = around(P, Re, v.trip); const wake = q => 2 * q.end.t * q.end.u ** ((q.end.H + 5) / 2); if (top.off == null && low.off == null) cd = wake(top) + wake(low);      // Squire and Young
    }
    const old = Object.keys(airs); if (old.length > 60) delete airs[old[0]]; return (airs[key] = { top, low, cd, P, Re });
  }
  const profile = (q, e) => (e >= 1 ? 1 : q.lam ? 2 * e - 2 * e ** 3 + e ** 4 + q.L / 6 * e * (1 - e) ** 3 : e ** ((q.H - 1) / 2));      // u/ue at y/delta: Pohlhausen's quartic, or a power law
  const ALONG = { 'Skin friction cf': ['c_f', q => q.cf * q.u * q.u], 'Shape factor H': ['H', q => q.H], 'Thickness δ': ['δ', q => q.d99], 'Edge speed': ['u_e/V_∞', q => q.u] }, HOWS = { trip: 'by the trip', natural: 'natural', bubble: 'in a bubble' };
  add({
    id: 'boundarylayer', group: 'Playgrounds', name: 'Boundary layer',
    params: [{ name: 'body', label: 'Surface', v: 'Airfoil', of: ['Flat plate', 'Airfoil', 'Cylinder'] }, num('Re', 'log₁₀ of the Reynolds number', 6, 4, 7.5, 0.1, [4, 7.5, 0.02]), num('trip', 'Trip at (1 = no trip)', 1, 0.02, 1, 0.02, [0.02, 1, 0.01]), num('a', 'α, degrees (airfoil)', 4, -4, 14, 0.5), { ...CODE, v: '0012' }, { name: 'plot', label: 'Plot along the surface', v: 'Skin friction cf', of: Object.keys(ALONG) }],
    play: {
      about: 'Follow the layer along a plate, an airfoil or a cylinder: laminar, then turbulent, then perhaps separated. Trip it, or change the Reynolds number.',
      runs: [
        { name: 'Raise Re', path: v => [{ set: { Re: 4.5 }, s: 1 }, { set: { Re: 7.5 }, s: 8 }, { set: { Re: v.Re }, s: 1.5 }] },
        { name: 'Move the trip', path: v => [{ set: { trip: 0.99 }, s: 0.5 }, { set: { trip: 0.02 }, s: 6 }, { set: { trip: v.trip }, s: 1.5 }] }
      ],
      steps: [
        { name: 'Thickness', ask: 'A laminar layer on a flat plate. Re goes from 10⁴ to 10⁶. What happens to its thickness δ/L at the end?', pick: ['A tenth', 'A hundredth', 'It grows'], right: 0, from: { body: 'Flat plate', Re: 4, trip: 1, plot: 'Thickness δ' }, set: { body: 'Flat plate', Re: 6, trip: 1, plot: 'Thickness δ' }, vs: true, then: 'A tenth: δ/L = 5/√Re for a laminar layer. The higher the Reynolds number, the thinner the layer.' },
        { name: 'Friction', ask: 'The same plate at Re = 10⁶, once laminar and once tripped at the front. How much friction does the turbulent layer make?', pick: ['Less', 'The same', 'About three times'], right: 2, from: { body: 'Flat plate', Re: 6, trip: 1, plot: 'Skin friction cf' }, set: { body: 'Flat plate', Re: 6, trip: 0.02, plot: 'Skin friction cf' }, vs: true, then: 'About three times. Mixing brings fast air close to the wall, so the profile is fuller and steeper there.' },
        { name: 'The golf ball', ask: 'A cylinder at Re = 5 × 10⁴. We trip the layer with a wire near the front. What does the separation point do?', pick: ['Moves forward', 'Stays', 'Moves back'], right: 2, from: { body: 'Cylinder', Re: 4.7, trip: 1, plot: 'Skin friction cf' }, set: { body: 'Cylinder', Re: 4.7, trip: 0.2, plot: 'Skin friction cf' }, vs: true, then: 'It moves back, here by 26°. The turbulent layer holds on longer against rising pressure, the wake narrows and pressure drag falls. Dimples do this.' },
        { name: 'Angle of attack', ask: 'An airfoil at Re = 10⁶ goes from α = 0 to 6°. What does transition on the upper side do?', pick: ['Moves forward', 'Stays', 'Moves back'], right: 0, from: { body: 'Airfoil', code: '0012', a: 0, Re: 6, trip: 1, plot: 'Edge speed' }, set: { body: 'Airfoil', code: '0012', a: 6, Re: 6, trip: 1, plot: 'Edge speed' }, vs: true, then: 'Forward, almost to the nose. The suction peak is followed by rising pressure, and that destabilizes the laminar layer.' },
        { name: 'A small drone', ask: 'The same airfoil at α = 4°, but Re falls from 10⁶ to 3 × 10⁴, as on a small drone. What happens on the upper side?', pick: ['Less friction, all is well', 'The layer separates early'], right: 1, from: { body: 'Airfoil', code: '0012', a: 4, Re: 6, trip: 1, plot: 'Shape factor H' }, set: { body: 'Airfoil', code: '0012', a: 4, Re: 4.5, trip: 1, plot: 'Shape factor H' }, then: 'It separates early, still laminar, near x/c = 0.27, and does not come back. Small airfoils use trips or thin sections against this.' }
      ],
      lesson: [
        { say: 'Air sticks to the wall. The speed grows from zero to its outer value in a thin layer. On this plate it is laminar, drawn blue, and grows like √x.', set: { body: 'Flat plate', Re: 6, trip: 1, plot: 'Thickness δ' } },
        { say: 'Trip the layer and it turns turbulent, drawn orange. It grows faster, and its profile is fuller. Compare the two profiles at the right.', set: { body: 'Flat plate', Re: 6, trip: 0.3, plot: 'Thickness δ' } },
        { say: 'The fuller profile is steeper at the wall, so the friction jumps up at transition.', set: { body: 'Flat plate', Re: 6, trip: 0.3, plot: 'Skin friction cf' } },
        { say: 'On a cylinder the outer flow speeds up to 90° and then slows. The rising pressure stops the slow air near the wall: the friction falls to zero and the layer separates.', set: { body: 'Cylinder', Re: 4.7, trip: 1, plot: 'Skin friction cf' } },
        { say: 'At a higher Reynolds number the layer turns turbulent as it leaves, comes back and stays on longer. This is the drag crisis: a narrower wake, less pressure drag.', from: { body: 'Cylinder', Re: 4.7, trip: 1, plot: 'Skin friction cf' }, set: { body: 'Cylinder', Re: 6, trip: 1, plot: 'Skin friction cf' }, vs: true },
        { say: 'An airfoil has it all: laminar at the nose, transition, and rising pressure toward the trailing edge. The shape factor H shows how close separation is.', set: { body: 'Airfoil', code: '0012', a: 4, Re: 6, trip: 1, plot: 'Shape factor H' } }
      ]
    },
    make(f, v) {
      const s = layer(v), old = v.ref && layer(v.ref), foil = v.body === 'Airfoil', round = v.body === 'Cylinder', L = 90, W = 920, unit = foil ? 860 : round ? 290 : W, { top } = s, a = foil ? rad(v.a) : 0, LAM = '#cfe1fb', TUR = '#ffdcbc', T = '#c25a00';
      const o = foil ? [110 + unit * 0.25, 262] : round ? [500, 242] : [L, 380], put = (q, k = 1) => (round ? [o[0] - unit / 2 * cos(q.x * PI), o[1] - k * unit / 2 * sin(q.x * PI)] : foil ? [o[0] + unit * ((q.x - 0.25) * cos(a) + q.y * sin(a)), o[1] - unit * (q.y * cos(a) - (q.x - 0.25) * sin(a))] : [L + W * q.x, o[1]]);
      const thick = max(...[s, ...(old && v.ref.body === v.body ? [old] : [])].flatMap(z => [z.top, z.low]).filter(Boolean).flatMap(z => z.out.map(q => q.d99))) * unit, k = [1, 1.5, 2, 3, 5, 7, 10, 15, 20, 30, 50, 70].reduce((b, z) => (z * thick <= (round ? 42 : 105) ? z : b), 1);
      // the layer on one side: k = 1 above and -1 below
      const side = (run, up) => { const p = run.out.map(q => put(q, up)), nor = p.map((q, i) => { const b = p[max(0, i - 1)], c = p[min(p.length - 1, i + 1)], l = hypot(c[0] - b[0], c[1] - b[1]) || 1; return [up * (c[1] - b[1]) / l, -up * (c[0] - b[0]) / l]; }); return { run, up, p, nor, rim: p.map((q, i) => [q[0] + nor[i][0] * run.out[i].d99 * unit * k, q[1] + nor[i][1] * run.out[i].d99 * unit * k]) }; };
      const sides = [side(top, 1), ...(foil ? [side(s.low, -1)] : round ? [side(top, -1)] : [])], gone = [];
      sides.forEach(({ run, up, p, nor, rim }) => {
        const j = run.out.findIndex(q => !q.lam), cutAt = j < 0 ? p.length - 1 : j, both = (i0, i1) => [...p.slice(i0, i1 + 1), ...rim.slice(i0, i1 + 1).reverse()];
        if (cutAt > 0) f.line(both(0, cutAt), { c: LAM, w: 0.1, area: true }); if (j >= 0 && j < p.length - 1) f.line(both(j, p.length - 1), { c: TUR, w: 0.1, area: true });
        f.line(rim.slice(0, cutAt + 1), { c: BLUE, w: 2.5 }); if (j >= 0) f.line(rim.slice(j), { c: T, w: 2.5 });
        if (run.off != null) { const e = p.length - 1, t = [-up * nor[e][1], up * nor[e][0]], A = Math.atan2(-t[1], t[0]); let q = rim[e]; const l = [p[e], q]; for (let i = 1; i <= 24; i++) { const b = A * max(0, 1 - i / 14); q = [q[0] + 11 * cos(b), q[1] - 11 * sin(b)]; if (q[0] > 1040) break; l.push(q); } f.line(l, { c: RED, w: 3, dash: 'dash' }); gone.push({ up, l, at: p[e] }); }
      });
      if (round) f.line(range(73, i => [o[0] + unit / 2 * cos(i * PI / 36), o[1] + unit / 2 * sin(i * PI / 36)]), BODY); else if (foil) f.line(C.foil(v.code).outline(100).map(([x, y]) => put({ x, y })), BODY); else f.line([[L, o[1] + 4], [L + W, o[1] + 4]], { w: 8 });
      const S = sides[0], name = foil ? 'x/c' : round ? 'θ' : 'x/L', say = x => (round ? `${fx(x * 180, 0)}°` : fx(x, 2)), near = x => S.run.out.reduce((b, q, i) => (abs(q.x - x) < abs(S.run.out[b].x - x) ? i : b), 0);
      (round ? [0.2, 0.35, 0.5, 0.63] : [0.1, 0.25, 0.45, 0.65, 0.85]).forEach(x => { const i = near(x), q = S.run.out[i]; if (abs(q.x - x) > 0.04 || i < 2) return; const [m, c] = [S.nor[i], S.p[i]], t = [-m[1], m[0]], g = range(11, j => { const e = j / 10, h = e * q.d99 * unit * k, u = 46 * profile(q, e); return [c[0] + m[0] * h + t[0] * u, c[1] + m[1] * h + t[1] * u]; }); f.line([c, S.rim[i]], { w: 1.5, c: GRAY }).line(g, { w: 2.5, c: q.lam ? BLUE : T }); });
      const mark = (x, c) => { const i = near(x); f.dot(S.p[i], { c, w: 11 }); };
      if (top.turn != null) mark(top.turn, T); if (top.off != null) mark(top.off, RED);
      f.text(60, 26, { 'Flat plate': 'Flat plate', Airfoil: `NACA ${v.code}`.replace('NACA @', ''), Cylinder: 'Cylinder' }[v.body] + `, layer drawn ${k > 1 ? `${k} times as thick` : 'to scale'}`, { at: 0, size: 26 });
      const y9 = 455; f.dot([L + 6, y9], { c: BLUE, w: 9 }).text(L + 22, y9, 'Laminar', { at: 0, size: 24, c: BLUE }).dot([L + 146, y9], { c: T, w: 9 }).text(L + 162, y9, top.turn == null ? 'Turbulent: none here' : `Turbulent from ${name} = ${say(top.turn)}`, { at: 0, size: 24, c: T }).dot([L + 510, y9], { c: RED, w: 9 }).text(L + 526, y9, top.off == null ? 'Separation: none' : `Separation at ${name} = ${say(top.off)}`, { at: 0, size: 24, c: RED });
      // along the surface
      const [label, val] = ALONG[v.plot], shown = z => z.top.out.filter(q => q.x > 0.03 || v.plot === 'Edge speed').map(val), hi = f.reach(0, max(1e-4, ...shown(s), ...(old ? shown(old) : [])) * 1.05), st = nice(hi / 3.5), Q = f.axes({ x: L, y: 540, w: W, h: 235, xr: [0, 1], yr: [0, hi], xt: [], yt: range(Math.floor(hi / st + 1e-9) + 1, i => i * st), dy: max(0, -Math.floor(Math.log10(st) + 1e-9)), xl: name, yl: '' }), clip = q => Q(q.x, min(hi, val(q)));
      range(6, i => i / 5).forEach(x => { const q = Q(x, 0); f.line([q, [q[0], q[1] + 9]], { w: 3 }).text(q[0], q[1] + 28, round ? `${x * 180}°` : fx(x, 1), { size: 24 }); });
      f.text(L + 16, 518, label + (v.plot === 'Thickness δ' ? { Airfoil: '/c', Cylinder: '/D' }[v.body] || '/L' : '') + (foil ? ', upper surface' : ''), { at: 0, size: 26, c: BLUE });
      const curve = (run, look) => { let l = run.out.filter((q, i) => i > 0 || v.plot === 'Edge speed'); const over = l.reduce((m, q, i) => (q.x < 0.05 && val(q) > hi ? i : m), 0); l = l.slice(over); const j = l.findIndex(q => !q.lam); if (look) { f.line(l.map(clip), look); return; } if (j !== 0) f.line((j < 0 ? l : l.slice(0, j)).map(clip), { c: BLUE }); if (j > 0) f.line([clip(l[j - 1]), clip(l[j])], { c: T, w: 2.5, dash: 'dash' }); if (j >= 0) f.line(l.slice(j).map(clip), { c: T }); if (run.off != null) f.dot(clip(l[l.length - 1]), { c: RED, w: 11 }); };
      if (old) curve(old.top, OLD); curve(top);
      const facts = (s, v) => { const { top: t } = s, e = t.end, p = x => (v.body === 'Cylinder' ? `${fx(x * 180, 0)}°` : fx(x, 3)); return [['Reynolds number', Number(s.Re.toPrecision(3)).toLocaleString('en-US')], ['Transition at', t.turn == null ? 'none' : p(t.turn), T], ['Separation at', t.off == null ? 'none' : p(t.off), RED], ['δ at the end', `${fx(e.d99 * 100, 2)}%`], ['Re_θ at the end', fx(e.Rt, 0)], ['Shape factor H there', fx(e.H, 2)], [{ Airfoil: 'Profile drag c_d', Cylinder: 'Drag' }[v.body] || 'Friction C_F, one side', s.cd == null ? (v.body === 'Cylinder' ? '–' : 'separated') : fx(s.cd, 5), BLUE]]; };
      rows(f, 1120, 70, facts(s, v), v, old && facts(old, v.ref));
      // two profiles beside each other
      const R = f.axes({ x: 1170, y: 440, w: 310, h: 300, xr: [0, 1], yr: [0, 1], xt: [0, 0.5, 1], yt: [0, 0.5, 1], xl: 'u/u_e', yl: '' }), lastLam = [...top.out].reverse().find(q => q.lam && q.s > 0), firstT = top.out.filter(q => !q.lam), tq = firstT.length ? firstT[firstT.length - 1] : null, prof = q => range(41, i => { const e = (i / 40) ** 2; return R(profile(q, e), e); });
      f.text(1186, 418, 'y/δ', { at: 0, size: 24 }); if (lastLam) f.line(prof(lastLam), { c: BLUE }).text(1190, 462, `At ${say(lastLam.x)}, H = ${fx(lastLam.H, 2)}`, { at: 0, size: 24, c: BLUE }); if (tq) f.line(prof(tq), { c: T }).text(1190, 496, `At ${say(tq.x)}, H = ${fx(tq.H, 2)}`, { at: 0, size: 24, c: T });
      // specks
      const pts = sides.flatMap(z => z.p.map((q, i) => ({ q, n: z.nor[i], z, i }))), box = foil ? out => { let r = false; const l = shape; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if ((l[i][1] > out[1]) !== (l[j][1] > out[1]) && out[0] < (l[j][0] - l[i][0]) * (out[1] - l[i][1]) / (l[j][1] - l[i][1]) + l[i][0]) r = !r; return r; } : null, shape = foil ? C.foil(v.code).outline(60).map(([x, y]) => put({ x, y })) : null;
      f.flow = { inlet: round || foil ? [50, 50, 425] : [L - 40, 60, 376], out: 1040, at: (x, y) => {
        if (y < 40 || y > 430) return null; let u, w; const V = 230;
        if (round) { const X = (x - o[0]) / unit * 2, Y = (o[1] - y) / unit * 2, r = X * X + Y * Y; if (r < 1) return null; u = 1 - (X * X - Y * Y) / (r * r); w = -2 * X * Y / (r * r); }
        else if (foil) { if (box([x, y])) return null; const X = (x - o[0]) / unit, Y = (o[1] - y) / unit, [p, q] = s.P.at(0.25 + X * cos(a) - Y * sin(a), X * sin(a) + Y * cos(a)); u = p * cos(a) + q * sin(a); w = q * cos(a) - p * sin(a); } else { if (y > o[1]) return null; u = 1; w = 0; }
        for (const g of gone) { const l = g.l, i = l.findIndex(q => q[0] >= x), yy = i < 0 ? l[l.length - 1][1] : l[i][1]; if (x > g.at[0] && (g.up > 0 ? y > yy && (y < o[1] || !round) && (round || y < g.at[1] + 200) && (round || y < yy + 70) : y < yy && (y > o[1] || !round) && (round || y > yy - 70))) return [14, 6 * sin(x / 23 + y / 9)]; }
        let b = null, d = 1e9; for (const q of pts) { const e = hypot(q.q[0] - x, q.q[1] - y); if (e < d) { d = e; b = q; } } const st = b.z.run.out[b.i], h = max(0, (x - b.q[0]) * b.n[0] + (y - b.q[1]) * b.n[1]), de = st.d99 * unit * k, m = b.i > 0 && b.i < b.z.p.length - 1 || !foil ? max(0.02, profile(st, de > 0 ? h / de : 1)) : 1; return [u * V * m, -w * V * m];
      } };
      // what a tap explains
      const lamTip = q => ({ title: `Laminar layer at ${name} = ${say(q.x)}`, tex: tx`\theta^2=\frac{0.45\,\nu}{u_e^6}\int_0^s u_e^5\,\mathrm ds\ \Rightarrow\ Re_\theta=${n(q.Rt, 0)}\\ \lambda=\frac{\theta^2}{\nu}\frac{\mathrm du_e}{\mathrm ds}=${n(q.l, 3)},\qquad H=${n(q.H, 2)},\qquad c_f=\frac{2\,l(\lambda)}{Re_\theta}=${n(q.cf, 5)}`, say: `Thwaites’ method. λ > 0 where the flow speeds up; at λ = −0.09 the friction is zero and the layer separates. δ is ${fx(q.d99 * 100, 2)}% of the length.` });
      const turTip = q => ({ title: `Turbulent layer at ${name} = ${say(q.x)}`, tex: tx`\frac{\mathrm d\theta}{\mathrm ds}=\frac{c_f}{2}-(H+2)\frac{\theta}{u_e}\frac{\mathrm du_e}{\mathrm ds},\qquad Re_\theta=${n(q.Rt, 0)}\\ c_f=0.246\times10^{-0.678H}Re_\theta^{-0.268}=${n(q.cf, 5)},\qquad H=${n(q.H, 2)}`, say: `Momentum balance with Head’s entrainment method for H. Separation is near H = 2.4. δ is ${fx(q.d99 * 100, 2)}% of the length.` });
      const turnTip = () => { if (top.turn == null) return { title: 'No transition', tex: tx`Re_\theta<1.174\left(1+\frac{22400}{Re_x}\right)Re_x^{0.46}`, say: 'Michel’s criterion is not reached before the end or before the layer separates.' }; const q = top.out[near(top.turn)]; return { trip: { title: 'Transition at the trip', tex: tx`Re_{\theta}=${n(q.Rt, 0)}`, say: 'A wire or a strip of roughness disturbs the layer. Here it is assumed to work at any Reynolds number; a real trip needs a high enough one.' }, natural: { title: 'Natural transition', tex: tx`Re_\theta\ge 1.174\left(1+\frac{22400}{Re_x}\right)Re_x^{0.46},\qquad Re_x=${sci(q.Rx)}`, say: 'Michel’s criterion, a fit to experiments in quiet air. Noise, roughness or turbulence in the stream bring transition forward.' }, bubble: { title: 'Transition in a separation bubble', tex: tx`\lambda=-0.09,\qquad Re_{\delta^*}>500`, say: 'The laminar layer separates, turns turbulent in the shear layer and reattaches. The bubble is short and is taken as a point here.' } }[top.how]; };
      const offTip = () => { if (top.off == null) return { title: 'No separation', tex: top.end.lam ? tx`\lambda=${n(top.end.l, 3)}>-0.09` : tx`H=${n(top.end.H, 2)}<2.4`, say: 'The layer still has enough momentum near the wall at the end.' }; const q = top.end; return { title: `${q.lam ? 'Laminar' : 'Turbulent'} separation at ${name} = ${say(q.x)}`, tex: q.lam ? tx`\lambda=\frac{\theta^2}{\nu}\frac{\mathrm du_e}{\mathrm ds}=-0.09\ \Rightarrow\ \tau_w=0` : tx`H=\frac{\delta^*}{\theta}\ge 2.4`, say: round ? 'Measured: near 80° for a laminar layer and 120° for a turbulent one. The real wake changes the outer flow; this inviscid one does not know about it.' : 'The slow air near the wall can no longer climb against the rising pressure. The dashed line behind it is only a sketch.' }; };
      const cdTip = () => (foil ? { title: 'Profile drag', tex: tx`c_d=\sum_{\text{up, low}}2\theta_{te}\,u_{e,te}^{(H_{te}+5)/2}${s.cd == null ? '' : `=${n(s.cd, 5)}`}`, say: s.cd == null ? 'The formula of Squire and Young needs an attached layer up to the trailing edge, on both sides.' : 'Squire and Young: the momentum missing far behind the airfoil, from the layers of both sides near the trailing edge.' } : round ? { title: 'Drag of the cylinder', tex: tx`C_D\approx1.2\ \text{(laminar separation)},\qquad C_D\approx0.3\ \text{(after the drag crisis)}`, say: 'Typical measured values. Most of it is pressure drag from the wake, which a boundary-layer method alone cannot give.' } : { title: 'Friction on one side', tex: tx`C_F=\frac{1}{L}\int_0^L c_f\,\mathrm dx=\frac{2\theta(L)}{L}=${n(s.cd, 5)},\qquad \frac{1.328}{\sqrt{Re}}=${n(1.328 / sqrt(s.Re), 5)}`, say: 'The second number is the laminar result of Blasius for this Reynolds number.' });
      const here = x => { const q = top.out[near(x)]; if (top.off != null && x > top.off - 0.012) return offTip(); if (top.turn != null && abs(x - top.turn) < 0.012) return turnTip(); return q.lam ? lamTip(q) : turTip(q); }, endTip = () => (top.end.lam ? lamTip(top.end) : turTip(top.end));
      const table = [() => ({ title: 'Reynolds number', tex: tx`Re=\frac{\rho V_\infty\,${foil ? 'c' : round ? 'D' : 'L'}}{\mu}=10^{${n(v.Re, 2)}}=${sci(s.Re)}`, say: 'Inertia against viscosity. A small drone flies near 10⁵, a light airplane near 5 × 10⁶, an airliner above 2 × 10⁷.' }), turnTip, offTip, endTip, endTip, () => ({ title: 'Shape factor', tex: tx`H=\frac{\delta^*}{\theta}=\frac{\int(1-u/u_e)\,\mathrm dy}{\int(u/u_e)(1-u/u_e)\,\mathrm dy}=${n(top.end.H, 2)}`, say: 'About 2.6 for a laminar layer on a plate and 1.4 for a turbulent one. It rises toward separation.' }), cdTip];
      f.tip = (x, y) => {
        if (x > 1105 && y > 48 && y < 335) return table[max(0, min(6, Math.round((y - 70) / 40)))](); if (x > 1130 && y > 400 && y < 780) return table[5](); if (x < L - 20 || x > 1050) return null;
        if (y > 435 && y < 475) return x < L + 140 ? lamTip(lastLam || top.out[1]) : x < L + 500 ? turnTip() : offTip(); if (y > 500 && y < 830) return here(max(0.004, min(1, (x - L) / W))); if (y > 435) return null;
        const b = S.p.reduce((m, q, i) => (hypot(q[0] - x, q[1] - y) < m[0] ? [hypot(q[0] - x, q[1] - y), i] : m), [1e9, 0]); if (b[0] < 130) return here(top.out[b[1]].x); const u = f.flow.at(x, y); return u ? { title: 'Outer flow', tex: tx`p+\tfrac12\rho u_e^2=\text{const},\qquad \frac{\mathrm dp}{\mathrm ds}=-\rho u_e\frac{\mathrm du_e}{\mathrm ds}`, say: 'Outside the layer friction does not matter. Where the outer flow slows down, the pressure rises and pushes against the layer.' } : null;
      };
      terms(f, `${foil ? 'outer flow from an inviscid panel method' : round ? 'outer flow of an ideal cylinder, u_e = 2V_∞ sin θ' : 'constant outer speed'}, not changed by the layer or its wake. Thwaites, Michel and Head methods. Wakes are sketched.`);
      return `${top.turn == null ? 'The layer stays laminar' : `Transition at ${name} = ${say(top.turn)}, ${HOWS[top.how]}`}${top.off == null ? ', and no separation' : `; ${top.end.lam ? 'laminar' : 'turbulent'} separation at ${name} = ${say(top.off)}`}.${round ? ' Measured: near 80° laminar and 120° turbulent, because the real wake changes the outer flow.' : foil ? ' Stall is not predicted: that needs the layer to act back on the outer flow.' : ''}`;
    }
  });

  /* ---------- an airfoil to shape ---------- */
  /* Each side is y = sqrt(x) (1 - x) S(x), a round nose and a sharp trailing edge, with a parabola S through three points that can
     be dragged. The flow is the linear-vortex panel method of js/aero.js, with a choice of the number of panels. */
  const HX = [0.1, 0.4, 0.75], SIX = ['u1', 'u2', 'u3', 'l1', 'l2', 'l3'], shapeOf = x => sqrt(x) * (1 - x);
  const START = Object.fromEntries([...['0012', '2412', '4412', '0018'].map(c => { const o = C.foil(c).outline(2000), at = (l, x) => { const i = l.findIndex(q => q[0] >= x), [a, b] = [l[i - 1], l[i]]; return +(a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])).toFixed(4); }; const lo = o.slice(0, 1001).reverse(), up = o.slice(1000); return [`NACA ${c}`, [...HX.map(x => at(up, x)), ...HX.map(x => at(lo, x))]]; }), ['Reflexed', [0.062, 0.084, 0.03, -0.036, -0.036, -0.024]], ['Flat top', [0.043, 0.076, 0.058, -0.03, -0.046, -0.02]]]);
  const six = name => ({ start: name, ...Object.fromEntries(SIX.map((k, i) => [k, START[name][i]])) });
  const madeOf = {};
  function shaped(v) {                 // { foil, P(alpha) }
    const key = [...SIX.map(k => v[k]), v.N].join('|'); if (madeOf[key]) return madeOf[key];
    const side = k => { const y = HX.map((x, i) => v[k + (i + 1)] / shapeOf(x)); return x => shapeOf(max(0, x)) * HX.reduce((s, a, i) => s + y[i] * HX.reduce((p, b, j) => (i === j ? p : p * (x - b) / (a - b)), 1), 0); }, up = side('u'), lo = side('l');
    let t = 0, tx = 0, m = 0; for (let i = 1; i < 200; i++) { const x = i / 200, d = up(x) - lo(x), c = (up(x) + lo(x)) / 2; if (d < 0.002 * min(1, (1 - x) * 10)) { const e = new Error('The upper and lower sides touch or cross here. Move a point back.'); e.theory = true; throw e; } if (d > t) { t = d; tx = x; } if (abs(c) > abs(m)) m = c; }
    const outline = n => { const X = range(n / 2 + 1, i => (1 + cos(2 * PI * i / n)) / 2); return [...X.map(x => [x, lo(x)]), ...X.slice(0, -1).reverse().map(x => [x, up(x)])]; };
    const foil = { panels: v.N, outline, up, lo, t, tx, m }, by = {}, old = Object.keys(madeOf); if (old.length > 12) delete madeOf[old[0]];
    return (madeOf[key] = { foil, P: a => { const k = a.toFixed(6), l = Object.keys(by); if (l.length > 6) delete by[l[0]]; return by[k] || (by[k] = C.panels('', a, foil)); } });
  }
  const moment = P => P.pts.reduce((s, q) => s - ((q.x - 0.25) * -q.cp * q.s * cos(q.th) - q.y * q.cp * q.s * sin(q.th)), 0);      // about c/4, nose up positive
  const critical = cp => (cp >= 0 ? null : solve(M => cp / sqrt(1 - M * M) - 2 / (G * M * M) * (((1 + 0.2 * M * M) / 1.2) ** 3.5 - 1), 0.999, 0.05));
  add({
    id: 'panelmethod', group: 'Playgrounds', name: 'Panel method',
    params: [{ name: 'start', label: 'Start from', v: 'NACA 2412', of: [...Object.keys(START), 'Your own'] }, num('a', 'α, degrees', 4, -8, 14, 0.5), num('N', 'Panels', 100, 10, 140, 2), { name: 'field', label: 'Streamlines', v: true },
      ...SIX.map((k, i) => ({ ...num(k, k, START['NACA 2412'][i], i < 3 ? -0.05 : -0.22, i < 3 ? 0.22 : 0.08, 0.001), hidden: true }))],
    play: {
      about: 'Drag the round handles to shape an airfoil, and watch its Cp, lift, pitching moment and critical Mach number follow.',
      carry(v, was) { const o = { ...v }; o.N = 2 * Math.round(o.N / 2); if (was && o.start !== was.start && START[o.start]) return { ...o, ...six(o.start) }; if (START[o.start] && SIX.some((k, i) => o[k] !== START[o.start][i])) o.start = 'Your own'; return o; },
      runs: [
        { name: 'Sweep α', path: v => [{ set: { a: -4 }, s: 1 }, { set: { a: 12 }, s: 6 }, { set: { a: v.a }, s: 1.5 }] },
        { name: 'More panels', path: () => [{ set: { N: 10 }, s: 0 }, { set: { N: 140 }, s: 8 }] }
      ],
      steps: [
        { name: 'Camber', ask: 'A NACA 0012 at α = 0 makes no lift. We bend it into a NACA 2412, still at α = 0. What is cl now?', pick: ['Still 0', 'About 0.25', 'About 1'], right: 1, from: { ...six('NACA 0012'), a: 0, N: 100 }, set: { ...six('NACA 2412'), a: 0, N: 100 }, vs: true, then: 'About 0.25. Camber speeds up the flow over the top and slows it below, so the two Cp curves part although α is zero.' },
        { name: 'Where the angle acts', ask: 'α goes from 2° to 8°. Where does the pressure on the upper side change the most?', pick: ['Near the nose', 'At midchord', 'At the trailing edge'], right: 0, from: { ...six('NACA 0012'), a: 2, N: 100 }, set: { ...six('NACA 0012'), a: 8, N: 100 }, vs: true, then: 'Near the nose. The stagnation point moves under the nose and the air races around it: a suction peak, followed by steeply rising pressure.' },
        { name: 'Thickness and Mach number', ask: 'We go from 12% to 18% thickness at α = 0. What happens to the critical Mach number?', pick: ['It rises', 'It stays', 'It falls'], right: 2, from: { ...six('NACA 0012'), a: 0, N: 100 }, set: { ...six('NACA 0018'), a: 0, N: 100 }, vs: true, then: 'It falls, from 0.74 to 0.68. The air must speed up more to pass a thicker body, so it reaches the speed of sound at a lower flight Mach number.' },
        { name: 'A flying wing', ask: 'We turn the rear of a cambered airfoil up. What happens to the pitching moment about the quarter chord?', pick: ['More nose-down', 'No change', 'Less nose-down'], right: 2, from: { ...six('NACA 2412'), a: 4, N: 100 }, set: { ...six('Reflexed'), a: 4, N: 100 }, vs: true, then: 'Less nose-down, here even slightly nose-up. The rear carries a download. Tailless airplanes use such reflexed airfoils, and pay with some lift.' },
        { name: 'How many panels', ask: 'We solve the same airfoil with 10 panels and then with 100. How far off is the lift with 10?', pick: ['Less than 1%', 'Some percent', 'More than half'], right: 1, from: { ...six('NACA 2412'), a: 4, N: 10 }, set: { ...six('NACA 2412'), a: 4, N: 100 }, vs: true, then: 'Some percent. The lift comes out well early. The suction peak near the nose needs far more panels, so look there before you trust a solution.' }
      ],
      lesson: [
        { say: 'Cut the surface into flat panels and put a vortex sheet on each. Their strengths are the unknowns. Here are 20 panels; the dots are where they meet.', set: { ...six('NACA 0012'), a: 4, N: 20 } },
        { say: 'Two conditions fix them: no flow through any panel, and the Kutta condition, equal pressure on both sides at the trailing edge. That is one linear system.', set: { ...six('NACA 0012'), a: 4, N: 40 } },
        { say: 'With more panels the Cp curve settles. Blue is the upper side, red the lower. The area between them is the lift.', set: { ...six('NACA 0012'), a: 4, N: 100 } },
        { say: 'Now shape it. Drag a round handle on the surface: up on the top side gives more suction there. The handle at the trailing edge turns the airfoil.', set: { ...six('NACA 2412'), a: 2, N: 100 } },
        { say: 'Same lift, other shape: a suction plateau instead of a peak. The critical Mach number rises from 0.63 to 0.70. Case A is the NACA 2412.', from: { ...six('NACA 2412'), a: 2.2, N: 100 }, set: { ...six('Flat top'), a: 1.1, N: 100 }, vs: true },
        { say: 'Lift, but at what price? Watch the separation line in the table while you shape. Pressure that rises too fast makes the layer leave the surface.', set: { ...six('NACA 4412'), a: 10, N: 100 } }
      ]
    },
    make(f, v) {
      const a = rad(v.a), W = shaped(v), n0 = W.foil, P = W.P(a), old = v.ref && (o => ({ ...o, P: o.P(rad(v.ref.a)) }))(shaped(v.ref)), Yc = 250, c = 760, X0 = 130, put = ([x, y], b = a) => [X0 + c * (0.25 + (x - 0.25) * cos(b) + y * sin(b)), Yc - c * (y * cos(b) - (x - 0.25) * sin(b))], back = (x, y) => { const p = (x - X0) / c - 0.25, q = (Yc - y) / c; return [0.25 + p * cos(a) - q * sin(a), p * sin(a) + q * cos(a)]; };
      const body = n0.outline(140).map(q => put(q)), inside = (x, y) => { const [p, q] = back(x, y); return p > 0 && p < 1 && q < n0.up(p) && q > n0.lo(p); };
      const vel = (x, y) => { const [u, w] = P.at(...back(x, y)); return [u * cos(a) + w * sin(a), -(w * cos(a) - u * sin(a))]; };
      if (v.field) range(9, i => 85 + i * 42).forEach(y => { const l = stream(vel, [40, y], q => q[0] > 1010, 12, inside); if (l[l.length - 1][0] > 1000) f.line(cut(l, 2), { w: 2, c: GREEN }); });
      if (old) f.line(old.foil.outline(100).map(q => put(q, rad(v.ref.a))), OLD); f.line(body, BODY);
      if (v.N <= 60) n0.outline(v.N).slice(0, -1).forEach(q => f.dot(put(q), { c: ORANGE, w: 5 }));
      f.text(60, 26, v.start === 'Your own' ? 'Your airfoil' : v.start, { at: 0, size: 26 });
      // pressures
      const up = P.pts.filter(q => q.up), lo = P.pts.filter(q => !q.up).reverse(), most = max(...P.pts.map(q => -q.cp), ...(old ? old.P.pts.map(q => -q.cp) : [])), hi = f.reach(0, max(1, Math.ceil(most * 2 + 0.2) / 2)), st = hi > 8 ? 4 : hi > 4 ? 2 : hi > 2 ? 1 : 0.5;
      const Q = f.axes({ x: X0, y: 520, w: c, h: 270, xr: [0, 1], yr: [-1, hi], xt: [0, 0.25, 0.5, 0.75, 1], yt: [], dx: 2, xl: 'x/c', yl: '', zero: true }); f.text(X0 + 16, 500, 'C_p', { at: 0, size: 28 });
      for (let y = -1; y <= hi + 1e-9; y += st) { const q = Q(0, y); f.line([q, [q[0] - 9, q[1]]], { w: 3 }).text(q[0] - 16, q[1], fx(-y, 1), { size: 24, at: 1 }); }
      if (old) [true, false].forEach(u => f.line(old.P.pts.filter(q => q.up === u).map(q => Q(q.x, -q.cp)), OLD));
      [[up, BLUE], [lo, RED]].forEach(([l, col]) => { f.line(l.map(q => Q(q.x, -q.cp)), { c: col }); if (v.N <= 60) l.forEach(q => f.dot(Q(q.x, -q.cp), { c: col, w: 5 })); });
      f.text(X0 + c, 500, 'Lower surface', { at: 1, size: 24, c: RED }).text(X0 + c - 180, 500, 'Upper surface', { at: 1, size: 24, c: BLUE });
      const look = (W, P) => { const least = min(...P.pts.map(q => q.cp)), t = P.look || (P.look = v.N >= 40 && P.pts.length >= 40 ? around(P, 3e6, 1)[0] : null); return { least, mc: critical(least), cm: moment(P), t }; };
      const facts = (W, P) => { const q = look(W, P); return [['Lift coefficient c_l', fx(P.cl, 3), BLUE], ['Moment about c/4, c_m', fx(q.cm, 3)], ['Lowest C_p', fx(q.least, 2)], ['Critical Mach number', q.mc ? fx(q.mc, 3) : '–', RED], ['Thickness', `${fx(W.foil.t * 100, 1)}%`], ['Largest camber', `${fx(W.foil.m * 100, 1)}%`], ['Transition, upper side', q.t ? (q.t.turn == null ? 'none' : fx(q.t.turn, 2)) : '–'], ['Separation, upper side', q.t ? (q.t.off == null ? 'none' : fx(q.t.off, 2)) : '–', ORANGE]]; };
      rows(f, 1120, 70, facts(W, P), v, old && facts(old, old.P)); f.text(1120, 392, 'The last two are for Re = 3 million.', { at: 0, size: 22, c: GRAY });
      f.flow = { inlet: [40, 60, 430], out: 1010, at: (x, y) => { if (y < 45 || y > 450 || inside(x, y)) return null; const q = vel(x, y); return [q[0] * 200, q[1] * 200]; } };
      const lim = (k, y) => +max(k[0] === 'u' ? -0.05 : -0.22, min(k[0] === 'u' ? 0.22 : 0.08, y)).toFixed(4);
      f.handles = [...SIX.map((k, i) => { const p = put([HX[i % 3], v[k]]); return { name: k, x: p[0], y: p[1], to: (x, y) => lim(k, back(x, y)[1]) }; }), (p => ({ name: 'a', x: p[0], y: p[1], to: (x, y) => +max(-8, min(14, deg(Math.atan2(y - Yc, x - X0 - c / 4)))).toFixed(1) }))(put([1.03, 0]))];
      // what a tap explains
      const skin = q => { const r = sqrt(max(0, 1 - q.cp)); return { title: `${q.up ? 'Upper' : 'Lower'} side, x/c = ${fx(q.x, 2)}`, tex: tx`C_p=1-\left(\frac{V}{V_\infty}\right)^2=1-${n2(r)}^2=${n2(q.cp)},\qquad |\gamma|=V=${n2(r)}\,V_\infty`, say: 'On the surface the strength of the vortex sheet is the speed of the flow along it.' }; }, n2 = x => (abs(x) < 0.005 ? 0 : x).toFixed(2), q = look(W, P);
      const system = () => ({ title: 'The linear system', tex: tx`\sum_{j=1}^{N+1}A_{ij}\,\gamma_j=-\mathbf V_\infty\cdot\mathbf n_i\quad(i=1,\dots,${v.N}),\qquad \gamma_1+\gamma_{${v.N + 1}}=0`, say: `No flow through the middle of each of the ${v.N} panels, and the Kutta condition: ${v.N + 1} equations for the ${v.N + 1} strengths at the panel ends.` });
      const table = [() => ({ title: 'Lift coefficient', tex: tx`c_l=\frac{2\Gamma}{V_\infty c}=\frac{2}{V_\infty c}\oint\gamma\,\mathrm ds=${P.clGamma.toFixed(3)},\qquad \text{from }C_p:\ ${P.cl.toFixed(3)}`, say: 'Kutta and Joukowski against the sum of the pressures. The two agree better with more panels, which is a good check.' }), () => ({ title: 'Pitching moment about the quarter chord', tex: tx`c_{m,c/4}=\frac{1}{c^2}\oint C_p\left[\left(x-\tfrac c4\right)\mathrm dx+y\,\mathrm dy\right]=${n(q.cm, 3)}`, say: 'Positive is nose-up; the integral runs around the airfoil from the trailing edge along the lower side. It hardly changes with α, because the quarter chord is near the aerodynamic center.' }),
        () => skin(P.pts.reduce((b, z) => (z.cp < b.cp ? z : b))), () => ({ title: 'Critical Mach number', tex: tx`\frac{C_{p,\min}}{\sqrt{1-M^2}}=\frac{2}{1.4M^2}\left[\left(\frac{1+0.2M^2}{1.2}\right)^{3.5}-1\right]\ \Rightarrow\ M_{cr}=${q.mc ? n(q.mc, 3) : '-'}`, say: 'At this flight Mach number the fastest point on the surface just reaches the speed of sound. The left side is the Prandtl-Glauert correction of the lowest Cp.' }),
        () => ({ title: 'Thickness', tex: tx`\left(\frac tc\right)_{\max}=${n(n0.t * 100, 1)}\%\quad\text{at}\quad\frac xc=${n(n0.tx, 2)}`, say: 'The distance between the two sides, straight up from the chord line.' }), () => ({ title: 'Camber', tex: tx`z(x)=\tfrac12\left[y_u(x)+y_l(x)\right],\qquad z_{\max}=${n(n0.m * 100, 1)}\%`, say: 'The middle line between the two sides. Its shape sets the angle of zero lift and the pitching moment.' }),
        () => ({ title: 'Transition', tex: tx`Re_\theta\ge1.174\left(1+\frac{22400}{Re_x}\right)Re_x^{0.46}`, say: 'Michel’s criterion with Thwaites’ method along the upper side, or the point where a laminar layer separates and reattaches. See the boundary layer playground.' }), () => ({ title: 'Separation', tex: tx`H=\frac{\delta^*}{\theta}\ge2.4\quad\text{(Head)}`, say: 'An estimate from this inviscid pressure. The real flow would change its pressures once the layer has left, so the lift shown is then too high.' })];
      f.tip = (x, y) => {
        if (x > 1105 && y > 48 && y < 375) return table[max(0, min(7, Math.round((y - 70) / 40)))](); if (x > 1060) return null;
        if (y > 480 && y < 830) { const k = max(0, min(1, (x - X0) / c)), near = l => l.reduce((a, b) => (abs(b.x - k) < abs(a.x - k) ? b : a)), A = near(up), B = near(lo), q = abs(Q(0, -A.cp)[1] - y) < abs(Q(0, -B.cp)[1] - y) ? A : B; return { ...skin(q), at: Q(q.x, -q.cp) }; }
        if (y > 440) return null; const near = P.pts.map(q => [q, put([q.x, q.y])]).reduce((a, b) => (hypot(b[1][0] - x, b[1][1] - y) < hypot(a[1][0] - x, a[1][1] - y) ? b : a)); if (hypot(near[1][0] - x, near[1][1] - y) < 26) return { ...skin(near[0]), at: near[1] }; if (inside(x, y)) return system();
        const q = vel(x, y), r = hypot(...q); return { title: 'In the flow', tex: tx`\frac{V}{V_\infty}=${n2(r)},\qquad C_p=1-${n2(r)}^2=${n2(1 - r * r)}`, say: 'The free stream plus what every panel’s vortex sheet adds here.' };
      };
      terms(f, 'inviscid and incompressible, linear vortex panels. Transition and separation are estimates that do not act back on the flow.');
      return `cl = ${fx(P.cl, 3)} with ${v.N} panels. Drag the round handles to shape it, or the one at the trailing edge to turn it.${q.t && q.t.off != null ? ` The upper side separates near x/c = ${fx(q.t.off, 2)}, so the real lift is lower.` : ''}`;
    }
  });

  /* ---------- the graduate course: SVD and DMD of a cylinder wake ---------- */
  // The snapshots are the changes of u and v from their mean on the points of js/wake.js, rebuilt at any time from the harmonics.
  const L = root.Learn, Z = root.Wake, SPAN_T = 60, MOST = 60; let street = null, sets = {}, NOISE = [];
  function wake() {                    // { H: cos 1, sin 1, ..., at(t), rms }: u and v in turn at every point
    if (street) return street;
    const raw = atob(Z.data), n = Z.nx * Z.ny, half = (Z.ny + 1) / 2, H = Z.scale.map((k, q) => {
      const o = new Float64Array(2 * n), s = Math.ceil(q / 2) % 2 ? -1 : 1;       // u of an even harmonic is the same above and below, v has the other sign; for an odd one it is the reverse
      for (let j = 0; j < half; j++) for (let i = 0; i < Z.nx; i++) for (let c = 0; c < 2; c++) { const b = 2 * (2 * ((q * half + j) * Z.nx + i) + c), z = raw.charCodeAt(b) | raw.charCodeAt(b + 1) << 8, x = (z > 32767 ? z - 65536 : z) * k; o[2 * (j * Z.nx + i) + c] = x; o[2 * ((Z.ny - 1 - j) * Z.nx + i) + c] = c ? -s * x : s * x; if (j === half - 1 && (c ? s > 0 : s < 0)) o[2 * (j * Z.nx + i) + c] = 0; }
      return o;
    }).slice(1);
    return (street = { H, at: t => L.mix(H, H.map((_, q) => (q % 2 ? sin : cos)(2 * PI * (Math.floor(q / 2) + 1) * Z.St * t))), rms: sqrt(H.reduce((s, h) => s + L.dot(h, h), 0) / 2 / (2 * n)) });
  }
  const noiseOf = k => NOISE[k] || (NOISE[k] = (r => Float32Array.from(wake().H[0], () => r()))(L.normal(1000 + k)));
  const seen = (t, k, noise) => { const x = wake().at(t); if (noise) { const e = noiseOf(k), s = noise / 100 * wake().rms; for (let i = 0; i < x.length; i++) x[i] += s * e[i]; } return x; };
  function learned(v) {                // the snapshots, their SVD, and DMD of rank r
    const key = [v.m, v.dt, v.noise].join('|'); let s = sets[key];
    if (!s) { const X = range(v.m, k => seen(k * v.dt, k, v.noise)); s = { X, ...L.svd(X), D: {} }; const old = Object.keys(sets); if (old.length > 5) delete sets[old[0]]; sets[key] = s; }
    const r = min(v.r, v.m - 1); if (!s.D[r]) s.D[r] = L.dmd(s.X, s.G, r, v.dt); const all = s.s.reduce((a, b) => a + b * b, 0); return { ...s, d: s.D[r], share: s.s.map(q => q * q / all), end: (v.m - 1) * v.dt };
  }
  // Colored bands of a field on nx x ny points: for every level the outline of where the field is above it, painted from
  // the lowest up. The outlines of one level are joined to one line; the ways between them are walked twice and leave no trace.
  const TINT = ['#1f4e9e', '#4f7fc4', '#86abdc', '#b9d0ec', '#dfe9f6', '#fafafa', '#fbe3da', '#f6bfab', '#ea9079', '#d4594b', '#a82a2c'];
  function shade(f, g, nx, ny, put, lim) {
    const W = nx + 1, val = (i, j) => (i < 0 || j < 0 || i >= nx || j >= ny ? -1e30 : g[j * nx + i]), rim = [[0, 0], [nx - 1, 0], [nx - 1, ny - 1], [0, ny - 1]].map(p => put(...p)); f.line(rim, { c: TINT[0], w: 0.1, area: true });
    range(10, k => (k - 4.5) / 5 * lim).forEach((c, k) => {
      const next = new Map(), where = e => { const h = e % 2, q = (e - h) / 2, i = q % (W + 1) - 1, j = Math.floor(q / (W + 1)) - 1, a = val(i, j), b = h ? val(i, j + 1) : val(i + 1, j), s = a < -1e29 ? 1 : b < -1e29 ? 0 : (c - a) / (b - a); return put(h ? i : i + s, h ? j + s : j); };
      for (let j = -1; j < ny; j++) for (let i = -1; i < nx; i++) {
        const v = [val(i, j), val(i + 1, j), val(i + 1, j + 1), val(i, j + 1)], on = v.map(x => x > c), n = on[0] + on[1] + on[2] + on[3]; if (n === 0 || n === 4) continue;
        const id = (a, b, h) => 2 * ((b + 1) * (W + 1) + a + 1) + h, e = [id(i, j, 0), id(i + 1, j, 1), id(i, j + 1, 0), id(i, j, 1)], out = [], into = []; for (let q = 0; q < 4; q++) { const a = on[q], b = on[(q + 1) % 4]; if (a && !b) out.push(q); else if (!a && b) into.push(q); }
        if (out.length === 1) next.set(e[out[0]], e[into[0]]); else { const mid = (v[0] + v[1] + v[2] + v[3]) / 4 > c; out.forEach(q => next.set(e[q], e[(q + (mid ? 1 : 3)) % 4])); }
      }
      const line = []; let first = null;
      while (next.size) { const s = next.keys().next().value; let e = s; const loop = []; do { loop.push(where(e)); const t = next.get(e); next.delete(e); e = t; } while (e !== s && e != null && next.has(e)); loop.push(loop[0]); line.push(...loop); if (first) line.push(first); else first = loop[0]; }
      if (line.length > 3) f.line(line.map(q => [+q[0].toFixed(1), +q[1].toFixed(1)]), { c: TINT[k + 1], w: 0.1, area: true });
    });
  }
  const PLACE = Z && 2 * (16 * Z.nx + 32) + 1;             // v at x = 3 D on the center line
  const WAKE = { m: 40, dt: 0.5, r: 4, noise: 0, j: 1, kind: 'SVD', show: 'v', t: 10 };
  add({
    id: 'wake', group: 'Playgrounds', name: 'Cylinder wake: SVD and DMD',
    params: [num('t', 'Time tU/D', 10, 0, SPAN_T, 0.25), num('r', 'Rank r', 4, 1, 12, 1), num('m', 'Snapshots m', 40, 8, MOST, 1), num('dt', 'Time between snapshots, D/U', 0.5, 0.1, 5, 0.05), num('noise', 'Noise, % of the rms fluctuation', 0, 0, 100, 5),
      { name: 'kind', label: 'Method', v: 'SVD', of: ['SVD', 'DMD'] }, num('j', 'Mode shown', 1, 1, 12, 1), { name: 'show', label: 'Velocity', v: 'v', of: ['u', 'v'] }],
    play: {
      about: 'Take snapshots of a vortex street, find its modes with the SVD, and let DMD learn its frequencies and forecast it.', still: true,
      carry: v => ({ ...v, r: Math.round(v.r), m: Math.round(v.m), j: Math.round(v.j) }),
      runs: [
        { name: 'Let it flow', path: () => [{ set: { t: 0 }, s: 0 }, { set: { t: 60 }, s: 15 }] },
        { name: 'Raise the rank', path: v => [{ set: { r: 1 }, s: 0 }, { set: { r: 12 }, s: 8 }, { set: { r: v.r }, s: 1 }] },
        { name: 'Slow the camera', path: v => [{ set: { dt: 0.5 }, s: 0 }, { set: { dt: 5 }, s: 10 }, { set: { dt: v.dt }, s: 1 }] }
      ],
      steps: [
        { name: 'How many modes', ask: 'Each snapshot holds 5,346 numbers. How many SVD modes carry 90% of the fluctuation energy of this street?', pick: ['2', 'About 20', 'All 40'], right: 0, from: { ...WAKE, r: 1 }, set: { ...WAKE, r: 2 }, then: 'Two carry about 95%. The flow repeats itself, so its snapshots lie close to a plane in a space of 5,346 dimensions.' },
        { name: 'Why pairs', ask: 'Modes 1 and 2 have nearly the same energy and look alike. How do they differ?', pick: ['One is noise', 'Shifted along x', 'Another frequency'], right: 1, from: { ...WAKE, j: 1 }, set: { ...WAKE, j: 2 }, then: 'Mode 2 is mode 1 shifted by a quarter wavelength. A traveling wave needs two fixed shapes, like cos(kx − ωt) = cos kx cos ωt + sin kx sin ωt.' },
        { name: 'A slow camera', ask: 'The street sheds at St = 0.168, a period of 6 D/U. We take a snapshot every 5 D/U. What does DMD report?', pick: ['St = 0.168', 'A lower St', 'Nothing'], right: 1, from: { ...WAKE, kind: 'DMD', r: 2, dt: 0.5 }, set: { ...WAKE, kind: 'DMD', r: 2, dt: 5 }, vs: true, then: 'A lower one, |0.1675 − 1/5| = 0.0325. That is aliasing: fewer than two snapshots a period. The fit is good at the snapshots and wrong between them.' },
        { name: 'Noise and the singular values', ask: 'We add noise as strong as the fluctuation itself. What happens to the singular values?', pick: ['All grow alike', 'A floor appears', 'Nothing changes'], right: 1, from: { ...WAKE, r: 2 }, set: { ...WAKE, r: 2, noise: 100 }, vs: true, then: 'A floor appears. The first pair still stands above it, and the rebuilt field is much cleaner than the snapshot: truncation removes noise.' },
        { name: 'Noise and the forecast', ask: 'Same noise, now with DMD. The true street never decays. What does the DMD forecast do?', pick: ['Decays', 'Stays', 'Grows'], right: 0, from: { ...WAKE, kind: 'DMD', r: 2, dt: 0.2, t: 55 }, set: { ...WAKE, kind: 'DMD', r: 2, dt: 0.2, noise: 100, t: 55 }, vs: true, then: 'It decays. Noise in the first snapshot of each pair biases least squares, so the eigenvalues fall inside the unit circle. Total least squares DMD corrects this.' }
      ],
      lesson: [
        { say: 'Behind the cylinder vortices leave in turn. We take off the mean and keep what changes: red is up, blue is down. One snapshot is one long column of numbers.', set: { ...WAKE, t: 4 } },
        { say: 'Put 40 snapshots side by side and take the SVD, X = UΣVᵀ. The squares of the singular values are the energies of the modes. They fall fast.', set: { ...WAKE, t: 10 } },
        { say: 'Keep r modes and drop the rest. No other r shapes rebuild these snapshots with a smaller squared error. Case A has 2 modes and case B has 6.', from: { ...WAKE, r: 2 }, set: { ...WAKE, r: 6 }, vs: true },
        { say: 'DMD asks another question: which matrix takes each snapshot to the next? Its eigenvalues lie on the unit circle, so the modes neither grow nor decay.', set: { ...WAKE, kind: 'DMD', r: 6 } },
        { say: 'The angle of an eigenvalue is a frequency. DMD saw only the dots, up to 19.5 D/U; the orange line is its forecast. Compare it with the flow, in gray.', set: { ...WAKE, kind: 'DMD', r: 6, t: 50 } },
        { say: 'Rank 5 cuts a pair of eigenvalues in two. A real eigenvalue takes its place, and a mode that should travel cannot. Look at the pairs before you choose r.', from: { ...WAKE, kind: 'DMD', r: 6, t: 50 }, set: { ...WAKE, kind: 'DMD', r: 5, t: 50 }, vs: true }
      ]
    },
    make(f, v) {
      const s = learned(v), old = v.ref && learned(v.ref), c = v.show === 'u' ? 0 : 1, name = c ? 'v' : 'u', D = 56, r = s.d.r, all = Z.nx * Z.ny, k = min(MOST - 1, Math.round(v.t / v.dt)), DMD = v.kind === 'DMD', j = min(v.j, r);
      const part = x => { const o = new Float64Array(all); for (let i = 0; i < all; i++) o[i] = x[2 * i + c]; return o; }, W = wake(), top = c ? 0.6 : 0.45;
      const pictures = (s, v) => { const real = W.at(v.t), x = v.noise ? seen(v.t, min(MOST - 1, Math.round(v.t / v.dt)), v.noise) : real, R = range(min(v.r, s.s.filter(q => q > 1e-7 * s.s[0]).length), i => i), svd = L.mix(R.map(s.U), R.map(i => L.dot(s.U(i), x))), dm = L.mix(R.slice(0, s.d.r).map(s.d.U), s.d.at(v.t)), size = L.dot(real, real), miss = y => { let e = 0; for (let i = 0; i < y.length; i++) e += (y[i] - real[i]) ** 2; return sqrt(e / size); }; return { x, svd, dm, miss: [miss(svd), miss(dm)] }; };
      const p = pictures(s, v), po = old && pictures(old, v.ref), main = s.d.list.find(q => q.f > 1e-6) || s.d.list[0], mainOf = s => s.d.list.find(q => q.f > 1e-6) || s.d.list[0], X0 = 60, Y = [62, 336, 610];
      const field = (g, y, lim, title) => { f.text(X0, y - 24, title, { at: 0, size: 26 }); shade(f, g, Z.nx, Z.ny, (i, q) => [X0 + (i * Z.h) * D, y + (Z.ny - 1 - q) * Z.h * D], lim); const body = range(33, i => [X0 + D + D / 2 * cos(i * PI / 16), y + 2 * D - D / 2 * sin(i * PI / 16)]); f.line(body, { c: '#ffffff', w: 0.1, area: true }).line(body, BODY); };
      field(part(p.x), Y[0], top, `Flow at tU/D = ${fx(v.t, 1)}: ${name}′/U${v.noise ? ', with noise' : ''}`); field(part(DMD ? p.dm : p.svd), Y[1], top, DMD ? `DMD of rank ${r}, ${v.t > s.end + 1e-9 ? 'forecast' : 'inside the snapshots'}` : `The same flow in ${min(v.r, v.m)} SVD mode${v.r > 1 ? 's' : ''}`);
      const q = s.d.list[j - 1], second = DMD && q.f < -1e-6, js = min(v.j, v.r, s.s.filter(q => q > 1e-7 * s.s[0]).length); let g = part(DMD ? s.d.mode(q, second ? 1 : 0) : s.U(js - 1)); const big = g.reduce((a, b) => max(a, abs(b)), 1e-12), sign = g[14 * Z.nx + 30] < 0 ? -1 : 1; g = g.map(x => x * sign / big);
      field(g, Y[2], 1, DMD ? `DMD mode ${j}, ${abs(q.f) < 1e-6 ? 'no oscillation' : `${second ? 'imaginary' : 'real'} part, St = ${fx(abs(q.f), 3)}`}` : `SVD mode ${js}, ${fx(s.share[js - 1] * 100, 1)}% of the energy`);
      f.line([[X0 + 4 * D - 7, Y[0] + 2 * D], [X0 + 4 * D + 7, Y[0] + 2 * D]], { c: ORANGE, w: 4 }).line([[X0 + 4 * D, Y[0] + 2 * D - 7], [X0 + 4 * D, Y[0] + 2 * D + 7]], { c: ORANGE, w: 4 });
      // singular values
      const Q = f.axes({ x: 790, y: 78, w: 330, h: 226, xr: [0, 20.5], yr: [-6, 0], xt: [5, 10, 15, 20], yt: [], dx: 0, xl: '', yl: '' }), en = x => max(-6, Math.log10(max(x, 1e-99))), sup = { 0: '1', '-2': '10⁻²', '-4': '10⁻⁴', '-6': '10⁻⁶' };
      [0, -2, -4, -6].forEach(y => { const q = Q(0, y); f.line([q, [q[0] - 9, q[1]]], { w: 3 }).text(q[0] - 14, q[1], sup[y], { at: 1, size: 24 }); }); f.text(806, 36, 'Energy share of each SVD mode', { at: 0, size: 24 });
      const dots = s => s.share.slice(0, 20).map((x, i) => [i + 1, x]).filter(q => q[1] > 1e-6); if (old) { const l = dots(old).map(q => Q(q[0], en(q[1]))); f.line(l, OLD); } dots(s).forEach(([i, x]) => f.dot(Q(i, en(x)), { c: i <= v.r ? BLUE : GRAY }));
      f.line([Q(v.r + 0.5, -6), Q(v.r + 0.5, 0)], { c: BLUE, w: 2.5, dash: 'dash' }).text(Q(v.r + 0.5, 0)[0] + 10, Q(0, 0)[1] + 12, `r = ${v.r}`, { at: 0, size: 24, c: BLUE });
      // eigenvalues
      const O = [1385, 194], B = 112, on = l => { const h = hypot(...l), k = h > 1.2 ? 1.2 / h : 1; return [O[0] + B * k * l[0], O[1] - B * k * l[1]]; };
      f.line([[O[0] - 140, O[1]], [O[0] + 140, O[1]]], { w: 2, c: GRAY }).line([[O[0], O[1] - 136], [O[0], O[1] + 136]], { w: 2, c: GRAY }).line(range(65, i => [O[0] + B * cos(i * PI / 32), O[1] + B * sin(i * PI / 32)]), { w: 3 }).text(O[0], 36, 'DMD eigenvalues λ', { size: 24 }).text(O[0] + 146, O[1], 'Re', { at: 0, size: 22 }).text(O[0] + 10, O[1] - 130, 'Im', { at: 0, size: 22 });
      if (old) old.d.list.forEach(q => f.dot(on(q.l), { c: GRAY, w: 6 })); s.d.list.forEach((q, i) => f.dot(on(q.l), { c: ORANGE, w: DMD && i === j - 1 ? 14 : 8 }));
      // the signal at one point
      const P = f.axes({ x: 790, y: 408, w: 720, h: 190, xr: [0, SPAN_T], yr: [-1, 1], xt: range(7, i => i * 10), yt: [-1, 0, 1], dx: 0, dy: 0, xl: '', yl: '' }), clip = (t, y) => P(t, max(-1.15, min(1.15, y))), T = range(301, i => i * SPAN_T / 300);
      f.text(1590, 626, 'tU/D', { at: 1, size: 24 }).text(806, 378, 'v′/U at the orange cross:', { at: 0, size: 24 }).text(1096, 378, 'flow', { at: 0, size: 24, c: GRAY }).text(1156, 378, 'snapshots', { at: 0, size: 24, c: BLUE }).text(1280, 378, 'DMD', { at: 0, size: 24, c: ORANGE });
      const w = Z.St * 2 * PI, h = W.H.map(q => q[PLACE]), real = t => h.reduce((a, x, q) => a + x * (q % 2 ? sin : cos)((Math.floor(q / 2) + 1) * w * t), 0), says = d => { const u = range(d.r, i => d.U(i)[PLACE]); return t => d.at(t).reduce((a, x, i) => a + x * u[i], 0); }, fore = says(s.d);
      if (s.end < SPAN_T) f.line([P(s.end, -1), P(s.end, 1)], { w: 2.5, dash: 'dash', c: BLUE }); f.line(T.map(t => P(t, real(t))), { c: '#b4bac2', w: 8 }); if (old) f.line(T.map(t => clip(t, says(old.d)(t))), OLD); f.line(T.map(t => clip(t, fore(t))), { c: ORANGE, w: 3.5 }); s.X.forEach((x, k) => { if (k * v.dt <= SPAN_T) f.dot(clip(k * v.dt, x[PLACE]), { c: BLUE, w: 3 }); }); f.line([P(v.t, -1), P(v.t, 1)], { c: RED, w: 3 });
      const facts = (s, p, v) => { const q = mainOf(s), sum = s.share.slice(0, v.r).reduce((a, b) => a + b, 0); return [[`Energy in the first r modes`, `${fx(sum * 100, sum > 0.999 ? 2 : 1)}%`, BLUE], ['St from DMD', fx(abs(q.f), 4), ORANGE], ['Its growth rate, U/D', fx(q.grow, 4), ORANGE], ['Error now, SVD rebuilt', `${fx(p.miss[0] * 100, 1)}%`], ['Error now, DMD', p.miss[1] > 9.99 ? '> 999%' : `${fx(p.miss[1] * 100, 1)}%`]]; };
      const xT = 790, yT = 684; rows(f, xT, yT, facts(s, p, v), v, old && facts(old, po, v.ref)); wrap(f, 1290, 700, ['The street itself:', `St = ${fx(Z.St, 3)}, a period`, `of ${fx(1 / Z.St, 2)} D/U`], { size: 24, c: GRAY });
      // what a tap explains
      const share = i => ({ title: `Singular value ${i}`, tex: tx`X=U\Sigma V^{\mathsf T},\qquad \frac{\sigma_{${i}}^2}{\sum_j\sigma_j^2}=${s.share[i - 1] > 1e-4 ? n4(s.share[i - 1]) : s.share[i - 1] < 1e-12 ? '0' : sci(s.share[i - 1])}`, say: i <= v.r ? 'The share of the fluctuation energy, summed over the points and the snapshots, that lies along this mode. It is kept.' : 'It lies beyond the rank r, so it is left out of the rebuilt field.' }), n4 = x => x.toFixed(4);
      const value = q => ({ title: abs(q.f) < 1e-6 ? 'A real eigenvalue' : `An oscillation, St = ${fx(abs(q.f), 3)}`, tex: tx`\lambda=${n(q.l[0], 3)}${q.l[1] < 0 ? '-' : '+'}${n(abs(q.l[1]), 3)}\,i,\qquad |\lambda|=${n(hypot(...q.l), 4)}\\ St=\frac{\operatorname{Im}\ln\lambda}{2\pi\,\Delta t}=${n(q.f, 4)},\qquad \text{growth}=\frac{\ln|\lambda|}{\Delta t}=${n(q.grow, 4)}`, say: `Δt = ${fx(v.dt, 2)} D/U. Frequencies above 1/(2Δt) = ${fx(1 / (2 * v.dt), 2)} cannot be told from lower ones.` });
      const best = () => ({ title: 'Rebuilt from r modes', tex: tx`\mathbf x_r(t)=\sum_{j=1}^{${min(v.r, v.m)}}\mathbf u_j\left(\mathbf u_j^{\mathsf T}\mathbf x(t)\right),\qquad \frac{\lVert\mathbf x_r-\mathbf x\rVert}{\lVert\mathbf x\rVert}=${n(p.miss[0], 3)}`, say: `This needs the flow at the time t. The error is taken from the flow without noise, over u and v at all points.` });
      const step = () => ({ title: 'Dynamic mode decomposition', tex: tx`\tilde A=U_r^{\mathsf T}X_2V_r\Sigma_r^{-1},\qquad \mathbf x(t)\approx\sum_{j=1}^{${r}}b_j\,\boldsymbol\phi_j\,e^{\omega_jt},\quad \omega_j=\frac{\ln\lambda_j}{\Delta t}\\ \frac{\lVert\mathbf x_{\text{DMD}}-\mathbf x\rVert}{\lVert\mathbf x\rVert}=${n(p.miss[1], 3)}\ \text{at}\ t=${n(v.t, 1)}`, say: 'X₁ holds the snapshots 0 to m − 2 and X₂ the ones after them. U, Σ and V are from the SVD of X₁. All the snapshots fix the amplitudes b.' });
      const mode = () => (DMD ? { ...value(q), title: `DMD mode ${j}` } : { title: `SVD mode ${js}`, tex: tx`\mathbf u_{${js}}=\frac{1}{\sigma_{${js}}}X\mathbf v_{${js}},\qquad \mathbf u_i^{\mathsf T}\mathbf u_j=\delta_{ij}`, say: 'A fixed shape of u and v. The modes are orthogonal, and each one can hold several frequencies. Drawn over its largest value, with a free sign.' });
      const snap = (x, y) => { const i = max(0, min(Z.nx - 1, Math.round((x - X0) / D / Z.h))), q = max(0, min(Z.ny - 1, Z.ny - 1 - Math.round((y - Y[0]) / D / Z.h))), z = 2 * (q * Z.nx + i); if (hypot(i * Z.h - 1, q * Z.h - 2) <= 0.5) return { title: 'The cylinder', tex: tx`Re=\frac{UD}{\nu}=100`, say: 'The flow is laminar and two-dimensional at this Reynolds number.' }; return { title: `At x/D = ${fx(i * Z.h - 1, 2)}, y/D = ${fx(q * Z.h - 2, 2)}`, tex: tx`\mathbf x'(t)=\mathbf x(t)-\overline{\mathbf x},\qquad \frac{u'}{U}=${n(p.x[z], 3)},\qquad \frac{v'}{U}=${n(p.x[z + 1], 3)}`, say: `u and v at ${all.toLocaleString('en-US')} points make one column of X with ${(2 * all).toLocaleString('en-US')} rows. X has ${v.m} columns.` }; };
      const table = [() => ({ title: 'Energy in the first r modes', tex: tx`\frac{\sum_{j=1}^{${v.r}}\sigma_j^2}{\sum_j\sigma_j^2}=${n4(s.share.slice(0, v.r).reduce((a, b) => a + b, 0))}`, say: 'Of the snapshots as they were taken, so noise counts too. No other r shapes hold more of it (Eckart and Young).' }), () => value(main), () => value(main), best, step];
      f.tip = (x, y) => {
        if (x >= X0 && x <= X0 + 10 * D) { const i = Y.findIndex(q => y >= q && y <= q + 4 * D); return i === 0 ? snap(x, y) : i === 1 ? (DMD ? step() : best()) : i === 2 ? mode() : null; }
        if (x > xT - 10 && x < xT + 475 && y > yT - 22 && y < yT + 182) return table[max(0, min(4, Math.round((y - yT) / 40)))]();
        if (y < 330 && x > 770 && x < 1160) { const i = max(1, min(20, s.share.length, Math.round((x - 790) / 330 * 20.5))); return { ...share(i), at: Q(i, en(s.share[i - 1])) }; }
        if (y < 340 && x > 1220) { const near = s.d.list.reduce((a, b) => (hypot(on(b.l)[0] - x, on(b.l)[1] - y) < hypot(on(a.l)[0] - x, on(a.l)[1] - y) ? b : a)); return { ...value(near), at: on(near.l) }; }
        if (y > 390 && y < 620 && x > 780 && x < 1520) { const t = max(0, min(SPAN_T, (x - 790) / 720 * SPAN_T)); return { title: `At tU/D = ${fx(t, 1)}`, tex: tx`\frac{v'}{U}=${n(real(t), 3)},\qquad \text{DMD: }${abs(fore(t)) > 99 ? tx`\text{far off}` : n(fore(t), 3)}`, say: t > s.end ? `DMD has seen nothing after ${fx(s.end, 1)} D/U. This is a forecast.` : 'Inside the snapshots. DMD is a fit here, not a forecast.', at: clip(t, fore(t)) }; }
        return null;
      };
      terms(f, `cylinder at Re = 100, our own two-dimensional computation once the street repeats itself, kept as its mean and six harmonics. The mean is taken off.`);
      return `${DMD ? `DMD gives St = ${fx(abs(main.f), 3)}; the street has ${fx(Z.St, 3)}.` : `${v.r} of ${v.m} modes hold ${fx(s.share.slice(0, v.r).reduce((a, b) => a + b, 0) * 100, 1)}% of the energy.`}${v.dt > 0.5 / Z.St ? ' With fewer than two snapshots a period the frequency is an alias.' : ''}${v.r % 2 && !v.noise && v.r < 12 ? ' An odd rank cuts a pair in two.' : ''}`;
    }
  });

  /* ---------- the graduate course: a small physics-informed network ---------- */
  const STEPS = 4000, EVERY = 20, nets = {}, LEARN = ['Equation', 'Data', 'Data and equation', 'Find Pe'], DATA_N = 8;
  function taught(v) {                 // the training run of these values; it goes on as far as it is asked, and keeps every 20th step
    const from = v.from, eq = from !== 'Data', data = from === 'Equation' ? [] : (r => range(v.nd, i => { const x = (i + 0.5) / v.nd; return [x, L.EXACT(x, v.Pe) + v.noise / 100 * r()]; }))(L.normal(v.seed * 31 + 5));
    const key = [from, v.Pe, eq && v.N, v.W, v.seed, data.length && v.nd, data.length && v.noise].join('|'); let s = nets[key]; if (s) return s;
    const old = Object.keys(nets); if (old.length > 7) delete nets[old[0]];
    return (nets[key] = { data, eq, ...L.train({ W: v.W, N: v.N, Pe: v.Pe, lam: 10, seed: v.seed, steps: STEPS, every: EVERY, eq, data, find: from === 'Find Pe', guess: 1 }) });
  }
  const NET = { step: STEPS, from: 'Equation', Pe: 10, N: 40, W: 16, nd: DATA_N, noise: 0, seed: 1 };
  add({
    id: 'pinn', group: 'Playgrounds', name: 'A small PINN',
    params: [num('step', 'Training step', 0, 0, STEPS, 20), { name: 'from', label: 'Learn from', v: 'Equation', of: LEARN }, num('Pe', 'Péclet number UL/k', 10, 1, 60, 1), num('N', 'Collocation points', 40, 4, 60, 1), num('W', 'Neurons in a layer', 16, 4, 24, 1),
      num('nd', 'Measurements', DATA_N, 3, 20, 1), num('noise', 'Noise, % of the range', 0, 0, 20, 1), num('seed', 'Random start', 1, 1, 9, 1)],
    play: {
      about: 'Train a small network on the slide to solve a boundary-layer equation, from the equation, from data, or from both.', still: true, glide: ['step'],
      carry(v, was) { const o = { ...v, step: EVERY * Math.round(v.step / EVERY) }; for (const k of ['N', 'W', 'nd', 'seed']) o[k] = Math.round(o[k]); if (was && was.step === v.step && Object.keys(NET).some(k => k !== 'step' && o[k] !== was[k])) o.step = 0; return o; },
      runs: [
        { name: 'Train', path: () => [{ set: { step: 0 }, s: 0 }, { set: { step: STEPS }, s: 12 }] },
        { name: 'First 500 steps', path: () => [{ set: { step: 0 }, s: 0 }, { set: { step: 500 }, s: 8 }] }
      ],
      steps: [
        { name: 'No data at all', ask: 'We give the network no solution values inside, only the equation and the two ends. What does it learn?', pick: ['Nothing', 'A straight line', 'The solution'], right: 2, from: { ...NET, step: 0 }, set: { ...NET }, vs: true, then: 'The solution, within 0.1%. The loss is the residual of the equation at 40 points plus the misfit at the two ends. No solution values are needed.' },
        { name: 'A tiny loss', ask: 'With 6 collocation points and Pe = 20 the loss falls below 10⁻¹⁰, close to zero. Is the solution right?', pick: ['Yes, the loss is zero', 'No, it is far off'], right: 1, from: { ...NET, Pe: 20, step: 0, N: 6 }, set: { ...NET, Pe: 20, N: 6 }, then: 'It is far off. The equation holds at the 6 points and nowhere else: look at the residual between them. A small training loss does not prove a solution.' },
        { name: 'A thin layer', ask: 'With 12 collocation points the network solves Pe = 10 within about 1%. What happens at Pe = 60 with the same points?', pick: ['Just as good', 'A bit worse', 'It fails'], right: 2, from: { ...NET, N: 12 }, set: { ...NET, N: 12, Pe: 60 }, vs: true, then: 'It fails. The layer is only about 1/60 thick, and the last point is 1/24 from the wall, so training never sees the layer. Put points where the solution changes fast.' },
        { name: 'Few measurements', ask: 'Eight measurements, no equation. The curve must pass a layer that the last points barely see. How good is it?', pick: ['As good as before', 'Good only near the data'], right: 1, from: { ...NET, from: 'Data', step: 0 }, set: { ...NET, from: 'Data' }, then: 'Only near the data. Nothing tells the network what happens between the last point and the wall. Now choose Data and equation and train again.' },
        { name: 'The inverse problem', ask: 'Now Pe is unknown too, first guess 1. Can eight exact measurements and the form of the equation find Pe = 10?', pick: ['Yes, within some percent', 'Only its sign', 'No'], right: 0, from: { ...NET, from: 'Find Pe', step: 0 }, set: { ...NET, from: 'Find Pe' }, then: 'Yes. Pe is one more number for the optimizer, learned with the weights. Add noise and start again to see how far the answer moves.' }
      ],
      lesson: [
        { say: 'A flow carries heat along x and conduction spreads it: u′ = u″/Pe, with u = 0 and u = 1 at the ends. The exact solution, in gray, has a layer at the right end.', set: { ...NET, step: 0 } },
        { say: 'The blue curve is a network with two layers of 16 neurons and random weights. It is smooth, so its derivatives in x are exact, by the chain rule.', set: { ...NET, step: 0, seed: 2 } },
        { say: 'The loss adds the squared residual at the orange points and the misfit at the ends. 100 steps of Adam already bend the curve.', set: { ...NET, step: 100 } },
        { say: 'After 4,000 steps the residual is small everywhere and the curve lies on the exact one. No solution values were given.', set: { ...NET } },
        { say: 'Take away most of the points and the loss gets even smaller, but the solution gets worse. Always check between the points. Case A has 40 points, case B has 8.', from: { ...NET, Pe: 20 }, set: { ...NET, Pe: 20, N: 8 }, vs: true },
        { say: 'With noisy data the equation acts as a filter. Case A fits the measurements alone, case B the measurements and the equation.', from: { ...NET, from: 'Data', noise: 10, nd: 12 }, set: { ...NET, from: 'Data and equation', noise: 10, nd: 12 }, vs: true }
      ]
    },
    make(f, v) {
      const run = taught(v), s = run.at(v.step), rv = v.ref, rold = rv && taught(rv), old = rold && rold.at(rv.step), xs = [...range(141, i => i * 0.8 / 140), ...range(101, i => 0.8 + i * 0.2 / 100).slice(1)], find = v.from === 'Find Pe';
      const nu = (s, v) => 1 / (v.from === 'Find Pe' ? s.Pe : v.Pe), look = (s, v, run) => { const y = xs.map(s.u), k = nu(s, v), sum = run.data; return { y, r: y.map(q => q[1] - k * q[2]), err: y.reduce((a, q, i) => max(a, abs(q[0] - L.EXACT(xs[i], v.Pe))), 0), rms: sum.length ? sqrt(sum.reduce((a, [x, u]) => a + (s.u(x)[0] - u) ** 2, 0) / sum.length) : 0 }; };
      const m = look(s, v, run), mo = old && look(old, rv, rold), X0 = 110, Wd = 800, hot = run.eq ? range(v.N, i => (i + 0.5) / v.N) : [];
      // the solution
      const P = f.axes({ x: X0, y: 75, w: Wd, h: 335, xr: [0, 1], yr: [-0.5, 1.25], xt: [0, 0.2, 0.4, 0.6, 0.8, 1], yt: [-0.5, 0, 0.5, 1], dx: 1, dy: 1, xl: 'x', yl: '' }), cl = (A, a, b) => (x, y) => A(x, max(a, min(b, y))), Pc = cl(P, -0.5, 1.25);
      f.text(X0 + 20, 32, 'u(x):', { at: 0, size: 26 }).text(X0 + 90, 32, 'exact', { at: 0, size: 26, c: GRAY }).text(X0 + 170, 32, `network after ${v.step.toLocaleString('en-US')} steps`, { at: 0, size: 26, c: BLUE });
      f.line([P(0, 0), P(1, 0)], { w: 1.5, c: '#c9ced4' }).line(xs.map(x => P(x, L.EXACT(x, v.Pe))), { c: '#b4bac2', w: 10 }); if (rv && rv.Pe !== v.Pe) f.line(xs.map(x => P(x, L.EXACT(x, rv.Pe))), { c: '#d5d9de', w: 6 });
      if (mo) f.line(mo.y.map((q, i) => Pc(xs[i], q[0])), OLD); f.line(m.y.map((q, i) => Pc(xs[i], q[0])), { c: BLUE }); if (run.eq) f.dot(P(0, 0), { w: 10 }).dot(P(1, 1), { w: 10 });
      run.data.forEach(([x, u]) => { const q = Pc(x, u); f.line([[q[0] - 9, q[1] - 9], [q[0] + 9, q[1] + 9]], { c: RED, w: 4 }).line([[q[0] - 9, q[1] + 9], [q[0] + 9, q[1] - 9]], { c: RED, w: 4 }); });
      if (run.data.length) f.text(X0 + 560, 32, 'measurements', { at: 0, size: 26, c: RED });
      // the residual
      const big = max(...m.r.map(abs), ...(mo ? mo.r.map(abs) : []), 1e-6), far = f.reach(0, big * 1.02), R = f.axes({ x: X0, y: 530, w: Wd, h: 225, xr: [0, 1], yr: [-far, far], xt: [0, 0.2, 0.4, 0.6, 0.8, 1], yt: [], dx: 1, xl: 'x', yl: '', zero: true }), Rc = cl(R, -far, far);
      const lab = x => (x >= 100 ? fx(x, 0) : x >= 1 ? +x.toPrecision(3) + '' : x >= 0.01 ? +x.toPrecision(2) + '' : pow(x)); [far, 0, -far].forEach(y => { const q = R(0, y); f.line([q, [q[0] - 9, q[1]]], { w: 3 }).text(q[0] - 14, q[1], y ? (y < 0 ? '−' : '') + lab(far) : '0', { at: 1, size: 22 }); });
      f.text(X0 + 20, 494, `Residual u′ − u″/Pe${find ? ', with the Pe found so far' : ''}`, { at: 0, size: 26, c: GREEN }); if (hot.length) f.text(X0 + Wd, 494, 'collocation points', { at: 1, size: 26, c: ORANGE });
      if (mo) f.line(mo.r.map((y, i) => Rc(xs[i], y)), OLD); f.line(m.r.map((y, i) => Rc(xs[i], y)), { c: GREEN }); hot.forEach(x => { const y = s.u(x); f.dot(Rc(x, y[1] - nu(s, v) * y[2]), { c: ORANGE, w: 6 }); });
      // the loss along the training
      const LO = -8, HI = 3, Q = f.axes({ x: 1070, y: 75, w: 430, h: 270, xr: [0, STEPS], yr: [LO, HI], xt: [0, 1000, 2000, 3000, 4000], yt: [], dx: 0, xl: '', yl: '' }), lg = y => max(LO, min(HI, Math.log10(max(y, 1e-99))));
      const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹', up = k => (k < 0 ? '⁻' : '') + String(abs(k)).split('').map(d => SUP[+d]).join(''); function pow(x) { const e = Math.floor(Math.log10(x) + 1e-9); return `${fx(x / 10 ** e, 1)}·10${up(e)}`; }
      [2, 0, -2, -4, -6, -8].forEach(k => { const q = Q(0, k); f.line([q, [q[0] - 9, q[1]]], { w: 3 }).text(q[0] - 14, q[1], k ? '10' + up(k) : '1', { at: 1, size: 24 }); }); f.text(1090, 32, 'Loss:', { at: 0, size: 26 }); let at = 1165;
      const curve = (run, step, key, look) => { const l = range(Math.round(step / EVERY) + 1, i => Q(i * EVERY, lg(run.hist[i][key]))); f.line(l, look); }; if (rold) curve(rold, rv.step, 'sum', OLD);
      [['eq', 'equation', GREEN, run.eq], ['ends', 'ends', K, run.eq], ['data', 'data', RED, run.data.length]].forEach(([k, name, c, on]) => { if (!on) return; f.text(at, 32, name, { at: 0, size: 26, c }); at += name === 'equation' ? 118 : 75; if (v.step) curve(run, v.step, k, { c, w: 3 }); });
      const small = x => (x >= 0.01 ? fx(x, x < 1 ? 3 : 2) : pow(max(x, 1e-40)));
      const facts = (s, m, v, run) => [['Largest error in u', m.err < 0.0005 ? '< 0.001' : fx(m.err, 3), BLUE], ['Loss', small(s.sum)], ['Residual, mean square', run.eq ? small(s.eq) : 'not used', GREEN], ['Misfit to the data, rms', run.data.length ? fx(m.rms, 3) : '–', RED], ['Pe', v.from === 'Find Pe' ? fx(s.Pe, 2) : v.from === 'Data' ? 'not used' : fx(v.Pe, 0)], ['Unknowns', String(run.count)]];
      rows(f, 1040, 472, facts(s, m, v, run), v, old && facts(old, mo, rv, rold)); if (find) f.text(1040, 712, `The measurements were made with Pe = ${fx(v.Pe, 0)}.`, { at: 0, size: 24, c: GRAY });
      const stuck = v.step === STEPS && v.from === 'Equation' && m.err > 0.1; if (stuck) wrap(f, 1040, 762, s.eq < 1e-3 && s.ends < 1e-3 ? ['A small loss, and still far from the solution:', 'the equation fails between the points.'] : ['Training has not found the thin layer. Try another', 'random start, or more neurons.'], { size: 24, c: RED });
      // what a tap explains
      const line = x => { const [u, u1, u2] = s.u(x), e = L.EXACT(x, v.Pe); return { title: `At x = ${fx(x, 2)}`, tex: tx`u_\theta=${n(u, 3)},\qquad u=\frac{e^{Pe\,x}-1}{e^{Pe}-1}=${n(e, 3)}\\ u_\theta'=${n(u1, 2)},\qquad u_\theta''=${n(u2, 2)}`, say: 'The exact solution is known here, so we can check the network. In a real problem only the residual is at hand.', at: Pc(x, u) }; };
      const rest = x => { const [, u1, u2] = s.u(x), k = nu(s, v); return { title: `Residual at x = ${fx(x, 2)}`, tex: tx`r(x)=u_\theta'-\frac{1}{Pe}u_\theta''=${n(u1, 3)}-\frac{${n(u2, 3)}}{${n(1 / k, 1)}}=${n(u1 - k * u2, 4)}`, say: run.eq ? `Training sees r only at the ${v.N} orange points.` : 'Training on data alone never looks at r. It is drawn to show how far the curve is from the equation.', at: Rc(x, u1 - k * u2) }; };
      const parts = run.data.length ? (run.eq ? tx`\mathcal L=\frac1N\sum_{i=1}^{N}r(x_i)^2+10\left[u_\theta(0)^2+(u_\theta(1)-1)^2+\frac1M\sum_{k=1}^{M}(u_\theta(x_k)-d_k)^2\right]` : tx`\mathcal L=\frac{10}{M}\sum_{k=1}^{M}\left(u_\theta(x_k)-d_k\right)^2`) : tx`\mathcal L=\frac1N\sum_{i=1}^{N}r(x_i)^2+10\left[u_\theta(0)^2+(u_\theta(1)-1)^2\right]`;
      const texsci = x => (x < 1e-40 ? '0' : x >= 0.01 && x < 1000 ? n(x, 3) : sci(x)), lossTip = i => { const h = run.hist[i]; return { title: `Loss at step ${(i * EVERY).toLocaleString('en-US')}`, tex: parts + tx`\\ =${run.eq ? tx`${texsci(h.eq)}+10\left(${texsci(h.ends)}${run.data.length ? '+' + texsci(h.data) : ''}\right)` : tx`10\times${texsci(h.data)}`}=${texsci(h.sum)}`, say: `${run.eq ? `N = ${v.N} collocation points${run.data.length ? `, M = ${v.nd} measurements` : ''}` : `M = ${v.nd} measurements`}. The weight 10 is a choice, and it matters. Adam, step size from 0.01 down to 0.0005.` }; }, now = Math.round(v.step / EVERY);
      const table = [() => ({ title: 'Largest error in u', tex: tx`\max_{0\le x\le1}\left|u_\theta(x)-\frac{e^{Pe\,x}-1}{e^{Pe}-1}\right|=${n(m.err, 4)}`, say: 'Against the exact solution. Training never uses it.' }), () => lossTip(now), () => ({ title: 'Mean square residual', tex: tx`\frac1N\sum_{i=1}^{N}\left(u_\theta'(x_i)-\frac{u_\theta''(x_i)}{Pe}\right)^2=${run.eq ? texsci(s.eq) : tx`\text{not used}`}`, say: 'Only at the collocation points. Compare it with the green curve between them.' }), () => ({ title: 'Misfit to the measurements', tex: run.data.length ? tx`\sqrt{\frac1M\sum_{k=1}^{M}\left(u_\theta(x_k)-d_k\right)^2}=${n(m.rms, 4)}` : tx`M=0`, say: run.data.length ? 'With noisy data a misfit well below the noise means that the network fits the noise.' : 'This network has no measurements. Choose Data to give it some.' }),
        () => ({ title: 'Péclet number', tex: tx`Pe=\frac{UL}{k}${find ? tx`,\qquad Pe_\theta=e^{\theta_{Pe}}=${n(s.Pe, 3)}` : `=${n(v.Pe, 0)}`}`, say: find ? 'Its logarithm is trained with the weights, so it stays positive. The first guess is 1.' : 'Carrying over spreading; k is the diffusivity. The layer at the right end is about 1/Pe thick.' }), () => ({ title: 'The network', tex: tx`u_\theta(x)=\mathbf w_3^{\mathsf T}\tanh\!\left(\mathbf W_2\tanh(\mathbf w_1\hat x+\mathbf b_1)+\mathbf b_2\right)+b_3,\quad\hat x=2x-1\\ 2W+(W^2+W)+(W+1)${find ? '+1' : ''}=${run.count}\qquad(W=${v.W})`, say: 'Trained here in the browser. The derivatives in x and the gradient of the loss follow from the chain rule.' })];
      f.tip = (x, y) => {
        if (x > 1025 && y > 450 && y < 692) return table[max(0, min(5, Math.round((y - 472) / 40)))](); const X = max(0, min(1, (x - X0) / Wd)); if (x > X0 - 10 && x < X0 + Wd + 10) { if (y > 60 && y < 420) return line(X); if (y > 515 && y < 765) return rest(X); }
        if (x > 1060 && x < 1510 && y > 60 && y < 350) return lossTip(max(0, min(now, Math.round((x - 1070) / 430 * STEPS / EVERY)))); return null;
      };
      terms(f, 'one-dimensional steady advection and diffusion with constant coefficients; u is scaled. A network this small only shows the idea.');
      return `${v.step ? `Largest error ${m.err < 0.0005 ? 'below 0.001' : fx(m.err, 3)} after ${v.step.toLocaleString('en-US')} steps.` : 'Not trained yet. Press Train.'}${find ? ` Pe = ${fx(s.Pe, 2)} so far.` : ''}${stuck ? ' Look at the residual between the points.' : ''}`;
    }
  });

  A.plays = { lowSpeed, limits, state, duct, burst, gasAt, carried, wing, layer, shaped, START, moment, critical, wake, learned, taught };
})(typeof window !== 'undefined' ? window : globalThis);
