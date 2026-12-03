// Resume file export: PDF (pdfkit) and DOCX (docx). Both produce real, selectable text
// in a single column with standard headings, so the downloaded file stays ATS-friendly.
const PDFDocument = require('pdfkit');
const { Document, Packer, Paragraph, TextRun, TabStopType, BorderStyle, AlignmentType } = require('docx');

const bulletsOf = (s) => String(s || '').split('\n').map((b) => b.replace(/^[•\-*]\s*/, '').trim()).filter(Boolean);
const dates = (x) => [x.start, x.current ? 'Present' : x.end].filter(Boolean).join(' – ');
const join = (parts, sep) => parts.filter(Boolean).join(sep);

// Normalized view of the builder data shared by both exporters (skips empty entries).
function sections(d = {}) {
  const p = { fullName: '', title: '', email: '', phone: '', location: '', linkedin: '', website: '', summary: '', ...(d.personal || {}) };
  return {
    p,
    contact: join([p.location, p.email, p.phone, p.linkedin, p.website], '  |  '),
    experience: (d.experience || []).filter((e) => e.role || e.company)
      .map((e) => ({ title: e.role, sub: join([e.company, e.location], ', '), right: dates(e), bullets: bulletsOf(e.description) })),
    education: (d.education || []).filter((e) => e.degree || e.school)
      .map((e) => ({ title: e.degree, sub: join([e.school, e.location], ', '), right: dates(e), bullets: bulletsOf(e.details) })),
    skills: (d.skills || []).join(', '),
    projects: (d.projects || []).filter((x) => x.name).map((x) => ({ title: x.name, right: x.link, bullets: bulletsOf(x.description) })),
    certifications: (d.certifications || []).filter((c) => c.name).map((c) => join([c.name, join([c.issuer, c.date], ', ')], ' — ')),
  };
}

// Standard PDF fonts only cover Latin-1 (WinAnsi); swap characters they can't draw
// instead of letting them render as garbage.
const latin = (s) => String(s || '')
  .replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
  .replace(/[^\x00-\xFF–—•€]/g, '?');

function toPdf(resume) {
  const s = sections(resume.data);
  const classic = resume.template === 'classic';
  const minimal = resume.template === 'minimal';
  const accent = classic ? '#111111' : resume.accent || '#2563eb';
  const F = classic
    ? { regular: 'Times-Roman', bold: 'Times-Bold', italic: 'Times-Italic' }
    : { regular: 'Helvetica', bold: 'Helvetica-Bold', italic: 'Helvetica-Oblique' };
  const margin = minimal ? 46 : 54;

  const doc = new PDFDocument({ size: 'A4', margin, info: { Title: `${s.p.fullName || resume.title} - Resume`, Author: s.p.fullName || '' } });
  const W = doc.page.width - margin * 2;
  const L = margin;
  const ensure = (h) => { if (doc.y + h > doc.page.height - margin) doc.addPage(); };

  // header
  doc.font(F.bold).fontSize(minimal ? 20 : 23).fillColor(accent).text(latin(s.p.fullName || 'Your Name'), L, doc.y, { width: W, align: classic ? 'center' : 'left' });
  if (s.p.title) doc.font(F.regular).fontSize(11.5).fillColor('#333333').text(latin(s.p.title), { width: W, align: classic ? 'center' : 'left' });
  if (s.contact) doc.moveDown(0.3).font(F.regular).fontSize(9).fillColor('#555555').text(latin(s.contact), { width: W, align: classic ? 'center' : 'left' });

  const heading = (t) => {
    ensure(40);
    doc.moveDown(minimal ? 0.7 : 0.9);
    // no characterSpacing: extractors read spaced letters as "S U M M A R Y" and miss the heading
    doc.font(F.bold).fontSize(10.5).fillColor(accent).text(t.toUpperCase(), L, doc.y, { width: W, align: classic ? 'center' : 'left' });
    if (!minimal) {
      const y = doc.y + 2;
      doc.moveTo(L, y).lineTo(L + W, y).lineWidth(classic ? 0.6 : 1.2).strokeColor(accent).stroke();
      doc.y = y + 5;
    } else doc.moveDown(0.25);
  };
  const paragraph = (t) => doc.font(F.regular).fontSize(9.8).fillColor('#222222').text(latin(t), L, doc.y, { width: W, lineGap: 1.5 });
  // Real "•" characters (not drawn circles) so the bullet survives text extraction.
  const bulletList = (items) => {
    doc.font(F.regular).fontSize(9.6).fillColor('#222222');
    items.forEach((b) => {
      ensure(14);
      const y = doc.y;
      doc.text('•', L + 2, y);
      doc.text(latin(b), L + 13, y, { width: W - 13, lineGap: 1.2 });
      doc.moveDown(0.12);
    });
  };
  const entry = (e) => {
    ensure(48); // keep the title line with at least its first line of detail
    const y = doc.y;
    doc.font(F.regular).fontSize(9);
    const rightW = e.right ? doc.widthOfString(latin(e.right)) + 4 : 0;
    // title first, then the date on the same baseline: extraction order = reading order
    doc.font(F.bold).fontSize(10.5).fillColor('#111111').text(latin(e.title || ''), L, y, { width: W - rightW - 8 });
    const afterTitle = doc.y;
    if (e.right) doc.font(F.regular).fontSize(9).fillColor('#555555').text(latin(e.right), L, y + 1, { width: W, align: 'right' });
    doc.y = Math.max(afterTitle, doc.y);
    if (e.sub) doc.font(classic ? F.italic : F.regular).fontSize(9.6).fillColor('#444444').text(latin(e.sub), L, doc.y, { width: W });
    if (e.bullets.length) { doc.moveDown(0.15); bulletList(e.bullets); }
    doc.moveDown(minimal ? 0.4 : 0.6);
  };

  if (s.p.summary) { heading('Summary'); paragraph(s.p.summary); }
  if (s.experience.length) { heading('Experience'); s.experience.forEach(entry); }
  if (s.education.length) { heading('Education'); s.education.forEach(entry); }
  if (s.skills) { heading('Skills'); paragraph(s.skills); }
  if (s.projects.length) { heading('Projects'); s.projects.forEach(entry); }
  if (s.certifications.length) {
    heading('Certifications');
    bulletList(s.certifications);
  }

  // collect the stream into a Buffer
  return new Promise((resolve, reject) => {
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.end();
  });
}

