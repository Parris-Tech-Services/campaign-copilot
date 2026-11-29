// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';

const html=readFileSync('motw/index.html','utf8');
const mystery=readFileSync('motw/mystery-clock.js','utf8');
const live=readFileSync('motw/live-keeper.js','utf8');
const scriptTag=/<script src="\.\/mystery-clock\.js\?v=\d+"><\/script><script src="\.\/live-keeper\.js\?v=\d+"><\/script>/;
if(!scriptTag.test(html))throw new Error('page no longer loads mystery-clock.js then live-keeper.js');
const embedded=html.replace(scriptTag,'<script>'+mystery+'</script><script>'+live+'</script>');
const KEY='campaign-copilot-motw-live-keeper-v1';

interface Beat { id:string; title:string; note:string; status:string }
interface Plan { status:string; note:string }
interface Mystery { added?:Beat[]; planned:Record<string,Plan>; briefing:string; gate:string; gateHistory?:unknown[] }
interface Saved { time:number; planChanged:boolean; mystery:Mystery }
interface Model {
  events:(m:unknown,now:number,planChanged:boolean)=>Array<{ custom:boolean }>;
  normalize:(raw:unknown)=>unknown;
}

function open(route='') {
  return new JSDOM(embedded,{
    runScripts:'dangerously',
    url:'https://example.org/campaign-copilot/motw/'+route,
    beforeParse(win) {
      win.fetch=()=>new Promise(()=>{});
      win.confirm=()=>true;
      win.prompt=()=>null;
    }
  }).window;
}
function action(win:JSDOM['window'], label:string, parent?:Element) {
  const b=[...(parent||win.document).querySelectorAll('button')].find(x=>x.textContent?.trim()===label);
  if(!b)throw Error('Missing button '+label);
  (b as HTMLButtonElement).click();
}
function state(win:JSDOM['window']):Saved {
  return JSON.parse(win.localStorage.getItem(KEY)||'{}') as Saved;
}
function model(win:JSDOM['window']):Model {
  return (win as unknown as { MotWMystery:Model }).MotWMystery;
}
function main(win:JSDOM['window']):string {
  return win.document.getElementById('main')?.textContent||'';
}
function beats(win:JSDOM['window']):Beat[] {
  return state(win).mystery.added||[];
}

describe('Session 01 actual play is available but never assumed',()=>{
  it('offers the recorded-session card without seeding a single beat',()=>{
    const win=open('?tab=mystery');
    expect(main(win)).toContain('Session 01 — recorded actual play');
    expect(main(win)).toContain('not in this timeline yet');
    expect(state(win).mystery?.added).toBeUndefined();
    const events=model(win).events(model(win).normalize({}),720,false);
    expect(events.every(x=>!x.custom)).toBe(true);
    win.close();
  });

  it('loads the four played beats with their real outcomes, and is idempotent',()=>{
    const win=open('?tab=mystery');
    action(win,'Load Session 01 record into this timeline');
    const s=state(win);
    expect(beats(win).map(a=>a.id).sort()).toEqual([
      'custom-s1-detonation','custom-s1-directive','custom-s1-gate','custom-s1-warehouse'
    ]);
    beats(win).forEach(a=>expect(a.status).toBe('occurred'));
    const gate=beats(win).find(a=>a.id==='custom-s1-gate');
    expect(gate?.title).toContain('Explosives defeat the Beast');
    expect(gate?.note).toContain('fire weakness was never demonstrated');
    expect(s.mystery.planned.hire.status).toBe('altered');
    expect(s.planChanged).toBe(true);
    expect(s.mystery.briefing).toContain('Session 01 is recorded actual play');
    // the beats render as dated timeline entries, not just saved state
    expect(main(win)).toContain('Explosives defeat the Beast at the gate');
    expect(main(win)).toContain('Session 01 beats are in this timeline');
    // replaying the action must not duplicate the beats
    action(win,'Re-apply Session 01 outcomes');
    expect(beats(win)).toHaveLength(4);
    win.close();
  });

  it('leaves the campsite baselines, the gate record and player agency untouched',()=>{
    const win=open('?tab=mystery');
    action(win,'Load Session 01 record into this timeline');
    const s=state(win);
    ['beast','missing','bonfire','call','response'].forEach(id=>{
      expect(s.mystery.planned[id].status).toBe('planned');
    });
    expect(s.mystery.gate).toBe('unverified');
    expect(s.mystery.gateHistory).toHaveLength(0);
    expect(main(win)).toContain('condition of the gate is unknown');
    expect(main(win)).toContain('directive to eliminate Suzanne remains unresolved');
    expect(main(win)).toContain('assigns no NPC death');
    win.close();
  });

  it('ships the episode 2 prep tab',()=>{
    const win=open();
    const labels=[...win.document.querySelectorAll('button')].map(b=>b.textContent?.trim());
    expect(labels).toContain('Ep. 2 prep');
    win.close();
  });
});
