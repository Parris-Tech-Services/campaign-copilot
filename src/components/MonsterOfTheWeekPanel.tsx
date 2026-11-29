import { useEffect, useState } from 'react';
import type { ChangeEvent } from 'react';
import npcData from '../data/amnestyNpcs.json';

const ROOT = 'https://github.com/Parris-Tech-Services/campaign-copilot/blob/main/docs/adventures/';
const PLAYBOOKS = 'https://evilhat.com/product/monster-of-the-week/';

const DOCUMENTS = [
  { title: 'Flexible Hunt for the Beast guide', file: 'AMNESTY_HUNT_FOR_THE_BEAST_EPISODES_1_TO_5_FAN_RUN_SHEET.md', summary: 'The open-ended three-hunter mystery, clues, monster and alternative outcomes.' },
  { title: 'Locked campaign calendar', file: 'AMNESTY_BEAST_HUNT_LOCKED_CAMPAIGN_CALENDAR.md', summary: 'The agreed 24 August 2018 timeline and what is not confirmed podcast canon.' },
  { title: 'Kepler gazetteer', file: 'KEPLER_WV_SETTING_GAZETTEER_KEEPER_ONLY.md', summary: 'Geography, businesses, people and early-versus-later campaign information.' },
  { title: 'Sylvain / the gate gazetteer', file: 'SYLVAIN_BEYOND_THE_GATE_KEEPER_GAZETTEER.md', summary: 'Moonlight mechanics, Vincent, locations and full-series spoilers.' },
] as const;

const CLUES = [
  { id: 'bear', title: 'The bear is made of several animals', location: 'Pigeon, Lot 5; tracks along forest paths', detail: 'The shape is inconsistent with ordinary bear anatomy. A close look reveals features and prints belonging to more than one creature.', canon: 'Early hunt evidence' },
  { id: 'slime', title: 'Black residue on the trail', location: 'Campground, damaged vegetation, affected wildlife', detail: 'A black, oily substance follows unusual tracks and links apparently separate animal incidents.', canon: 'Early hunt evidence' },
  { id: 'fire', title: 'Fire drives the Beast away', location: 'Pigeon describes the bonfire; scorch marks; direct confrontation', detail: 'The most important weakness. Fire can strip the Beast’s outer animal mass and expose its vulnerable core. Never require one specific spell or trap.', canon: 'Early hunt evidence' },
  { id: 'wildlife', title: 'Affected animals converge on the Beast', location: 'Forest, infected bobcat, local wildlife reports', detail: 'The threat can infect or absorb animals, increasing its size. This is a clue to its predatory behaviour, not evidence that every Sylph is hostile.', canon: 'Early hunt / Keeper synthesis' },
  { id: 'gateway', title: 'Tracks cluster near an unusual stone gateway', location: 'Forest clearing; Lodge contacts; trail evidence', detail: 'The three-stone arch is connected to another world. It opens under moonlight; later episodes demonstrate reflected moonlight works.', canon: 'Early hunt; later activation detail' },
  { id: 'pineguard', title: 'Mama and Barclay protect the town', location: 'Amnesty Lodge', detail: 'The Pine Guard hunts dangerous Abominations and protects peaceful Sylphs. Mama knows patterns of the incursions, but not their ultimate origin.', canon: 'Episodes 3–5' },
  { id: 'scent', title: 'Strong animal scent can lure it', location: 'Watching its hunting pattern; field advice; a hunter experiment', detail: 'An option for an ambush, not a mandatory quest step. The group may choose any plausible location, including but not limited to Crooked Bend Cave.', canon: 'Original hunt approach' },
  { id: 'core', title: 'Something lives inside the patchwork shell', location: 'When the shell is burnt or severely disrupted', detail: 'A black, reptilian or lizard-like inner creature is exposed. Permanent defeat becomes possible once the defining fire weakness is exploited.', canon: 'Episode 5; Keeper secret' },
] as const;

type AmnestyNpcBranch = { when: string; then: string };
type AmnestyNpcMotw = {
  kind: string;
  harm: string;
  armour: string;
  attacks: string[];
  powers: string[];
  weakness: string;
  guidance: string;
};
type AmnestyNpcAction = { name: string; text: string };
type AmnestyNpcFifth = {
  role: string;
  cr: string;
  ac: number;
  hp: string;
  speed: string;
  abilities: { str: number; dex: number; con: number; int: number; wis: number; cha: number };
  senses: string;
  languages: string;
  traits: string[];
  actions: AmnestyNpcAction[];
};
type AmnestyNpc = {
  id: string;
  name: string;
  role: string;
  where: string;
  group: string;
  tier: string;
  spoiler: string;
  canon: string;
  stage: string;
  canonNote: string;
  glance: string;
  appearance: string;
  wants: string;
  voice: string;
  knows: string[];
  limits: string;
  relationships: string;
  branches: AmnestyNpcBranch[];
  lines: string[];
  caution: string;
  tags: string[];
  motw: AmnestyNpcMotw;
  fifth: AmnestyNpcFifth;
};

