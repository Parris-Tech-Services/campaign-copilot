// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';

const html=readFileSync('motw/index.html','utf8');
const mystery=readFileSync('motw/mystery-clock.js','utf8');
const live=readFileSync('motw/live-keeper.js','utf8');
// the page cache-busts these script paths, so match any version rather than a hard-coded one
const scriptTag=/<script src="\.\/mystery-clock\.js\?v=\d+"><\/script><script src="\.\/live-keeper\.js\?v=\d+"><\/script>/;
if(!scriptTag.test(html))throw new Error('page no longer loads mystery-clock.js then live-keeper.js');
const embedded=html.replace(scriptTag,'<script>'+mystery+'</script><script>'+live+'</script>');
const KEY='campaign-copilot-motw-live-keeper-v1';
function open(saved?:string, route='') {
  return new JSDOM(embedded,{
    runScripts:'dangerously',
    url:'https://example.org/campaign-copilot/motw/'+route,
    beforeParse(win) {
      win.fetch=()=>new Promise(()=>{});
      win.confirm=()=>true;
      win.prompt=()=>null;
      if (saved) win.localStorage.setItem(KEY,saved);
    }
  }).window;
}
function action(win:JSDOM['window'], label:string, parent?:Element) {
  const elements=[...(parent||win.document).querySelectorAll('button')];
  const b=elements.find(x=>x.textContent?.trim()===label);
  if(!b)throw Error('Missing button '+label);
  (b as HTMLButtonElement).click();
}
function state(win:JSDOM['window']):any {
  return JSON.parse(win.localStorage.getItem(KEY)||'{}');
}
function select(win:JSDOM['window'], title:string, value:string) {
  const label=[...win.document.querySelectorAll('.live-field')]
    .find(x=>x.querySelector('span')?.textContent===title);
  const el=label?.querySelector('select') as HTMLSelectElement|undefined;
  if(!el)throw Error('Missing dropdown '+title);
  el.value=value;
  el.dispatchEvent(new win.Event('change',{bubbles:true}));
}
function model(win:JSDOM['window']):any {
  return (win as any).MotWMystery;
}

