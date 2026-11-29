/* Evolving mystery clock for the Amnesty Keeper, priority 4.
   Timeline uses the Live Keeper's existing saved state; no parallel clock or notes store. */
(function () {
  'use strict';
  var START=Date.UTC(2018,7,24,4,0); // Friday midnight EDT in UTC
  var CIVIL=Date.UTC(2018,7,24,0,0); // local civil date/time encoded without UTC offset
  var FULL=Date.UTC(2018,7,26,11,56); // 2018-08-26 07:56 EDT, verified full moon
  var CYCLE=29.530588853*86400000;
  var MAX_TIME=60*1440; // first 60 days; all remain EDT in 2018
  var BASELINES=[
    {id:'hire',at:720,title:'Sheriff Owens briefs the three hunters',where:"Sheriff Owens' office",basis:'Keeper-created opening premise',hint:'Unusual animal complaints, not confirmed incident reports; Owens has no Beast or Sylvain knowledge.'},
    {id:'beast',at:1035,title:'Pigeon and Pete encounter the Beast',where:'Forest trails',basis:'Podcast incident; Keeper-chosen exact minute',hint:'Baseline only. If hunters avert the encounter, mark it prevented or altered.'},
    {id:'missing',at:1040,title:'Pete goes missing',where:'Forest trails',basis:'Podcast incident; Keeper-chosen exact minute',hint:'Do not assume Pete is dead. His fate is not preordained.'},
    {id:'bonfire',at:1055,title:'Pigeon lights the protective bonfire',where:'Park and Camp RV / Lot 5',basis:'Podcast incident; Keeper-chosen exact minute',hint:'A fire can be an investigative clue without being a scripted scene.'},
    {id:'call',at:1070,title:'Rangers receive the disturbance reports',where:'Ranger station',basis:'Podcast response; Keeper-chosen exact minute',hint:'If the original fire never happens, the report may differ or not occur.'},
    {id:'response',at:1090,title:'Default hunter/ranger response at Lot 5',where:'Park and Camp RV / Lot 5',basis:'Podcast Duck scene; optional new-hunter adaptation',hint:'Hunters can arrive earlier, later or not at all.'}
  ];
  /* Session 01 — recorded actual play (played Sunday 29 November 2026).
     These beats are NOT part of the fictional baseline and are never seeded
     automatically: the Keeper presses "Load Session 01 record". The minutes are
     dashboard proposals; the debrief records no in-world clock times. */
  var SESSION_1={
    played:'Sunday 29 November 2026',
    beats:[
      {id:'custom-s1-gate',at:1230,title:'Explosives defeat the Beast at the gate',where:'Stone gateway',
        note:'Actual play. The Beast was destroyed with explosives at the arch, so its fire weakness was never demonstrated in play. Proposed minute.'},
      {id:'custom-s1-directive',at:1260,title:'Homeworld directive: eliminate Suzanne',where:'Kepler',
        note:'Actual play. Still unresolved at session end. The Keeper does not settle this; the Visitor player does.'},
      {id:'custom-s1-warehouse',at:1280,title:'Warehouse: Suzanne and Crazy Dave found captive',where:"Crazy Dave's industrial-estate warehouse",
        note:'Actual play. The Visitor wore Suzanne’s face, Pete was knocked out, and no NPC death was assigned.'},
      {id:'custom-s1-detonation',at:1305,title:'Seized nuclear weapon detonates on the outskirts',where:'Van on the outskirts of Kepler',
        note:'Actual play. Disposal failed with federal authorities present; the hunters sheltered in the bunker. In-world end time unrecorded.'}
    ],
    hireNote:'Actual play: the hunters met Owens in a cafeteria/diner rather than his office, and Mama told him he could leave. The debrief records nothing else about the briefing.',
    briefing:'Session 01 is recorded actual play. Owens hired the three hunters, Mama revealed the Earth/Sylvain connection earlier than planned, and the Beast was destroyed with explosives at the gate. A seized nuclear weapon then detonated on the outskirts with federal authorities present, and the hunters sheltered in the warehouse bunker. No NPC death and no resolution of the Visitor directive is established.',
    blanks:[
      'Hunter names, sheets, playbooks, harm and XP',
      'Who else is in the bunker beyond the three hunters',
      'Amounts of gold and the nanoblade’s mechanical tags',
      'The in-world time the session ended',
      'Whether the Lot 5 campsite incident actually happened',
      'The condition of the gate after the blast'
    ]
  };
  var VALID_STATUS=['planned','occurred','altered','prevented'];
  var VALID_WEATHER=['unknown','clear','partly cloudy','overcast','storm'];
  var VALID_LIGHT=['unknown','direct moonlight','reflected moonlight','blocked'];
  var VALID_GATE=['unverified','open','closed'];
  var VALID_DAYLIGHT=['unrecorded','daylight','dusk / twilight','nighttime'];
  function str(v,max){return String(v==null?'':v).slice(0,max||400);}
  function num(v,lo,hi,fallback){var n=Number(v);return Number.isFinite(n)?Math.max(lo,Math.min(hi,Math.round(n))):fallback;}
  function atToDate(n) {return new Date(CIVIL+num(n,0,MAX_TIME,0)*60000);}
  function clockDate(d) {
    var weekday=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getUTCDay()];
    var h=d.getUTCHours(),min=String(d.getUTCMinutes()).padStart(2,'0');
    return weekday+' '+d.getUTCDate()+' '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getUTCMonth()]+' · '+((h+11)%12+1)+':'+min+(h>=12?' pm':' am')+' EDT';
  }
  function clock(n) {return clockDate(atToDate(n));}
  function clockOfUTC(ms) {return clockDate(new Date(ms-4*3600000));}
  function moon(minutes) {
    var instant=START+num(minutes,0,MAX_TIME,0)*60000;
    var cycles=(instant-FULL)/CYCLE;
    var nearest=Math.round(cycles);
    var offset=cycles-nearest; // -0.5 .. +0.5, 0 is the nearest full moon
    var illumination=Math.max(0,Math.min(100,Math.round((1+Math.cos(offset*2*Math.PI))*50)));
    var stage=Math.abs(offset)<0.025?'Full moon':Math.abs(offset)>0.475?'New moon':
      offset<0?(offset < -0.25?'Waxing crescent':'Waxing gibbous'):(offset>0.25?'Waning crescent':'Waning gibbous');
    var next=FULL+Math.ceil(cycles)*CYCLE;
    var full2018= next===FULL || Math.abs(next-FULL)<1000;
    return {
      stage:stage, illumination:illumination,
      nextFullAt:next,
      nextFullLabel:clockOfUTC(next)+(full2018?' (historical phase time)':' (estimated)'),
      isFirstFull:full2018,
      nearFull:illumination>=95,
      note:'Illumination and other phases use a simple synodic-cycle approximation, not a location-specific ephemeris. Moon position/rise/set are not calculated.'
    };
  }
  function emptyPlan(){return {status:'planned',when:null,note:''};}
  function normalize(raw) {
    var o=raw&&typeof raw==='object'?raw:{};
    var inputPlans=o.planned&&typeof o.planned==='object'?o.planned:{};
    var planned={};
    BASELINES.forEach(function(base){
      var p=inputPlans[base.id]&&typeof inputPlans[base.id]==='object'?inputPlans[base.id]:{};
      planned[base.id]={
        status:VALID_STATUS.includes(p.status)?p.status:'planned',
        when:p.when===null||p.when===undefined?null:num(p.when,0,MAX_TIME,base.at),
        note:str(p.note,1500)
      };
    });
    var added=Array.isArray(o.added)?o.added.slice(-50).filter(function(x){
      return x&&typeof x==='object'&&typeof x.title==='string'&&x.title.trim();
    }).map(function(x,i){return {
      id:/^custom-[0-9a-z-]{1,48}$/.test(String(x.id))?String(x.id):'custom-'+i,
      title:str(x.title,150),
      at:num(x.at,0,MAX_TIME,720),
      where:str(x.where,140),
      note:str(x.note,1500),
      status:VALID_STATUS.includes(x.status)?x.status:'planned'
    };}):[];
    var records=Array.isArray(o.gateHistory)?o.gateHistory.slice(-80).filter(function(x){
      return x&&Number.isFinite(Number(x.at));
    }).map(function(x){return {at:num(x.at,0,MAX_TIME,0),source:VALID_LIGHT.includes(x.source)?x.source:'unknown',note:str(x.note,200)}}).sort(function(a,b){return a.at-b.at;}):[];
    return {
      planned:planned, added:added,
      weather:VALID_WEATHER.includes(o.weather)?o.weather:'unknown',
      daylight:VALID_DAYLIGHT.includes(o.daylight)?o.daylight:'unrecorded',
      moonlight:VALID_LIGHT.includes(o.moonlight)?o.moonlight:'unknown',
      gate:VALID_GATE.includes(o.gate)?o.gate:'unverified',
      gateHistory:records,
      briefing:str(o.briefing===undefined?
        "Keeper premise: Owens contacted three investigators online. He has heard unusual wildlife complaints close to the woods and wants discreet help. No exact pre-Friday police reports are established by the podcast."
        :o.briefing,2500)
    };
  }
  function events(mystery,now,intervened) {
    var all=BASELINES.map(function(b){
      var p=mystery.planned[b.id]||emptyPlan();
      return {
        id:b.id,baseline:b.at,at:p.when===null?b.at:p.when,
        title:b.title,where:b.where,basis:b.basis,hint:b.hint,
        status:p.status,note:p.note,custom:false,
        needsReview:p.status==='planned'&&(now>= (p.when===null?b.at:p.when) || intervened)
      };
    });
    mystery.added.forEach(function(a){
      all.push({id:a.id,baseline:null,at:a.at,title:a.title,where:a.where,basis:'Keeper-created during play',
        hint:'You decide whether it occurs.',status:a.status,note:a.note,custom:true,
        needsReview:a.status==='planned'&&now>=a.at});
    });
    return all.sort(function(a,b){return a.at-b.at || a.title.localeCompare(b.title);});
  }
  function gateHint(m) {
    if(m.gate==='open') return 'Keeper recorded gate OPEN. Do not infer how long it stays open or an automatic close.';
    if(m.moonlight==='direct moonlight'||m.moonlight==='reflected moonlight')
      return 'You have confirmed real moonlight at the arch. Opening is plausible; record it only when the fiction actually establishes it.';
    if(m.moonlight==='blocked') return 'No real moonlight reaches the arch according to your observation; an opening is not supported yet.';
    return 'Moon phase does not confirm light at the stones. Check the actual sky, canopy, cloud and/or reflected moonlight.';
  }
  function E(parent,tag,content,cls){var x=document.createElement(tag);if(content!==undefined)x.textContent=String(content);if(cls)x.className=cls;if(parent)parent.appendChild(x);return x;}
  function B(parent,label,handler,cls){var b=E(parent,'button',label,cls||'live-action');b.type='button';b.addEventListener('click',handler);return b;}
  function selection(parent,title,value,options,fn){
    var label=E(parent,'label',undefined,'live-field');
    E(label,'span',title);
    var sel=E(label,'select');
    options.forEach(function(v){var o=E(sel,'option',v);o.value=v;});
    sel.value=value;sel.addEventListener('change',function(){fn(sel.value);});
    return sel;
  }
  function input(parent,title,value,handler,type){
    var label=E(parent,'label',undefined,'live-field');
    E(label,'span',title);
    var control=E(label,'input');control.type=type||'text';
    control.value=value;
    control.addEventListener('change',function(){handler(control.value);});
    return control;
  }
  function dateTimeInputs(parent,minutes,apply){
    var d=atToDate(minutes);
    var row=E(parent,'div',undefined,'live-inputrow');
    var date=input(row,'Date',d.toISOString().slice(0,10),function(){},'date');
    var time=input(row,'Time',d.toISOString().slice(11,16),function(){},'time');
    B(row,'Apply time',function(){
      var iso=date.value+'T'+time.value+':00Z';
      var t=Date.parse(iso);
      var n=Math.round((t-CIVIL)/60000);
      if(!Number.isFinite(t)||n<0||n>MAX_TIME){window.alert('Choose a valid date between 24 August and 23 October 2018 (EDT).');return;}
      apply(n);
    });
  }
  function card(parent,heading){var c=E(parent,'section',undefined,'card live-panel mystery-panel');E(c,'h3',heading);return c;}
  function modify(ctx,kind,label,fn){
    ctx.change(kind,label,function(state){
      state.mystery=normalize(state.mystery);
      fn(state.mystery,state);
    });
  }
  function planStatus(ctx,item,status){
    modify(ctx,'incident','Incident '+item.title+': '+status,function(m,s){
      if(item.custom){var a=m.added.find(function(x){return x.id===item.id;});if(a)a.status=status;}
      else {m.planned[item.id].status=status;}
      if(status==='altered'||status==='prevented')s.planChanged=true;
    });
  }
  function editPlan(ctx,item,newAt){
    modify(ctx,'incident','Replanned '+item.title+' for '+clock(newAt)+' (original continuity retained)',function(m,s){
      if(item.custom){var a=m.added.find(function(x){return x.id===item.id;});if(a)a.at=newAt;}
      else m.planned[item.id].when=newAt;
      s.planChanged=true;
    });
  }
  function editNote(ctx,item,value){
    modify(ctx,'incident','Edited note for '+item.title,function(m){
      if(item.custom){var a=m.added.find(function(x){return x.id===item.id;});if(a)a.note=str(value,1500);}
      else m.planned[item.id].note=str(value,1500);
    });
  }
  function session1Loaded(m){
    return m.added.some(function(a){return a.id==='custom-s1-detonation';});
  }
  function loadSession1(ctx){
    modify(ctx,'incident','Loaded the recorded Session 01 actual-play beats',function(m,s){
      SESSION_1.beats.forEach(function(beat){
        var existing=m.added.find(function(a){return a.id===beat.id;});
        if(existing){
          existing.at=beat.at;existing.title=beat.title;existing.where=beat.where;existing.note=beat.note;
          if(existing.status==='planned')existing.status='occurred';
        } else {
          m.added.push({id:beat.id,title:beat.title,at:beat.at,where:beat.where,note:beat.note,status:'occurred'});
        }
      });
      m.added=m.added.slice(-50);
      m.planned.hire.status='altered';
      if(!m.planned.hire.note)m.planned.hire.note=SESSION_1.hireNote;
      if(m.briefing.indexOf('Keeper premise: Owens contacted three investigators online')===0)m.briefing=SESSION_1.briefing;
      s.planChanged=true;
    });
  }
  function compact(parent,ctx) {
    var state=ctx.getState(),m=normalize(state.mystery),phase=moon(state.time);
    var panel=card(parent,'Moon & mystery • quick view');
    var chips=E(panel,'div',undefined,'live-metrics');
    E(chips,'span',phase.stage+' · ~'+phase.illumination+'% lit','live-chip');
    E(chips,'span','Gate: '+m.gate,'live-chip');
    E(chips,'span','Moonlight: '+m.moonlight,'live-chip');
    E(chips,'span','Observed light: '+m.daylight,'live-chip');
    var due=events(m,state.time,state.planChanged).filter(function(item){return item.needsReview;});
    if(state.planChanged) E(panel,'p','Hunters have intervened: review or prevent the remaining proposed events.','live-warning');
    var upcoming=events(m,state.time,state.planChanged).find(function(item){return item.status==='planned'&&item.at>state.time;});
    if(due.length) E(panel,'p',due.length+' planned incident'+(due.length===1?' needs':'s need')+' Keeper review — never auto-resolved.','live-warning');
    if(upcoming) E(panel,'p','Next proposed: '+clock(upcoming.at)+' — '+upcoming.title,'small muted');
    else E(panel,'p','No more unresolved future opening incidents. Add new beats as the hunters act.','small muted');
    E(panel,'p','Phase is astronomical context only. The gate needs actual real moonlight reaching the arch.','small muted');
    B(panel,'Open evolving timeline & gate',function(){ctx.goto('mystery');},'live-action live-primary');
  }
  function full(parent,ctx){
    var state=ctx.getState(),m=normalize(state.mystery),l=moon(state.time);
    var intro=card(parent,'Mystery Timeline & Moon/Gate Clock');
    E(intro,'p','Friday 24 August 2018, EDT (UTC−4). Baseline incidents belong to this table, not podcast timestamps. No planned event occurs automatically.','muted');
    var strip=E(intro,'div',undefined,'live-metrics');
    E(strip,'span',clock(state.time),'live-chip');
    E(strip,'span',l.stage+' · approximately '+l.illumination+'% illuminated','live-chip');
    E(strip,'span','Gate '+m.gate,'live-chip');
    var actions=E(intro,'div',undefined,'live-actions');
    B(actions,'← Live Desk',function(){ctx.goto('live');});
    B(actions,'How to run this clock',function(){ctx.goto('mysteryguide');});
    B(actions,'Open locked calendar',function(){ctx.goto('calendar');});
    B(actions,'Review Kepler map',function(){ctx.goto('maps');});
    var grid=E(parent,'div',undefined,'mystery-grid');
    var moonCard=card(grid,'Astronomical phase (not a portal timer)');
    E(moonCard,'p',l.stage+' · approximately '+l.illumination+'% lunar disc illuminated','mystery-highlight');
    E(moonCard,'p',l.isFirstFull?
      'Historical full moon: Sunday 26 August 2018 at 7:56 am EDT (11:56 UTC).':
      'Next full moon: '+l.nextFullLabel+' (approximate model only).','small');
    E(moonCard,'p',l.note,'small muted');
    E(moonCard,'p','Moonrise, sunset, moon altitude, the forest canopy and gate angle are NOT computed here. Record daylight, weather and moonlight observations separately.','small muted');
    var sky=card(grid,'Conditions around the arch (Keeper observations)');
    selection(sky,'Local light / time of day',m.daylight,VALID_DAYLIGHT,function(v){
      modify(ctx,'daylight','Observed daylight near gate: '+v,function(x){x.daylight=v;});
    });
    selection(sky,'Weather / cloud cover',m.weather,VALID_WEATHER,function(v){
      modify(ctx,'weather','Weather at the gate: '+v,function(x){x.weather=v;});
    });
    selection(sky,'Actual light at the arch',m.moonlight,VALID_LIGHT,function(v){
      modify(ctx,'moonlight','Observed gate moonlight: '+v,function(x){x.moonlight=v;});
    });
    E(sky,'p',gateHint(m),'live-event');

    var gate=card(parent,'Gate activation log — no fabricated last or next opening');
    var last=m.gateHistory.length?m.gateHistory[m.gateHistory.length-1]:null;
    E(gate,'p','Last confirmed opening: '+(last?clock(last.at)+' ('+last.source[0].toUpperCase()+last.source.slice(1)+')':'Unknown / not recorded in this campaign.'),'mystery-highlight');
    E(gate,'p','Next opening: not predetermined. Once actual moonlight reaches the stones, the Keeper may confirm activation; a full moon or elapsed 24 hours is not required.','small muted');
    var switcher=E(gate,'div',undefined,'live-actions');
    B(switcher,'Record gate OPEN',function(){
      if(m.moonlight!=='direct moonlight'&&m.moonlight!=='reflected moonlight'){
        if(!window.confirm('Real moonlight has not been confirmed at the stones. Record an opening anyway as a deliberate Keeper ruling?'))return;
      }
      modify(ctx,'gate','Gate OPENED at '+clock(state.time),function(x,s){
        if(x.gate!=='open'){
          x.gateHistory.push({at:s.time,source:x.moonlight,note:''});
          x.gateHistory=x.gateHistory.slice(-80);
        }
        x.gate='open';
      });
    },'live-action live-primary');
    B(switcher,'Record gate CLOSED',function(){
      modify(ctx,'gate','Gate CLOSED at '+clock(state.time),function(x){x.gate='closed';});
    });
    B(switcher,'Mark gate state unverified',function(){
      modify(ctx,'gate','Gate status is unverified at '+clock(state.time),function(x){x.gate='unverified';});
    });
    E(gate,'p','The gate is not the Beast’s arrival timetable. Its most recent activation before this session is not established by the campsite chronology.','small muted');

    var briefing=card(parent,'Friday noon — Sheriff Owens’ actual briefing');
    E(briefing,'p','Keeper-created premise. The sheriff can speak of unusual animal reports, but he is NOT aware of the Beast, the Pine Guard or Sylvain. The podcast does not supply a complete week of police incident reports.','mystery-note');
    var label=E(briefing,'label','Edit the Keeper briefing you want to run','live-form-label');
    var area=E(briefing,'textarea');area.rows=4;area.value=m.briefing;area.setAttribute('aria-label','Sheriff briefing');
    B(briefing,'Save sheriff briefing',function(){
      modify(ctx,'briefing','Sheriff briefing edited',function(x){x.briefing=str(area.value,2500);});
    });
    var list=card(parent,'Locked baselines & flexible outcomes');
    E(list,'p','Exact clock times below were selected for your table. They remain visible even if you reschedule the *proposed* occurrence. “Due” means resolve or revise manually — not that it already happened.','small muted');
    if(state.planChanged)E(list,'p','Hunter intervention recorded. Review every remaining planned incident in light of their actions.','live-warning');
    var all=events(m,state.time,state.planChanged);
    all.forEach(function(item){
      var row=E(list,'article',undefined,'mystery-beat');
      var head=E(row,'div',undefined,'live-between');
      E(head,'strong',item.title);
      E(head,'span',item.status.toUpperCase(),'live-chip');
      var line=E(row,'p',clock(item.at)+' · '+item.where,'small');
      if(item.baseline!==null&&item.at!==item.baseline)E(row,'p','Original locked baseline: '+clock(item.baseline)+' (unchanged)','small muted');
      E(row,'p',item.basis,'small muted');
      if(item.needsReview)E(row,'p',state.planChanged?'Check how the hunters’ intervention changes this event.':'Time reached — Keeper decision required; this event has NOT auto-occurred.','mystery-review');
      var statusRow=E(row,'div',undefined,'live-actions');
      VALID_STATUS.forEach(function(status){
        var b=B(statusRow,status[0].toUpperCase()+status.slice(1),function(){planStatus(ctx,item,status);});
        b.setAttribute('aria-pressed',String(item.status===status));
      });
      var notes=E(row,'label',undefined,'live-field');
      E(notes,'span','What really happened / why it changed');
      var note=E(notes,'textarea');note.rows=2;note.value=item.note;note.setAttribute('aria-label','Outcome note: '+item.title);
      B(row,'Save outcome note',function(){editNote(ctx,item,note.value);});
      var replan=E(row,'details',undefined,'mystery-replan');
      E(replan,'summary','Adjust proposed timing (keep original intact)');
      dateTimeInputs(replan,item.at,function(minutes){editPlan(ctx,item,minutes);});
      if(item.custom)B(row,'Delete custom beat',function(){
        if(!window.confirm('Delete this custom mystery event? Session log entries remain.'))return;
        modify(ctx,'incident','Deleted custom event '+item.title,function(x){x.added=x.added.filter(function(a){return a.id!==item.id;});});
      });
    });
    var s1=card(parent,'Session 01 — recorded actual play (29 Nov 2026)');
    E(s1,'p','The first session debrief is campaign continuity: not podcast canon, and not a proposed future. Loading it writes the beats you actually played into this timeline. Nothing else is assumed, and nothing is auto-resolved.','muted');
    var s1facts=E(s1,'ul');
    ['The Beast is defeated — destroyed with explosives at the gateway clearing. Its fire weakness was never demonstrated in play.',
      'The seized nuclear weapon detonated on the outskirts of Kepler with federal authorities present. The session ended in the warehouse bunker.',
      'Suzanne and the genuine Crazy Dave were found captive and alive, and Pete was found alive. The debrief assigns no NPC death.',
      'The Visitor’s homeworld directive to eliminate Suzanne remains unresolved.',
      'The condition of the gate is unknown. Do not record an opening unless the fiction established one.'].forEach(function(t){E(s1facts,'li',t,'small');});
    if(session1Loaded(m))E(s1,'p','Session 01 beats are in this timeline. Their clock times are dashboard proposals — the debrief records no in-world minutes. Edit any beat whose time you actually know.','live-event');
    else E(s1,'p','Session 01 beats are not in this timeline yet. Nothing is lost by that; this only adds the played beats as dated entries.','small muted');
    var s1row=E(s1,'div',undefined,'live-actions');
    if(session1Loaded(m))B(s1row,'Re-apply Session 01 outcomes',function(){loadSession1(ctx);});
    else B(s1row,'Load Session 01 record into this timeline',function(){
      if(!window.confirm('Add the four recorded Session 01 beats, mark the Owens briefing as altered, and update the sheriff briefing text?'))return;
      loadSession1(ctx);
    },'live-action live-primary');
    B(s1row,'Open the episode 2 Keeper prep',function(){ctx.goto('session02');});
    E(s1,'p','Unrecorded — the Keeper must decide, not this tool:','small');
    var s1blanks=E(s1,'ul');
    SESSION_1.blanks.forEach(function(t){E(s1blanks,'li',t,'small muted');});

    var newPanel=card(parent,'Add a new potential event');
    E(newPanel,'p','Add a hunter-driven consequence or a plausible threat. It stays provisional until you mark its outcome; the clock will not trigger it.','small muted');
    var eventTitle=input(newPanel,'Event title','',function(){});
    var eventPlace=input(newPanel,'Place',state.location==='Custom location'?state.customLocation:state.location,function(){});
    var eventAt=Math.min(MAX_TIME,state.time+15);
    var d=atToDate(eventAt);
    var datetime=E(newPanel,'div',undefined,'live-inputrow');
    var dt=input(datetime,'Date',d.toISOString().slice(0,10),function(){},'date');
    var tt=input(datetime,'Time',d.toISOString().slice(11,16),function(){},'time');
    B(newPanel,'Add provisional event',function(){
      var name=eventTitle.value.trim();
      var moment=Date.parse(dt.value+'T'+tt.value+':00Z');
      var minutes=Math.round((moment-CIVIL)/60000);
      if(!name||!Number.isFinite(moment)||minutes<0||minutes>MAX_TIME){
        window.alert('Enter an event title and valid date/time within the campaign range.');return;
      }
      modify(ctx,'incident','Added provisional event: '+name+' at '+clock(minutes),function(x){
        x.added.push({id:'custom-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,6),
          title:str(name,150),at:minutes,where:str(eventPlace.value,140),note:'',status:'planned'});
        x.added=x.added.slice(-50);
      });
    });
    var history=card(parent,'Chronological hunter actions and consequences');
    E(history,'p','The entries below share the Live Desk’s existing activity log, so scene decisions, harm, clues and incident changes are remembered in one place.','small muted');
    var entries=state.events.slice().sort(function(a,b){return a.time-b.time;});
    if(!entries.length)E(history,'p','No in-game actions logged yet. Sheriff Owens is waiting at lunchtime.','small muted');
    entries.slice(-65).forEach(function(e){
      var item=E(history,'div',undefined,'mystery-log');
      E(item,'strong',clock(e.time)+' · '+e.kind);
      E(item,'p',e.text,'small');
      E(item,'small',e.place);
    });
    E(history,'p','Only the most recent 200 events are kept in the quick browser state. Export and restore the Live Desk JSON to preserve an independent backup.','small muted');
  }
  window.MotWMystery = {
    normalize:normalize, moon:moon, events:events, gateHint:gateHint,
    clock:clock, baselines:BASELINES, maxTime:MAX_TIME, session1:SESSION_1,
    session1Loaded:session1Loaded, renderCompact:compact, renderFull:full
  };
})();