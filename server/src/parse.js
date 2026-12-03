// Turns an uploaded file buffer into plain text. ATS systems read text, so this is
// exactly what a real ATS "sees" — if extraction is empty, the resume is unreadable.
const mammoth = require('mammoth');

// unpdf is ESM-only, so load it lazily from this CommonJS module.
async function extractPdf(buffer) {
  const { getDocumentProxy } = await import('unpdf');
  const pdf = await getDocumentProxy(new Uint8Array(buffer));
  const pages = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const content = await (await pdf.getPage(i)).getTextContent();
    // Rebuild lines ourselves: line structure matters for section/bullet detection.
    let page = '';
    let lastEnd = null; // x where the previous text run ended on this line
    for (const item of content.items) {
      if (!('str' in item)) continue;
      // Separate runs that sit apart on the same line (e.g. "Job Title    Jan 2020"),
      // otherwise they'd be glued together as "Job TitleJan 2020".
      const x = item.transform[4];
      if (lastEnd !== null && x - lastEnd > 1.5 && !page.endsWith(' ') && !page.endsWith('\n') && !item.str.startsWith(' ')) page += ' ';
      page += item.str;
      lastEnd = x + item.width;
      if (item.hasEOL) { page += '\n'; lastEnd = null; }
    }
    pages.push(page);
  }
  return { text: pages.join('\n'), pages: pdf.numPages };
}

async function extractText(file) {
  try {
    return await extractByType(file);
  } catch (err) {
    if (err.status) throw err;
    console.error('[parse]', err.message);
    const e = new Error('Could not read this file. Is it corrupted or password-protected?');
    e.status = 400;
    throw e;
  }
}

async function extractByType(file) {
  const name = (file.originalname || '').toLowerCase();
  const ext = name.split('.').pop();

  if (ext === 'pdf' || file.mimetype === 'application/pdf') {
    const { text, pages } = await extractPdf(file.buffer);
    return { text, fileType: 'pdf', pages };
  }
  if (ext === 'docx') {
    const { value } = await mammoth.extractRawText({ buffer: file.buffer });
    return { text: value || '', fileType: 'docx', pages: null };
  }
  if (ext === 'txt') {
    return { text: file.buffer.toString('utf8'), fileType: 'txt', pages: null };
  }
  const err = new Error('Unsupported file type. Please upload a PDF, DOCX or TXT file.');
  err.status = 400;
  throw err;
}

module.exports = { extractText };
