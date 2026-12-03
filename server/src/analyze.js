// Rule-based ATS analyzer. Pure function: text in -> report out (no I/O), so it is
// easy to test. Heuristics mirror what common ATS parsers and recruiters check.

// ---------- word lists ----------
const SECTION_HEADINGS = {
  summary: ['summary', 'professional summary', 'profile', 'professional profile', 'about me', 'about', 'objective', 'career objective', 'career summary', 'executive summary'],
  experience: ['experience', 'work experience', 'professional experience', 'employment history', 'work history', 'employment', 'career history', 'relevant experience', 'internships', 'internship'],
  education: ['education', 'academic background', 'qualifications', 'academic qualifications', 'education and training', 'academics'],
  skills: ['skills', 'technical skills', 'core competencies', 'key skills', 'competencies', 'expertise', 'technologies', 'tech stack', 'skills & tools', 'skills and tools', 'areas of expertise', 'core skills'],
  projects: ['projects', 'personal projects', 'key projects', 'academic projects', 'selected projects', 'side projects'],
  certifications: ['certifications', 'certificates', 'licenses', 'licenses & certifications', 'licenses and certifications', 'courses', 'training'],
  achievements: ['achievements', 'awards', 'honors', 'honours', 'accomplishments', 'awards & honors'],
};
const SECTION_META = [
  { key: 'summary', label: 'Summary / Profile', required: true, points: 15 },
  { key: 'experience', label: 'Work Experience', required: true, points: 30 },
  { key: 'education', label: 'Education', required: true, points: 20 },
  { key: 'skills', label: 'Skills', required: true, points: 25 },
  { key: 'projects', label: 'Projects', required: false, points: 0 },
  { key: 'certifications', label: 'Certifications', required: false, points: 0 },
  { key: 'achievements', label: 'Achievements', required: false, points: 0 },
];

const ACTION_VERBS = new Set(`accelerated accomplished achieved acquired adapted addressed administered advised advocated analyzed applied architected arranged assembled assessed audited authored automated balanced boosted budgeted built calculated captured centralized chaired championed clarified coached collaborated combined communicated compiled completed composed computed conceived conceptualized conducted configured consolidated constructed consulted contributed controlled converted coordinated created cultivated customized cut debugged decreased defined delivered demonstrated deployed designed detected developed devised diagnosed directed discovered doubled drafted drove earned edited educated eliminated enabled engineered enhanced established evaluated executed expanded expedited facilitated finalized forecasted formulated founded generated grew guided halved headed identified implemented improved increased influenced initiated innovated inspected installed instituted integrated introduced invented investigated launched led leveraged lowered maintained managed mapped marketed maximized measured mentored merged migrated minimized modeled modernized monitored motivated negotiated optimized orchestrated organized originated outperformed overhauled oversaw partnered performed persuaded piloted pioneered planned prepared presented prioritized produced programmed projected promoted proposed prototyped provided published raised ran rebuilt recommended reconciled recruited redesigned reduced refactored refined reorganized replaced reported researched resolved restructured revamped reviewed revitalized saved scaled scheduled secured shaped shipped simplified solved spearheaded standardized steered streamlined strengthened structured succeeded supervised supported surpassed synthesized tested trained transformed translated tripled troubleshot unified upgraded utilized validated won wrote`.split(/\s+/));

// weak opener -> stronger replacement (used for rewrite suggestions)
const WEAK_PHRASES = [
  ['responsible for', 'Led'],
  ['duties included', 'Delivered'],
  ['in charge of', 'Directed'],
  ['tasked with', 'Executed'],
  ['worked on', 'Developed'],
  ['helped to', 'Contributed to'],
  ['helped', 'Contributed to'],
  ['assisted with', 'Supported'],
  ['assisted in', 'Supported'],
  ['assisted', 'Supported'],
  ['involved in', 'Contributed to'],
  ['participated in', 'Contributed to'],
  ['was part of', 'Collaborated on'],
  ['handled', 'Managed'],
  ['did', 'Executed'],
];

const BUZZWORDS = ['team player', 'hard worker', 'hard-working', 'hardworking', 'detail-oriented', 'detail oriented', 'go-getter', 'think outside the box', 'synergy', 'results-driven', 'results driven', 'self-starter', 'self starter', 'go-to person', 'people person', 'guru', 'ninja', 'rockstar', 'rock star', 'best of breed', 'dynamic individual', 'highly motivated', 'proven track record', 'excellent communication skills', 'strategic thinker', 'value add'];

