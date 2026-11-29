// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';

const page = readFileSync('motw/index.html', 'utf8');
const atlasJson = readFileSync('motw/maps/kepler-maps.json', 'utf8');
const atlasData = JSON.parse(atlasJson);
const mapFiles = ['kepler-region', 'kepler-town', 'kepler-hunt'];
const svgs: Record<string, string> = Object.fromEntries(
  mapFiles.map(name => [`${name}.svg`, readFileSync(`motw/maps/${name}.svg`, 'utf8')]),
);

function openPage() {
  const dom = new JSDOM(page, {
    runScripts: 'dangerously',
    url: 'https://example.test/campaign-copilot/motw/',
    pretendToBeVisual: true,
    beforeParse(window) {
      window.fetch = ((url: string) => {
        const name = String(url).split('/').pop() as string;
        const body = name === 'kepler-maps.json' ? atlasJson : svgs[name];
        return Promise.resolve({
          ok: Boolean(body),
          status: body ? 200 : 404,
          text: () => Promise.resolve(body ?? ''),
          json: () => Promise.resolve(JSON.parse(body ?? '{}')),
        });
      }) as unknown as typeof window.fetch;
    },
  });
  return dom.window;
}

const settle = () => new Promise(resolve => setTimeout(resolve, 40));

async function waitFor(check: () => boolean, label: string) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (check()) return;
    await settle();
  }
  throw new Error(`Timed out waiting for ${label}`);
}

function clickText(window: JSDOM['window'], text: string) {
  const button = [...window.document.querySelectorAll('button')]
    .find(candidate => candidate.textContent?.trim() === text || candidate.textContent?.includes(text));
  if (!button) throw new Error(`Missing button: ${text}`);
  button.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
}

const holder = (window: JSDOM['window']) => window.document.getElementById('atlas-holder');
const panel = (window: JSDOM['window']) => window.document.getElementById('atlas-panel');

describe('Kepler atlas', () => {
  it('ships three maps whose markers match the place data', () => {
    for (const map of atlasData.maps) {
      const svg = svgs[`${map.file.replace('maps/', '')}`];
      expect(svg).toBeTruthy();
      const markerCount = svg.match(/data-place="/g) ?? [];
      expect(markerCount.length).toBe(map.places.length);
      expect(svg).toContain('<svg');
      expect(svg).toContain('class="contour');
    }
  });

  it('opens on the region map with clickable, labelled places', async () => {
    const window = openPage();
    clickText(window, 'Maps');
    await waitFor(() => Boolean(holder(window)?.querySelector('svg')), 'the atlas to render');

    const stage = holder(window);
    expect(stage?.querySelector('svg')).toBeTruthy();
    expect(stage?.querySelectorAll('.marker').length).toBe(10);
    expect(stage?.querySelectorAll('.contour').length).toBeGreaterThan(10);

    clickText(window, 'The stone gateway');
    await settle();
    expect(panel(window)?.querySelector('.atlas-title')?.textContent).toBe('The stone gateway');
    expect(panel(window)?.textContent).toContain('Evidence:');
    expect(panel(window)?.textContent).toContain('Keeper-only note');
    expect(panel(window)?.textContent).toContain('Vincent');
  });

  it('tracks discoveries in local storage and honours layer toggles', async () => {
    const window = openPage();
    clickText(window, 'Maps');
    await waitFor(() => Boolean(holder(window)?.querySelector('svg')), 'the atlas to render');
    clickText(window, 'The stone gateway');
    await waitFor(() => Boolean(panel(window)?.querySelector('.atlas-title')), 'the place panel');
    clickText(window, 'Mark discovered');
    await settle();
    const saved = window.localStorage.getItem('campaign-copilot-motw-atlas-v1') ?? '';
    expect(saved).toContain('region-gate');
    expect(holder(window)?.querySelector('.marker[data-place="region-gate"]')?.classList.contains('found')).toBe(true);

    const contours = [...window.document.querySelectorAll('.atlas-controls input')]
      .find(input => (input as HTMLInputElement).dataset.layer === 'contours') as HTMLInputElement;
    contours.checked = false;
    contours.dispatchEvent(new window.Event('change', { bubbles: true }));
    await settle();
    expect(holder(window)?.querySelector('svg')?.classList.contains('hide-contours')).toBe(true);
  });

  it('switches between the town and hunt maps and links into the NPC dossiers', async () => {
    const window = openPage();
    clickText(window, 'Maps');
    await waitFor(() => Boolean(holder(window)?.querySelector('svg')), 'the atlas to render');

    clickText(window, 'Riverside and Topside');
    await waitFor(() => holder(window)?.querySelectorAll('.marker').length === 15, 'the town map');
    expect(holder(window)?.querySelectorAll('.marker').length).toBe(15);
    expect(holder(window)?.querySelectorAll('.roof').length).toBeGreaterThan(10);

    clickText(window, 'forest, gate and Lodge');
    await waitFor(() => holder(window)?.querySelectorAll('.marker').length === 11, 'the hunt map');
    expect(holder(window)?.querySelectorAll('.marker').length).toBe(11);
    expect(holder(window)?.querySelector('.radius')).toBeTruthy();

    clickText(window, 'Lot 5');
    await waitFor(() => Boolean([...window.document.querySelectorAll('#atlas-panel .atlas-npc')].find(b => /Pigeon Wilson/.test(b.textContent ?? ''))), 'the Lot 5 panel');
    const pigeon = [...window.document.querySelectorAll('#atlas-panel .atlas-npc')]
      .find(button => /Pigeon Wilson/.test(button.textContent ?? ''));
    expect(pigeon).toBeTruthy();
    pigeon?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    await waitFor(() => (window.document.querySelector('input[aria-label="Search NPC dossiers"]') as HTMLInputElement | null)?.value === 'Pigeon Wilson', 'the NPC tab prefill');
    const search = window.document.querySelector('input[aria-label="Search NPC dossiers"]') as HTMLInputElement;
    expect(search?.value).toBe('Pigeon Wilson');
  });
});
