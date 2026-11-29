#!/usr/bin/env node
/* Paste a URL, hear the page, keep the audio in the repo.
 *
 *   export CARTESIA_API_KEY=...
 *   node tools/reader-server.mjs            # http://127.0.0.1:8790
 *   READER_PORT=9000 node tools/reader-server.mjs
 *
 * Binds loopback only. The key is read from the environment and never written
 * to disk. Every render is saved under public/audio/fetched/ and recorded in
 * public/audio/index.json, together with the URL it came from.
 *
 * Why a browser: on this device Android routes audio from Termux processes
 * nowhere (termux-media-player and mpv report "playing" and stay silent).
 * The browser plays normally, so the page is the delivery mechanism.
 */
import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, existsSync, createReadStream, rmSync, statSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve as resolvePath, sep } from 'node:path';
import { extract, chunkText, slugify } from './readability.mjs';

const ROOT = resolvePath(dirname(fileURLToPath(import.meta.url)), '..');
const AUDIO = join(ROOT, 'public', 'audio');
const INDEX = join(AUDIO, 'index.json');
const VOICES = JSON.parse(readFileSync(join(AUDIO, 'voices.json'), 'utf8'));
const PORT = Number(process.env.READER_PORT || 8790);
const KEY = process.env.CARTESIA_API_KEY;
const MAX_BYTES = 6 * 1024 * 1024;
const DEFAULT_MAX_CHARS = 24000;
const PASSCODE = process.env.READER_PASSCODE || '';   // empty means: loopback-only, no gate

function allowed(req, body, search) {
  if (!PASSCODE) return true;
  const supplied = req.headers['x-passcode'] || (body && body.passcode) || (search && search.get('passcode')) || '';
  const a = Buffer.from(String(supplied)), b = Buffer.from(PASSCODE);
  return a.length === b.length && timingSafeEqual(a, b);
}

if (!KEY) { console.error('error: set CARTESIA_API_KEY'); process.exit(1); }

const jobs = new Map();
const voiceFor = (name) => VOICES.voices[name] || null;

function record(entry) {
  const index = existsSync(INDEX) ? JSON.parse(readFileSync(INDEX, 'utf8')) : { renders: [] };
  index.renders = (index.renders || []).concat(entry).slice(-500);
  writeFileSync(INDEX, JSON.stringify(index, null, 2) + '\n');
}

async function fetchPage(url) {
  const res = await fetch(url, {
    redirect: 'follow',
    headers: { 'user-agent': 'Mozilla/5.0 (compatible; repo-reader/1.0)', accept: 'text/html,*/*' },
    signal: AbortSignal.timeout(25000)
  });
  if (!res.ok) throw new Error(`that page answered HTTP ${res.status}`);
  const type = res.headers.get('content-type') || '';
  if (!/text\/|application\/(xhtml|xml)/i.test(type)) throw new Error(`that is ${type || 'not text'} — only pages and text files can be read`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_BYTES) throw new Error('file is larger than 6 MB; not reading it');
  return { body: buf.toString('utf8'), html: /html|xml/i.test(type) };
}

async function synthOnce(text, voiceId, speed) {
  const res = await fetch('https://api.cartesia.ai/tts/bytes', {
    method: 'POST',
    headers: { 'X-API-Key': KEY, 'Cartesia-Version': '2025-04-16', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model_id: VOICES.model, transcript: text, voice: { mode: 'id', id: voiceId },
      output_format: { container: 'mp3', sample_rate: 44100, bit_rate: 128000 }, language: 'en', speed
    }),
    signal: AbortSignal.timeout(180000)
  });
  if (!res.ok) throw new Error(`Cartesia HTTP ${res.status}: ${(await res.text()).slice(0, 160)}`);
  return Buffer.from(await res.arrayBuffer());
}

async function synth(text, voiceId, speed, attempts = 3) {
  let last;
  for (let i = 0; i < attempts; i++) {
    try { return await synthOnce(text, voiceId, speed); }
    catch (err) {
      last = err;
      const transient = /terminated|socket|ECONN|fetch failed|timeout|aborted/i.test(String(err && err.message));
      if (!transient || i === attempts - 1) break;
      await new Promise((r) => setTimeout(r, 2000 * (i + 1)));
    }
  }
  throw new Error(`speech request failed after retries: ${String(last && last.message || last)}`);
}

