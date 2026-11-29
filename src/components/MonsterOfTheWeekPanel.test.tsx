// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MonsterOfTheWeekPanel } from './MonsterOfTheWeekPanel';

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
});
