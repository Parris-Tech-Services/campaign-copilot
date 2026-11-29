// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MonsterOfTheWeekPanel } from './MonsterOfTheWeekPanel';
import npcData from '../data/amnestyNpcs.json';

describe('Monster of the Week Keeper workspace', () => {
  beforeEach(() => window.localStorage.clear());

  it('renders the locked campaign anchor and three independent hunters', () => {
    const page = renderToStaticMarkup(<MonsterOfTheWeekPanel />);
    expect(page).toContain('Hunt for the Beast');
    expect(page).toContain('Friday, 24 August 2018');
    expect(page).toContain('Pigeon and Pete');
    expect(page).toContain('Dylan');
    expect(page).toContain('Gilbert');
    expect(page).toContain('Josh');
    expect(page).toContain('not');
    expect(page).toContain('Start all three hunters together');
  });

  it('survives a malformed saved session without crashing', () => {
    window.localStorage.setItem('campaign-copilot-motw-amnesty-v1', 'not valid JSON');
    const page = renderToStaticMarkup(<MonsterOfTheWeekPanel />);
    expect(page).toContain('0/8');
    expect(page).toContain('Countdown: Day');
  });

  it('renders a legitimate saved countdown and discovered clues', () => {
    window.localStorage.setItem('campaign-copilot-motw-amnesty-v1', JSON.stringify({
      discovered: ['fire', 'slime'],
      countdown: 2,
      notes: 'Our hunters have found the campsite.',
      playerNotes: { Dylan: 'Flake', Josh: 'Visitor', Gilbert: 'Mundane' },
    }));
    const page = renderToStaticMarkup(<MonsterOfTheWeekPanel />);
    expect(page).toContain('2/8');
    expect(page).toContain('Countdown: Sunset');
    expect(page).toContain('Mundane');
    expect(page).toContain('Our hunters have found the campsite.');
  });

  it('documents every dossier field so the NPC tab stays detailed', () => {
    const dossiers = npcData.npcs;
    expect(dossiers.length).toBeGreaterThanOrEqual(20);
    expect(new Set(dossiers.map(n => n.id)).size).toBe(dossiers.length);
    for (const dossier of dossiers) {
      expect(dossier.name.length).toBeGreaterThan(1);
      expect(dossier.wants.length).toBeGreaterThan(20);
      expect(dossier.voice.length).toBeGreaterThan(20);
      expect(dossier.appearance.length).toBeGreaterThan(20);
      expect(dossier.limits.length).toBeGreaterThan(10);
      expect(dossier.canonNote.length).toBeGreaterThan(20);
      expect(dossier.caution.length).toBeGreaterThan(10);
      expect(dossier.knows.length).toBeGreaterThanOrEqual(2);
      expect(dossier.branches.length).toBeGreaterThanOrEqual(2);
      expect(dossier.lines.length).toBeGreaterThanOrEqual(2);
      expect(['podcast', 'mixed', 'keeper']).toContain(dossier.canon);
      expect(['hunt', 'early', 'later']).toContain(dossier.spoiler);
      expect(dossier.motw.kind.length).toBeGreaterThan(3);
      expect(dossier.motw.harm.length).toBeGreaterThan(3);
      expect(dossier.motw.armour.length).toBeGreaterThan(0);
      expect(dossier.motw.guidance.length).toBeGreaterThan(20);
      expect(Array.isArray(dossier.motw.attacks)).toBe(true);
      expect(Array.isArray(dossier.motw.powers)).toBe(true);
      expect(dossier.fifth.ac).toBeGreaterThan(9);
      expect(dossier.fifth.hp).toMatch(/\d+/);
      expect(dossier.fifth.cr).toMatch(/\d/);
      expect(Object.keys(dossier.fifth.abilities).sort()).toEqual(['cha', 'con', 'dex', 'int', 'str', 'wis']);
      expect(dossier.fifth.traits.length).toBeGreaterThanOrEqual(1);
      expect(dossier.fifth.actions.length).toBeGreaterThanOrEqual(1);
      for (const branch of dossier.branches) {
        expect(branch.when.length).toBeGreaterThan(5);
        expect(branch.then.length).toBeGreaterThan(10);
      }
    }
  });

  it('ships detailed NPC cards in the rendered workspace', () => {
    const page = renderToStaticMarkup(<MonsterOfTheWeekPanel initialTab="people" />);
    expect(page).toContain('Search NPCs');
    expect(page).toContain('How to read these dossiers');
    expect(page).toContain('Keeper dossier');
    expect(page).toContain('Pigeon Wilson');
    expect(page).toContain('Amnesty Lodge');
    expect(page).toContain('Podcast canon + Keeper portrayal');
    expect(page).toContain('Original dialogue for your table, not a podcast transcript.');
    expect(page).toContain('Harm capacity');
    expect(page).toContain('Monster of the Week block');
    expect(page).toContain('D&amp;D 5e conversion');
    expect(page).toContain('Homebrew guidance, not an official Monster of the Week stat block');
  });
});
