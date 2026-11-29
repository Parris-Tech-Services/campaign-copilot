// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import npcData from '../src/data/amnestyNpcs.json';

const page = readFileSync('motw/index.html', 'utf8');

function openKeeperPage() {
  const dom = new JSDOM(page, {
    runScripts: 'dangerously',
    url: 'https://example.test/campaign-copilot/motw/',
    beforeParse(window) {
      // jsdom has no fetch; the guide reader needs it, the dossier tab does not.
      window.fetch = () => new Promise(() => {});
    },
  });
  return dom.window;
}

function click(window: JSDOM['window'], goal: string, selector = '#tabs') {
  const button = [...window.document.querySelectorAll(selector + ' button')]
    .find(candidate => candidate.textContent?.trim() === goal);
  if (!button) throw new Error(`Missing button: ${goal}`);
  button.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
}

const titles = (window: JSDOM['window']) =>
  [...window.document.querySelectorAll('.npc h3')].map(heading => heading.textContent);

const coreCount = npcData.npcs.filter(npc => npc.tier !== 'wider' || npc.id === 'owens').length;

describe('standalone Amnesty page', () => {
  it('ships the same dossier data as the app module', () => {
    const inline = /\/\* NPC-DATA-START \*\/([\s\S]*?)\/\* NPC-DATA-END \*\//.exec(page)?.[1] ?? '';
    const literal = /var npcData=(.*);/s.exec(inline)?.[1];
    expect(literal).toBeTruthy();
    expect(JSON.parse(literal as string)).toEqual(npcData);
  });

  it('renders detailed dossiers instead of one-line NPC cards', () => {
    const window = openKeeperPage();
    click(window, 'NPCs');
    const { document } = window;
    const cards = [...document.querySelectorAll('.npc')];
    expect(cards.length).toBe(coreCount);
    expect(document.querySelectorAll('.npc > details').length).toBe(cards.length);
    expect(document.querySelector('.npc > details > summary')?.textContent).toBe('Keeper dossier and full stat blocks');
    expect(document.querySelector('.npc')?.textContent).toContain('Wants:');
    expect(document.querySelector('.npc')?.textContent).toContain('Voice and manner:');
    expect(document.querySelector('.npc')?.textContent).toContain('Knows:');
    expect(document.querySelector('.npc')?.querySelectorAll('blockquote').length).toBeGreaterThanOrEqual(2);
    expect(document.querySelector('.npc details')?.textContent).toContain('Keeper caution:');
    expect(document.querySelector('.npc')?.textContent).not.toContain('undefined');
    expect(document.querySelectorAll('.npc details .motw-block').length).toBe(cards.length);
    expect(document.querySelectorAll('.npc .stat-strip').length).toBe(cards.length);
    expect(document.querySelector('.npc .stat-strip')?.textContent).toContain('MotW:');
    expect(document.querySelector('.npc .stat-strip')?.textContent).toContain('5e: CR');
    expect(document.querySelector('.npc .motw-block')?.textContent).toContain('Harm capacity');
    expect(document.querySelector('.npc .fifth-block')?.textContent).toContain('D&D 5e conversion');
    expect(document.querySelector('.npc .fifth-block')?.textContent).toContain('Abilities');
  });

  it('gives threats numbers and bystanders a no-harm-track note', () => {
    const window = openKeeperPage();
    click(window, 'NPCs');
    const cards = [...window.document.querySelectorAll('.npc')] as HTMLElement[];
    const cardFor = (name: string) => cards.find(card => card.querySelector('h3')?.textContent === name);
    const beast = cardFor('The Beast');
    expect(beast?.textContent).toContain('10-harm');
    expect(beast?.textContent).toContain('Crushing claws');
    expect(beast?.textContent).toContain('Weakness:');
    const pigeon = cardFor('Pigeon Wilson');
    expect(pigeon?.textContent).toContain('No harm track');
    expect(pigeon?.textContent).not.toContain('Harm capacity: 4');
    expect(cardFor('Infected wildlife')?.textContent).toContain('3-harm');
  });

  it('filters by search, group and spoiler tier', () => {
    const window = openKeeperPage();
    click(window, 'NPCs');
    expect(titles(window)).not.toContain('Woodbridge');

    const search = window.document.querySelector('input[aria-label="Search NPC dossiers"]') as HTMLInputElement;
    search.value = 'bonfire';
    search.dispatchEvent(new window.Event('input', { bubbles: true }));
    expect(titles(window)).toContain('Pigeon Wilson');

    search.value = '10-harm';
    search.dispatchEvent(new window.Event('input', { bubbles: true }));
    expect(titles(window)).toEqual(['The Beast']);

    search.value = '';
    search.dispatchEvent(new window.Event('input', { bubbles: true }));
    click(window, 'Sylvain', '.filters');
    expect(titles(window)).toEqual(['Vincent']);

    click(window, 'Show later-campaign cast', '.filters');
    expect(titles(window)).toEqual(['Vincent', 'The Interpreter', 'Janelle', 'Woodbridge', 'Heathcliff']);

    click(window, 'All', '.filters');
    expect(window.document.querySelectorAll('.npc').length).toBe(npcData.npcs.length);
  });
  it('retains both research-based Kepler and Sylvain maps with active Mystery Clock navigation',()=>{
    const window=openKeeperPage();
    click(window,'Maps');
    const maps=[...window.document.querySelectorAll('.map-card img')] as HTMLImageElement[];
    expect(maps.length).toBe(2);
    expect(maps[0].src).toContain('kepler.svg');
    expect(maps[1].src).toContain('sylvain.svg');
    expect(window.document.getElementById('main')?.textContent).toContain('Map of Kepler, West Virginia');
    click(window,'Kepler');
    expect(window.document.getElementById('main')?.textContent).toContain('Map of Kepler, West Virginia');
    click(window,'Sylvain');
    expect(window.document.getElementById('main')?.textContent).toContain("Map of Sylvain's capital");
    window.close();
  });

});
