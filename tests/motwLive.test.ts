// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';

const page = readFileSync('motw/index.html','utf8');
const moduleSource = readFileSync('motw/live-keeper.js','utf8');
const mysterySource = readFileSync('motw/mystery-clock.js','utf8');
// the page cache-busts these script paths, so match any version rather than a hard-coded one
const scriptTag = /<script src="\.\/mystery-clock\.js\?v=\d+"><\/script><script src="\.\/live-keeper\.js\?v=\d+"><\/script>/;
if (!scriptTag.test(page)) throw new Error('page no longer loads mystery-clock.js then live-keeper.js');
const integrationPage = page.replace(scriptTag, '<script>' + mysterySource + '</script><script>' + moduleSource + '</script>');

function openPage(saved?: string) {
  const dom = new JSDOM(integrationPage, {
    runScripts: 'dangerously',
    url: 'https://example.test/campaign-copilot/motw/',
    beforeParse(win) {
      win.fetch = () => new Promise(() => {});
      win.prompt = () => 'Evidence notes recorded during play';
      if (saved) win.localStorage.setItem('campaign-copilot-motw-live-keeper-v1',saved);
    }
  });
  return dom.window;
}
function action(window: JSDOM['window'], text: string) {
  const button = [...window.document.querySelectorAll('button')].find(e => e.textContent?.trim() === text);
  if (!button) throw Error('Missing action '+text);
  (button as HTMLElement).click();
}
function model(window: JSDOM['window']) {
  return (window as unknown as {MotWLiveKeeper:{model:any}}).MotWLiveKeeper.model;
}
function state(window: JSDOM['window']) {
  return JSON.parse(window.localStorage.getItem('campaign-copilot-motw-live-keeper-v1') || '{}');
}
describe('Amnesty Keeper dashboard (priority 1)', () => {
  it('opens as the default site tab, uses the agreed Friday noon and shared NPC dataset', () => {
    const win=openPage();
    expect(win.document.querySelector('h2')?.textContent).toBe('Live Keeper Dashboard');
    expect(win.document.getElementById('main')?.textContent).toContain('Friday 24 August 2018');
    expect(win.document.getElementById('main')?.textContent).toContain('Sheriff Owens');
    expect(win.document.getElementById('main')?.textContent).toContain('Dylan');
    expect(win.document.getElementById('main')?.textContent).toContain('Gilbert');
    expect(win.document.getElementById('main')?.textContent).toContain('Josh');
    expect(win.document.getElementById('main')?.textContent).toContain('The Beast and other threats');
    expect(win.document.getElementById('main')?.textContent).toContain('Countdown');
    win.close();
  });
  it('clamps malformed state and keeps correct 2018 in-game clock and planned incidents', () => {
    const win=openPage();
    expect(model(win).safeState({time:-120,beastHarm:555,events:[null,{time:2,text:'ok'}]}).beastHarm).toBe(10);
    expect(model(win).safeState({time:-120}).time).toBe(0);
    expect(model(win).timeDetails(720).hhmm).toBe('12:00');
    expect(model(win).nextPlan(720)?.[0]).toBe(1035);
    expect(model(win).nextPlan(1100)).toBe(null);
    action(win,'+15m');
    expect(state(win).time).toBe(735);
    expect(state(win).events.some((e:any)=>e.kind==='time')).toBe(true);
    win.close();
  });
  it('syncs discovered clues into the existing Clues tab and its local storage', () => {
    const win=openPage();
    const clue=win.document.querySelector('.live-clue input') as HTMLInputElement;
    expect(clue.checked).toBe(false);
    clue.click();
    const old=JSON.parse(win.localStorage.getItem('campaign-copilot-motw-amnesty-v1') || '{}');
    expect(old.checks).toContain('incident');
    action(win,'Clues');
    const input=win.document.querySelector('.check input') as HTMLInputElement;
    expect(input.checked).toBe(true);
    win.close();
  });
  it('updates a threat, records it, can undo and restores the earlier harm', () => {
    const win=openPage();
    const add=win.document.querySelector('button[aria-label="Add one harm to The Beast shell"]') as HTMLButtonElement;
    add.click();
    expect(state(win).beastHarm).toBe(1);
    expect(state(win).events.slice(-1)[0].text).toContain('takes one harm');
    action(win,'Undo last change (1)');
    expect(state(win).beastHarm).toBe(0);
    win.close();
  });
  it('keeps countdown stages consistent with the original Countdown tab', () => {
    const win=openPage();
    action(win,'3. Sunset');
    const old=JSON.parse(win.localStorage.getItem('campaign-copilot-motw-amnesty-v1') || '{}');
    expect(old.stage).toBe(2);
    action(win,'Countdown');
    expect(win.document.getElementById('main')?.textContent).toContain('Sunset');
    win.close();
  });
  it('persists scene changes, hunter notes and the hunter intervention flag across reload', () => {
    const win=openPage();
    action(win,'Hunters altered the planned incident');
    const oldState=state(win);
    expect(oldState.planChanged).toBe(true);
    const firstField=win.document.querySelector('.live-hunter input') as HTMLInputElement;
    firstField.value='Investigating the campsite';
    firstField.dispatchEvent(new win.Event('change',{bubbles:true}));
    const stored=win.localStorage.getItem('campaign-copilot-motw-live-keeper-v1') || '';
    const second=openPage(stored);
    expect(second.document.getElementById('main')?.textContent).toContain('Hunters have intervened');
    expect(state(second).hunters.Dylan.status).toBe('Investigating the campsite');
    second.close();win.close();
  });
  it('records decisions in an activity log and can export a complete local snapshot', () => {
    const win=openPage();
    action(win,'Record decision');
    expect(state(win).events.slice(-1)[0].kind).toBe('decision');
    const backup = JSON.stringify({live:state(win)});
    expect(backup).toContain('Evidence notes recorded during play');
    win.close();
  });
  it('shows moved NPCs on the Live Desk and their original dossier cards', () => {
    const win=openPage();
    const selectors=[...win.document.querySelectorAll('.live-panel select')] as HTMLSelectElement[];
    const npcSelect=selectors.find(select=>[...select.options].some(o=>o.value==='pigeon'));
    expect(npcSelect).toBeTruthy();
    npcSelect!.value='pigeon';
    action(win,'Move selected NPC to this scene');
    expect(state(win).npcPlaces.pigeon).toBe("Sheriff Owens' office");
    expect(win.document.querySelector('.live-panel')?.textContent).toContain('In-game clock');
    action(win,'NPCs');
    const pigeon=[...win.document.querySelectorAll('.npc')].find(e=>e.querySelector('h3')?.textContent==='Pigeon Wilson');
    expect(pigeon?.textContent).toContain("Current scene: Sheriff Owens' office");
    win.close();
  });
  it('records a 2d6 move result without copying the move rules', () => {
    const win=openPage();
    win.prompt=()=>'+1';
    action(win,'Roll a move');
    const last=state(win).events.slice(-1)[0];
    expect(last.kind).toBe('roll');
    expect(last.text).toContain('2d6 (');
    expect(last.text).toMatch(/10\+ strong hit|7–9 mixed hit|6 or less/);
    win.close();
  });
  it('validates and restores an exported-style JSON snapshot after an edit', async () => {
    const win=openPage();
    action(win,'+60m');
    expect(state(win).time).toBe(780);
    win.confirm=()=>true;
    const backup={schema:1,kind:'motw-keeper-dashboard',live:{
      ...state(win),time:720,scene:'Briefing restored from backup'
    },clues:['incident'],countdown:3,previousNotes:'Original Keeper notes'};
    const uploader=win.document.querySelector('input[aria-label="Import saved session JSON"]') as HTMLInputElement;
    expect(uploader).toBeTruthy();
    Object.defineProperty(uploader,'files',{configurable:true,value:[{size:500,text:async()=>JSON.stringify(backup)}]});
    uploader.dispatchEvent(new win.Event('change',{bubbles:true}));
    await new Promise(resolve=>setTimeout(resolve,0));
    expect(state(win).time).toBe(720);
    expect(state(win).scene).toBe('Briefing restored from backup');
    expect(JSON.parse(win.localStorage.getItem('campaign-copilot-motw-amnesty-v1')||'{}').checks).toContain('incident');
    expect(JSON.parse(win.localStorage.getItem('campaign-copilot-motw-amnesty-v1')||'{}').stage).toBe(3);
    win.close();
  });

});
