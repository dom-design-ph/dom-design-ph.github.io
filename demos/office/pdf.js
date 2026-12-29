'use strict';
/* Small PDF writer, no libraries. makePdf({ title, sub, fields: [[label, value]], table: { head, rows, w, right }, foot }) -> Blob */
const pdfPen = document.createElement('canvas').getContext('2d');
const pdfText = (s) => String(s == null ? '' : s).replace(/[\u2013\u2014]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\u20b1/g, 'PHP ').replace(/\s+/g, ' ').replace(/[^\x20-\x7e\xa0-\xff]/g, '?');
const pdfEsc = (s) => pdfText(s).replace(/[\\()]/g, '\\$&').replace(/[\x80-\xff]/g, (c) => '\\' + c.charCodeAt(0).toString(8));
const pdfWide = (s, size, bold) => { pdfPen.font = `${bold ? 'bold ' : ''}${size}px Arial, Helvetica, sans-serif`; return pdfPen.measureText(pdfText(s)).width; };
function pdfWrap(s, size, width, bold) {
  const out = []; let line = '';
  pdfText(s).split(' ').forEach((word) => {
    while (pdfWide(word, size, bold) > width && word.length > 1) { let n = word.length; while (n > 1 && pdfWide(word.slice(0, n), size, bold) > width) n--; if (line) { out.push(line); line = ''; } out.push(word.slice(0, n)); word = word.slice(n); }
    const t = line ? line + ' ' + word : word;
    if (pdfWide(t, size, bold) > width && line) { out.push(line); line = word; } else line = t;
  });
  out.push(line); return out;
}
function makePdf(doc) {
  const W = 595, H = 842, L = 50, R = W - 50, pages = []; let ops, y;
  const page = () => { ops = []; pages.push(ops); y = H - 56; };
  const put = (s, x, size, bold, right) => ops.push(`BT /F${bold ? 2 : 1} ${size} Tf ${(right ? x - pdfWide(s, size, bold) : x).toFixed(1)} ${y.toFixed(1)} Td (${pdfEsc(s)}) Tj ET`);
  const rule = (g) => ops.push(`${g} G 0.7 w ${L} ${y.toFixed(1)} m ${R} ${y.toFixed(1)} l S 0 G`);
  const room = (h) => { if (y - h < 60) page(); };
  page();
  put(COMPANY, L, 11, true); y -= 30;
  pdfWrap(doc.title, 22, R - L, true).forEach((s) => { put(s, L, 22, true); y -= 26; });
  if (doc.sub) { put(doc.sub, L, 11); y -= 16; }
  rule(0.2); y -= 24;
  (doc.fields || []).forEach(([k, v]) => { const lines = pdfWrap(v, 11, R - L - 160); room(lines.length * 15 + 8); put(k, L, 11, true); lines.forEach((s) => { put(s, L + 160, 11); y -= 15; }); y -= 6; });
  if (doc.table) {
    const t = doc.table, x = t.w.reduce((a, w) => [...a, a[a.length - 1] + w], [L]), last = t.w.length - 1;
    const row = (cells, bold) => {
      const lines = cells.map((c, i) => pdfWrap(c, 10, t.w[i] - 12, bold)), n = Math.max(...lines.map((l) => l.length)); room(n * 13 + 10);
      const top = y; lines.forEach((l, i) => l.forEach((s, k) => { y = top - k * 13; const right = (t.right || []).includes(i); put(s, right ? x[i + 1] - (i === last ? 0 : 12) : x[i], 10, bold, right); }));
      y = top - (n - 1) * 13 - 7; rule(bold ? 0.2 : 0.8); y -= 15;
    };
    y -= 12; row(t.head, true); t.rows.forEach((r) => row(r));
  }
  (doc.foot || []).forEach((s) => { const l = pdfWrap(s, 10, R - L); room(l.length * 14 + 12); y -= 10; l.forEach((q) => { put(q, L, 10); y -= 14; }); });
  const obj = [], n = pages.length;
  obj.push('<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Count ${n} /Kids [${pages.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}] >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  pages.forEach((p, i) => { y = 34; ops = p; put(`Made by the office automation demo. Sample data only.`, L, 8); put(`Page ${i + 1} of ${n}`, R, 8, false, true); const s = p.join('\n');
    obj.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`, `<< /Length ${s.length} >>\nstream\n${s}\nendstream`); });
  let f = '%PDF-1.4\n'; const at = [];
  obj.forEach((o, i) => { at.push(f.length); f += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = f.length;
  f += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n${at.map((a) => String(a).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${obj.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
  return new Blob([f], { type: 'application/pdf' });
}
