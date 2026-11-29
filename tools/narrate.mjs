#!/usr/bin/env node
/* Render a text file to narration audio with Cartesia and keep it in the repo.
 *
 *   export CARTESIA_API_KEY=...                       # environment only, never committed
 *   node tools/narrate.mjs --text public/audio/source/x.txt --voice ella --speed slow
 *   node tools/narrate.mjs --text a.txt --voice jacqueline --out public/audio/story/name.mp3
 *   node tools/narrate.mjs --voices                    # list the configured voices
 *
 * Every run writes the audio under public/audio/ and appends a provenance line to
 * public/audio/index.json, so no file exists without a record of the voice, model,
 * speed, source text and byte size that produced it.
 *
 * Why this tool exists: Android routes audio from Termux processes nowhere on
 * this device (termux-media-player and mpv both report "playing" and stay
 * silent), while the browser plays normally. So renders are served over a
 * loopback HTTP server and opened in Chrome. See public/audio/README.md.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, basename, join } from 'node:path';
import { createHash } from 'node:crypto';

const API = 'https://api.cartesia.ai/tts/bytes';
const VERSION = '2025-04-16';
const VOICES = JSON.parse(readFileSync(new URL('../public/audio/voices.json', import.meta.url), 'utf8'));
const INDEX = new URL('../public/audio/index.json', import.meta.url);
const AUDIO_DIR = new URL('../public/audio/', import.meta.url);

function usage(msg) {
  if (msg) console.error('error: ' + msg);
  console.error('usage: node tools/narrate.mjs --text <file> --voice <name> [--speed slow|normal|fast] [--out path] [--title "..."]');
  console.error('       node tools/narrate.mjs --voices');
  process.exit(msg ? 1 : 0);
}

const args = { speed: 'normal' };
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a === '--voices') args.voices = true;
  else if (a === '--text') args.text = process.argv[++i];
  else if (a === '--voice') args.voice = process.argv[++i];
  else if (a === '--speed') args.speed = process.argv[++i];
  else if (a === '--out') args.out = process.argv[++i];
  else if (a === '--title') args.title = process.argv[++i];
  else usage('unknown argument ' + a);
}

if (args.voices) {
  for (const [key, v] of Object.entries(VOICES.voices)) console.log(`${key.padEnd(12)} ${v.gender.padEnd(9)} ${v.label}`);
  process.exit(0);
}

const KEY = process.env.CARTESIA_API_KEY;
if (!KEY) usage('set CARTESIA_API_KEY (it is never written to disk by this tool)');
if (!args.text) usage('--text is required');
if (!args.voice) usage('--voice is required');
const voice = VOICES.voices[args.voice];
if (!voice) usage(`unknown voice "${args.voice}" (try --voices)`);
if (!['slowest', 'slow', 'normal', 'fast', 'fastest'].includes(args.speed)) usage('--speed must be slowest|slow|normal|fast|fastest');
if (!existsSync(args.text)) usage('no such text file: ' + args.text);

const transcript = readFileSync(args.text, 'utf8').trim();
if (transcript.length < 10) usage('text file is empty');
if (transcript.length > 40000) usage('text is longer than Cartesia accepts in one request (40k chars); split it');

const res = await fetch(API, {
  method: 'POST',
  headers: { 'X-API-Key': KEY, 'Cartesia-Version': VERSION, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    model_id: VOICES.model,
    transcript,
    voice: { mode: 'id', id: voice.id },
    output_format: { container: 'mp3', sample_rate: 44100, bit_rate: 128000 },
    language: 'en',
    speed: args.speed
  })
});

if (!res.ok) {
  const body = await res.text();
  console.error(`Cartesia returned HTTP ${res.status}: ${body.slice(0, 300)}`);
  if (/sunsetted/i.test(body)) console.error('Note: sonic-2 is sunset. Keep public/audio/voices.json on sonic-3.');
  process.exit(1);
}

const bytes = Buffer.from(await res.arrayBuffer());
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
const outPath = args.out || join('public/audio', 'misc', `${slug(basename(args.text, '.txt'))}-${args.voice}.mp3`);
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, bytes);

const record = {
  file: outPath,
  title: args.title || basename(args.text, '.txt'),
  voice: args.voice,
  voiceLabel: voice.label,
  voiceId: voice.id,
  model: VOICES.model,
  speed: args.speed,
  source: args.text,
  sourceSha256: createHash('sha256').update(transcript).digest('hex').slice(0, 16),
  bytes: bytes.length,
  renderedAt: new Date().toISOString()
};
const index = existsSync(INDEX) ? JSON.parse(readFileSync(INDEX, 'utf8')) : { renders: [] };
index.renders = (index.renders || []).concat(record).slice(-500);
writeFileSync(INDEX, JSON.stringify(index, null, 2) + '\n');

console.log(`rendered ${outPath} (${(bytes.length / 1024 / 1024).toFixed(2)} MB, ${voice.label}, ${args.speed})`);