const NPCS = npcData.npcs as AmnestyNpc[];
const NPC_GROUPS = npcData.groups as string[];

const CANON_BADGE: Record<string, string> = {
  podcast: 'Podcast canon',
  mixed: 'Podcast canon + Keeper portrayal',
  keeper: 'Keeper-created',
};

const SPOILER_BADGE: Record<string, string> = {
  hunt: 'First-hunt safe',
  early: 'Episodes 6–12',
  later: 'Episodes 13+',
};

const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;
const abilityMod = (score: number) => {
  const mod = Math.floor((score - 10) / 2);
  return mod >= 0 ? `+${mod}` : String(mod);
};

const npcSearchText = (person: AmnestyNpc) => [
  person.name, person.role, person.where, person.group, person.stage,
  person.glance, person.wants, person.voice, person.appearance,
  ...person.knows, person.limits, person.relationships,
  ...person.branches.flatMap(branch => [branch.when, branch.then]),
  ...person.lines, person.caution, ...person.tags, person.canonNote,
  person.motw.kind, person.motw.harm, person.motw.armour, person.motw.weakness,
  ...person.motw.attacks, ...person.motw.powers, person.fifth.role, person.fifth.cr,
  ...person.fifth.traits, ...person.fifth.actions.map(action => action.name + ' ' + action.text),
].join(' ').toLowerCase();

const PLACES = [
  { name: 'Park and Camp RV • Lot 5', type: 'Opening location', description: 'Smoke hangs among the trees, a bonfire hisses and the door of an RV remains shut. Footprints lose their shape near an oily black smear.', discover: 'Pigeon’s testimony, mixed tracks, slime, evidence of fire resistance.', spoiler: 'Pigeon may react defensively if startled; let the hunters decide their approach.' },
  { name: 'Kepler • Town and Riverside', type: 'Investigation hub', description: 'A former mountain tourist town with ordinary shops, local gossip, visiting outdoors enthusiasts and a surprising amount of cryptid tourism.', discover: 'Supply contacts, reports of missing animals, emergency assistance.', spoiler: 'Riverside and Topside details appear later in the series. Avoid pretending they are all known during Episode 1.' },
  { name: 'Cryptonomica', type: 'Local business', description: 'A gloriously questionable collection of oddities, rumours and alleged cryptid evidence. Today, some of the unbelievable stories are true.', discover: 'Local legends, improvised tools, witnesses and optional Ned material.', spoiler: 'Keep a new party in control. Ned is not a required player character.' },
  { name: 'Forest trails', type: 'Investigation / danger', description: 'The canopy muffles traffic and birdsong. Unnatural tracks lead across damp soil, and small animals sometimes stare in the same direction.', discover: 'Mixed tracks, infected animals, black ooze and routes to the clearing.', spoiler: 'There is no mandated encounter order. Follow hunter tracking choices.' },
  { name: 'Amnesty Lodge', type: 'Sanctuary / NPCs', description: 'Warm light, cooking smells and a strange feeling of welcome contrast sharply with the foreboding woods.', discover: 'Mama, Barclay, Pine Guard, friendly Sylphs and the Abomination cycle.', spoiler: 'The Lodge is not a monster dungeon. Its inhabitants are not all enemies.' },
  { name: 'Stone gateway', type: 'Supernatural crossing', description: 'Three unadorned stones stand in a clearing. In daylight, ordinary trees are visible through the arch. Moonlight can fill it with white radiance.', discover: 'Gateway to Sylvain; real moonlight opens it, and reflected moonlight works.', spoiler: 'Protective Sylvan wool is important for human travellers. No canonical universal cooldown or full-moon-only opening.' },
  { name: 'Sylvain arrival pavilion', type: 'Otherworldly destination', description: 'Beyond a weightless passage of glowing light, a tall, circular stone pavilion overlooks a lively city of curved buildings.', discover: 'Guards, Vincent, the other world and an uneasy truce.', spoiler: 'Detailed capital, Heart and Quell mysteries belong to later episodes.' },
  { name: 'Crooked Bend Cave', type: 'Optional confrontation site', description: 'A confined cave and its woodland approaches offer several avenues for an ambush—but this is only one possible place to fight.', discover: 'Choke points, cover and a possible way to contain the Beast.', spoiler: 'Do not teleport hunters here or insist on the original podcast plan.' },
] as const;