function concat(parts, outPath) {
  if (parts.length === 1) { writeFileSync(outPath, readFileSync(parts[0])); return Promise.resolve(); }
  const list = outPath + '.txt';
  writeFileSync(list, parts.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n') + '\n');
  return new Promise((res, rej) => {
    execFile('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', outPath],
      (err) => (err ? rej(err) : res()));
  });
}

async function runJob(job) {
  try {
    job.stage = 'fetching the page';
    const { body, html } = await fetchPage(job.url);
    const { title, text, words } = html
      ? extract(body, job.url)
      : { title: new URL(job.url).pathname.split('/').filter(Boolean).pop() || new URL(job.url).hostname,
          text: body.replace(/^---[\s\S]*?---\n/, '').replace(/[#*_`>|]/g, ' ').replace(/[ \t]+/g, ' ').trim(),
          words: body.split(/\s+/).length };
    if (!text || words < 40) throw new Error('could not find enough prose on that page');
    const capped = text.slice(0, job.maxChars);
    job.title = title; job.words = words; job.truncated = text.length > capped.length;

    job.stage = 'splitting into parts';
    const chunks = chunkText(capped, 1800);
    job.total = chunks.length; job.done = 0;

    const tmpDir = join(AUDIO, '.tmp', job.id);
    mkdirSync(tmpDir, { recursive: true });
    const parts = [];
    for (let i = 0; i < chunks.length; i++) {
      job.stage = `reading part ${i + 1} of ${chunks.length}`;
      const mp3 = await synth(chunks[i], job.voiceId, job.speed);
      const p = join(tmpDir, String(i).padStart(3, '0') + '.mp3');
      writeFileSync(p, mp3);
      parts.push(p);
      job.done = i + 1;
    }

    job.stage = 'assembling the audio';
    const slug = slugify(title || new URL(job.url).hostname);
    const name = `${slug}-${job.voiceName}.mp3`;
    const outPath = join(AUDIO, 'fetched', name);
    mkdirSync(dirname(outPath), { recursive: true });
    await concat(parts, outPath);
    try { rmSync(join(outPath + '.txt'), { force: true }); rmSync(tmpDir, { recursive: true, force: true }); } catch {}
    writeFileSync(join(AUDIO, 'source', `${slug}.txt`), `${title}\n${job.url}\n\n${capped}\n`);

    const bytes = readFileSync(outPath).length;
    record({
      kind: 'url', file: `audio/fetched/${name}`, title, source: job.url, voice: job.voiceName,
      voiceLabel: job.voiceLabel, voiceId: job.voiceId, model: VOICES.model, speed: job.speed,
      words: job.words, chunks: chunks.length, bytes, renderedAt: new Date().toISOString(), truncated: job.truncated
    });
    job.file = `fetched/${name}`; job.bytes = bytes;
    job.seconds = await new Promise((resolve) => {
      execFile('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', outPath],
        (err, stdout) => resolve(err ? 0 : Math.round(Number(stdout) || 0)));
    });
    job.stage = 'done';
    job.status = 'done';
  } catch (err) {
    job.status = 'error';
    job.error = String(err.message || err);
  }
}

const PAGE = /* html */ `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Read it to me</title>
<style>
:root{color-scheme:dark}
body{margin:0;padding:18px;background:#15100c;color:#f3e9df;font:16px/1.5 system-ui,sans-serif}
h1{font-size:1.15rem;margin:0 0 4px}p.sub{color:#b9a897;margin:0 0 18px;font-size:.85rem}
form,section{background:#241b14;border:1px solid #3a2c21;border-radius:14px;padding:14px;margin-bottom:14px}
label{display:block;font-size:.75rem;letter-spacing:.06em;text-transform:uppercase;color:#8d7663;margin:0 0 6px}
input,select{width:100%;box-sizing:border-box;background:#15100c;color:#f3e9df;border:1px solid #3a2c21;border-radius:9px;padding:11px;font:inherit}
input[type=url]{font-size:.95rem}
.row{display:flex;gap:10px;margin-top:10px}.row>div{flex:1}
button{margin-top:14px;width:100%;background:#c9772b;color:#1b120b;border:0;border-radius:9px;padding:13px;font:inherit;font-weight:600}
button[disabled]{opacity:.55}
#status{margin-top:12px;font-size:.85rem;color:#d9c3ad;min-height:1.2em}
#bar{height:4px;background:#3a2c21;border-radius:2px;overflow:hidden;margin-top:8px}
#fill{height:100%;width:0;background:#c9772b;transition:width .3s}
audio{width:100%;margin-top:10px}
a.dl{display:block;margin-top:8px;font-size:.85rem}
.item{border-top:1px solid #3a2c21;padding-top:10px;margin-top:10px}.item b{display:block;font-size:.9rem}
.item .m{color:#b9a897;font-size:.78rem;word-break:break-all}
a{color:#e0a05c}
</style>
<h1>Read it to me</h1>
<p class="sub">Paste a URL. It reads the page in a Cartesia voice and keeps the audio in the repo.<br>
Pages that only build their text in JavaScript (most web apps) come back nearly empty — use article and docs pages.</p>
<form id="f">
  <label for="url">Page URL</label>
  <input id="url" type="url" required placeholder="https://…">
  <div class="row">
    <div><label for="voice">Voice</label><select id="voice"></select></div>
    <div><label for="speed">Speed</label><select id="speed">
      <option value="slow" selected>slow</option><option value="normal">normal</option><option value="fast">fast</option>
    </select></div>
  </div>
  <div class="row" style="margin-top:10px">
    <div><label for="pass">Passcode</label>
      <input id="pass" type="password" placeholder="needed only when the server is gated"></div>
  </div>
  <button id="go" type="submit">Read it</button>
  <div id="status"></div><div id="bar"><div id="fill"></div></div>
  <div id="out"></div>
</form>
<section><h2 style="font-size:.8rem;letter-spacing:.08em;text-transform:uppercase;color:#8d7663;margin:0 0 8px">Saved in the repo</h2>
<div id="recent"><span class="sub">loading…</span></div></section>
<script>
const $ = (id) => document.getElementById(id);
let voices = {};
let pass = localStorage.getItem('reader-pass') || '';
function headers(extra) {
  return Object.assign({ 'x-passcode': pass }, extra || {});
}
(async () => {
  $('pass').value = pass;
  $('pass').oninput = () => { pass = $('pass').value; localStorage.setItem('reader-pass', pass); };
  let vr = await fetch('/api/voices', { headers: headers() });
  if (vr.status === 401) {
    $('status').textContent = 'passcode needed';
    $('recent').innerHTML = '<span class="sub">enter the passcode above, then press Read it</span>';
    return;
  }
  const v = await vr.json();
  voices = v.voices || {};
  $('voice').innerHTML = Object.entries(voices).map(([k, v]) =>
    '<option value="' + k + '"' + (v.gender === 'feminine' ? ' selected' : '') + '>' + k + ' — ' + v.label + '</option>').join('');
  loadRecent();
})();
async function loadRecent() {
  try {
    const r = await fetch('/api/recent', { headers: headers() });
    if (r.status === 401) { $('recent').innerHTML = '<span class="sub">enter the passcode above, then press Read it</span>'; return; }
    const rj = await r.json();
    if (!rj.renders || !rj.renders.length) { $('recent').innerHTML = '<span class="sub">nothing yet</span>'; return; }
    $('recent').innerHTML = rj.renders.map(x =>
      '<div class="item"><b>' + (x.title || x.file) + '</b>' +
      '<div class="m">' + (x.voiceLabel || x.voice) + ' · ' + x.speed + (x.source ? ' · ' + x.source : '') + '</div>' +
      '<audio controls preload="none" src="/media/' + encodeURIComponent(x.file) + '?passcode=' + encodeURIComponent(pass) + '"></audio></div>').join('');
  } catch (err) {
    $('recent').innerHTML = '<span class="sub">could not load the list: ' + err.message + '</span>';
  }
}
$('f').onsubmit = async (e) => {
  e.preventDefault();
  $('go').disabled = true; $('fill').style.width = '0%'; $('status').textContent = 'starting…';
  try {
    pass = $('pass').value || pass;
    localStorage.setItem('reader-pass', pass);
    const res = await fetch('/api/read', { method: 'POST', headers: headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ url: $('url').value, voice: $('voice').value, speed: $('speed').value, passcode: pass }) });
    if (res.status === 401) throw new Error('passcode needed — type it in the Passcode field');
    const { id, error } = await res.json();
    if (error) throw new Error(error);
    while (true) {
      await new Promise((r) => setTimeout(r, 900));
      const j = await (await fetch('/api/job?id=' + id, { headers: headers() })).json();
      $('status').textContent = j.title ? j.title + ' — ' + j.stage : j.stage;
      if (j.total) $('fill').style.width = Math.round(100 * j.done / j.total) + '%';
      if (j.status === 'done') {
        const src = '/media/' + encodeURIComponent(j.file) + '?passcode=' + encodeURIComponent(pass);
        const mins = Math.floor(j.seconds / 60), secs = String(Math.round(j.seconds % 60)).padStart(2, '0');
        $('status').textContent = 'saved to ' + j.file + ' (' + Math.round(j.bytes / 1024) + ' KB)';
        $('fill').style.width = '100%';
        $('out').innerHTML = '<b>' + (j.title || 'page') + '</b>' +
          '<div class="m">' + mins + ':' + secs + ' · ' + (j.voiceLabel || j.voice) + '</div>' +
          '<audio controls autoplay preload="auto" src="' + src + '"></audio>' +
          '<a class="dl" href="' + src + '" download="' + j.file.split('/').pop() + '">Download the mp3</a>';
        loadRecent();
        break;
      }
      if (j.status === 'error') { $('status').textContent = 'failed: ' + j.error; break; }
    }
  } catch (err) { $('status').textContent = 'failed: ' + err.message; }
  $('go').disabled = false;
};
</script>`;

function json(res, code, body) { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); }

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  try {
    if (req.method === 'GET' && url.pathname === '/') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(PAGE);
    }
    if (url.pathname === '/api/voices') {
      if (!allowed(req, null, url.searchParams)) return json(res, 401, { error: 'passcode required' });
      return json(res, 200, { model: VOICES.model, voices: VOICES.voices, gated: Boolean(PASSCODE) });
    }
    if (url.pathname === '/api/recent') {
      if (!allowed(req, null, url.searchParams)) return json(res, 401, { error: 'passcode required' });
      const index = existsSync(INDEX) ? JSON.parse(readFileSync(INDEX, 'utf8')) : { renders: [] };
      return json(res, 200, { renders: (index.renders || []).slice(-12).reverse().filter((r) => r.kind === 'url' || r.file.includes('fetched')) });
    }
    if (url.pathname === '/api/read' && req.method === 'POST') {
      let body = '';
      for await (const c of req) body += c;
      let payload = {};
      try { payload = JSON.parse(body || '{}'); } catch { return json(res, 400, { error: 'bad JSON' }); }
      if (!allowed(req, payload)) return json(res, 401, { error: 'passcode required' });
      const target = String(payload.url || '').trim();
      if (!/^https?:\/\//i.test(target)) return json(res, 400, { error: 'need an http(s) URL' });
      const voice = voiceFor(String(payload.voice || 'ella'));
      if (!voice) return json(res, 400, { error: 'unknown voice' });
      const speed = ['slowest', 'slow', 'normal', 'fast', 'fastest'].includes(payload.speed) ? payload.speed : 'slow';
      const id = cryptoId();
      const job = { id, url: target, voiceName: String(payload.voice || 'ella'), voiceId: voice.id, voiceLabel: voice.label,
        speed, maxChars: DEFAULT_MAX_CHARS, status: 'running', stage: 'queued', done: 0, total: 0 };
      jobs.set(id, job);
      runJob(job);
      return json(res, 200, { id });
    }
    if (url.pathname === '/api/job') {
      const job = jobs.get(url.searchParams.get('id'));
      if (!job) return json(res, 404, { error: 'no such job' });
      return json(res, 200, job);
    }
    if (url.pathname.startsWith('/media/')) {
      if (!allowed(req, null, url.searchParams)) { res.writeHead(401); return res.end('passcode required'); }
      const rel = decodeURIComponent(url.pathname.slice('/media/'.length));
      const full = resolvePath(AUDIO, rel.replace(/^audio\//, ''));
      if (!full.startsWith(AUDIO + sep) || !existsSync(full)) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'content-type': 'audio/mpeg', 'content-length': statSync(full).size });
      return createReadStream(full).pipe(res);
    }
    res.writeHead(404); res.end('not found');
  } catch (err) {
    json(res, 500, { error: String(err.message || err) });
  }
});

function cryptoId() { return Math.random().toString(36).slice(2, 10); }

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Reader ready: http://127.0.0.1:${PORT}/  (voice model ${VOICES.model}, saving to public/audio/fetched/)`);
});
