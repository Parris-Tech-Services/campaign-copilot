#!/usr/bin/env node
/**
 * Syncs the Keeper NPC dossiers (src/data/amnestyNpcs.json) into the standalone
 * Amnesty page, which cannot import TypeScript or fetch a JSON file offline.
 *
 * Run after editing the dossier data:
 *   node tools/build-motw-npcs.mjs
 * CI runs it with --check and fails if the committed page copies are stale.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const dataUrl = new URL('src/data/amnestyNpcs.json', root);
const pageUrls = ['motw/index.html', 'public/motw/index.html'].map(name => new URL(name, root));
const markers = /\/\* NPC-DATA-START \*\/[\s\S]*?\/\* NPC-DATA-END \*\//;
const checkOnly = process.argv.includes('--check');

const data = JSON.parse(readFileSync(dataUrl, 'utf8'));
if (!Array.isArray(data.npcs) || data.npcs.length < 20) {
  throw new Error('The dossier data must contain at least twenty NPCs.');
}
const ids = new Set();
for (const npc of data.npcs) {
  for (const field of ['id', 'name', 'role', 'group', 'canon', 'spoiler', 'wants', 'voice', 'appearance', 'limits', 'caution']) {
    if (typeof npc[field] !== 'string' || !npc[field].trim()) throw new Error(`NPC ${npc.id || '?'} is missing ${field}.`);
  }
  if (ids.has(npc.id)) throw new Error(`Duplicate NPC id: ${npc.id}`);
  ids.add(npc.id);
  if (!Array.isArray(npc.knows) || npc.knows.length < 2) throw new Error(`NPC ${npc.id} needs two knowledge entries.`);
  if (!Array.isArray(npc.branches) || npc.branches.length < 2) throw new Error(`NPC ${npc.id} needs two branch outcomes.`);
  if (!Array.isArray(npc.lines) || npc.lines.length < 2) throw new Error(`NPC ${npc.id} needs two sample lines.`);
}

const literal = JSON.stringify(data).replace(/<\//g, '<\\/');
const block = `/* NPC-DATA-START */\nvar npcData=${literal};\n/* NPC-DATA-END */`;

const results = pageUrls.map(url => {
  const html = readFileSync(url, 'utf8');
  if (!markers.test(html)) throw new Error(`NPC data markers are missing from ${url.pathname}.`);
  return { url, before: html, after: html.replace(markers, block) };
});

const [first, second] = results;
if (second && first.after !== second.after) {
  throw new Error('The two Amnesty page copies have drifted; regenerate them from the same source.');
}

let changed = 0;
for (const result of results) {
  if (result.before === result.after) continue;
  changed += 1;
  if (!checkOnly) writeFileSync(result.url, result.after);
}

if (checkOnly && changed) {
  console.error(`Stale NPC data in ${changed} page cop${changed === 1 ? 'y' : 'ies'}: run node tools/build-motw-npcs.mjs`);
  process.exit(1);
}

if (!checkOnly) {
  console.log(`Synced ${data.npcs.length} Keeper dossiers into ${results.length} Amnesty page copies.`);
}