const COUNTDOWN = [
  { title: 'Day', event: 'Pigeon survives an attack; Pete is missing. The campsite contains the first clues.' },
  { title: 'Shadows', event: 'Corrupted wildlife converges near the Beast. Locals notice impossible animal behaviour.' },
  { title: 'Sunset', event: 'The Beast absorbs another animal and grows stronger; the forest becomes more hazardous.' },
  { title: 'Dusk', event: 'A second witness or traveller is threatened on a forest road.' },
  { title: 'Nightfall', event: 'The Beast reaches the edges of Kepler, threatening people and supplies.' },
  { title: 'Midnight', event: 'The Beast escapes containment near populated areas; immediate casualties become likely.' },
] as const;

const TIMELINE = [
  ['5:15 pm', 'Pigeon and Pete encounter the Beast while mushroom hunting.'],
  ['5:20 pm', 'Pete disappears when they are separated.'],
  ['5:35 pm', 'Pigeon lights the protective bonfire at Lot 5.'],
  ['5:50 pm', 'Reports of fire and disturbance reach the ranger station.'],
  ['6:10 pm', 'Default time hunters responding to the disturbance arrive at Lot 5.'],
] as const;

type Tab = 'overview' | 'clues' | 'people' | 'places' | 'countdown' | 'library';
type StoredState = {
  discovered: string[];
  countdown: number;
  notes: string;
  playerNotes: Record<string, string>;
};

const STORE = 'campaign-copilot-motw-amnesty-v1';
const START: StoredState = { discovered: [], countdown: 0, notes: '', playerNotes: { Dylan: 'Flake', Josh: 'Visitor', Gilbert: 'Playbook to be chosen' } };

function readSaved(): StoredState {
  try {
    const raw = window.localStorage.getItem(STORE);
    if (!raw) return START;
    const v: unknown = JSON.parse(raw);
    if (!v || typeof v !== 'object') return START;
    const obj = v as Partial<StoredState>;
    return {
      discovered: Array.isArray(obj.discovered) ? obj.discovered.filter((c): c is string => typeof c === 'string' && CLUES.some(k => k.id === c)) : [],
      countdown: typeof obj.countdown === 'number' && Number.isInteger(obj.countdown) ? Math.max(0, Math.min(5, obj.countdown)) : 0,
      notes: typeof obj.notes === 'string' ? obj.notes.slice(0, 50000) : '',
      playerNotes: obj.playerNotes && typeof obj.playerNotes === 'object' ? {
        Dylan: String(obj.playerNotes.Dylan || ''),
        Josh: String(obj.playerNotes.Josh || ''),
        Gilbert: String(obj.playerNotes.Gilbert || ''),
      } : START.playerNotes,
    };
  } catch {
    return START;
  }
}

const NAV: { id: Tab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'clues', label: 'Clues' },
  { id: 'people', label: 'NPCs' },
  { id: 'places', label: 'Locations' },
  { id: 'countdown', label: 'Countdown' },
  { id: 'library', label: 'Full research' },
];

const card = 'rounded-xl border border-slate-700 bg-gray-800 p-4';
const action = 'rounded-lg border border-emerald-600 px-3 py-2 text-sm font-medium text-emerald-200 hover:bg-emerald-950 focus:outline-none focus:ring-2 focus:ring-emerald-300';

