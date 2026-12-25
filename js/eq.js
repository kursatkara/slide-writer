/* Equations: LaTeX to outlines, and a list for aerodynamics classes. MathJax (vendor/mathjax.js, loaded with the first
   equation) sets the type as SVG; read() turns that into plain paths, which app.js draws and puts into the PDF.
     Eq.get(tex)   { w, h, parts }, null when the LaTeX has an error, or undefined when it is not set yet
     Eq.make(tex)  a promise of the same; rejects with a message for the reader
     Eq.place(e, x, y, size, a, color)   drawing operations, see paint() in app.js
   Lengths are in ems, y pointing down from the top. A part is { d, fill?, stroke?, w? } or { text, x, y, size, fill? }. */
(function () {
  'use strict';
  const { max, min, cos, sin, sqrt, abs } = Math;
  const cache = new Map();
  let engine = null;

  function load() {
    if (engine) return engine;
    engine = new Promise((ok, no) => {
      window.MathJax = {
        startup: { typeset: false }, options: { enableMenu: false, enableAssistiveMml: false }, svg: { fontCache: 'none' },
        tex: { packages: { '[-]': ['noundefined', 'noerrors', 'html', 'require', 'autoload'] }, tags: 'none', formatError: (jax, e) => { throw e; }, macros: { bm: ['\\boldsymbol{#1}', 1], dd: '\\mathrm{d}' } }
      };
      const s = document.createElement('script'); s.src = new URL('vendor/mathjax.js', document.baseURI).href;
      s.onload = () => window.MathJax.startup.promise.then(ok, no); s.onerror = () => no(new Error('The part that sets equations could not be loaded. Check the network and try again.'));
      document.head.append(s);
    });
    engine.catch(() => { engine = null; });
    return engine;
  }

  // What people paste from a paper: $ signs around it, tags and labels, or lines with no environment.
  function tidy(tex) {
    let t = tex.trim().replace(/^\$\$?([\s\S]*?)\$?\$$/, '$1').replace(/^\\\[([\s\S]*)\\\]$/, '$1').replace(/^\\\(([\s\S]*)\\\)$/, '$1').replace(/(^|[^\\])%.*$/gm, '$1');
    t = t.replace(/\\label\s*\{[^}]*\}/g, '').replace(/\\tag\*?\s*\{([^}]*)\}/g, '\\qquad\\text{($1)}').replace(/\\(?:nonumber|notag)\b/g, '').trim();
    let depth = 0, lines = false, cols = false; t.replace(/\\begin\s*\{|\\end\s*\{|\\substack\s*\{|\\\\|\\&|&/g, m => { if (/begin/.test(m)) depth++; else if (/end/.test(m)) depth--; else if (!depth && m === '\\\\') lines = true; else if (!depth && m === '&') cols = true; return m; });
    return lines || cols ? (cols ? `\\begin{aligned}${t}\\end{aligned}` : /\\substack/.test(t) ? t : `\\begin{gathered}${t}\\end{gathered}`) : t;
  }

  /* ---------- SVG to paths ---------- */
  const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
  function transform(t) {
    let m = [1, 0, 0, 1, 0, 0];
    (t || '').replace(/(\w+)\s*\(([^)]*)\)/g, (_, k, v) => {
      const a = v.split(/[\s,]+/).filter(Boolean).map(Number), r = a[0] * Math.PI / 180;
      m = mul(m, k === 'translate' ? [1, 0, 0, 1, a[0], a[1] || 0] : k === 'scale' ? [a[0], 0, 0, a.length > 1 ? a[1] : a[0], 0, 0] : k === 'rotate' ? mul(mul([1, 0, 0, 1, a[1] || 0, a[2] || 0], [cos(r), sin(r), -sin(r), cos(r), 0, 0]), [1, 0, 0, 1, -(a[1] || 0), -(a[2] || 0)]) : k === 'matrix' ? a : no(k));
    });
    return m;
  }
  const no = k => { throw new Error(`This equation uses ${k}, which cannot be drawn here.`); };
  function segments(d) {               // MathJax's glyphs use M, L, H, V, Q, T, C, S and Z, mostly with absolute coordinates
    const out = []; let x = 0, y = 0, sx = 0, sy = 0, q = null, c = null;
    (d.match(/[a-zA-Z][^a-zA-Z]*/g) || []).forEach(s => {
      const k = s[0].toUpperCase(), rel = s[0] !== k, v = (s.slice(1).match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) || []).map(Number), n = { M: 2, L: 2, H: 1, V: 1, Q: 4, T: 2, C: 6, S: 4, Z: 0 }[k];
      if (n === undefined) no('an unusual outline');
      if (k === 'Z') { out.push(['Z']); x = sx; y = sy; q = c = null; return; }
      for (let i = 0; i + n <= v.length; i += n) {
        const a = v.slice(i, i + n); if (rel) a.forEach((_, j) => { a[j] += k === 'H' ? x : k === 'V' ? y : j % 2 ? y : x; });
        if (k === 'M' || k === 'L') { out.push([k === 'M' && !i ? 'M' : 'L', a[0], a[1]]); if (k === 'M' && !i) { sx = a[0]; sy = a[1]; } q = c = null; [x, y] = a; }
        else if (k === 'H') { x = a[0]; out.push(['L', x, y]); q = c = null; } else if (k === 'V') { y = a[0]; out.push(['L', x, y]); q = c = null; }
        else if (k === 'Q' || k === 'T') {
          const p = k === 'Q' ? [a[0], a[1]] : q ? [2 * x - q[0], 2 * y - q[1]] : [x, y], e = k === 'Q' ? [a[2], a[3]] : a;
          out.push(['C', x + (p[0] - x) * 2 / 3, y + (p[1] - y) * 2 / 3, e[0] + (p[0] - e[0]) * 2 / 3, e[1] + (p[1] - e[1]) * 2 / 3, e[0], e[1]]); q = p; c = null; [x, y] = e;
        } else { const p = k === 'C' ? [a[0], a[1]] : c ? [2 * x - c[0], 2 * y - c[1]] : [x, y], r = k === 'C' ? a.slice(2) : a; out.push(['C', ...p, ...r]); c = [r[0], r[1]]; q = null; x = r[2]; y = r[3]; }
      }
    });
    return out;
  }
  const paint = document.createElement('canvas').getContext('2d');
  function color(v) { if (!v || v === 'currentColor' || v === 'inherit') return null; paint.fillStyle = '#000000'; paint.fillStyle = v; return /^#[0-9a-f]{6}$/i.test(paint.fillStyle) ? paint.fillStyle : null; }
  function read(svg) {
    const [vx, vy, vw, vh] = svg.getAttribute('viewBox').split(/\s+/).map(Number), parts = [], plain = { d: [] }, num = (e, k) => +e.getAttribute(k) || 0;
    const flat = (d, m, clip) => d.map(([k, ...v]) => { const o = [k]; for (let i = 0; i < v.length; i += 2) { let x = v[i], y = v[i + 1]; if (clip) [x, y] = clip(x, y); o.push(m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]); } return o; });
    const add = (d, fill) => { if (!fill) { plain.d.push(...d); return; } const l = parts[parts.length - 1]; if (l && l.d && l.fill === fill) l.d.push(...d); else parts.push({ d, fill }); };
    const walk = (e, m, fill, clip) => {
      const own = e.getAttribute('fill'), col = own && own !== 'none' ? color(own) : fill, tag = e.tagName.toLowerCase();
      if (e.getAttribute('data-mjx-error')) throw new Error(e.getAttribute('data-mjx-error'));
      if (tag === 'svg') {             // a piece of a long brace or bar, cut to its box; the pieces are straight, so moving points to the edge cuts them
        const b = e.getAttribute('viewBox').split(/\s+/).map(Number), n = mul(m, [1, 0, 0, 1, num(e, 'x') - b[0], num(e, 'y') - b[1]]);
        for (const k of e.children) { const t = transform(k.getAttribute('transform')); walk(k, n, col, (x, y) => [max(b[0], min(b[0] + b[2], t[0] * x + t[4])), max(b[1], min(b[1] + b[3], t[3] * y + t[5]))]); }
        return;
      }
      const n = clip ? m : mul(m, transform(e.getAttribute('transform')));
      if (tag === 'path') { add(flat(segments(e.getAttribute('d') || ''), n, clip), col); return; }
      if (tag === 'rect' || tag === 'line' || tag === 'ellipse') {
        let d; const w = +e.getAttribute('stroke-width') || 0;
        if (tag === 'line') d = [['M', num(e, 'x1'), num(e, 'y1')], ['L', num(e, 'x2'), num(e, 'y2')]];
        else if (tag === 'rect') { const x = num(e, 'x'), y = num(e, 'y'), W = num(e, 'width'), H = num(e, 'height'); d = [['M', x, y], ['L', x + W, y], ['L', x + W, y + H], ['L', x, y + H], ['Z']]; }
        else { const x = num(e, 'cx'), y = num(e, 'cy'), a = num(e, 'rx'), b = num(e, 'ry'), k = 0.5522847; d = [['M', x + a, y], ['C', x + a, y + k * b, x + k * a, y + b, x, y + b], ['C', x - k * a, y + b, x - a, y + k * b, x - a, y], ['C', x - a, y - k * b, x - k * a, y - b, x, y - b], ['C', x + k * a, y - b, x + a, y - k * b, x + a, y], ['Z']]; }
        if (tag !== 'line' && own !== 'none' && !e.hasAttribute('data-frame')) add(flat(d, n), col); else parts.push({ d: flat(d, n), stroke: col || true, w: (w || 60) * sqrt(abs(n[0] * n[3] - n[1] * n[2])) });
        return;
      }
      if (tag === 'text') { const s = sqrt(abs(n[0] * n[3] - n[1] * n[2])) * (parseFloat(e.getAttribute('font-size')) || 884); parts.push({ text: e.textContent, x: n[4], y: n[5], size: s, fill: col }); return; }
      if (tag === 'g' || tag === 'a') for (const k of e.children) walk(k, n, col);
    };
    for (const k of svg.children) walk(k, [0.001, 0, 0, 0.001, -vx / 1000, -vy / 1000], null);
    if (plain.d.length) parts.push(plain);
    if (!parts.length || !(vw > 0)) throw new Error('Type an equation first.');
    return { w: vw / 1000, h: vh / 1000, parts };
  }
  async function make(tex) {
    if (!tex.trim()) throw new Error('Type an equation first.');
    const old = cache.get(tex); if (old) return old;
    await load();
    try {
      const box = window.MathJax.tex2svg(tidy(tex), { display: true }), e = read(box.querySelector('svg'));
      if (cache.size > 400) cache.delete(cache.keys().next().value);
      cache.set(tex, e); return e;
    } catch (e) { cache.set(tex, null); throw e; }
  }
  function place(e, x, y, size, a, ink) {
    const c = cos(a || 0) * size, s = sin(a || 0) * size, X = (u, v) => x + u * c - v * s, Y = (u, v) => y + u * s + v * c;
    return e.parts.map(p => {
      if (p.text) { const z = p.size * size, v = p.y - 0.97 * p.size; return { text: [p.text], x: X(p.x, v), y: Y(p.x, v), a: a || 0, size: z, color: p.fill || ink }; }
      const d = p.d.map(([k, ...v]) => { const o = [k]; for (let i = 0; i < v.length; i += 2) o.push(X(v[i], v[i + 1]), Y(v[i], v[i + 1])); return o; });
      return p.stroke ? { d, w: p.w * size, stroke: p.stroke === true ? ink : p.stroke } : { d, fill: p.fill || ink };
    });
  }

  /* ---------- the list ---------- */
  const R = String.raw, list = [];
  const group = (name, rows) => rows.forEach(([title, tex, note]) => list.push({ group: name, title, tex, note }));
  group('Conservation laws', [
    ['Continuity, integral form', R`\frac{\partial}{\partial t}\iiint_{\mathcal{V}}\rho\,d\mathcal{V}+\iint_{S}\rho\,\bm{V}\cdot d\bm{S}=0`, 'The control volume is fixed and S is its closed surface; dS points outward.'],
    ['Continuity', R`\frac{\partial\rho}{\partial t}+\nabla\cdot(\rho\bm{V})=0`, 'For constant density this is ∇·V = 0.'],
    ['Momentum, integral form', R`\frac{\partial}{\partial t}\iiint_{\mathcal{V}}\rho\bm{V}\,d\mathcal{V}+\iint_{S}(\rho\bm{V}\cdot d\bm{S})\bm{V}=-\iint_{S}p\,d\bm{S}+\iiint_{\mathcal{V}}\rho\bm{f}\,d\mathcal{V}+\bm{F}_{\text{viscous}}`, 'Fixed control volume; f is the body force per unit mass.'],
    ['Navier–Stokes', R`\rho\left(\frac{\partial\bm{V}}{\partial t}+\bm{V}\cdot\nabla\bm{V}\right)=-\nabla p+\mu\nabla^2\bm{V}+\rho\bm{f}`, 'Incompressible flow with constant viscosity.'],
    ['Euler equation', R`\rho\frac{D\bm{V}}{Dt}=-\nabla p+\rho\bm{f}`, 'Inviscid flow.'],
    ['Energy, steady adiabatic', R`h+\frac{V^2}{2}=h_0=\text{const}`, 'Along a streamline of a steady, adiabatic, inviscid flow without body forces; also across a shock.'],
    ['Filtered momentum, LES', R`\begin{aligned}\frac{\partial\overline{u}_i}{\partial t}+\frac{\partial(\overline{u}_i\overline{u}_j)}{\partial x_j}&=-\frac{1}{\rho}\frac{\partial\overline{p}}{\partial x_i}+\nu\frac{\partial^2\overline{u}_i}{\partial x_j\partial x_j}-\frac{\partial\tau_{ij}}{\partial x_j}\\\tau_{ij}&=\overline{u_iu_j}-\overline{u}_i\overline{u}_j\end{aligned}`, 'Incompressible flow, with a filter that commutes with derivatives.']
  ]);
  group('Incompressible flow', [
    ['Bernoulli', R`p_1+\tfrac{1}{2}\rho V_1^2+\rho gz_1=p_2+\tfrac{1}{2}\rho V_2^2+\rho gz_2`, 'Steady, inviscid, incompressible, along a streamline; anywhere if the flow is irrotational.'],
    ['Pressure coefficient', R`C_p=\frac{p-p_\infty}{\frac{1}{2}\rho_\infty V_\infty^2}=1-\left(\frac{V}{V_\infty}\right)^2`, 'The first equality is the definition; the second holds for incompressible flow where Bernoulli applies.'],
    ['Potential flow', R`\bm{V}=\nabla\phi,\qquad\nabla^2\phi=0`, 'Irrotational and incompressible.'],
    ['Circulation', R`\Gamma=-\oint_{C}\bm{V}\cdot d\bm{s}`, 'C is taken counterclockwise, so Γ is positive clockwise, as is usual in aerodynamics.'],
    ['Kutta–Joukowski', R`L'=\rho_\infty V_\infty\Gamma`, 'Lift per unit span, with Γ positive clockwise and the flow from left to right.'],
    ['Lifting cylinder', R`\psi=V_\infty r\sin\theta\left(1-\frac{R^2}{r^2}\right)+\frac{\Gamma}{2\pi}\ln\frac{r}{R}`, 'Γ positive clockwise.'],
    ['Cylinder, Cp', R`C_p=1-4\sin^2\theta`, 'Surface of a cylinder without circulation, potential flow.']
  ]);
  group('Thin airfoil theory', [
    ['Vortex sheet equation', R`\frac{1}{2\pi}\int_0^c\frac{\gamma(\xi)\,d\xi}{x-\xi}=V_\infty\left(\alpha-\frac{dz}{dx}\right)`, 'Principal value; z(x) is the camber line. The Kutta condition is γ(c) = 0.'],
    ['Symmetric airfoil', R`c_l=2\pi\alpha,\qquad c_{m,c/4}=0`, 'α in radians.'],
    ['Cambered airfoil', R`c_l=2\pi(\alpha-\alpha_{L=0}),\qquad\alpha_{L=0}=-\frac{1}{\pi}\int_0^\pi\frac{dz}{dx}(\cos\theta_0-1)\,d\theta_0`, 'x = c(1 − cos θ₀)/2, α in radians.'],
    ['Fourier coefficients', R`A_0=\alpha-\frac{1}{\pi}\int_0^\pi\frac{dz}{dx}\,d\theta_0,\qquad A_n=\frac{2}{\pi}\int_0^\pi\frac{dz}{dx}\cos n\theta_0\,d\theta_0`, 'x = c(1 − cos θ₀)/2.'],
    ['Lift and moment', R`c_l=\pi(2A_0+A_1),\qquad c_{m,c/4}=\frac{\pi}{4}(A_2-A_1)`, 'With the Fourier coefficients of thin airfoil theory; nose-up moment is positive.']
  ]);
  group('Finite wings', [
    ['Force and moment coefficients', R`C_L=\frac{L}{q_\infty S},\qquad C_D=\frac{D}{q_\infty S},\qquad C_M=\frac{M}{q_\infty Sc},\qquad q_\infty=\tfrac{1}{2}\rho_\infty V_\infty^2`, 'S is the planform area and c a reference chord.'],
    ['Downwash', R`w(y_0)=-\frac{1}{4\pi}\int_{-b/2}^{b/2}\frac{(d\Gamma/dy)\,dy}{y_0-y}`, 'At the lifting line; upward is positive, and the integral is a principal value.'],
    ['Lifting-line equation', R`\alpha(y_0)=\frac{\Gamma(y_0)}{\pi V_\infty c(y_0)}+\alpha_{L=0}(y_0)+\frac{1}{4\pi V_\infty}\int_{-b/2}^{b/2}\frac{(d\Gamma/dy)\,dy}{y_0-y}`, 'Section lift slope 2π per radian.'],
    ['Elliptic distribution', R`\Gamma(y)=\Gamma_0\sqrt{1-\left(\frac{2y}{b}\right)^2},\qquad\alpha_i=\frac{C_L}{\pi AR}`, 'αi in radians, constant along the span.'],
    ['Induced drag', R`C_{D,i}=\frac{C_L^2}{\pi e\,AR},\qquad AR=\frac{b^2}{S}`, 'e is the span efficiency factor, 1 for an elliptic distribution.'],
    ['Lift slope of a wing', R`a=\frac{a_0}{1+\dfrac{a_0}{\pi AR}(1+\tau)}`, 'Per radian, for a straight wing of high aspect ratio; τ is small and 0 for an elliptic wing.'],
    ['Drag polar', R`C_D=C_{D,0}+\frac{C_L^2}{\pi e\,AR},\qquad\left(\frac{L}{D}\right)_{\max}=\frac{1}{2}\sqrt{\frac{\pi e\,AR}{C_{D,0}}}`, 'Parabolic model; here e is the Oswald efficiency.']
  ]);
  group('Boundary layers', [
    ['Boundary layer equations', R`\begin{aligned}\frac{\partial u}{\partial x}+\frac{\partial v}{\partial y}&=0\\u\frac{\partial u}{\partial x}+v\frac{\partial u}{\partial y}&=-\frac{1}{\rho}\frac{dp_e}{dx}+\nu\frac{\partial^2u}{\partial y^2}\end{aligned}`, 'Steady, laminar, incompressible, two-dimensional.'],
    ['Blasius results', R`\delta=\frac{4.91\,x}{\sqrt{Re_x}},\qquad c_f=\frac{0.664}{\sqrt{Re_x}},\qquad C_f=\frac{1.328}{\sqrt{Re_c}}`, 'Laminar flat plate; δ at u = 0.99 Ue (often rounded to 5.0). Cf is for one side.'],
    ['Thicknesses', R`\delta^*=\int_0^\infty\left(1-\frac{u}{u_e}\right)\,dy,\qquad\theta=\int_0^\infty\frac{u}{u_e}\left(1-\frac{u}{u_e}\right)\,dy`, 'Displacement and momentum thickness, incompressible.'],
    ['Momentum integral', R`\frac{d\theta}{dx}+(2+H)\frac{\theta}{u_e}\frac{du_e}{dx}=\frac{c_f}{2},\qquad H=\frac{\delta^*}{\theta}`, 'Von Kármán, steady incompressible flow.']
  ]);
  group('Isentropic flow', [
    ['Speed of sound', R`a=\sqrt{\gamma RT},\qquad M=\frac{V}{a},\qquad\sin\mu=\frac{1}{M}`, 'Calorically perfect gas; the Mach angle μ exists for M ≥ 1.'],
    ['Total temperature', R`\frac{T_0}{T}=1+\frac{\gamma-1}{2}M^2`, 'Adiabatic flow, calorically perfect gas.'],
    ['Total pressure', R`\frac{p_0}{p}=\left(1+\frac{\gamma-1}{2}M^2\right)^{\frac{\gamma}{\gamma-1}}`, 'Isentropic, calorically perfect gas.'],
    ['Total density', R`\frac{\rho_0}{\rho}=\left(1+\frac{\gamma-1}{2}M^2\right)^{\frac{1}{\gamma-1}}`, 'Isentropic, calorically perfect gas.'],
    ['Area and velocity', R`\frac{dA}{A}=(M^2-1)\frac{dV}{V}`, 'Quasi-one-dimensional isentropic flow.'],
    ['Area ratio', R`\left(\frac{A}{A^*}\right)^2=\frac{1}{M^2}\left[\frac{2}{\gamma+1}\left(1+\frac{\gamma-1}{2}M^2\right)\right]^{\frac{\gamma+1}{\gamma-1}}`, 'Quasi-one-dimensional isentropic flow.'],
    ['Choked mass flow', R`\dot{m}=\frac{p_0A^*}{\sqrt{T_0}}\sqrt{\frac{\gamma}{R}\left(\frac{2}{\gamma+1}\right)^{\frac{\gamma+1}{\gamma-1}}}`, 'A* is the throat area when M = 1 there.'],
    ['Cp in compressible flow', R`C_p=\frac{2}{\gamma M_\infty^2}\left(\frac{p}{p_\infty}-1\right)`, 'The definition of Cp written with the Mach number.'],
    ['Prandtl–Glauert', R`C_p=\frac{C_{p,0}}{\sqrt{1-M_\infty^2}}`, 'Thin airfoils at small angles in subsonic flow; Cp,0 is the incompressible value.']
  ]);
  group('Shocks and expansions', [
    ['Normal shock, Mach number', R`M_2^2=\frac{1+\dfrac{\gamma-1}{2}M_1^2}{\gamma M_1^2-\dfrac{\gamma-1}{2}}`, 'Calorically perfect gas, M₁ ≥ 1.'],
    ['Normal shock, pressure', R`\frac{p_2}{p_1}=1+\frac{2\gamma}{\gamma+1}\left(M_1^2-1\right)`, 'Calorically perfect gas, M₁ ≥ 1.'],
    ['Normal shock, density', R`\frac{\rho_2}{\rho_1}=\frac{u_1}{u_2}=\frac{(\gamma+1)M_1^2}{2+(\gamma-1)M_1^2}`, 'Then T₂/T₁ = (p₂/p₁)(ρ₁/ρ₂).'],
    ['Normal shock, total pressure', R`\frac{p_{0,2}}{p_{0,1}}=\left[\frac{(\gamma+1)M_1^2}{2+(\gamma-1)M_1^2}\right]^{\frac{\gamma}{\gamma-1}}\left[\frac{\gamma+1}{2\gamma M_1^2-(\gamma-1)}\right]^{\frac{1}{\gamma-1}}`, 'Total temperature does not change across the shock.'],
    ['θ–β–M relation', R`\tan\theta=2\cot\beta\,\frac{M_1^2\sin^2\beta-1}{M_1^2(\gamma+\cos2\beta)+2}`, 'θ is the flow deflection and β the wave angle.'],
    ['Oblique shock, normal Mach', R`M_{n,1}=M_1\sin\beta,\qquad M_2=\frac{M_{n,2}}{\sin(\beta-\theta)}`, 'The normal shock relations apply to the normal Mach numbers.'],
    ['Prandtl–Meyer function', R`\nu(M)=\sqrt{\frac{\gamma+1}{\gamma-1}}\tan^{-1}\sqrt{\frac{\gamma-1}{\gamma+1}(M^2-1)}-\tan^{-1}\sqrt{M^2-1}`, 'In radians.'],
    ['Expansion fan', R`\theta=\nu(M_2)-\nu(M_1)`, 'Isentropic turn through θ, away from the flow.'],
    ['Linearized supersonic flow', R`C_p=\frac{2\theta}{\sqrt{M_\infty^2-1}},\qquad c_l=\frac{4\alpha}{\sqrt{M_\infty^2-1}},\qquad c_d=\frac{4\alpha^2}{\sqrt{M_\infty^2-1}}`, 'Small angles in radians. θ is positive when the surface turns into the flow; cl and cd are for a flat plate.']
  ]);

  const KEYS = [['a/b', '\\frac{|}{}'], ['x²', '^{|}'], ['x₂', '_{|}'], ['√', '\\sqrt{|}'], ['( )', '\\left(|\\right)'], ['∂', '\\partial '], ['∇', '\\nabla '], ['∫', '\\int_{|}^{}'], ['Σ', '\\sum_{|}^{}'], ['bold', '\\bm{|}'], ['x̄', '\\overline{|}'], ['ẋ', '\\dot{|}'], ['text', '\\text{|}'], ['∞', '\\infty '], ['·', '\\cdot '],
    ...[...'αβγδεθμνπρστφψωΓΔΛΩ'].map((c, i) => [c, '\\' + 'alpha beta gamma delta varepsilon theta mu nu pi rho sigma tau phi psi omega Gamma Delta Lambda Omega'.split(' ')[i] + ' ']), ['new line', ' \\\\\n']];
  window.Eq = { load, make, get: tex => cache.get(tex), place, list, KEYS };
})();
