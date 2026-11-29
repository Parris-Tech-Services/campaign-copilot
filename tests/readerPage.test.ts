// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';

/* Render the reader page's own script against a stubbed API.
   This exists because the history list silently hung on `r.renders` — reading a
   property off the Response object instead of the parsed JSON — and nothing caught it
   until a player never appeared. */

const source = readFileSync('tools/reader-server.mjs', 'utf8');
const start = source.indexOf('const PAGE = /* html */ `');
const end = source.indexOf('`;', start);
if (start < 0 || end < 0) throw new Error('reader page template not found');
const PAGE = source.slice(start + 'const PAGE = /* html */ `'.length, end);

const RENDERS = {
  renders: [
    { kind: 'url', file: 'audio/fetched/example-jade.mp3', title: 'An example page', voice: 'jade', voiceLabel: 'Jade - Steady Companion', speed: 'slow', source: 'https://example.org/a' }
  ]
};

function boot(routes: Record<string, unknown>) {
  return new JSDOM(PAGE, {
    runScripts: 'dangerously',
    url: 'http://127.0.0.1:8790/',
    beforeParse(win) {
      win.fetch = ((input: string) => {
        const path = String(input);
        const body = Object.entries(routes).find(([k]) => path.includes(k))?.[1];
        if (body === undefined) return Promise.resolve(new Response('{}', { status: 404 }));
        return Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } }));
      }) as typeof win.fetch;
    }
  }).window;
}

const settle = () => new Promise((r) => setTimeout(r, 30));

describe('the reader page', () => {
  it('lists saved renders with a working player, and offers a passcode field', async () => {
    const win = boot({ '/api/voices': { voices: { jade: ['Jade - Steady Companion', 'feminine'] } }, '/api/recent': RENDERS });
    await settle();
    await settle();
    const items = win.document.querySelectorAll('#recent .item');
    expect(items.length).toBe(1);
    const audio = win.document.querySelector('#recent audio') as HTMLAudioElement;
    expect(audio).toBeTruthy();
    expect(audio.getAttribute('src')).toContain('/media/');
    expect(win.document.getElementById('pass')).toBeTruthy();
    expect(win.document.getElementById('recent')?.textContent).not.toContain('loading…');
    win.close();
  });

  it('says so instead of hanging when the request fails outright', async () => {
    const win = new JSDOM(PAGE, {
      runScripts: 'dangerously', url: 'http://127.0.0.1:8790/',
      beforeParse(win2) {
        win2.fetch = ((input: string) => String(input).includes('/api/voices')
          ? Promise.resolve(new Response(JSON.stringify({ voices: {} }), { status: 200 }))
          : Promise.reject(new Error('network down'))) as typeof win2.fetch;
      }
    }).window;
    await settle();
    await settle();
    expect(win.document.getElementById('recent')?.textContent).toContain('could not load the list');
    win.close();
  });

  it('shows nothing yet when the list is genuinely empty', async () => {
    const win = boot({ '/api/voices': { voices: {} }, '/api/recent': { renders: [] } });
    await settle();
    await settle();
    expect(win.document.getElementById('recent')?.textContent).toContain('nothing yet');
    win.close();
  });

  it('reports a missing passcode rather than showing an empty list', async () => {
    const win = new JSDOM(PAGE, {
      runScripts: 'dangerously', url: 'http://127.0.0.1:8790/',
      beforeParse(win2) {
        win2.fetch = (() => Promise.resolve(new Response(JSON.stringify({ error: 'passcode required' }), { status: 401 }))) as typeof win2.fetch;
      }
    }).window;
    await settle();
    await settle();
    expect(win.document.getElementById('recent')?.textContent).toContain('enter the passcode');
    win.close();
  });
});