export function MonsterOfTheWeekPanel({ initialTab = 'overview' }: { initialTab?: Tab } = {}) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [state, setState] = useState<StoredState>(readSaved);
  const [search, setSearch] = useState('');
  const [showSpoilers, setShowSpoilers] = useState(false);
  const [group, setGroup] = useState('All');
  const [showWider, setShowWider] = useState(false);
  const [notice, setNotice] = useState('');
  const [openDoc, setOpenDoc] = useState<string | null>(null);
  const [docText, setDocText] = useState('');

  useEffect(() => {
    try {
      window.localStorage.setItem(STORE, JSON.stringify(state));
    } catch {
      setNotice('Browser storage is unavailable. Export your tracker to save it.');
    }
  }, [state]);

  useEffect(() => {
    if (!openDoc) return;
    const controller = new AbortController();
    fetch(import.meta.env.BASE_URL + 'research/' + openDoc, { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error('The research document is not yet available on this deployment.');
        return response.text();
      })
      .then(text => setDocText(text))
      .catch(error => {
        if (error instanceof Error && error.name === 'AbortError') return;
        setDocText(error instanceof Error ? error.message : 'Unable to read document.');
      });
    return () => controller.abort();
  }, [openDoc]);

  const discovered = state.discovered.length;
  const toggleClue = (id: string) => setState(prev => ({
    ...prev,
    discovered: prev.discovered.includes(id)
      ? prev.discovered.filter(x => x !== id) : [...prev.discovered, id],
  }));

  const exportTracker = () => {
    const blob = new Blob([JSON.stringify({ schema: 1, exportedAt: new Date().toISOString(), ...state }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'amnesty-hunt-session-tracker.json';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    setNotice('Tracker exported. The file contains your notes and discovery progress.');
  };
  const importTracker = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      if (file.size > 150000) throw new Error('Tracker file is too large.');
      const parsed: unknown = JSON.parse(await file.text());
      if (!parsed || typeof parsed !== 'object') throw new Error('Invalid tracker file.');
      const data = parsed as Partial<StoredState>;
      if (!Array.isArray(data.discovered) || typeof data.notes !== 'string' ||
        typeof data.countdown !== 'number' || !data.playerNotes || typeof data.playerNotes !== 'object')
        throw new Error('This is not a Monster of the Week tracker export.');
      setState({
        discovered: data.discovered.filter((id): id is string => typeof id === 'string' && CLUES.some(c => c.id === id)),
        countdown: Math.max(0, Math.min(5, Math.floor(data.countdown))),
        notes: data.notes.slice(0, 50000),
        playerNotes: {
          Dylan: String(data.playerNotes.Dylan || ''),
          Josh: String(data.playerNotes.Josh || ''),
          Gilbert: String(data.playerNotes.Gilbert || ''),
        },
      });
      setNotice('Session tracker restored from file.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Unable to import tracker.');
    }
  };

  const filtered = (text: string) => text.toLowerCase().includes(search.toLowerCase().trim());
  const visibleNpcs = NPCS.filter(person =>
    (person.tier !== 'wider' || showWider) &&
    (group === 'All' || person.group === group) &&
    filtered(npcSearchText(person)));

  return (
    <section className="space-y-5 text-gray-100" aria-label="Monster of the Week: Hunt for the Beast">
      <div className="rounded-2xl border border-emerald-800 bg-gradient-to-r from-emerald-950 to-slate-900 p-5 md:p-7">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">Monster of the Week • Keeper workspace</p>
        <h2 className="mt-2 text-3xl font-bold">Hunt for the Beast</h2>
        <p className="mt-2 max-w-3xl leading-relaxed text-slate-300">
          An open-ended investigation in Kepler, West Virginia. Dylan, Josh and Gilbert make the decisions.
          Preserve the monster and the world; never force a podcast scene or a cave ending.
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          <span className="rounded-full border border-emerald-700 px-3 py-1">Friday, 24 August 2018 • Campaign continuity</span>
          <span className="rounded-full border border-slate-600 px-3 py-1">5 pm–10 pm play window</span>
          <span className="rounded-full border border-slate-600 px-3 py-1">{discovered}/{CLUES.length} clues recorded</span>
          <span className="rounded-full border border-slate-600 px-3 py-1">Countdown: {COUNTDOWN[state.countdown].title}</span>
          <span className="rounded-full border border-slate-600 px-3 py-1">{NPCS.length} NPC dossiers</span>
        </div>
      </div>

      <nav aria-label="Hunt for the Beast sections" className="flex flex-wrap gap-2">
        {NAV.map(item => (
          <button key={item.id} type="button" aria-current={tab === item.id ? 'page' : undefined}
            onClick={() => { setTab(item.id); setSearch(''); }}
            className={tab === item.id
              ? 'rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white focus:outline-none focus:ring-2 focus:ring-emerald-300'
              : 'rounded-lg border border-gray-600 bg-gray-800 px-4 py-2 text-sm text-gray-200 hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-300'}>
            {item.label}
          </button>
        ))}
      </nav>

      {notice && <div role="status" className="rounded-lg border border-slate-600 bg-slate-900 p-3 text-sm">{notice}</div>}

      {tab === 'overview' && (
        <div className="space-y-5">
          <div className="grid gap-4 lg:grid-cols-2">
            <div className={card}>
              <h3 className="text-xl font-semibold">What is locked in our game?</h3>
              <p className="mt-2 text-sm text-gray-300">This is our chosen campaign date, <strong>not</strong> a confirmed date in the podcast. All times below are Eastern Daylight Time (UTC−4).</p>
              <ol className="mt-4 space-y-3">
                {TIMELINE.map(([clock, detail]) => <li key={clock} className="flex gap-3 text-sm"><span className="w-16 shrink-0 font-mono text-emerald-300">{clock}</span><span>{detail}</span></li>)}
              </ol>
              <p className="mt-4 text-sm text-gray-300">Moon: waxing gibbous, approximately 96–98% illuminated. Full moon: Sunday 26 August 2018. The next gate opening is <strong>not</strong> locked to an exact time.</p>
            </div>
            <div className={card}>
              <h3 className="text-xl font-semibold">Start all three hunters together</h3>
              <p className="mt-2 text-sm text-gray-300">Ask why they are together near Kepler when a report comes from Park and Camp RV, Lot 5. Then let them choose whether to go there, contact Pigeon, visit the Lodge or investigate another lead.</p>
              <blockquote className="mt-3 rounded-lg border-l-4 border-emerald-500 bg-gray-900 p-4 text-sm italic leading-6">
                The woods beyond Kepler feel strangely quiet. A large bonfire is burning by an RV, and somebody inside is very frightened. A dark smear marks the mud beside several enormous, overlapping tracks. What do you do?
              </blockquote>
              <p className="mt-2 text-xs text-gray-400">Original read-aloud text for your table; not a podcast quotation.</p>
              <p className="mt-4 text-sm text-gray-300"><strong>What does the Beast want?</strong> To consume and absorb animals, grow, and eventually push beyond the gateway area. It can be driven back by fire.</p>
              <button type="button" className={'mt-4 ' + action} onClick={() => setTab('clues')}>Open the evidence tracker</button>
            </div>
          </div>
          <div className={card}>
            <h3 className="text-xl font-semibold">Your hunters</h3>
            <div className="mt-3 grid gap-3 md:grid-cols-3">
              {(['Dylan', 'Josh', 'Gilbert'] as const).map(name => (
                <label key={name} className="text-sm">
                  <span className="block font-semibold">{name}</span>
                  <span className="mb-1 block text-xs text-slate-400">Playbook / notes (editable)</span>
                  <input className="w-full rounded-md border border-slate-600 bg-slate-900 px-3 py-2 text-white"
                    value={state.playerNotes[name]} onChange={e => setState(prev => ({
                      ...prev, playerNotes: { ...prev.playerNotes, [name]: e.target.value },
                    }))} />
                </label>
              ))}
            </div>
            <p className="mt-3 text-xs text-gray-400">The player choices are editable; no character is forced to play Duck, Aubrey or Ned.</p>
          </div>
          <div className={card}>
            <h3 className="text-xl font-semibold">Keeper session notes</h3>
            <label htmlFor="motw-notes" className="mt-1 block text-sm text-slate-400">Decisions, new NPCs, sightings, harm, and consequences. Saved in this browser; use Export for a backup.</label>
            <textarea id="motw-notes" className="mt-2 min-h-40 w-full rounded-lg border border-slate-600 bg-slate-950 p-3 text-gray-100"
              value={state.notes} onChange={e => setState(prev => ({ ...prev, notes: e.target.value }))} />
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button type="button" className={action} onClick={exportTracker}>Export tracker JSON</button>
              <label className={action}>Import tracker JSON <input type="file" accept=".json,application/json" onChange={importTracker} className="sr-only" /></label>
              <span className="text-xs text-slate-400">Separate from the existing D&D campaign export.</span>
            </div>
          </div>
        </div>
      )}

      {tab === 'clues' && (
        <div className="space-y-3">
          <div className={card}>
            <h3 className="text-xl font-semibold">Evidence discovered: {discovered}/{CLUES.length}</h3>
            <p className="mt-1 text-sm text-slate-300">Tick only clues the players actually learned. Reveal information through different routes; no single missed roll can permanently block the hunt.</p>
          </div>
          {CLUES.map(clue => (
            <label key={clue.id} className="flex cursor-pointer gap-3 rounded-xl border border-slate-700 bg-gray-800 p-4">
              <input type="checkbox" className="mt-1 h-5 w-5 accent-emerald-500" checked={state.discovered.includes(clue.id)}
                onChange={() => toggleClue(clue.id)} />
              <span className="block">
                <span className="block font-semibold">{clue.title}</span>
                <span className="mt-1 block text-sm text-slate-300">{clue.detail}</span>
                <span className="mt-2 block text-xs text-emerald-300">Where: {clue.location}</span>
                <span className="mt-1 block text-xs text-slate-400">Source tier: {clue.canon}</span>
              </span>
            </label>
          ))}
        </div>
      )}

      {tab === 'people' && (
        <div className="space-y-4">
          <div className={card}>
            <h3 className="text-xl font-semibold">How to read these dossiers</h3>
            <ul className="mt-2 space-y-2 text-sm text-slate-300">
              <li><strong className="text-emerald-300">Source badge</strong> — a role marked podcast canon plus Keeper portrayal comes from the recorded campaign; the appearance, voice and spoken lines are written here for your table.</li>
              <li><strong className="text-emerald-300">Spoiler badge</strong> — the first mystery only needs the first-hunt tier. Later tiers are Keeper background until the hunters earn them.</li>
              <li><strong>Knows</strong> is what the hunters can actually get out of the conversation. <strong>Will not give</strong> is the piece they should leave with, not a plot hole.</li>
              <li><strong>Two stat blocks</strong> — bystanders have no harm track in Monster of the Week, so they get a house-style threat note instead. Threats and allies get Harm capacity, Armour, attacks and a weakness. A collapsed D&amp;D 5e conversion sits under every card for the D&amp;D dashboard.</li>
              <li>Every quoted line is original writing for this app. None of it is transcribed from the podcast.</li>
            </ul>
          </div>
          <label className="block text-sm font-semibold" htmlFor="motw-search">Search NPCs</label>
          <input id="motw-search" type="search" value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Filter by name, role, place, clue or voice…" className="w-full rounded-lg border border-gray-600 bg-gray-800 px-4 py-3" />
          <div className="flex flex-wrap items-center gap-2">
            {['All', ...NPC_GROUPS].map(name => (
              <button key={name} type="button" aria-pressed={group === name}
                onClick={() => setGroup(name)}
                className={'rounded-full border px-3 py-1.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-300 ' +
                  (group === name ? 'border-emerald-400 bg-emerald-900 text-emerald-100' : 'border-slate-600 bg-gray-800 text-gray-300 hover:bg-gray-700')}>
                {name}
              </button>
            ))}
            <button type="button" aria-pressed={showWider} onClick={() => setShowWider(value => !value)}
              className={'rounded-full border px-3 py-1.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-300 ' +
                (showWider ? 'border-amber-400 bg-amber-900/60 text-amber-100' : 'border-slate-600 bg-gray-800 text-gray-300 hover:bg-gray-700')}>
              {showWider ? 'Hiding nothing' : 'Show later-campaign cast'}
            </button>
            <span className="text-xs text-slate-400">Showing {visibleNpcs.length} of {NPCS.length} dossiers</span>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {visibleNpcs.map(person => (
              <article key={person.id} className={card + ' flex flex-col'}>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full border border-emerald-700 bg-emerald-950/60 px-2.5 py-1 font-semibold uppercase tracking-wide text-emerald-200">{person.role}</span>
                  <span className="rounded-full border border-slate-600 bg-slate-900 px-2.5 py-1 text-slate-300">{person.where}</span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full border border-emerald-800 px-2.5 py-1 text-emerald-300">{CANON_BADGE[person.canon] ?? person.canon}</span>
                  <span className="rounded-full border border-slate-700 px-2.5 py-1 text-slate-400">{SPOILER_BADGE[person.spoiler] ?? person.spoiler}</span>
                  <span className="rounded-full border border-slate-700 px-2.5 py-1 text-slate-400">{person.stage}</span>
                </div>
                <h3 className="mt-3 text-xl font-semibold">{person.name}</h3>
                <p className="mt-1 text-sm leading-6 text-gray-300">{person.glance}</p>
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  <span className="rounded-md border border-emerald-800 bg-emerald-950/40 px-2 py-1 text-emerald-200">
                    MotW: {person.motw.kind} · {person.motw.harm}{person.motw.kind === 'Bystander' ? '' : ' · Armour ' + person.motw.armour.split(' ')[0]}
                  </span>
                  <span className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-slate-300">
                    5e: CR {person.fifth.cr} · AC {person.fifth.ac} · {person.fifth.hp} HP
                  </span>
                </div>

                <dl className="mt-3 space-y-3 text-sm">
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-emerald-300">Wants</dt>
                    <dd className="mt-0.5 text-slate-200">{person.wants}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-emerald-300">Voice and manner</dt>
                    <dd className="mt-0.5 text-slate-300">{person.voice}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-emerald-300">Knows</dt>
                    <dd className="mt-0.5">
                      <ul className="list-disc space-y-1 pl-5 text-slate-300">
                        {person.knows.map(item => <li key={item}>{item}</li>)}
                      </ul>
                    </dd>
                  </div>
                </dl>

                <details className="mt-3 rounded-lg border border-slate-700 bg-gray-900/60 p-3 text-sm">
                  <summary className="cursor-pointer font-semibold text-emerald-200">Keeper dossier and full stat blocks</summary>
                  <div className="mt-3 space-y-3 text-slate-300">
                    <p><strong className="text-gray-100">At the table:</strong> {person.appearance}</p>
                    <p><strong className="text-gray-100">Will not give:</strong> {person.limits}</p>
                    <p><strong className="text-gray-100">Relationships:</strong> {person.relationships}</p>
                    <p><strong className="text-gray-100">Established in the campaign:</strong> {person.canonNote}</p>
                    <div>
                      <strong className="text-gray-100">If the hunters…</strong>
                      <ul className="mt-1 space-y-1.5">
                        {person.branches.map(branch => (
                          <li key={branch.when}><em className="text-emerald-200">{branch.when}</em> — {branch.then}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-lg border border-emerald-800 bg-emerald-950/30 p-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-emerald-300">Monster of the Week block · Keeper homebrew</p>
                      <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">
                        <div>
                          <dt className="text-xs text-slate-400">Type</dt>
                          <dd>{person.motw.kind}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-slate-400">Harm capacity</dt>
                          <dd>{person.motw.harm}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-slate-400">Armour</dt>
                          <dd>{person.motw.armour}</dd>
                        </div>
                      </dl>
                      {person.motw.attacks.length > 0 && (
                        <p className="mt-2 text-sm"><strong className="text-gray-100">Attacks:</strong> {person.motw.attacks.join('; ')}</p>
                      )}
                      {person.motw.powers.length > 0 && (
                        <div className="mt-2 text-sm">
                          <strong className="text-gray-100">Powers:</strong>
                          <ul className="mt-1 list-disc space-y-1 pl-5">
                            {person.motw.powers.map(power => <li key={power}>{power}</li>)}
                          </ul>
                        </div>
                      )}
                      {person.motw.weakness && (
                        <p className="mt-2 text-sm"><strong className="text-gray-100">Weakness:</strong> {person.motw.weakness}</p>
                      )}
                      <p className="mt-2 text-sm text-slate-300">{person.motw.guidance}</p>
                      <p className="mt-1 text-xs text-slate-400">Homebrew guidance, not an official Monster of the Week stat block and not podcast canon.</p>
                    </div>

                    <details className="rounded-lg border border-slate-700 bg-slate-950/70 p-3">
                      <summary className="cursor-pointer font-semibold text-slate-200">D&amp;D 5e conversion (optional)</summary>
                      <div className="mt-2 space-y-2 text-slate-300">
                        <p className="text-xs text-slate-400">{person.fifth.role} · for the D&amp;D dashboard only; this Amnesty page runs Monster of the Week.</p>
                        <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
                          <div><dt className="text-xs text-slate-400">CR</dt><dd>{person.fifth.cr}</dd></div>
                          <div><dt className="text-xs text-slate-400">AC</dt><dd>{person.fifth.ac}</dd></div>
                          <div><dt className="text-xs text-slate-400">HP</dt><dd>{person.fifth.hp}</dd></div>
                          <div><dt className="text-xs text-slate-400">Speed</dt><dd>{person.fifth.speed}</dd></div>
                          <div className="col-span-2 sm:col-span-3">
                            <dt className="text-xs text-slate-400">Abilities</dt>
                            <dd className="flex flex-wrap gap-x-3">
                              {ABILITIES.map(ability => (
                                <span key={ability}>{ability.toUpperCase()} {person.fifth.abilities[ability]} ({abilityMod(person.fifth.abilities[ability])})</span>
                              ))}
                            </dd>
                          </div>
                          <div className="col-span-2 sm:col-span-3">
                            <dt className="text-xs text-slate-400">Senses and languages</dt>
                            <dd>{person.fifth.senses} · {person.fifth.languages}</dd>
                          </div>
                        </dl>
                        {person.fifth.traits.map(trait => (
                          <p key={trait}><strong className="text-gray-100">Trait:</strong> {trait}</p>
                        ))}
                        <div>
                          <strong className="text-gray-100">Actions</strong>
                          <ul className="mt-1 space-y-1">
                            {person.fifth.actions.map(action => (
                              <li key={action.name}><strong>{action.name}.</strong> {action.text}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </details>

                    <p className="rounded border-l-4 border-amber-600 bg-amber-950/30 p-3 text-amber-100">
                      <strong>Keeper caution:</strong> {person.caution}
                    </p>
                  </div>
                </details>

                <div className="mt-3 space-y-2">
                  {person.lines.map(line => <p key={line} className="rounded-lg bg-gray-900 p-3 text-sm italic">“{line}”</p>)}
                  <p className="text-xs text-gray-400">Original dialogue for your table, not a podcast transcript.</p>
                </div>
              </article>
            ))}
          </div>
          {visibleNpcs.length === 0 && (
            <p className="text-sm text-slate-400">No dossier matches that filter. Try a place, a role, a voice or a clue.</p>
          )}
        </div>
      )}

      {tab === 'places' && (
        <div className="space-y-4">
          <label className="block text-sm font-semibold" htmlFor="motw-search">Search locations</label>
          <input id="motw-search" type="search" value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Filter by name, type or discovery…" className="w-full rounded-lg border border-gray-600 bg-gray-800 px-4 py-3" />
          <div className="grid gap-4 md:grid-cols-2">
            {PLACES.filter(place => filtered(place.name + place.type + place.discover)).map(place => (
              <article key={place.name} className={card}>
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-300">{place.type}</p>
                <h3 className="mt-1 text-xl font-semibold">{place.name}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-300">{place.description}</p>
                <p className="mt-3 text-sm"><strong>Possible discoveries:</strong> {place.discover}</p>
                <details className="mt-3 rounded-lg border border-slate-700 p-3 text-sm">
                  <summary className="cursor-pointer font-semibold">Keeper-only context</summary>
                  <p className="mt-2 text-slate-300">{place.spoiler}</p>
                </details>
              </article>
            ))}
          </div>
        </div>
      )}

      {tab === 'countdown' && (
        <div className={card}>
          <h3 className="text-xl font-semibold">Monster of the Week countdown</h3>
          <p className="mt-2 text-sm text-slate-300">This is the bad future if the hunters do nothing. The stages are homebrew Keeper preparation, not the original episode script. Advance for meaningful fictional time or consequences, never automatically after every missed roll.</p>
          <div className="mt-5 grid gap-3 md:grid-cols-2">
            {COUNTDOWN.map((stage, i) => (
              <button type="button" key={stage.title} aria-pressed={state.countdown === i}
                onClick={() => setState(prev => ({ ...prev, countdown: i }))}
                className={'rounded-lg border p-4 text-left focus:outline-none focus:ring-2 focus:ring-emerald-300 ' +
                  (i === state.countdown ? 'border-emerald-400 bg-emerald-950' : 'border-slate-700 bg-slate-900 hover:bg-slate-800')}>
                <span className="block text-lg font-semibold">{i + 1}. {stage.title}</span>
                <span className="mt-2 block text-sm text-slate-300">{stage.event}</span>
              </button>
            ))}
          </div>
          <p className="mt-4 text-sm text-emerald-200">Current stage: <strong>{COUNTDOWN[state.countdown].title}</strong>. Let successful player choices prevent or change later events.</p>
        </div>
      )}

      {tab === 'library' && (
        <div className="space-y-4">
          <div className={card}>
            <h3 className="text-xl font-semibold">Full research and original sources</h3>
            <p className="mt-1 text-sm text-slate-300">The quick-reference cards above are intentionally concise. Open the complete studies for detailed descriptions, episode evidence, dozens of NPCs and places, and full-series spoilers.</p>
          </div>
          {DOCUMENTS.map(d => <div key={d.file} className={card}>
            <h3 className="font-semibold">{d.title}</h3>
            <p className="mt-1 text-sm text-slate-300">{d.summary}</p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => { setOpenDoc(openDoc === d.file ? null : d.file); setDocText('Loading document…'); }}
                aria-expanded={openDoc === d.file} className={action}>
                {openDoc === d.file ? 'Close reader' : 'Read inside the app'}
              </button>
              <a href={import.meta.env.BASE_URL + 'research/' + d.file} target="_blank" rel="noreferrer" className="text-sm text-emerald-300 underline underline-offset-4">Open complete Markdown ↗</a>
              <a href={ROOT + d.file} target="_blank" rel="noreferrer" className="text-sm text-gray-300 underline underline-offset-4">View on GitHub ↗</a>
            </div>
            {openDoc === d.file && (
              <div className="mt-4 rounded-lg border border-slate-600 bg-slate-950 p-4">
                <p className="mb-2 text-xs text-emerald-300">Full source document • searchable using your browser's Find function</p>
                <pre className="max-h-[65vh] overflow-auto whitespace-pre-wrap break-words font-sans text-sm leading-6 text-slate-200" tabIndex={0}>{docText}</pre>
              </div>
            )}
          </div>)}
          <div className={card}>
            <h3 className="font-semibold">Official playbooks and original episodes</h3>
            <p className="mt-2 text-sm">Use <a className="text-emerald-300 underline" href={PLAYBOOKS} target="_blank" rel="noreferrer">Evil Hat's official Monster of the Week downloads</a> for move wording, playbooks and Keeper sheets.</p>
            <p className="mt-2 text-sm">Listen to the <a className="text-emerald-300 underline" href="https://maximumfun.org/tazamnesty/" target="_blank" rel="noreferrer">official Amnesty campaign</a> for exact recorded scenes. Later-series cosmology must remain a Keeper secret until discovered.</p>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-700 bg-slate-950 p-4 text-xs text-slate-400">
        Unofficial tabletop fan reference. The campaign's exact 2018 date and incident minutes are table continuity, not confirmed podcast facts.
        Notes and checked clues are saved locally in this browser, not synced across devices. This section does not alter the existing D&amp;D campaign data.
      </div>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <button type="button" className={action} onClick={() => setShowSpoilers(v => !v)} aria-expanded={showSpoilers}>
          {showSpoilers ? 'Hide' : 'Show'} full-campaign Keeper secret
        </button>
        {showSpoilers && <p className="max-w-3xl text-slate-300">
          Finale spoiler: Locus Prime's Reconciliation project created an engineered conflict between Earth and Sylvain.
          The Beast is not evidence that innocent Sylphs have declared war. Do not tell the hunters this during the first mystery.
        </p>}
      </div>
    </section>
  );
}