// Common skills (tech + business + soft). Used to find keywords in a job description
// and to measure skill coverage when no JD is provided.
const SKILLS = `javascript typescript python java c++ c# go golang rust ruby php swift kotlin scala r matlab sql nosql html css sass tailwind bootstrap react next.js vue angular svelte redux node.js express nestjs django flask fastapi spring spring boot .net laravel rails graphql rest api restful apis microservices postgresql mysql mongodb redis elasticsearch dynamodb sqlite oracle firebase supabase aws azure gcp google cloud docker kubernetes terraform ansible jenkins ci/cd github actions gitlab git linux bash powershell nginx serverless lambda kafka rabbitmq spark hadoop airflow snowflake databricks tableau power bi excel looker pandas numpy scikit-learn tensorflow pytorch keras machine learning deep learning nlp computer vision data analysis data science data engineering data visualization statistics llm generative ai prompt engineering etl jest cypress playwright selenium unit testing tdd agile scrum kanban jira confluence figma sketch adobe photoshop illustrator ui/ux ux design user research wireframing prototyping seo sem google analytics content marketing social media email marketing crm salesforce hubspot sap erp project management product management stakeholder management budgeting forecasting financial analysis financial modeling accounting auditing risk management compliance business analysis requirements gathering process improvement six sigma lean supply chain logistics procurement inventory management customer service sales lead generation negotiation account management b2b saas leadership communication problem solving teamwork collaboration mentoring time management critical thinking presentation public speaking cybersecurity penetration testing network security devops sre monitoring prometheus grafana oauth jwt security web performance accessibility responsive design mobile development android ios react native flutter blockchain solidity`
  .split(/\s{1,}/);
// Multi-word skills must be matched as phrases; rebuild them from the list above.
const MULTI_WORD_SKILLS = ['spring boot', 'rest api', 'restful apis', 'google cloud', 'github actions', 'power bi', 'machine learning', 'deep learning', 'computer vision', 'data analysis', 'data science', 'data engineering', 'data visualization', 'generative ai', 'prompt engineering', 'unit testing', 'adobe photoshop', 'ux design', 'user research', 'google analytics', 'content marketing', 'social media', 'email marketing', 'project management', 'product management', 'stakeholder management', 'financial analysis', 'financial modeling', 'risk management', 'business analysis', 'requirements gathering', 'process improvement', 'six sigma', 'supply chain', 'inventory management', 'customer service', 'lead generation', 'account management', 'problem solving', 'time management', 'critical thinking', 'public speaking', 'penetration testing', 'network security', 'web performance', 'responsive design', 'mobile development', 'react native'];
const MULTI_PARTS = new Set(MULTI_WORD_SKILLS.flatMap((s) => s.split(' ')));
// Words that are both standalone skills and parts of a phrase (e.g. "react" / "react native").
const KEEP_STANDALONE = new Set(['react', 'spring', 'security', 'sales', 'leadership', 'communication', 'monitoring', 'statistics']);
const SINGLE_SKILLS = SKILLS.filter((s) => s && (!MULTI_PARTS.has(s) || KEEP_STANDALONE.has(s)));
const ALL_SKILLS = [...new Set([...MULTI_WORD_SKILLS, ...SINGLE_SKILLS])];

// Alternate spellings, so "NodeJS" in a resume still matches "Node.js" in a JD.
const ALIASES = {
  'javascript': ['js', 'es6'], 'typescript': ['ts'], 'node.js': ['nodejs', 'node js', 'node'],
  'react': ['reactjs', 'react.js'], 'next.js': ['nextjs', 'next js'], 'vue': ['vuejs', 'vue.js'],
  'postgresql': ['postgres', 'psql'], 'mongodb': ['mongo'], 'kubernetes': ['k8s'],
  'golang': ['go'], 'go': ['golang'], 'aws': ['amazon web services'], 'gcp': ['google cloud'], 'google cloud': ['gcp'],
  'ci/cd': ['cicd', 'continuous integration', 'continuous delivery'], 'machine learning': ['ml'],
  'ui/ux': ['ui', 'ux', 'user experience'], 'rest api': ['rest apis', 'restful', 'rest'], 'restful apis': ['rest api', 'rest'],
  'express': ['express.js', 'expressjs'], '.net': ['dotnet', 'asp.net'], 'c#': ['csharp'],
  'nlp': ['natural language processing'], 'llm': ['llms', 'large language models'], 'excel': ['microsoft excel', 'ms excel'],
};