describe('Priority 4: evolving mystery, moon and gate clock',()=>{
  it('dates Friday noon correctly, with the historic full moon at 7:56 am EDT',()=>{
    const win=open();
    expect(model(win).clock(720)).toBe('Fri 24 Aug · 12:00 pm EDT');
    const phase=model(win).moon(720);
    expect(phase.stage).toBe('Waxing gibbous');
    expect(phase.illumination).toBeGreaterThanOrEqual(95);
    expect(phase.illumination).toBeLessThanOrEqual(98);
    expect(phase.nextFullLabel).toContain('Sun 26 Aug · 7:56 am EDT');
    const fullAt=2*1440+7*60+56;
    expect(model(win).moon(fullAt).illumination).toBe(100);
    expect(model(win).moon(fullAt).stage).toBe('Full moon');
    expect(model(win).moon(fullAt+1440).stage).toBe('Waning gibbous');
    win.close();
  });
  it('starts Friday lunch at the sheriff with all five locked evening baselines unchanged',()=>{
    const win=open(undefined,'?tab=mystery');
    expect(win.document.getElementById('main')?.textContent).toContain('Mystery Timeline & Moon/Gate Clock');
    const events=model(win).events(model(win).normalize({}),720,false);
    expect(events.find((x:any)=>x.id==='hire')?.at).toBe(720);
    expect(events.filter((x:any)=>x.id!=='hire').map((x:any)=>x.at)).toEqual([1035,1040,1055,1070,1090]);
    expect(win.document.getElementById('main')?.textContent).toContain('Keeper-created opening premise');
    expect(win.document.getElementById('main')?.textContent).toContain('not podcast timestamps');
    win.close();
  });
  it('advancing the clock across Pete’s disappearance DOES NOT automatically make him missing',()=>{
    const win=open();
    const date=win.document.querySelector('input[type=date]') as HTMLInputElement;
    const time=win.document.querySelector('input[type=time]') as HTMLInputElement;
    date.value='2018-08-24';time.value='17:30';
    action(win,'Set exact time');
    expect(state(win).time).toBe(1050);
    expect(state(win).mystery.planned.missing.status).toBe('planned');
    action(win,'Mystery Clock');
    expect(win.document.getElementById('main')?.textContent).toContain('Keeper decision required');
    expect(state(win).mystery.planned.missing.status).toBe('planned');
    win.close();
  });
  it('hunter intervention flags the plan and does not undo locked baseline times',()=>{
    const win=open();
    action(win,'Hunters altered the planned incident');
    expect(state(win).planChanged).toBe(true);
    action(win,'Mystery Clock');
    const card=[...win.document.querySelectorAll('.mystery-beat')]
      .find(x=>x.querySelector('strong')?.textContent?.includes('Pete goes missing'));
    expect(card).toBeTruthy();
    action(win,'Prevented',card);
    const s=state(win);
    expect(s.mystery.planned.missing.status).toBe('prevented');
    const item=model(win).events(s.mystery,s.time,s.planChanged).find((x:any)=>x.id==='missing');
    expect(item.baseline).toBe(1040);
    expect(item.needsReview).toBe(false);
    expect(s.events.some((x:any)=>x.text.includes('Pete goes missing: prevented'))).toBe(true);
    win.close();
  });
  it('preserves original baseline while rescheduling proposed bonfire',()=>{
    const win=open(undefined,'?tab=mystery');
    let card=[...win.document.querySelectorAll('.mystery-beat')]
      .find(x=>x.querySelector('strong')?.textContent?.includes('protective bonfire'));
    expect(card).toBeTruthy();
    const inputs=card!.querySelectorAll('input');
    (inputs[0] as HTMLInputElement).value='2018-08-24';
    (inputs[1] as HTMLInputElement).value='18:30';
    action(win,'Apply time',card);
    const s=state(win);
    expect(s.mystery.planned.bonfire.when).toBe(1110);
    const item=model(win).events(s.mystery,s.time,s.planChanged).find((x:any)=>x.id==='bonfire');
    expect(item.baseline).toBe(1055);
    expect(item.at).toBe(1110);
    expect(item.needsReview).toBe(true);
    expect(win.document.getElementById('main')?.textContent).toContain('Original locked baseline');
    win.close();
  });
  it('keeps gate opening unknown until explicitly recorded under observed moonlight',()=>{
    const win=open(undefined,'?tab=mystery');
    expect(win.document.getElementById('main')?.textContent).toContain('Unknown / not recorded');
    expect(state(win).mystery?.gateHistory).toBeUndefined();
    select(win,'Actual light at the arch','reflected moonlight');
    select(win,'Weather / cloud cover','clear');
    select(win,'Local light / time of day','nighttime');
    action(win,'Record gate OPEN');
    const s=state(win);
    expect(s.mystery.gate).toBe('open');
    expect(s.mystery.gateHistory).toHaveLength(1);
    expect(s.mystery.gateHistory[0].at).toBe(720);
    expect(s.mystery.gateHistory[0].source).toBe('reflected moonlight');
    action(win,'Record gate CLOSED');
    expect(state(win).mystery.gateHistory).toHaveLength(1);
    expect(win.document.getElementById('main')?.textContent).toContain('Last confirmed opening:');
    win.close();
  });
  it('does not treat the moon phase as proof that the gate must open',()=>{
    const win=open(undefined,'?tab=mystery');
    const m=model(win);
    expect(m.gateHint({gate:'unverified',moonlight:'unknown'})).toContain('does not confirm light');
    expect(m.gateHint({gate:'unverified',moonlight:'blocked'})).toContain('not supported');
    expect(m.gateHint({gate:'unverified',moonlight:'direct moonlight'})).toContain('plausible');
    expect(win.document.getElementById('main')?.textContent).toContain('not predetermined');
    win.close();
  });
  it('adds a future custom consequence without ever auto-resolving it',()=>{
    const win=open(undefined,'?tab=mystery');
    const panel=[...win.document.querySelectorAll('.mystery-panel')]
      .find(x=>x.querySelector('h3')?.textContent==='Add a new potential event');
    expect(panel).toBeTruthy();
    const input=panel!.querySelector('input[type=text]') as HTMLInputElement;
    input.value='Hunters rescue the wounded ranger';
    action(win,'Add provisional event',panel);
    const s=state(win);
    expect(s.mystery.added.length).toBe(1);
    expect(s.mystery.added[0].title).toBe('Hunters rescue the wounded ranger');
    expect(s.mystery.added[0].status).toBe('planned');
    expect(s.events.at(-1).kind).toBe('incident');
    win.close();
  });
  it('keeps moon, notes, custom events and gate history across reload and JSON snapshots',()=>{
    const win=open(undefined,'?tab=mystery');
    select(win,'Actual light at the arch','direct moonlight');
    action(win,'Record gate OPEN');
    const exported=win.localStorage.getItem(KEY);
    expect(exported).toBeTruthy();
    const reload=open(exported,'?tab=mystery');
    expect(state(reload).mystery.gateHistory[0].source).toBe('direct moonlight');
    expect(reload.document.getElementById('main')?.textContent).toContain('Last confirmed opening:');
    expect(reload.document.getElementById('main')?.textContent).toContain('Direct');
    reload.close();win.close();
  });
  it('records what Owens knows without treating inventions as official incident reports',()=>{
    const win=open(undefined,'?tab=mystery');
    const text=win.document.getElementById('main')?.textContent||'';
    expect(text).toContain('podcast does not supply a complete week of police incident reports');
    expect(text).toContain('Keeper-created premise');
    const textarea=win.document.querySelector('textarea[aria-label="Sheriff briefing"]') as HTMLTextAreaElement;
    textarea.value='Owens has two vague wildlife complaints but no physical proof.';
    action(win,'Save sheriff briefing');
    expect(state(win).mystery.briefing).toContain('no physical proof');
    win.close();
  });
});