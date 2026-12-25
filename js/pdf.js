/* Writes slides as a vector PDF, with no library. Slides from an opened PDF keep their original page, with the writing laid
   over it: that part uses pdf-lib, loaded when it is needed.
   A page is { ops, w, h, k }: its size in slide units, k = points per unit, and drawing operations, the same ones the
   screen uses (see slideOps in app.js):
     { d: [['M',x,y], ['L',x,y], ['C',x1,y1,x2,y2,x,y], ['Z']], w, stroke, fill, alpha, multiply, dash: [on, off, start], grain }
     { text: [lines], x, y, a, size, color }
     { pic: name, x, y, W, H, a }                      a = angle around x, y
   in slide units, y pointing down. An empty slide is 1600 x 900 units at 0.6, or 960 x 540 pt, the usual 16:9 size. */
(function () {
  'use strict';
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

  function pathOp(o, pat) {              // pat = the name of the pencil's pattern, when the line has grain
    const c = ['q'];
    c.push(o.multiply ? '/Mul gs' : o.alpha ? '/Tint gs' : '');
    if (o.fill) c.push(pat ? `/Pattern cs /${pat} scn` : rgb(o.fill) + ' rg');
    if (o.stroke) c.push(pat ? `/Pattern CS /${pat} SCN` : rgb(o.stroke) + ' RG', n(o.w) + ' w');
    if (o.dash) c.push(`[${n(o.dash[0])} ${n(o.dash[1])}] ${n(o.dash[2])} d`);
    for (const [k, ...v] of o.d) c.push(k === 'Z' ? 'h' : v.map(n).join(' ') + ' ' + { M: 'm', L: 'l', C: 'c' }[k]);
    c.push(o.fill && o.stroke ? 'B' : o.fill ? 'f' : 'S', 'Q');
    return c.filter(Boolean).join('\n');
  }

  async function image(w, width, height, rgbData, alpha) {
    const mask = alpha && w.id(), img = w.id(), dim = `/Type /XObject /Subtype /Image /Width ${width} /Height ${height} /BitsPerComponent 8`;
    if (alpha) await w.stream(mask, dim + ' /ColorSpace /DeviceGray', alpha);
    await w.stream(img, dim + ' /ColorSpace /DeviceRGB' + (alpha ? ` /SMask ${mask} 0 R` : ''), rgbData);
    return img;
  }
  async function picture(w, v) {         // v = { im, type, bytes }; JPEG data goes in as it is
    const { naturalWidth: width, naturalHeight: height } = v.im;
    if (v.type === 'image/jpeg') {
      const id = w.id(), b = new Uint8Array(v.bytes); w.at[id - 1] = w.size;
      w.put(`${id} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /BitsPerComponent 8 /ColorSpace /DeviceRGB /Filter /DCTDecode /Length ${b.length} >>\nstream\n`); w.put(b); w.put('\nendstream\nendobj\n');
      return id;
    }
    const cv = document.createElement('canvas'); cv.width = width; cv.height = height;
    const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(v.im, 0, 0);
    const px = c.getImageData(0, 0, width, height).data, m = width * height, data = new Uint8Array(m * 3), a = new Uint8Array(m); let clear = false;
    for (let i = 0; i < m; i++) { data[i * 3] = px[i * 4]; data[i * 3 + 1] = px[i * 4 + 1]; data[i * 3 + 2] = px[i * 4 + 2]; a[i] = px[i * 4 + 3]; if (a[i] < 255) clear = true; }
    return image(w, width, height, data, clear && a);
  }
  // The pencil's paper grain in one color, as a pattern that repeats over the page. A grain pixel is half a unit, as on the screen.
  async function lead(w, color, alpha, size, k, h) {
    const col = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)), data = new Uint8Array(size * size * 3), s = size / 2;
    for (let i = 0; i < size * size; i++) data.set(col, i * 3);
    const img = await image(w, size, size, data, alpha), id = w.id();
    await w.stream(id, `/Type /Pattern /PatternType 1 /PaintType 1 /TilingType 1 /BBox [0 0 ${s} ${s}] /XStep ${s} /YStep ${s} /Matrix [${k} 0 0 ${-k} 0 ${h * k}] /Resources << /XObject << /G ${img} 0 R >> >>`, enc.encode(`q ${s} 0 0 ${-s} 0 ${s} cm /G Do Q`));
    return id;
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
    const img = await image(w, cv.width, cv.height, rgbData, a);
    const ww = cv.width / q, hh = cv.height / q;
    return { img, code: `q ${n(ww)} 0 0 ${n(-hh)} ${n(-pad)} ${n(hh - pad)} cm /Im${img} Do Q` };
  }

  async function make({ title, pages, font, grain, grainSize, picture: find }) {
    const w = new Writer();
    w.put('%PDF-1.7\n'); w.put(new Uint8Array([37, 226, 227, 207, 211, 10]));
    const root = w.id(), tree = w.id(), info = w.id(), helv = w.id(), kids = [], leads = {}, pics = {};
    for (const { ops, w: W, h: H, k: K } of pages) {
      const page = w.id(), content = w.id(), imgs = new Set(), pats = new Set();
      const c = [`${K} 0 0 ${-K} 0 ${n(H * K)} cm`, '1 J 1 j'];
      for (const o of ops) {
        if (o.d) {
          let pat = '';
          if (o.grain) { const col = o.fill || o.stroke, key = [col, o.grain, K, H].join(); leads[key] = leads[key] || await lead(w, col, grain(o.grain), grainSize, K, H); pats.add(leads[key]); pat = 'P' + leads[key]; }
          c.push(pathOp(o, pat)); continue;
        }
        const cos = Math.cos(o.a || 0), sin = Math.sin(o.a || 0), at = `q ${cos.toFixed(6)} ${sin.toFixed(6)} ${(-sin).toFixed(6)} ${cos.toFixed(6)} ${n(o.x)} ${n(o.y)} cm`;
        if (o.pic) {
          const v = find(o.pic); if (!v) continue;
          const id = pics[o.pic] = pics[o.pic] || await picture(w, v); imgs.add(id);
          c.push(at, `${n(o.W)} 0 0 ${n(-o.H)} 0 ${n(o.H)} cm /Im${id} Do Q`); continue;
        }
        const lines = o.text.map(t => winAnsi(t.replace(/\t/g, '    ')));
        if (lines.includes(null)) { const p = await textPicture(w, o, font); imgs.add(p.img); c.push(at, p.code, 'Q'); continue; }
        c.push(at, 'BT', rgb(o.color) + ' rg', `/F1 ${n(o.size)} Tf`);
        lines.forEach((t, i) => c.push(`1 0 0 -1 0 ${n(o.size * (0.97 + 1.25 * i))} Tm ${t} Tj`));
        c.push('ET', 'Q');
      }
      await w.stream(content, '', enc.encode(c.join('\n')));
      w.obj(page, `<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 ${n(W * K)} ${n(H * K)}] /Contents ${content} 0 R /Resources << /Font << /F1 ${helv} 0 R >> ` +
        '/ExtGState << /Mul << /BM /Multiply >> /Tint << /ca 0.15 >> >> ' +
        `/XObject << ${[...imgs].map(i => `/Im${i} ${i} 0 R`).join(' ')} >> /Pattern << ${[...pats].map(i => `/P${i} ${i} 0 R`).join(' ')} >> >> >>`);
      kids.push(page);
    }
    w.obj(helv, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    w.obj(tree, `<< /Type /Pages /Count ${kids.length} /Kids [${kids.map(k => k + ' 0 R').join(' ')}] >>`);
    w.obj(root, `<< /Type /Catalog /Pages ${tree} 0 R >>`);
    w.obj(info, `<< /Title ${utf16(title)} /Producer (Slide Writer) >>`);
    return w.end(root, info);
  }

  /* The writing over the pages of the PDFs it was written on. pages also carry src and page (from 1) where they come from a
     PDF; files = { src: bytes }. A PDF whose pages are all there, in order, is kept whole, with its outline and links. */
  async function over(job, files) {
    const lib = await import('../vendor/pdf-lib.min.js'), { PDFDocument, PDFName, PDFArray, PDFDict } = lib, name = s => PDFName.of(s), { pages } = job;
    const marks = await PDFDocument.load(await (await make(job)).arrayBuffer()), from = {};
    for (const src of new Set(pages.map(p => p.src).filter(Boolean))) from[src] = await PDFDocument.load(files[src], { updateMetadata: false });
    const ids = Object.keys(from), nums = pages.filter(p => p.src).map(p => p.page), keep = ids.length === 1 && from[ids[0]].getPageCount() === nums.length && nums.every((x, i) => x === i + 1);
    let out, at;
    if (keep) {
      out = from[ids[0]]; at = out.getPages(); at = pages.map(p => (p.src ? at[p.page - 1] : null));
      pages.forEach((p, i) => { if (!p.src) at[i] = out.insertPage(i, [p.w * p.k, p.h * p.k]); });
    } else {
      out = await PDFDocument.create(); at = []; out.setTitle(job.title);
      for (const id of ids) {
        // Links to other pages would bring those pages along, also ones that are left out.
        from[id].getPages().forEach(({ node }) => {
          node.delete(name('B')); const l = node.lookup(name('Annots')); if (!(l instanceof PDFArray)) return;
          for (let i = l.size() - 1; i >= 0; i--) {
            const a = l.lookup(i), act = a instanceof PDFDict && a.lookup(name('A'));
            if (!(a instanceof PDFDict) || a.has(name('Dest')) || a.has(name('Parent')) || a.has(name('Popup')) || (act instanceof PDFDict && act.get(name('S')) !== name('URI'))) l.remove(i); else a.delete(name('P'));
          }
        });
        let left = pages.map((p, i) => i).filter(i => pages[i].src === id);
        while (left.length) {          // a page that is used twice is copied in a second round
          const seen = new Set(), now = left.filter(i => !seen.has(pages[i].page) && seen.add(pages[i].page)); left = left.filter(i => !now.includes(i));
          (await out.copyPages(from[id], now.map(i => pages[i].page - 1))).forEach((q, i) => { at[now[i]] = q; });
        }
      }
      pages.forEach((p, i) => { if (at[i]) out.addPage(at[i]); else at[i] = out.addPage([p.w * p.k, p.h * p.k]); });
    }
    const used = pages.map((p, i) => i).filter(i => pages[i].ops.length), forms = used.length ? await out.embedPdf(marks, used) : [];
    used.forEach((i, j) => {
      const page = at[i], m = page.getMediaBox(), c = page.getCropBox(), x0 = Math.max(m.x, c.x), y0 = Math.max(m.y, c.y), x1 = Math.min(m.x + m.width, c.x + c.width), y1 = Math.min(m.y + m.height, c.y + c.height);
      const turn = ((page.getRotation().angle % 360) + 360) % 360, side = turn % 180 ? y1 - y0 : x1 - x0, s = side / (pages[i].w * pages[i].k);
      // from the page as it is seen, origin at the lower left, to the page's own axes
      const t = { 0: [s, 0, 0, s, x0, y0], 90: [0, s, -s, 0, x1, y0], 180: [-s, 0, 0, -s, x1, y1], 270: [0, -s, s, 0, x0, y1] }[turn] || [s, 0, 0, s, x0, y0];
      page.pushOperators(lib.pushGraphicsState(), lib.concatTransformationMatrix(...t), lib.drawObject(page.node.newXObject('Writing', forms[j].ref)), lib.popGraphicsState());
    });
    return new Blob([await out.save()], { type: 'application/pdf' });
  }
  window.SlidePdf = { make: (job, files) => (job.pages.some(p => p.src) ? over(job, files) : make(job)) };
})();
