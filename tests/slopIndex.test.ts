import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

interface Doc { file: string; score: number; verdict: string; waived: { cat: string; reason: string }[] }
interface Report { corpus: { files: number; words: number; meanScore: number; worstScore: number }; documents: Doc[] }

function run(args: string[]) {
  return spawnSync('node', ['tools/slop-index.mjs', ...args], { encoding: 'utf8' });
}
function report(): Report {
  const r = run(['--json']);
  if (r.status !== 0) throw new Error('slop-index failed: ' + r.stderr);
  return JSON.parse(r.stdout) as Report;
}

describe('slop index for the Keeper writing', () => {
  it('scores the whole MotW corpus and holds the ratchet', () => {
    const r = report();
    expect(r.corpus.files).toBeGreaterThanOrEqual(30);
    expect(r.corpus.words).toBeGreaterThan(40000);
    expect(r.corpus.worstScore).toBeLessThanOrEqual(6);
    expect(r.documents.filter(d => d.verdict === 'revise')).toHaveLength(0);
  });

  it('fails the CI gate when a document exceeds the cap', () => {
    const r = run(['--check', '--max-score', '0']);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('Slop gate failed');
  });

  it('keeps deliberate exceptions visible instead of hiding them', () => {
    const allow = JSON.parse(readFileSync('tools/slop-allow.json', 'utf8')) as { allow: { reason: string }[] };
    expect(allow.allow.length).toBeGreaterThan(0);
    for (const a of allow.allow) expect(a.reason.length).toBeGreaterThan(40);
    const waived = report().documents.flatMap(d => d.waived || []);
    expect(waived.length).toBeGreaterThan(0);
  });

  it('does not count documentation conventions as prose slop', () => {
    // a heading, a bold label and a wiki-style link title all use em dashes, and none is prose
    const r = report();
    const gazetteer = r.documents.find(d => d.file.includes('KEPLER_WV_SETTING_GAZETTEER'));
    expect(gazetteer).toBeTruthy();
    expect((gazetteer as unknown as { counts: Record<string, number> }).counts.em_dash_excess ?? 0).toBe(0);
  });
});
