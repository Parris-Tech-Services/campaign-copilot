import { describe, expect, it } from 'vitest';
// @ts-expect-error -- plain ESM module, no type declarations by design
import { extract, chunkText, slugify } from '../tools/readability.mjs';

const page = `<!doctype html><html><head><title>Kepler &amp; the Gate</title></head>
<body><nav>Home | About | Contact</nav>
<article><h1>The gate</h1>
<p>Three stones stood in the clearing.</p>
<p>Nobody had counted them &mdash; not properly.</p>
<script>var tracking = 1;</script></article>
<footer>Copyright 2018</footer></body></html>`;

describe('reading a page aloud', () => {
  it('keeps the article and drops navigation, scripts and footers', () => {
    const r = extract(page, 'https://example.org/a');
    expect(r.title).toBe('Kepler & the Gate');
    expect(r.text).toContain('Three stones stood in the clearing.');
    expect(r.text).toContain('Nobody had counted them — not properly.');
    expect(r.text).not.toContain('Home | About');
    expect(r.text).not.toContain('tracking');
    expect(r.text).not.toContain('Copyright');
    expect(r.words).toBeGreaterThan(5);
  });

  it('falls back to the URL when a page has no title', () => {
    const r = extract('<html><body><p>A single paragraph of enough words to pass the threshold check.</p></body></html>', 'https://example.org/no-title');
    expect(r.title).toBe('example.org/no-title');
  });

  it('returns nothing useful for an app that builds its text in JavaScript', () => {
    const r = extract('<html><head><title>App</title></head><body><div id="root"></div><script src="/app.js"></script></body></html>');
    expect(r.words).toBe(0);
  });

  it('splits on sentence boundaries and never exceeds the limit', () => {
    const sentence = 'The Keeper turns the page and waits for the table to answer. ';
    const text = sentence.repeat(120).trim();
    const chunks = chunkText(text, 400);
    expect(chunks.length).toBeGreaterThan(5);
    for (const c of chunks) {
      expect(c.length).toBeLessThanOrEqual(400);
      expect(c.endsWith('.')).toBe(true); // no chunk ends mid-sentence
    }
    expect(chunks.join(' ').replace(/\s+/g, ' ')).toBe(text.replace(/\s+/g, ' '));
  });

  it('still cuts a single sentence that is longer than the limit', () => {
    const monster = 'word '.repeat(300).trim() + '.';
    const chunks = chunkText(monster, 200);
    expect(chunks.length).toBeGreaterThan(1);
    for (const c of chunks) expect(c.length).toBeLessThanOrEqual(200);
  });

  it('makes filenames that survive a filesystem', () => {
    expect(slugify('Kepler: The Name Before the Road!')).toBe('kepler-the-name-before-the-road');
    expect(slugify('★★★')).toBe('page');
  });
});
