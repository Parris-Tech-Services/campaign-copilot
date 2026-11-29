/* Turn a fetched web page into the text a person would actually read aloud.
   Dependency-free on purpose: no jsdom in the server path, no network beyond the page itself. */

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '—', ndash: '–',
  hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', copy: '©', reg: '®', trade: '™', eacute: 'é' };

export function decodeEntities(s) {
  return s
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&([a-z][a-z0-9]*);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m);
}

function stripNoise(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|canvas|template|iframe|form)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<(nav|header|footer|aside)\b[\s\S]*?<\/\1>/gi, ' ');
}

function pickRoot(html) {
  const article = html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  const body = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  // prefer the largest of article/main; fall back to body
  const candidates = [article?.[1], main?.[1]].filter(Boolean);
  if (candidates.length) return candidates.sort((a, b) => b.length - a.length)[0];
  return body ? body[1] : html;
}

export function extract(html, url = '') {
  if (typeof html !== 'string' || !html.trim()) return { title: '', text: '', charCount: 0, words: 0 };
  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const h1 = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  let title = decodeEntities((titleMatch?.[1] || h1?.[1] || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
  if (!title && url) title = url.replace(/^https?:\/\//, '').slice(0, 80);

  let body = stripNoise(html);
  body = pickRoot(body);
  body = body
    .replace(/<(br|hr)\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|section|article|li|h[1-6]|blockquote|tr|figure|figcaption)\s*>/gi, '\n\n')
    .replace(/<li\b[^>]*>/gi, '\n• ')
    .replace(/<[^>]+>/g, ' ');

  body = decodeEntities(body)
    .replace(/[ \t\u00a0]+/g, ' ')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join('\n');

  // collapse runs of blank lines
  const text = body.replace(/\n{3,}/g, '\n\n').trim();
  const words = text ? text.split(/\s+/).length : 0;
  return { title, text, charCount: text.length, words };
}

/* Cartesia takes a bounded request. Split on sentence boundaries so a chunk never
   cuts mid-sentence, which is audible and unpleasant. */
export function chunkText(text, maxChars = 3200) {
  const clean = String(text || '').replace(/\r/g, '').trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];
  const sentences = clean.split(/(?<=[.!?…])\s+|\n{2,}/).filter((s) => s.trim());
  const chunks = [];
  let current = '';
  for (const sentence of sentences) {
    if (!current) current = sentence;
    else if (current.length + 1 + sentence.length <= maxChars) current += ' ' + sentence;
    else { chunks.push(current.trim()); current = sentence; }
    // a single monster sentence still has to be cut somewhere
    while (current.length > maxChars) {
      let cut = current.lastIndexOf(' ', maxChars);
      if (cut < maxChars * 0.5) cut = maxChars;
      chunks.push(current.slice(0, cut).trim());
      current = current.slice(cut).trim();
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

export function slugify(s, fallback = 'page') {
  const slug = String(s || '').toLowerCase().normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  return slug || fallback;
}
