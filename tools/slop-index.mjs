#!/usr/bin/env node
/* Slop index for the Amnesty / Monster of the Week Keeper writing.
 *
 *   node tools/slop-index.mjs                       # score the default corpus
 *   node tools/slop-index.mjs docs/adventures       # score a directory
 *   node tools/slop-index.mjs --json                # machine-readable
 *   node tools/slop-index.mjs --check --max-score 12   # CI gate, exit 1 above the cap
 *   node tools/slop-index.mjs --boilerplate         # corpus-wide repeated sentences
 *
 * The score is the research suite's model: weighted hits per 1,000 words.
 * Bands (heuristic, not validated): ok <= 5, watch <= 15, revise > 15.
 *
 * Deliberate differences from research-originality/tools/originality/slop_lint.py:
 *  - table rows are SCORED here, not stripped: most of this corpus's prose lives in
 *    Markdown tables (situation boards, clue architecture, NPC dossiers).
 *  - findings carry real source line numbers, because masking preserves offsets.
 *  - JSON dossiers are scored one NPC at a time, so a per-character ranking exists.
 *  - corpus_boilerplate flags sentences repeated verbatim across three or more
 *    documents. In this corpus that template sameness is the main slop risk, not vocabulary.
 *
 * This is a quality check for our own output, not an AI detector. Do not use it to
 * accuse anyone of anything; detectors of this kind misfire badly.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname, basename } from 'node:path';

const PATTERNS = JSON.parse(readFileSync(new URL('./slop-patterns.json', import.meta.url), 'utf8'));
const ALLOW = (() => {
  try { return JSON.parse(readFileSync(new URL('./slop-allow.json', import.meta.url), 'utf8')).allow || []; }
  catch { return []; }
})();
const EM_DASH_OK_PER_1000 = 3.0;
const MATTR_WINDOW = 200;

function parseArgs(argv) {
  const a = { targets: [], json: false, check: false, maxScore: null, top: 5, minWords: 120,
              boilerplate: false, patterns: null };
  for (let i = 0; i < argv.length; i++) {
    const v = argv[i];
    if (v === '--json') a.json = true;
    else if (v === '--check') a.check = true;
    else if (v === '--boilerplate') a.boilerplate = true;
    else if (v === '--top') a.top = Number(argv[++i]);
    else if (v === '--min-words') a.minWords = Number(argv[++i]);
    else if (v === '--max-score') a.maxScore = Number(argv[++i]);
    else if (v === '--patterns') a.patterns = argv[++i];
    else if (v.startsWith('-')) throw new Error('unknown flag ' + v);
    else a.targets.push(v);
  }
  if (!a.targets.length) a.targets = ['docs/adventures', 'src/data/amnestyNpcs.json'];
  return a;
}

/* ---------- masking: same length as the source, so line numbers stay honest ---------- */
function maskMarkdown(src) {
  const chars = src.split('');
  const blank = (from, to) => { for (let i = from; i < to; i++) if (chars[i] !== '\n') chars[i] = ' '; };
  const spans = (re) => { let m; const rx = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
    while ((m = rx.exec(src)) !== null) { if (m[0].length) spansList.push([m.index, m.index + m[0].length, m[1], m[2]]); } };
  const spansList = [];
  spans(/```[\s\S]*?```/);                                  // fenced code
  spans(/^---\n[\s\S]*?\n---\n/m);                           // front matter
  spans(/^\s*\|[\s:|-]+\|\s*$/gm);                            // table delimiter rows
  spans(/^\s*#{1,6} .*$/gm);                                  // headings are labels
  spans(/`[^`\n]*`/);                                         // inline code
  for (const [from, to] of spansList) blank(from, to);
  // links: keep the text, drop the destination; emphasis markers become spaces
  let m; const link = /\[([^\]]*)\]\(([^)]*)\)/g;
  while ((m = link.exec(src)) !== null) {
    blank(m.index, m.index + 1);
    blank(m.index + 1 + m[1].length, m.index + m[0].length);
  }
  const out = chars.join('').replace(/[*_]{1,3}/g, ' ');
  const structural = new Set();
  const mark = (re) => { let m; const rx = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
    while ((m = rx.exec(src)) !== null) { for (let i = m.index; i < m.index + m[0].length; i++) structural.add(i); } };
  mark(/\[[^\]\n]{0,90}\]\([^)\n]{0,200}\)/);           // markdown links (text and destination)
  mark(/\*\*[^*\n]{1,70}\*\*/);                            // bold labels
  mark(/(?:^|\n)[ \t]*(?:[-*+]\s*)?(?:\d+\.\s*)?(?:\*\*)?[A-Z0-9][^—–\n|]{0,40}[ \t]*[—–][ \t]/);   // "Label — content" separators, including bold or bulleted labels
  const headings = [];
  for (const hm of src.matchAll(/^(?:#{1,6})\s+(.+)$/gm)) {
    headings.push({ text: hm[1], line: src.slice(0, hm.index).split('\n').length });
  }
  return { masked: out, structural, headings };
}

function maskJsonStrings(text) {
  const structural = new Set();
  let m; const re = /(?:^|\n)[ \t]*[A-Z][^—–\n|]{0,40}[ \t]*[—–][ \t]/g;
  while ((m = re.exec(text)) !== null) structural.add(m.index + m[0].lastIndexOf('—') >= 0 ? m.index : m.index);
  for (const mm of text.matchAll(/[A-Z][^—–\n|]{0,40}[ \t]*[—–][ \t]/g)) {
    const dash = mm.index + mm[0].search(/[—–]/);
    structural.add(dash);
  }
  return { masked: text, structural };
}

function lineOf(text, index) {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i++) if (text[i] === '\n') line++;
  return line;
}

function tokens(text) { return text.match(/[A-Za-z']+/g) || []; }

function sentences(text) {
  // a line break ends a sentence: JSON dossiers and Markdown bullets put unrelated
  // fields on separate lines, and joining them invents "repetition" that nobody wrote.
  return text.split(/(?<=[.!?])[ \t]+|\n+/).map(s => s.trim()).filter(s => s.length > 2);
}

function mattr(toks) {
  if (toks.length < MATTR_WINDOW) return null;
  let total = 0, n = 0;
  for (let i = 0; i <= toks.length - MATTR_WINDOW; i += 20) {
    total += new Set(toks.slice(i, i + MATTR_WINDOW)).size / MATTR_WINDOW;
    n++;
  }
  return n ? Number((total / n).toFixed(3)) : null;
}

function scoreText(raw, patterns, wordFilter) {
  const body = raw.masked;
  const toks = tokens(body);
  const per = 1000 / Math.max(toks.length, 1);
  const counts = {};
  const findings = [];
  const bump = (k, v = 1) => { counts[k] = (counts[k] || 0) + v; };
  const lineMap = raw.lineMap || null;
  const where = (index) => {
    if (index === null) return { line: null, path: null };
    const line = lineOf(body, index);
    return { line, path: lineMap ? (lineMap[line - 1] || null) : null };
  };
  const push = (cat, label, index, snippet) => {
    const loc = where(index);
    findings.push({ cat, label, line: loc.line, path: loc.path, snippet: snippet.trim() });
  };

  const wordRe = patterns.wordRe;
  if (wordRe) for (const m of body.matchAll(wordRe)) { bump('words'); push('words', m[1].toLowerCase(), m.index, body.slice(Math.max(0, m.index - 25), m.index + m[0].length + 25)); }
  for (const [label, rx] of patterns.phrases) for (const m of body.matchAll(rx)) { bump('phrases'); push('phrases', label, m.index, body.slice(Math.max(0, m.index - 25), m.index + m[0].length + 25)); }
  for (const [cat, s] of patterns.structures) for (const m of body.matchAll(s.rx)) { bump(cat); push(cat, s.label, m.index, body.slice(Math.max(0, m.index - 30), m.index + m[0].length + 30)); }

  if (raw.headings && patterns.wordRe) {
    for (const h of raw.headings) {
      for (const hm of h.text.matchAll(patterns.wordRe)) {
        bump('heading_slop');
        findings.push({ cat: 'heading_slop', label: hm[1].toLowerCase() + ' in a heading', line: h.line, path: null,
                        snippet: h.text.trim() });
      }
    }
  }
  const structural = raw.structural || new Set();
  let em = 0;
  for (let i = 0; i < body.length; i++) if (body[i] === '—' && !structural.has(i)) em++;
  em += (body.match(/ -- /g) || []).length;
  const emRate = em * per;
  if (emRate > EM_DASH_OK_PER_1000) counts.em_dash_excess = Number(((emRate - EM_DASH_OK_PER_1000) / per).toFixed(1));

  const sents = sentences(body);
  if (!raw.lineMap) {   // JSON dossiers interleave fields, so consecutive openers mean nothing there
    const firsts = sents.map(s => (s.match(/^["'“]?(\w+)/) || [])[1]?.toLowerCase() || '');
    let run = 1, rep = 0;
    for (let i = 1; i < firsts.length; i++) {
      run = firsts[i] && firsts[i] === firsts[i - 1] ? run + 1 : 1;
      if (run === 3) rep++;
    }
    if (rep) counts.repeated_openers = rep;
  }

  const low = toks.map(t => t.toLowerCase());
  const tri = new Map();
  for (let i = 0; i < low.length - 2; i++) {
    const k = low[i] + ' ' + low[i + 1] + ' ' + low[i + 2];
    tri.set(k, (tri.get(k) || 0) + 1);
  }
  const reps = [...tri.entries()].filter(([, c]) => c >= 6).sort((a, b) => b[1] - a[1]);
  if (reps.length) counts.repeated_trigrams = reps.length;
  for (const [phrase, c] of reps.slice(0, 4)) findings.push({ cat: 'repeated_trigrams', label: `"${phrase}" x${c}`, line: null, snippet: 'phrase repeats; vary the wording or cut' });

  const lens = sents.map(s => tokens(s).length).filter(Boolean);
  const mean = lens.reduce((a, b) => a + b, 0) / (lens.length || 1);
  const cv = mean ? Math.sqrt(lens.reduce((a, b) => a + (b - mean) ** 2, 0) / lens.length) / mean : 0;

  findings.sort((a, b) => (patterns.weights[b.cat] ?? 1) - (patterns.weights[a.cat] ?? 1));
  return {
    words: toks.length,
    counts,
    findings,
    emDashPer1000: Number(emRate.toFixed(1)),
    sentenceLenCv: Number(cv.toFixed(2)),
    lexicalDiversityMatt: mattr(low),
    sentences: sents,
    raw
  };
}

function verdict(score) { return score > 15 ? 'revise' : score > 5 ? 'watch' : 'ok'; }

/* ---------- targets ---------- */
function walk(p) {
  const out = [];
  const st = statSync(p);
  if (st.isDirectory()) {
    for (const f of readdirSync(p).sort()) {
      if (f.startsWith('.') || f === 'node_modules' || f === 'dist') continue;
      out.push(...walk(join(p, f)));
    }
  } else out.push(p);
  return out;
}

function collect(targets) {
  const docs = [];
  const seen = new Map();
  for (const t of targets) {
    for (const f of walk(t)) {
      const ext = extname(f).toLowerCase();
      if (ext === '.md' || ext === '.txt') {
        const src = readFileSync(f, 'utf8');
        const mirrored = seen.get(src);
        if (mirrored) { docs.push({ file: f, mirrorOf: mirrored }); continue; }
        seen.set(src, f);
        const m2 = maskMarkdown(src);
        docs.push({ file: f, src, masked: m2.masked, structural: m2.structural, headings: m2.headings });
      } else if (ext === '.json') {
        const data = JSON.parse(readFileSync(f, 'utf8'));
        if (Array.isArray(data?.npcs)) {
          data.npcs.forEach((npc, i) => {
            const leaves = [];
            (function walkObj(o, path) {
              if (typeof o === 'string') { if (o.trim().length > 20) leaves.push({ path, text: o }); }
              else if (Array.isArray(o)) o.forEach((v, j) => walkObj(v, path + '[' + j + ']'));
              else if (o && typeof o === 'object') for (const k of Object.keys(o)) walkObj(o[k], path + '.' + k);
            })(npc, 'npcs[' + i + ']');
            const text = leaves.map(l => l.text).join('\n');
            const mm2 = maskJsonStrings(text);
            docs.push({ file: f + ' :: ' + (npc.name || 'npc' + i), src: text,
                        masked: mm2.masked, structural: mm2.structural, lineMap: leaves.map(l => l.path) });
          });
        } else {
          const text = JSON.stringify(data, null, 2);
          const mj = maskJsonStrings(text);
          docs.push({ file: f, src: text, masked: mj.masked, structural: mj.structural });
        }
      }
    }
  }
  return docs;
}

/* ---------- main ---------- */
const args = parseArgs(process.argv.slice(2));
if (args.patterns) Object.assign(PATTERNS, JSON.parse(readFileSync(args.patterns, 'utf8')));
const patterns = {
  words: [...new Set(PATTERNS.words.map(w => w.toLowerCase()))],
  wordRe: null,
  phrases: Object.entries(PATTERNS.phrases).map(([k, v]) => [k, new RegExp(v, 'gi')]),
  structures: Object.entries(PATTERNS.structures).map(([k, v]) => [k, { rx: new RegExp(v.regex, 'gim'), label: v.label, hint: v.hint }]),
  weights: PATTERNS.weights
};
if (patterns.words.length) {
  patterns.wordRe = new RegExp('\\b(' + patterns.words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\b', 'gi');
}

const docs = collect(args.targets);
const prose = docs.filter(d => d.masked !== undefined);
const scored = prose.filter(d => tokens(d.masked).length >= args.minWords).map(d => scoreText(d, patterns));

/* corpus-wide boilerplate: sentences repeated verbatim across 3+ documents */
const sentenceFiles = new Map();
for (let i = 0; i < scored.length; i++) {
  const norm = s => s.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
  for (const s of new Set(scored[i].sentences.map(norm))) {
    if (s.length < 40) continue;
    if (!sentenceFiles.has(s)) sentenceFiles.set(s, new Set());
    sentenceFiles.get(s).add(scored[i].raw.file);
  }
}
const boilerplate = [...sentenceFiles.entries()].filter(([, f]) => f.size >= 3).sort((a, b) => b[1].size - a[1].size);
const bpByFile = new Map();
for (const [s, files] of boilerplate) for (const f of files) bpByFile.set(f, (bpByFile.get(f) || 0) + 1);

for (const r of scored) {
  // deliberate exceptions are subtracted, counted and shown (never silently ignored)
  r.waived = [];
  for (const w of ALLOW) {
    if (w.file && w.file !== r.raw.file) continue;
    if (!(r.counts[w.cat] > 0)) continue;
    const matching = r.findings.filter(f => f.cat === w.cat && (!w.label || f.label === w.label)).length;
    const n = w.label ? matching : 1;
    if (!n) continue;
    r.counts[w.cat] = Math.max(0, r.counts[w.cat] - n);
    r.waived.push({ cat: w.cat, label: w.label || null, reason: w.reason, hits: n });
  }
  const bp = bpByFile.get(r.raw.file) || 0;
  if (bp) r.counts.corpus_boilerplate = bp;
  const per = 1000 / Math.max(r.words, 1);
  r.score = Number(Object.entries(r.counts)
    .filter(([k]) => k !== 'corpus_boilerplate' || true)
    .reduce((sum, [k, c]) => sum + (patterns.weights[k] ?? 1) * c * per, 0).toFixed(2));
  r.verdict = verdict(r.score);
  r.file = r.raw.file;
  delete r.raw;
}
scored.sort((a, b) => b.score - a.score);
const worst = scored.length ? scored[0].score : 0;
const mean = scored.length ? scored.reduce((a, r) => a + r.score, 0) / scored.length : 0;

if (args.json) {
  console.log(JSON.stringify({
    corpus: { files: scored.length, words: scored.reduce((a, r) => a + r.words, 0), meanScore: Number(mean.toFixed(2)), worstScore: worst },
    documents: scored.map(r => ({ file: r.file, score: r.score, verdict: r.verdict, words: r.words, counts: r.counts,
      emDashPer1000: r.emDashPer1000, lexicalDiversityMatt: r.lexicalDiversityMatt,
      waived: r.waived, findings: r.findings.slice(0, 40) })),
    boilerplate: boilerplate.slice(0, 25).map(([s, f]) => ({ sentence: s, documents: f.size }))
  }, null, 2));
} else {
  console.log('\nSLOP INDEX — weighted hits per 1,000 words (ok <=5, watch <=15, revise >15)\n');
  for (const r of scored) {
    const mix = Object.entries(r.counts).filter(([, v]) => v).map(([k, v]) => `${k}=${v}`).join(', ');
    console.log(`${String(r.score).padStart(6)}  ${r.verdict.padEnd(6)} ${String(r.words).padStart(6)}w  ${r.file}`);
    if (mix) console.log(`        ${mix} | em-dash/1k=${r.emDashPer1000} | MATTR=${r.lexicalDiversityMatt ?? 'n/a'} (advisory)`);
    for (const w of r.waived || []) console.log(`        waived: ${w.cat} — ${w.reason.slice(0, 90)}`);
    for (const f of r.findings.slice(0, args.top)) {
      const where = f.path ? ' ' + f.path : f.line ? 'L' + String(f.line).padEnd(4) : '     ';
      console.log(`        ${where.padEnd(22)} [${f.cat}] ${f.label}: ...${f.snippet.replace(/\s+/g, ' ')}...`);
    }
  }
  console.log(`\n${scored.length} documents, ${scored.reduce((a, r) => a + r.words, 0)} words, mean ${mean.toFixed(1)}, worst ${worst.toFixed(1)}`);
  if (args.boilerplate && boilerplate.length) {
    console.log(`\nRepeated verbatim across 3+ documents (${boilerplate.length}):`);
    for (const [s, f] of boilerplate.slice(0, 20)) console.log(`  ${String(f.size).padStart(2)} files — ${s.slice(0, 110)}`);
  }
}

if (args.check && args.maxScore !== null && worst > args.maxScore) {
  console.error(`\nSlop gate failed: worst document scores ${worst.toFixed(1)}, cap is ${args.maxScore}.`);
  process.exit(1);
}
