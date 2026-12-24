/* Writes slides as a vector PDF, with no library.
   A page is a list of drawing operations, the same ones the screen uses (see slideOps in app.js):
     { d: [['M',x,y], ['L',x,y], ['C',x1,y1,x2,y2,x,y], ['Z']], w, stroke, fill, alpha, multiply }
     { text: [lines], x, y, size, color }
   in slide units: 1600 x 900, y pointing down. */
(function () {
  'use strict';
  const W = 1600, H = 900, K = 0.6;            // 0.6 pt per unit: a 960 x 540 pt page, the usual 16:9 slide size
  const enc = new TextEncoder();
  const n = v => String(+v.toFixed(2));
  const rgb = hex => [1, 3, 5].map(i => n(parseInt(hex.slice(i, i + 2), 16) / 255)).join(' ');

  // Windows-1252 characters outside Latin-1. Text made only of 1252 characters stays real, searchable text.
  const CP = {};
  [...'€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ'].forEach((c, i) => { CP[c] = 0x80 + i; });
  function winAnsi(s) {                        // a PDF hex string, or null when a character is missing from the font
    let out = '';
    for (const c of s) {
      const u = c.codePointAt(0), b = CP[c] || ((u >= 32 && u < 127) || (u >= 160 && u < 256) ? u : 0);
      if (!b) return null;
      out += b.toString(16).padStart(2, '0');
    }
    return '<' + out + '>';
  }
  const utf16 = s => '<FEFF' + Array.from({ length: s.length }, (_, i) => s.charCodeAt(i).toString(16).padStart(4, '0')).join('') + '>';

  async function deflate(bytes) {
    if (typeof CompressionStream === 'undefined') return null;
    const st = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
    return new Uint8Array(await new Response(st).arrayBuffer());
  }

  class Writer {
    constructor() { this.parts = []; this.size = 0; this.at = []; }
    put(x) { const b = typeof x === 'string' ? enc.encode(x) : x; this.parts.push(b); this.size += b.length; }
    id() { this.at.push(0); return this.at.length; }
    obj(id, body) { this.at[id - 1] = this.size; this.put(`${id} 0 obj\n${body}\nendobj\n`); }
    async stream(id, dict, bytes) {
      const z = await deflate(bytes), data = z || bytes;
      this.at[id - 1] = this.size;
      this.put(`${id} 0 obj\n<< ${dict}${z ? ' /Filter /FlateDecode' : ''} /Length ${data.length} >>\nstream\n`);
      this.put(data); this.put('\nendstream\nendobj\n');
    }
    end(root, info) {
      const start = this.size;
      this.put(`xref\n0 ${this.at.length + 1}\n0000000000 65535 f \n` + this.at.map(a => String(a).padStart(10, '0') + ' 00000 n \n').join(''));
      this.put(`trailer\n<< /Size ${this.at.length + 1} /Root ${root} 0 R /Info ${info} 0 R >>\nstartxref\n${start}\n%%EOF\n`);
      return new Blob(this.parts, { type: 'application/pdf' });
    }
  }

  function pathOp(o) {
    const c = ['q'];
    c.push(o.multiply ? '/Mul gs' : o.alpha ? '/Tint gs' : '');
    if (o.fill) c.push(rgb(o.fill) + ' rg');
    if (o.stroke) c.push(rgb(o.stroke) + ' RG', n(o.w) + ' w');
    for (const [k, ...v] of o.d) c.push(k === 'Z' ? 'h' : v.map(n).join(' ') + ' ' + { M: 'm', L: 'l', C: 'c' }[k]);
    c.push(o.fill && o.stroke ? 'B' : o.fill ? 'f' : 'S', 'Q');
    return c.filter(Boolean).join('\n');
  }

  // Greek, Turkish, math symbols and other text outside Windows-1252 becomes a sharp transparent picture.
  async function textPicture(w, o, font) {
    const q = 3, pad = o.size * 0.3, cv = document.createElement('canvas'), m = cv.getContext('2d');
    m.font = font(o.size);
    const width = Math.max(...o.text.map(t => m.measureText(t).width)) + 2 * pad, height = o.text.length * o.size * 1.25 + 2 * pad;
    cv.width = Math.ceil(width * q); cv.height = Math.ceil(height * q);
    const c = cv.getContext('2d', { willReadFrequently: true });
    c.scale(q, q); c.font = font(o.size); c.fillStyle = o.color;
    o.text.forEach((t, i) => c.fillText(t, pad, pad + o.size * (0.97 + 1.25 * i)));
    const px = c.getImageData(0, 0, cv.width, cv.height).data, a = new Uint8Array(cv.width * cv.height);
    for (let i = 0; i < a.length; i++) a[i] = px[i * 4 + 3];
    const col = [1, 3, 5].map(i => parseInt(o.color.slice(i, i + 2), 16)), rgbData = new Uint8Array(a.length * 3);
    for (let i = 0; i < a.length; i++) rgbData.set(col, i * 3);
    const mask = w.id(), img = w.id(), dim = `/Type /XObject /Subtype /Image /Width ${cv.width} /Height ${cv.height} /BitsPerComponent 8`;
    await w.stream(mask, dim + ' /ColorSpace /DeviceGray', a);
    await w.stream(img, dim + ` /ColorSpace /DeviceRGB /SMask ${mask} 0 R`, rgbData);
    const ww = cv.width / q, hh = cv.height / q;
    return { img, code: `q ${n(ww)} 0 0 ${n(-hh)} ${n(o.x - pad)} ${n(o.y - pad + hh)} cm /Im${img} Do Q` };
  }

  async function make({ title, pages, font }) {
    const w = new Writer();
    w.put('%PDF-1.7\n'); w.put(new Uint8Array([37, 226, 227, 207, 211, 10]));
    const root = w.id(), tree = w.id(), info = w.id(), helv = w.id(), kids = [];
    for (const ops of pages) {
      const page = w.id(), content = w.id(), imgs = [];
      const c = [`${K} 0 0 ${-K} 0 ${H * K} cm`, '1 J 1 j'];
      for (const o of ops) {
        if (!o.text) { c.push(pathOp(o)); continue; }
        const lines = o.text.map(t => winAnsi(t.replace(/\t/g, '    ')));
        if (lines.includes(null)) { const p = await textPicture(w, o, font); imgs.push(p.img); c.push(p.code); continue; }
        c.push('BT', rgb(o.color) + ' rg', `/F1 ${n(o.size)} Tf`);
        lines.forEach((t, i) => c.push(`1 0 0 -1 ${n(o.x)} ${n(o.y + o.size * (0.97 + 1.25 * i))} Tm ${t} Tj`));
        c.push('ET');
      }
      await w.stream(content, '', enc.encode(c.join('\n')));
      w.obj(page, `<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 ${W * K} ${H * K}] /Contents ${content} 0 R /Resources << /Font << /F1 ${helv} 0 R >> ` +
        '/ExtGState << /Mul << /BM /Multiply >> /Tint << /ca 0.15 >> >> ' +
        `/XObject << ${imgs.map(i => `/Im${i} ${i} 0 R`).join(' ')} >> >> >>`);
      kids.push(page);
    }
    w.obj(helv, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    w.obj(tree, `<< /Type /Pages /Count ${kids.length} /Kids [${kids.map(k => k + ' 0 R').join(' ')}] >>`);
    w.obj(root, `<< /Type /Catalog /Pages ${tree} 0 R >>`);
    w.obj(info, `<< /Title ${utf16(title)} /Producer (Slide Writer) >>`);
    return w.end(root, info);
  }
  window.SlidePdf = { make };
})();