const STOPWORDS = new Set(`a about above after again against all am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers him his how i if in into is it its itself just me more most my no nor not of off on once only or other our ours out over own same she should so some such than that the their them then there these they this those through to too under until up very was we were what when where which while who whom why will with would you your yours
ability able across also among using use used within etc e.g i.e via per including include includes new well strong excellent good great plus must required requirements preferred qualifications qualification responsibilities responsibility role position job candidate candidates company team teams work working experience years year looking seeking join opportunity based one two three four five multiple various related relevant knowledge understanding skills skill degree bachelor bachelors master masters equivalent field minimum least highly environment ensure provide support help make build day days time full part apply applicants benefits salary location remote hybrid office will may like need needs want across within our us we'll you'll who what across closely etc.`.split(/\s+/));

const BULLET_RE = /^[\s]*[•●▪■◦○◆◇►▶➢➤✓✔\-–—*·]+\s*/;
const PRONOUN_RE = /\b(I|me|my|mine|myself)\b/g;
const YEAR_RE = /\b(19|20)\d{2}\b/g;

// ---------- helpers ----------
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// \b fails around symbols like "c++" or ".net", so use explicit alphanumeric lookarounds.
const termRe = (term) => new RegExp(`(?<![a-z0-9])${escapeRe(term)}(?![a-z0-9])`, 'i');
const clamp = (n, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Math.round(n)));
const wordsOf = (s) => (s.match(/[A-Za-z0-9][A-Za-z0-9+#.'/-]*/g) || []);

function normalizeLines(text) {
  const raw = text.replace(/\r/g, '').replace(/ /g, ' ').split('\n').map((l) => l.replace(/\s+$/, ''));
  // PDF extraction often puts a bullet glyph on its own line; merge it with the next line.
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    const t = raw[i].trim();
    if (/^[•●▪■◦○◆►➢➤✓✔·\-–*]$/.test(t) && i + 1 < raw.length) {
      out.push(`${t} ${raw[i + 1].trim()}`);
      i++;
    } else out.push(raw[i]);
  }
  return out;
}

function detectSections(lines) {
  const found = {};
  for (const line of lines) {
    const t = line.trim().replace(/[:|]+$/, '').trim().toLowerCase();
    if (!t || t.split(/\s+/).length > 5) continue;
    for (const [key, names] of Object.entries(SECTION_HEADINGS)) {
      if (!found[key] && names.includes(t)) found[key] = line.trim();
    }
  }
  return found;
}

function detectContact(text, lines) {
  const header = lines.filter((l) => l.trim()).slice(0, 10).join('\n');
  const email = (text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i) || [])[0] || null;
  let phone = null;
  for (const m of text.matchAll(/(\+?\d[\d\s().-]{8,18}\d)/g)) {
    const digits = m[1].replace(/\D/g, '');
    // 10-15 digits and not a date range like "2019 - 2021"
    if (digits.length >= 10 && digits.length <= 15 && !/^(19|20)\d{2}\s*[-–]\s*(19|20)\d{2}$/.test(m[1].trim())) { phone = m[1].trim(); break; }
  }
  const linkedin = (text.match(/linkedin\.com\/in\/[A-Za-z0-9_-]+/i) || [])[0] || null;
  const github = (text.match(/github\.com\/[A-Za-z0-9_-]+/i) || [])[0] || null;
  const website = ((text.match(/(?:https?:\/\/|www\.)[^\s,|]+/gi) || []).find((u) => !/linkedin|github/i.test(u))) || null;
  // spaces only (not \s): must not join the name line with the city line
  const location = (header.match(/\b[A-Z][a-zA-Z]+(?: [A-Z][a-zA-Z]+)*, *[A-Z][a-zA-Z]+(?: [A-Z][a-zA-Z]+)?\b/) || [])[0] || null;
  return { email, phone, linkedin, github, website, location };
}

function firstWord(line) {
  return (line.replace(BULLET_RE, '').trim().match(/^[A-Za-z]+/) || [''])[0].toLowerCase();
}

function isQuantified(line) {
  const noYears = line.replace(YEAR_RE, '');
  return /\d/.test(noYears) || /\b(doubled|tripled|halved)\b/i.test(line);
}

function findSkills(textLower) {
  return ALL_SKILLS.filter((s) => termRe(s).test(textLower) || (ALIASES[s] || []).some((a) => a.length > 2 && termRe(a).test(textLower)));
}

// crude stem so "managed" matches "management" for non-dictionary JD keywords
const stem = (w) => w.replace(/(ments?|tions?|ings?|ed|es|s|ly)$/, '');

function extractJdKeywords(jd) {
  const lower = jd.toLowerCase();
  const dictHits = ALL_SKILLS
    .map((s) => ({ term: s, count: (lower.match(new RegExp(`(?<![a-z0-9])${escapeRe(s)}(?![a-z0-9])`, 'g')) || []).length }))
    .filter((x) => x.count > 0);
  // single-letter skills ("r", "go") cause false positives in prose; require stronger signal
  const dict = dictHits.filter((x) => x.term.length > 2 || x.count >= 2).sort((a, b) => b.count - a.count);

  const tokens = (lower.match(/[a-z][a-z0-9+#./-]*[a-z0-9+#]/g) || []).filter((w) => w.length >= 4 && !STOPWORDS.has(w));
  const freq = {};
  tokens.forEach((t) => { freq[t] = (freq[t] || 0) + 1; });
  const covered = new Set(dict.flatMap((d) => d.term.split(' ')));
  const extra = Object.entries(freq)
    .filter(([w, c]) => c >= 2 && !covered.has(w) && !ACTION_VERBS.has(w))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([term, count]) => ({ term, count }));

  return [...dict.map((d) => ({ ...d, type: 'skill' })), ...extra.map((e) => ({ ...e, type: 'keyword' }))].slice(0, 35);
}

function keywordInResume(term, resumeLower) {
  if (termRe(term).test(resumeLower)) return true;
  if ((ALIASES[term] || []).some((a) => termRe(a).test(resumeLower))) return true;
  const s = stem(term);
  return !term.includes(' ') && s.length >= 4 && new RegExp(`(?<![a-z0-9])${escapeRe(s)}`, 'i').test(resumeLower);
}

function suggestRewrite(line) {
  const clean = line.replace(BULLET_RE, '').trim();
  const lower = clean.toLowerCase();
  for (const [weak, strong] of WEAK_PHRASES) {
    if (lower.startsWith(weak + ' ')) {
      let rest = clean.slice(weak.length).trim();
      // "Responsible for managing X" -> "Led X" reads better than "Led managing X"
      rest = rest.replace(/^(the\s+)?(managing|developing|building|creating|handling|maintaining|leading)\s+/i, '');
      const improved = `${strong} ${rest}`.replace(/\.$/, '');
      return {
        original: clean,
        improved: isQuantified(clean) ? improved : `${improved}, [add result — e.g. "cutting processing time by 30%"]`,
        reason: `"${weak}" describes a duty, not an achievement. Start with a strong action verb${isQuantified(clean) ? '' : ' and add a measurable result'}.`,
      };
    }
  }
  if (!isQuantified(clean) && ACTION_VERBS.has(firstWord(clean))) {
    return {
      original: clean,
      improved: `${clean.replace(/\.$/, '')}, [add impact — e.g. "serving 5,000+ users" or "saving $20K/year"]`,
      reason: 'Good action verb, but no numbers. Quantified bullets are far more convincing to recruiters.',
    };
  }
  return null;
}

// ---------- main ----------
function analyzeResume({ text, fileType = 'txt', pages = null, jobDescription = '', jobTitle = '' }) {
  const lines = normalizeLines(text || '');
  const nonEmpty = lines.map((l) => l.trim()).filter(Boolean);
  const plain = nonEmpty.join('\n');
  const lower = plain.toLowerCase();
  const words = wordsOf(plain);
  const wordCount = words.length;
  const jd = (jobDescription || '').trim();
  const hasJd = jd.length >= 50;
  const issues = [];
  const strengths = [];
  const add = (category, severity, id, title, detail, fix) => issues.push({ id, category, severity, title, detail, fix });

  // ----- readability gate: no text = ATS sees a blank page -----
  const unreadable = plain.length < 300;

  // ----- contact -----
  const contact = detectContact(plain, lines);
  let contactScore = (contact.email ? 40 : 0) + (contact.phone ? 30 : 0) + (contact.linkedin ? 20 : 0) + (contact.location ? 10 : 0);
  if (!contact.linkedin && (contact.github || contact.website)) contactScore += 10;
  contactScore = clamp(contactScore);
  if (!contact.email) add('contact', 'critical', 'no-email', 'No email address found', 'Recruiters and ATS need an email to contact you. Without it, your application may be discarded.', 'Add a professional email (e.g. firstname.lastname@gmail.com) in the header, as plain text — not inside an image or icon.');
  if (!contact.phone) add('contact', 'warning', 'no-phone', 'No phone number found', 'Many recruiters screen by phone first.', 'Add your phone number with country code, e.g. +1 555 123 4567.');
  if (!contact.linkedin) add('contact', 'tip', 'no-linkedin', 'No LinkedIn profile URL', 'Most recruiters check LinkedIn before reaching out.', 'Add your custom LinkedIn URL, e.g. linkedin.com/in/your-name.');
  if (!contact.location) add('contact', 'tip', 'no-location', 'No location detected', 'ATS filters often use location to match candidates to jobs.', 'Add "City, State/Country" in your header. Full street address is not needed.');
  if (contact.email && contact.phone && contact.linkedin) strengths.push('Contact details are complete and easy to parse.');

  // ----- sections -----
  const found = detectSections(lines);
  const sections = SECTION_META.map((s) => ({ key: s.key, label: s.label, required: s.required, found: !!found[s.key], heading: found[s.key] || null }));
  let sectionScore = SECTION_META.reduce((acc, s) => acc + (found[s.key] ? s.points : 0), 0);
  if (found.projects || found.certifications || found.achievements) sectionScore += 10;
  sectionScore = clamp(sectionScore);
  const sectionFix = {
    summary: 'Add a 2–3 line "Summary" at the top: your title, years of experience, top skills and one standout achievement.',
    experience: 'Add a section titled exactly "Experience" or "Work Experience". List roles in reverse-chronological order: Job Title, Company, Dates, then 3–6 bullets.',
    education: 'Add an "Education" section with degree, institution and graduation year.',
    skills: 'Add a "Skills" section listing hard skills as plain comma-separated keywords (e.g. "React, Node.js, PostgreSQL").',
  };
  for (const s of sections.filter((x) => x.required && !x.found)) {
    add('sections', s.key === 'experience' || s.key === 'skills' ? 'critical' : 'warning', `missing-${s.key}`, `Missing "${s.label}" section`,
      'ATS parsers look for standard section headings to sort your information. Creative or missing headings cause data to be dropped.', sectionFix[s.key]);
  }
  if (sections.filter((s) => s.required).every((s) => s.found)) strengths.push('All essential sections use standard, ATS-recognizable headings.');

  // ----- bullets & content -----
  const bulletLines = nonEmpty.filter((l) => BULLET_RE.test(l) && wordsOf(l).length >= 3);
  // When bullets were lost in extraction, fall back to sentence-like lines.
  const statements = bulletLines.length >= 3 ? bulletLines : nonEmpty.filter((l) => wordsOf(l).length >= 6 && !l.includes('@'));
  const stmtCount = statements.length || 1;
  const actionStmts = statements.filter((l) => ACTION_VERBS.has(firstWord(l)));
  const quantStmts = statements.filter(isQuantified);
  const actionRate = actionStmts.length / stmtCount;
  const quantRate = quantStmts.length / stmtCount;

  const weakPhrases = [];
  for (const [weak] of WEAK_PHRASES) {
    if (weak === 'did' || weak === 'assisted' || weak === 'helped') continue; // counted via longer forms / too noisy
    const count = (lower.match(new RegExp(`(?<![a-z])${escapeRe(weak)}(?![a-z])`, 'g')) || []).length;
    if (count) weakPhrases.push({ phrase: weak, count });
  }
  const helpedCount = (lower.match(/(?<![a-z])helped(?![a-z])/g) || []).length;
  if (helpedCount) weakPhrases.push({ phrase: 'helped', count: helpedCount });
  const weakTotal = weakPhrases.reduce((a, w) => a + w.count, 0);
  const buzzwords = BUZZWORDS.filter((b) => termRe(b).test(lower));
  const pronounCount = (plain.match(PRONOUN_RE) || []).filter((p) => p === 'I' || p !== p.toUpperCase() || p.length > 1).length;
  const verbCounts = {};
  actionStmts.forEach((l) => { const v = firstWord(l); verbCounts[v] = (verbCounts[v] || 0) + 1; });
  const repeatedVerbs = Object.entries(verbCounts).filter(([, c]) => c >= 3).map(([verb, count]) => ({ verb, count }));

  const contentScore = clamp(
    40 * Math.min(1, actionRate / 0.7) + 40 * Math.min(1, quantRate / 0.5) + 20
    - Math.min(12, weakTotal * 4) - Math.min(9, buzzwords.length * 3) - Math.min(8, pronounCount * 2) - Math.min(6, repeatedVerbs.length * 3)
  );

  if (!unreadable) {
    if (actionRate < 0.5) add('content', 'warning', 'low-action-verbs', `Only ${Math.round(actionRate * 100)}% of bullets start with an action verb`,
      'Bullets that start with strong verbs (Led, Built, Increased) read as achievements; others read as job duties.', 'Rewrite each bullet as: Action verb + what you did + measurable result. Aim for 70%+.');
    else strengths.push(`${Math.round(actionRate * 100)}% of your bullets start with strong action verbs.`);
    if (quantRate < 0.3) add('content', 'warning', 'low-metrics', `Only ${Math.round(quantRate * 100)}% of bullets contain numbers`,
      'Numbers prove impact and make bullets stand out to recruiters skimming in 6–7 seconds.', 'Add metrics: %, $, time saved, users served, team size, ranking. Even estimates ("~20%") are better than none. Aim for half of your bullets.');
    else strengths.push(`${Math.round(quantRate * 100)}% of bullets are backed by numbers — great for credibility.`);
    if (weakTotal) add('content', 'warning', 'weak-phrases', `Weak phrases used ${weakTotal} time${weakTotal > 1 ? 's' : ''}`,
      `Found: ${weakPhrases.map((w) => `"${w.phrase}"`).join(', ')}. These describe responsibilities instead of results.`, 'Replace with ownership verbs: "Responsible for" → "Led", "Worked on" → "Developed", "Helped" → "Contributed to". See the rewrite suggestions.');
    if (buzzwords.length) add('content', 'tip', 'buzzwords', `${buzzwords.length} overused buzzword${buzzwords.length > 1 ? 's' : ''}`,
      `Found: ${buzzwords.map((b) => `"${b}"`).join(', ')}. Recruiters skip these because anyone can claim them.`, 'Show the trait with evidence instead, e.g. replace "team player" with "Collaborated with 4 engineers to ship X two weeks early".');
    if (pronounCount > 0) add('content', 'tip', 'pronouns', `First-person pronouns used ${pronounCount} time${pronounCount > 1 ? 's' : ''}`,
      'Resumes conventionally omit "I", "me" and "my" — they add words without adding meaning.', 'Drop the pronoun: "I managed a team of 5" → "Managed a team of 5".');
    if (repeatedVerbs.length) add('content', 'tip', 'repeated-verbs', 'Repetitive action verbs',
      `${repeatedVerbs.map((r) => `"${r.verb}" ×${r.count}`).join(', ')}.`, 'Vary your verbs to show range: Built → Engineered, Architected, Launched; Managed → Directed, Oversaw, Coordinated.');
  }

  // ----- formatting / parseability -----
  let formatScore = 100;
  const weirdChars = (plain.match(/[-�]/g) || []).length;
  const columnLines = nonEmpty.filter((l) => /\S(\t| {4,})\S/.test(l)).length;
  const datePatterns = [
    /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(19|20)\d{2}\b/gi,
    /\b(0?[1-9]|1[0-2])\/(19|20)\d{2}\b/g,
    /\b(19|20)\d{2}-(0[1-9]|1[0-2])\b/g,
  ].filter((re) => (plain.match(re) || []).length > 0).length;

  if (unreadable) {
    formatScore = 0;
    add('formatting', 'critical', 'unreadable', 'Resume text could not be extracted',
      `Only ${plain.length} characters were readable. This usually means the file is a scanned image, a photo, or text converted to outlines. An ATS will see an almost blank page.`, 'Export your resume from Word / Google Docs as a text-based PDF or DOCX. Test: you should be able to select and copy the text in your PDF viewer.');
  } else {
    if (weirdChars > 5) { formatScore -= 15; add('formatting', 'warning', 'special-chars', 'Unreadable symbols or icons detected', `${weirdChars} characters could not be decoded — typically icon fonts, emojis or decorative symbols.`, 'Replace icons (phone, email, location glyphs) with plain text labels like "Phone:" and "Email:".'); }
    if (columnLines > 6) { formatScore -= 20; add('formatting', 'warning', 'columns', 'Possible multi-column or table layout', `${columnLines} lines contain large gaps between text blocks, a sign of columns or tables. Many ATS read left-to-right across columns and scramble the content.`, 'Use a single-column layout. Put dates on the same line as the job title instead of in a separate column.'); }
    if (bulletLines.length < 3) { formatScore -= 20; add('formatting', 'warning', 'no-bullets', 'Few or no bullet points detected', 'Dense paragraphs are hard for both ATS and recruiters to scan.', 'Break experience into 3–6 bullet points per role using simple round bullets (•).'); }
    else strengths.push(`Uses bullet points (${bulletLines.length} found) — easy to scan.`);
    if (pages && pages > 2) { formatScore -= 15; add('formatting', 'warning', 'too-many-pages', `Resume is ${pages} pages long`, 'Recruiters spend seconds on a first pass; long resumes bury your best work.', 'Keep it to 1 page (under 10 years of experience) or 2 pages maximum. Cut older or less relevant roles.'); }
    if (fileType === 'txt') { formatScore -= 5; add('formatting', 'tip', 'txt-file', 'Plain-text file uploaded', 'TXT files are perfectly ATS-readable but look unprofessional when a human opens them.', 'Submit a simple, text-based DOCX or PDF to employers.'); }
    if (datePatterns > 1) { formatScore -= 10; add('formatting', 'tip', 'mixed-dates', 'Inconsistent date formats', 'Mixed formats (e.g. "Jan 2021" and "01/2021") can confuse ATS date parsing and look careless.', 'Pick one format and use it everywhere — "Jan 2021 – Mar 2023" is the most widely parsed.'); }
  }
  formatScore = clamp(formatScore);

  // ----- length -----
  let lengthScore;
  if (wordCount < 250) lengthScore = 40;
  else if (wordCount < 400) lengthScore = 75;
  else if (wordCount <= 900) lengthScore = 100;
  else if (wordCount <= 1200) lengthScore = 85;
  else lengthScore = 60;
  const longBullets = statements.filter((l) => wordsOf(l).length > 35).length;
  if (longBullets) lengthScore -= Math.min(20, longBullets * 5);
  lengthScore = clamp(lengthScore);
  if (!unreadable) {
    if (wordCount < 400) add('length', wordCount < 250 ? 'warning' : 'tip', 'too-short', `Resume is short (${wordCount} words)`, 'Short resumes often lack the keywords an ATS needs to rank you.', 'Aim for 400–900 words. Add accomplishments, projects, tools you used, and relevant coursework if early-career.');
    else if (wordCount > 1200) add('length', 'warning', 'too-long', `Resume is long (${wordCount} words)`, 'Important points get lost in long resumes.', 'Trim to under 900–1,000 words: remove roles older than 10–15 years and merge similar bullets.');
    else strengths.push(`Good length (${wordCount} words).`);
    if (longBullets) add('length', 'tip', 'long-bullets', `${longBullets} bullet${longBullets > 1 ? 's are' : ' is'} too long`, 'Bullets over ~35 words become paragraphs that recruiters skip.', 'Keep each bullet to 1–2 lines. Split compound bullets into two achievements.');
  }

  // ----- keywords -----
  const resumeSkills = findSkills(lower);
  let keywords;
  let keywordScore;
  if (hasJd) {
    const jdKeywords = extractJdKeywords(jd);
    const matched = [];
    const missing = [];
    jdKeywords.forEach((k) => (keywordInResume(k.term, lower) ? matched : missing).push(k));
    const matchRate = jdKeywords.length ? Math.round((matched.length / jdKeywords.length) * 100) : 0;
    keywordScore = clamp(matchRate * 1.15);
    keywords = { provided: true, matched, missing, matchRate, resumeSkills };
    if (matchRate < 50) add('keywords', 'critical', 'low-match', `Low job match: ${matchRate}% of keywords found`,
      'ATS rank candidates by how well their resume matches the job description. Below ~60% you are unlikely to pass the filter.', `Add the missing keywords you genuinely have — especially: ${missing.slice(0, 6).map((m) => m.term).join(', ')}. Use the exact wording from the job post.`);
    else if (matchRate < 75) add('keywords', 'warning', 'medium-match', `Moderate job match: ${matchRate}%`, 'You match many requirements, but missing keywords may cost you ranking.', `Work in these where truthful: ${missing.slice(0, 6).map((m) => m.term).join(', ')}. Mention them in both your Skills section and in experience bullets.`);
    else strengths.push(`Strong keyword alignment with the job description (${matchRate}%).`);
  } else {
    keywordScore = clamp(resumeSkills.length * 7);
    keywords = { provided: false, matched: [], missing: [], matchRate: null, resumeSkills };
    add('keywords', 'tip', 'no-jd', 'Add a job description for a tailored match score',
      'Every job uses different keywords. A generic resume typically matches 30–50% of a posting.', 'Paste the job description you are applying for and re-run the check to see exactly which keywords are missing.');
    if (resumeSkills.length < 8) add('keywords', 'warning', 'few-skills', `Only ${resumeSkills.length} recognizable skills found`, 'ATS search for specific hard skills and tools.', 'List the concrete tools, languages, platforms and methods you use (e.g. "Excel, SQL, Tableau, Agile").');
  }

  // ----- overall -----
  const weights = hasJd
    ? { keywords: 30, content: 25, sections: 15, formatting: 15, length: 10, contact: 5 }
    : { keywords: 15, content: 30, sections: 20, formatting: 15, length: 10, contact: 10 };
  const categories = [
    { key: 'keywords', label: hasJd ? 'Job Match' : 'Skills Coverage', score: keywordScore, weight: weights.keywords, description: hasJd ? 'How many job-description keywords appear in your resume.' : 'How many recognizable hard and soft skills you list.' },
    { key: 'content', label: 'Impact & Content', score: contentScore, weight: weights.content, description: 'Action verbs, measurable results, and concise wording.' },
    { key: 'sections', label: 'Structure', score: sectionScore, weight: weights.sections, description: 'Standard section headings an ATS can recognize.' },
    { key: 'formatting', label: 'ATS Parseability', score: formatScore, weight: weights.formatting, description: 'Whether software can reliably read your file.' },
    { key: 'length', label: 'Length & Brevity', score: lengthScore, weight: weights.length, description: 'Overall length and bullet conciseness.' },
    { key: 'contact', label: 'Contact Info', score: contactScore, weight: weights.contact, description: 'Email, phone, LinkedIn and location.' },
  ];
  let score = Math.round(categories.reduce((a, c) => a + (c.score * c.weight) / 100, 0));
  if (unreadable) score = Math.min(score, 15); // unreadable file can't really pass any ATS

  const grade = score >= 85 ? 'Excellent' : score >= 70 ? 'Good' : score >= 50 ? 'Fair' : 'Needs Work';
  const verdict = {
    Excellent: 'Your resume is highly ATS-friendly. Polish the remaining tips and tailor keywords for each application.',
    Good: 'Solid resume that should pass most ATS filters. A few targeted fixes will push it into the top tier.',
    Fair: 'Your resume may get filtered out by some ATS. Fix the critical and warning items below first.',
    'Needs Work': 'Your resume is at high risk of being rejected automatically. Start with the critical issues below.',
  }[grade];

  const sevOrder = { critical: 0, warning: 1, tip: 2 };
  issues.sort((a, b) => sevOrder[a.severity] - sevOrder[b.severity]);

  const rewrites = [];
  for (const l of statements) {
    if (rewrites.length >= 6) break;
    const r = suggestRewrite(l);
    if (r && r.original.length <= 300) rewrites.push(r);
  }

  return {
    summary: {
      score, grade, verdict, wordCount, pages, fileType,
      bulletCount: bulletLines.length,
      jobTitle: jobTitle || (hasJd ? (jd.split('\n').map((l) => l.trim()).find((l) => l && l.length <= 80) || null) : null),
      counts: {
        critical: issues.filter((i) => i.severity === 'critical').length,
        warning: issues.filter((i) => i.severity === 'warning').length,
        tip: issues.filter((i) => i.severity === 'tip').length,
      },
    },
    categories,
    issues,
    strengths,
    contact,
    sections,
    keywords,
    content: {
      statementCount: statements.length,
      actionVerbRate: Math.round(actionRate * 100),
      quantifiedRate: Math.round(quantRate * 100),
      weakPhrases, buzzwords, pronounCount, repeatedVerbs,
    },
    rewrites,
    textPreview: plain.slice(0, 6000),
  };
}

module.exports = { analyzeResume, extractJdKeywords };