function toDocx(resume) {
  const s = sections(resume.data);
  const classic = resume.template === 'classic';
  const color = (classic ? '#111111' : resume.accent || '#2563eb').replace('#', '');
  const font = classic ? 'Times New Roman' : 'Calibri';
  const align = classic ? AlignmentType.CENTER : AlignmentType.LEFT;
  const RIGHT_TAB = 9638; // twips: right edge of an A4 page with 0.75" margins
  const out = [];

  out.push(new Paragraph({ alignment: align, children: [new TextRun({ text: s.p.fullName || 'Your Name', bold: true, size: 44, color: classic ? '111111' : color })] }));
  if (s.p.title) out.push(new Paragraph({ alignment: align, children: [new TextRun({ text: s.p.title, size: 24, color: '333333' })] }));
  if (s.contact) out.push(new Paragraph({ alignment: align, spacing: { after: 120 }, children: [new TextRun({ text: s.contact, size: 18, color: '555555' })] }));

  const heading = (t) => out.push(new Paragraph({
    alignment: align,
    spacing: { before: 240, after: 100 },
    border: resume.template === 'minimal' ? undefined : { bottom: { style: BorderStyle.SINGLE, size: classic ? 4 : 10, color, space: 2 } },
    children: [new TextRun({ text: t.toUpperCase(), bold: true, size: 21, color, characterSpacing: 30 })],
  }));
  const entry = (e) => {
    out.push(new Paragraph({
      tabStops: [{ type: TabStopType.RIGHT, position: RIGHT_TAB }],
      spacing: { before: 100 },
      children: [new TextRun({ text: e.title || '', bold: true, size: 21 }), ...(e.right ? [new TextRun({ text: `\t${e.right}`, size: 18, color: '555555' })] : [])],
    }));
    if (e.sub) out.push(new Paragraph({ children: [new TextRun({ text: e.sub, italics: classic, size: 20, color: '444444' })] }));
    e.bullets.forEach((b) => out.push(new Paragraph({ bullet: { level: 0 }, spacing: { after: 30 }, children: [new TextRun({ text: b, size: 20 })] })));
  };
  const para = (t) => out.push(new Paragraph({ children: [new TextRun({ text: t, size: 20 })] }));

  if (s.p.summary) { heading('Summary'); para(s.p.summary); }
  if (s.experience.length) { heading('Experience'); s.experience.forEach(entry); }
  if (s.education.length) { heading('Education'); s.education.forEach(entry); }
  if (s.skills) { heading('Skills'); para(s.skills); }
  if (s.projects.length) { heading('Projects'); s.projects.forEach(entry); }
  if (s.certifications.length) {
    heading('Certifications');
    s.certifications.forEach((c) => out.push(new Paragraph({ bullet: { level: 0 }, children: [new TextRun({ text: c, size: 20 })] })));
  }

  const doc = new Document({
    creator: s.p.fullName || 'ResuScan',
    title: `${s.p.fullName || resume.title} - Resume`,
    styles: { default: { document: { run: { font } } } },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1080, bottom: 1080, left: 1134, right: 1134 } } }, children: out }],
  });
  return Packer.toBuffer(doc);
}

module.exports = { toPdf, toDocx };
