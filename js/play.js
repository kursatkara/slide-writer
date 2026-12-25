/* Playgrounds: whole experiments that fill a slide, to run in class and write over. Each is a figure as in js/aero.js, in
   slide units (1600 x 900), with a few things more:
     play: { about, steps, lesson, runs, carry }
       steps   questions to put to the class: { name, ask, pick, right, from, set, then, vs }; pick = the guesses, right = the
               number of the right one, from = the values it begins with, set = the values that show the answer, vs = true
               to keep the first values beside the answer, as case A
       lesson  the steps of a short tutorial: { say, set, from, vs }
       runs    what the buttons play: { name, path(v) } gives [{ set, s }], values to go to and in how many seconds
       carry   (v, was) => v, for what depends on the values before, such as whether a tunnel has started
     f.flow = { at(x, y), inlet: [x, top, bottom], out }   the velocity in units per second, for the moving specks; at() gives
              null outside the flow
     f.tip = (x, y) => ({ title, tex, say, at })  what a tap at a point explains: the equation with its numbers; null for nothing;
              at = the point it is about, when that is not where the tap was
     v.ref = the values of a second case, drawn in gray behind the one of v, with v.tag = 'A' or 'B' for the one of v
   No page and no drawing here. */
(function (root) {
  'use strict';
  const A = root.Aero, C = A.calc, { K, BLUE, RED, GREEN, ORANGE, GRAY, BODY, rad, deg, range, fx, solve, stream, cut, stalls, num, CODE, T0, p0, add } = A.kit;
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
  A.plays = { lowSpeed, limits, state, duct };
})(typeof window !== 'undefined' ? window : globalThis);
