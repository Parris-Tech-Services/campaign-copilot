(function () {
  'use strict';
  var KEY = 'campaign-copilot-motw-live-keeper-v1';
  var START_DATE = '2018-08-24';
  var MAX_TIME = 60 * 1440; // EDT throughout this campaign window
  var LOCATIONS = [
    "Sheriff Owens' office", "Kepler town / Riverside", "Cryptonomica",
    "Amnesty Lodge", "Forest trails", "Park and Camp RV / Lot 5",
    "Stone gateway", "Crooked Bend Cave", "Sylvain arrival pavilion", "Custom location"
  ];
  var PLANNED = [
    [1035, 'Pigeon and Pete encounter the Beast'],
    [1040, 'Pete disappears'],
    [1055, 'Pigeon begins the protective bonfire'],
    [1070, 'Reports reach the ranger station'],
    [1090, 'Default hunter/ranger arrival at Lot 5']
  ];
  function clamp(value, lo, hi) {
    var n = Number(value);
    return Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n))) : lo;
  }
  function cleanText(value, limit) { return String(value == null ? '' : value).slice(0, limit || 500); }
  function safeState(raw) {
    var o = raw && typeof raw === 'object' ? raw : {};
    var src = o.hunters && typeof o.hunters === 'object' ? o.hunters : {};
    var hunters = {};
    ['Dylan', 'Gilbert', 'Josh'].forEach(function (name) {
      var h = src[name] && typeof src[name] === 'object' ? src[name] : {};
      hunters[name] = { harm: clamp(h.harm, 0, 7), status: cleanText(h.status || 'Ready', 140) };
    });
    var t = o.threats && typeof o.threats === 'object' ? o.threats : {};
    var events = Array.isArray(o.events) ? o.events.slice(-200).filter(function (e) {
      return e && typeof e === 'object' && typeof e.text === 'string';
    }).map(function (e) {
      return { time: clamp(e.time, 0, MAX_TIME), kind: cleanText(e.kind, 30), text: cleanText(e.text, 1300), place: cleanText(e.place, 200) };
    }) : [];
    var customNpc = o.npcPlaces && typeof o.npcPlaces === 'object' ? o.npcPlaces : {};
    var npcPlaces = {};
    Object.keys(customNpc).slice(0, 40).forEach(function (id) {
      if (/^[a-z0-9-]{1,32}$/.test(id)) npcPlaces[id] = cleanText(customNpc[id], 120);
    });
    return {
      time: clamp(o.time === undefined ? 720 : o.time, 0, MAX_TIME),
      location: LOCATIONS.includes(o.location) ? o.location : "Sheriff Owens' office",
      customLocation: cleanText(o.customLocation || '', 130),
      scene: cleanText(o.scene === undefined ? 'Friday lunchtime: Sheriff Owens has asked the three investigators to meet' : o.scene, 400),
      hunters: hunters,
      beastHarm: clamp(o.beastHarm, 0, 10),
      coreHarm: clamp(o.coreHarm, 0, 2),
      wildlifeHarm: clamp(o.wildlifeHarm, 0, 3),
      beastPhase: o.beastPhase === 'core' ? 'core' : 'shell',
      npcPlaces: npcPlaces,
      events: events,
      planChanged: Boolean(o.planChanged),
      mystery: window.MotWMystery ? window.MotWMystery.normalize(o.mystery) : (o.mystery && typeof o.mystery === 'object' ? o.mystery : {}),
      savedAt: cleanText(o.savedAt || '', 40)
    };
  }
  function timeDetails(minutes) {
    var d = new Date(Date.UTC(2018, 7, 24, 0, 0) + clamp(minutes, 0, MAX_TIME) * 60000);
    var date = new Intl.DateTimeFormat('en-AU', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(d);
    var time = new Intl.DateTimeFormat('en-AU', { timeZone: 'UTC', hour: 'numeric', minute: '2-digit', hour12: true }).format(d);
    var y = d.getUTCFullYear(), m = String(d.getUTCMonth() + 1).padStart(2, '0'), day = String(d.getUTCDate()).padStart(2, '0');
    return { label: date + ' · ' + time + ' EDT', date: y + '-' + m + '-' + day, hhmm: String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0') };
  }
  function nextPlan(minutes) {
    if (minutes > 1439) return null;
    for (var i = 0; i < PLANNED.length; i++) if (PLANNED[i][0] >= minutes) return PLANNED[i];
    return null;
  }
  function readState() {
    try { return safeState(JSON.parse(window.localStorage.getItem(KEY) || 'null')); }
    catch (e) { return safeState({}); }
  }
  function element(parent, name, text, className) {
    var e = document.createElement(name);
    if (text !== undefined && text !== null) e.textContent = String(text);
    if (className) e.className = className;
    if (parent) parent.appendChild(e);
    return e;
  }
  function button(parent, caption, fn, className) {
    var e = element(parent, 'button', caption, className || 'live-action');
    e.type = 'button'; e.addEventListener('click', fn); return e;
  }
  function field(parent, label, type, value, onChange) {
    var wrapper = element(parent, 'label', undefined, 'live-field');
    element(wrapper, 'span', label);
    var input = element(wrapper, 'input');
    input.type = type; input.value = String(value);
    input.addEventListener('change', function () { onChange(input.value); });
    return input;
  }
  function textBox(parent, label, value, placeholder, submit) {
    var wrapper = element(parent, 'form', undefined, 'live-form');
    var labelEl = element(wrapper, 'label', label, 'live-form-label');
    var area = element(wrapper, 'textarea'); area.rows = 2; area.placeholder = placeholder || '';
    area.setAttribute('aria-label', label); area.value = value || '';
    var action = button(wrapper, 'Save', function () { submit(area.value); }, 'live-action live-primary');
    action.setAttribute('aria-label', 'Save ' + label.toLowerCase());
    wrapper.addEventListener('submit', function (event) { event.preventDefault(); submit(area.value); });
    return area;
  }
  function makeEngine(bridge) {
    var state = readState();
    var history = [];
    var error = '';
    var root = null;
    var mode = 'live';
    function save() {
      state.savedAt = new Date().toISOString();
      try { window.localStorage.setItem(KEY, JSON.stringify(state)); error = ''; }
      catch (e) { error = 'Browser storage unavailable or full. Your latest edits may be lost on reload.'; }
    }
    function snapshot() {
      history.push({ state: JSON.parse(JSON.stringify(state)), clues: bridge.getChecks().slice(), stage: bridge.getStage() });
      if (history.length > 30) history.shift();
    }
    function currentPlace() { return state.location === 'Custom location' ? (state.customLocation || 'Custom location') : state.location; }
    function log(kind, description) {
      state.events.push({ time: state.time, kind: kind, text: cleanText(description, 1300), place: currentPlace() });
      state.events = state.events.slice(-200);
    }
    function change(kind, description, mutate) {
      snapshot(); mutate(); if (description) log(kind, description); save(); draw();
    }
    function undo() {
      var old = history.pop();
      if (!old) return;
      state = safeState(old.state);
      bridge.setChecks(old.clues); bridge.setStage(old.stage);
      save(); draw();
    }
    function goto(tab) { bridge.goto(tab); }
    function advances(min) {
      change('time', 'Time advanced ' + min + ' minutes', function () {
        state.time = clamp(state.time + min, 0, MAX_TIME);
      });
    }
    function setClock(date, hhmm) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(hhmm)) { error = 'Enter a valid date and time.'; draw(); return; }
      var parts = hhmm.split(':').map(Number);
      var total = Math.round((Date.UTC(Number(date.slice(0,4)), Number(date.slice(5,7))-1, Number(date.slice(8)), parts[0], parts[1]) - Date.UTC(2018,7,24))/60000);
      if (!Number.isFinite(total) || total < 0 || total > MAX_TIME || parts[0] > 23 || parts[1] > 59) {
        error = 'Choose a date from 24 August through 23 October 2018; this campaign window uses EDT.'; draw(); return;
      }
      change('time', 'Keeper set in-game time to ' + date + ' ' + hhmm + ' EDT', function () { state.time = total; });
    }
    function isNearby(npc, place) {
      var where = (state.npcPlaces[npc.id] || npc.where || '').toLowerCase();
      var p = place.toLowerCase();
      if (!where) return false;
      if (state.npcPlaces[npc.id]) return where === p;
      if (p.includes('sheriff')) return npc.id === 'owens';
      if (p.includes('cryptonomica')) return npc.id === 'ned' || npc.id === 'kirby';
      if (p.includes('lodge')) return /lodge/i.test(where) && npc.id !== 'moira';
      if (p.includes('lot 5')) return npc.id === 'pigeon' || npc.id === 'duck' || npc.id === 'beast';
      if (p.includes('forest') || p.includes('gateway') || p.includes('cave')) return npc.id === 'beast' || npc.id === 'wildlife' || npc.id === 'duck';
      if (p.includes('sylvain')) return npc.id === 'vincent';
      if (p.includes('kepler town')) return npc.id === 'owens' || npc.id === 'ned' || npc.id === 'kirby';
      return false;
    }
    function mysteryContext() {
      return {
        getState: function () { return state; },
        change: function (kind, description, mutate) { change(kind, description, function(){ mutate(state); }); },
        goto: goto,
        advance: advances
      };
    }
    function render(rootElement) { root = rootElement; mode = 'live'; draw(); }
    function renderMystery(rootElement) { root = rootElement; mode = 'mystery'; draw(); }
    function draw() {
      if (!root) return;
      var previousY = window.scrollY || 0;
      root.replaceChildren();
      if (mode === 'mystery') {
        if (window.MotWMystery) window.MotWMystery.renderFull(root, mysteryContext());
        else element(root,'p','Mystery clock is not loaded. Your existing session state is preserved.','live-warning');
        return;
      }
      var title = element(root, 'section', undefined, 'card live-hero');
      element(title, 'div', 'SESSION COMMAND DESK · KEEPER ONLY', 'eyebrow');
      element(title, 'h2', 'Live Keeper Dashboard');
      element(title, 'p', 'One working screen for the session. Everything stays editable; fictional events never advance on their own.', 'muted');
      var metrics = element(title, 'div', undefined, 'live-metrics');
      element(metrics, 'span', timeDetails(state.time).label, 'live-chip');
      element(metrics, 'span', 'Scene: ' + currentPlace(), 'live-chip');
      element(metrics, 'span', bridge.getChecks().length + '/' + bridge.getClues().length + ' clues', 'live-chip');
      element(metrics, 'span', 'Countdown: ' + bridge.getStages()[bridge.getStage()][0], 'live-chip');
      var toolbar = element(title, 'div', undefined, 'live-actions');
      button(toolbar, 'Mystery Clock', function () { goto('mystery'); },'live-action live-primary');
      button(toolbar, 'How to use', function () { goto('liveguide'); });
      button(toolbar, 'Map', function () { goto('maps'); });
      button(toolbar, 'All NPCs', function () { goto('npcs'); });
      button(toolbar, 'Beast rules', function () { goto('beast'); });
      button(toolbar, 'Undo last change' + (history.length ? ' (' + history.length + ')' : ''), undo).disabled = !history.length;
      button(toolbar, 'Export session JSON', exportBackup);
      var upload=element(toolbar,'input');upload.type='file';upload.accept='.json,application/json';upload.hidden=true;upload.setAttribute('aria-label','Import saved session JSON');
      button(toolbar,'Restore session JSON',function(){upload.click();});
      upload.addEventListener('change',function(){
        var file=upload.files&&upload.files[0];upload.value='';
        if(!file)return;
        if(file.size>400000){error='The selected backup is too large (400 KB maximum).';draw();return;}
        file.text().then(function(text){
          var parsed=JSON.parse(text);
          if(!parsed||parsed.kind!=='motw-keeper-dashboard'||parsed.schema!==1||!parsed.live||
            !Array.isArray(parsed.clues)||!Number.isInteger(parsed.countdown)) throw new Error('This is not a supported Keeper backup.');
          if(!window.confirm('Restore this session? This replaces the local live dashboard, clues and countdown.'))return;
          snapshot();
          state=safeState(parsed.live);
          bridge.setChecks(parsed.clues);
          bridge.setStage(parsed.countdown);
          if(typeof parsed.previousNotes==='string'&&bridge.setNotes)bridge.setNotes(cleanText(parsed.previousNotes,50000));
          save();draw();
        }).catch(function(exc){error='Could not restore the backup: '+(exc&&exc.message?exc.message:'invalid file');draw();});
      });
      if (error) element(title, 'p', error, 'live-warning');
      element(title, 'p', 'Private working notes on this device; not synchronised. This public URL is NOT an access-controlled Keeper login. Never share the Keeper link with players.', 'live-caution');

      var columns = element(root, 'div', undefined, 'live-columns');

      var left = element(columns, 'div', undefined, 'live-stack');
      var timePanel = element(left, 'section', undefined, 'card live-panel');
      element(timePanel, 'h3', 'In-game clock');
      element(timePanel, 'p', 'Eastern Daylight Time, the table’s selected 2018 date. Advancing time does not trigger scripted events.', 'small muted');
      var timeRow = element(timePanel, 'div', undefined, 'live-actions');
      [5, 15, 30, 60].forEach(function (n) { button(timeRow, '+' + n + 'm', function () { advances(n); }); });
      var exact = timeDetails(state.time);
      var clockRow = element(timePanel, 'div', undefined, 'live-inputrow');
      var dateInput = field(clockRow, 'Date', 'date', exact.date, function () {});
      var timeInput = field(clockRow, 'Time (EDT)', 'time', exact.hhmm, function () {});
      button(clockRow, 'Set exact time', function () { setClock(dateInput.value, timeInput.value); });
      var next = window.MotWMystery ?
        window.MotWMystery.events(state.mystery,state.time,state.planChanged)
          .find(function(e){return e.status==='planned' && e.at > state.time;}) : null;
      if (next) {
        var prep = element(timePanel, 'div', undefined, 'live-event');
        element(prep, 'strong', 'Next provisional incident · '+window.MotWMystery.clock(next.at));
        element(prep, 'p', next.title, 'small');
        element(prep, 'p', 'Nothing happens automatically: review the hunters’ interventions before resolving this incident.', 'small muted');
      } else element(timePanel, 'p', 'No more future provisional incidents are currently scheduled. Continue from hunter choices.', 'small muted');
      button(timePanel, state.planChanged ? 'Intervention noted ✓ (toggle)' : 'Hunters altered the planned incident', function () {
        change('decision', 'Hunter intervention flag ' + (state.planChanged ? 'cleared' : 'raised') + ' for the opening incident schedule',
          function () { state.planChanged = !state.planChanged; });
      });

      if (window.MotWMystery) window.MotWMystery.renderCompact(left,mysteryContext());
      var scenePanel = element(left, 'section', undefined, 'card live-panel');
      element(scenePanel, 'h3', 'Active scene and location');
      var label = element(scenePanel, 'label', 'Location', 'live-field');
      var picker = element(label, 'select');
      LOCATIONS.forEach(function (place) { var opt = element(picker, 'option', place); opt.value=place; });
      picker.value = state.location;
      picker.addEventListener('change', function () {
        change('location', 'Active scene moved to ' + picker.value, function () { state.location = picker.value; });
      });
      if (state.location === 'Custom location') field(scenePanel, 'Custom location name', 'text', state.customLocation, function (v) {
        change('location', 'Custom location set to ' + v, function () { state.customLocation = cleanText(v,130); });
      });
      textBox(scenePanel, 'Current scene / objective', state.scene, 'What are the hunters doing?', function (v) {
        change('scene', 'Scene updated: ' + cleanText(v, 170), function () { state.scene = cleanText(v,400); });
      });
      var quick = element(scenePanel, 'div', undefined, 'live-actions');
      button(quick, 'Record dialogue', function () { openAction('Dialogue', 'What was actually said?'); });
      button(quick, 'Record decision', function () { openAction('Decision', 'What did the hunters decide?'); });
      button(quick, 'Record consequence', function () { openAction('Consequence', 'What changed because of their actions?'); });
      button(quick, 'Roll a move', function () { rollMove(); });

      var huntersPanel = element(left, 'section', undefined, 'card live-panel');
      element(huntersPanel, 'h3', 'Three hunters · quick status');
      element(huntersPanel, 'p', 'Temporary session status only. Full playbooks, Luck, experience and moves are Priority 2.', 'small muted');
      ['Dylan', 'Gilbert', 'Josh'].forEach(function (name) {
        var item = element(huntersPanel, 'div', undefined, 'live-hunter');
        var head = element(item, 'div', undefined, 'live-between');
        element(head, 'strong', name);
        element(head, 'span', 'Harm ' + state.hunters[name].harm + '/7', 'live-chip');
        var buttons = element(item, 'div', undefined, 'live-actions');
        button(buttons, '− Harm', function () { change('harm', name + ' recovers one harm', function () {
          state.hunters[name].harm = clamp(state.hunters[name].harm - 1,0,7);
        }); });
        button(buttons, '+ Harm', function () { change('harm', name + ' takes one harm', function () {
          state.hunters[name].harm = clamp(state.hunters[name].harm + 1,0,7);
        }); });
        field(item, 'Status / scene note', 'text', state.hunters[name].status, function (v) {
          change('hunter', name + ': ' + v, function () { state.hunters[name].status = cleanText(v,140); });
        });
      });

      var right = element(columns, 'div', undefined, 'live-stack');
      var cluePanel = element(right, 'section', undefined, 'card live-panel');
      var headClue = element(cluePanel,'div',undefined,'live-between');
      element(headClue, 'h3', 'Discoveries');
      element(headClue, 'span', bridge.getChecks().length + ' / ' + bridge.getClues().length, 'live-chip');
      element(cluePanel, 'p', 'These checkboxes are the same ones as the Clues tab. Unchecked entries are Keeper secrets.', 'small muted');
      bridge.getClues().forEach(function (clue) {
        var label = element(cluePanel, 'label', undefined, 'live-clue');
        var input = element(label,'input'); input.type='checkbox'; input.checked=bridge.getChecks().includes(clue[0]);
        element(label, 'span', clue[1]);
        input.addEventListener('change', function () { change('clue', (input.checked ? 'Revealed: ' : 'Marked unrevealed: ') + clue[1], function () {
          var arr = bridge.getChecks().slice();
          bridge.setChecks(input.checked ? Array.from(new Set(arr.concat(clue[0]))) : arr.filter(function (x) {return x!==clue[0];}));
        }); });
      });

      var monster = element(right, 'section', undefined, 'card live-panel');
      element(monster,'h3','The Beast and other threats');
      var beast = bridge.getNPCs().find(function (x) { return x.id==='beast'; });
      var wildlife = bridge.getNPCs().find(function (x) { return x.id==='wildlife'; });
      var harmLimit = function (npc, fallback) {
        var n = npc && npc.motw && String(npc.motw.harm).match(/^(\d+)/);
        return n ? Number(n[1]) : fallback;
      };
      var armour = beast && beast.motw ? beast.motw.armour : '1';
      element(monster,'p','Beast: ' + harmLimit(beast,10) + ' harm capacity · Armour ' + armour + ' · Fire weakness. These are Keeper homebrew, not confirmed podcast statistics.','small muted');
      var phase = element(monster,'div',undefined,'live-actions');
      button(phase,'Shell / fused animal body' + (state.beastPhase==='shell'?' ✓':''),function () {
        change('threat','The Beast is in shell phase',function () { state.beastPhase='shell'; });
      });
      button(phase,'Exposed core' + (state.beastPhase==='core'?' ✓':''),function () {
        change('threat','Fire exposes the core (Keeper decision)',function () { state.beastPhase='core'; });
      });
      [
        ['The Beast shell','beastHarm',harmLimit(beast,10)],
        ['Exposed core','coreHarm',2],
        ['Infected wildlife','wildlifeHarm',harmLimit(wildlife,3)]
      ].forEach(function (spec) {
        var row = element(monster,'div',undefined,'live-between live-stat');
        element(row,'strong',spec[0]+': ' + state[spec[1]] + '/' + spec[2]);
        var buttons = element(row,'div',undefined,'live-actions');
        button(buttons,'−',function () { change('harm',spec[0]+' recovers one harm',function () {
          state[spec[1]] = clamp(state[spec[1]]-1,0,spec[2]);
        }); }).setAttribute('aria-label','Remove one harm from '+spec[0]);
        button(buttons,'+',function () { change('harm',spec[0]+' takes one harm',function () {
          state[spec[1]] = clamp(state[spec[1]]+1,0,spec[2]);
        }); }).setAttribute('aria-label','Add one harm to '+spec[0]);
      });
      element(monster,'p','Do not apply shell/core transformation automatically. Follow the fiction and the fire weakness. Bystanders do not receive arbitrary hit-point tracks.','small muted');

      var countdown = element(right,'section',undefined,'card live-panel');
      element(countdown,'h3','Danger countdown');
      var stages = bridge.getStages();
      element(countdown,'p',stages[bridge.getStage()][0] + ' — ' + stages[bridge.getStage()][1], 'live-event');
      var bar = element(countdown,'div',undefined,'live-stage-list');
      stages.forEach(function (s,i) {
        var b = button(bar,(i+1)+'. '+s[0],function () {change('countdown','Threat changes to '+s[0],function(){bridge.setStage(i);});});
        b.setAttribute('aria-pressed',String(i===bridge.getStage()));
      });
      element(countdown,'p','Advance because consequences genuinely occur, not automatically when time passes or a roll fails.','small muted');

      var npcPanel = element(right,'section',undefined,'card live-panel');
      element(npcPanel,'h3','NPCs nearby · Keeper notes');
      var nearby = bridge.getNPCs().filter(function (npc) {return isNearby(npc,currentPlace());});
      if (!nearby.length) element(npcPanel,'p','No established NPC is automatically assigned to this location. You can move one here below.','small muted');
      nearby.forEach(function (npc) {
        var row = element(npcPanel,'div',undefined,'live-npc');
        element(row,'strong',npc.name);
        element(row,'p',npc.glance||npc.role,'small muted');
        element(row,'p','Wants: '+npc.wants,'small muted');
      });
      var selector = element(npcPanel,'label','Move / update NPC','live-field');
      var npcSelect = element(selector,'select');
      bridge.getNPCs().forEach(function (npc) {var opt = element(npcSelect,'option',npc.name);opt.value=npc.id;});
      button(npcPanel,'Move selected NPC to this scene',function () {
        var id=npcSelect.value; var npc=bridge.getNPCs().find(function (x){return x.id===id;});
        if (!npc) return;
        change('npc',npc.name+' moved to '+currentPlace(),function(){state.npcPlaces[id]=currentPlace();});
      });
      button(npcPanel,'Open full NPC dossiers',function(){goto('npcs');});

      var journal = element(root,'section',undefined,'card live-panel live-journal');
      var journalHead = element(journal,'div',undefined,'live-between');
      element(journalHead,'h3','Session activity');
      element(journalHead,'span',state.events.length+' recorded events','live-chip');
      element(journal,'p','Your session notes and actions are recorded here with fictional time and place. Only the most recent 200 entries stay in this quick log; export backups often.','small muted');
      if (!state.events.length) element(journal,'p','No changes recorded yet. Start with the sheriff’s lunchtime briefing.','small muted');
      state.events.slice(-12).reverse().forEach(function (entry) {
        var item=element(journal,'article',undefined,'live-entry');
        element(item,'strong',timeDetails(entry.time).label+' · '+entry.kind);
        element(item,'p',entry.text);
        element(item,'small',entry.place);
      });
      var notes = bridge.getNotes();
      if (notes) {
        var existing=element(journal,'details');
        element(existing,'summary','Original Keeper notes from the previous dashboard');
        element(existing,'pre',notes);
      }
      if (typeof window.requestAnimationFrame === 'function') window.requestAnimationFrame(function () {
        if (Math.abs((window.scrollY||0)-previousY)>2 && typeof window.scrollTo==='function') window.scrollTo(0,previousY);
      });
    }
    function openAction(kind, promptText) {
      var value = window.prompt(promptText, '');
      if (value == null || !value.trim()) return;
      change(kind.toLowerCase(), kind + ': ' + cleanText(value,1300),function(){});
    }
    function rollMove() {
      var ratingInput = window.prompt('Rating modifier for this move (e.g. -1, 0, +2). Move wording: consult official rules.', '0');
      if (ratingInput === null) return;
      var rating = Number(ratingInput);
      if (!Number.isInteger(rating) || rating < -3 || rating > 5) { error='Use a whole-number rating from -3 to +5.';draw();return; }
      function die() {
        if (window.crypto && window.crypto.getRandomValues) {
          var values = new Uint32Array(1); window.crypto.getRandomValues(values);
          return values[0] % 6 + 1;
        }
        return Math.floor(Math.random()*6)+1;
      }
      var a = die(), b = die(), total=a+b+rating;
      var result=total>=10?'10+ strong hit':total>=7?'7–9 mixed hit':'6 or less; Keeper move / XP as applicable';
      change('roll','2d6 ('+a+' + '+b+') '+(rating>=0?'+ ':'− ')+Math.abs(rating)+' = '+total+' · '+result,function(){});
    }
    function exportBackup() {
      var payload={schema:1,kind:'motw-keeper-dashboard',createdAt:new Date().toISOString(),live:state,clues:bridge.getChecks(),countdown:bridge.getStage(),previousNotes:bridge.getNotes()};
      var data = new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
      var url = URL.createObjectURL(data);
      var link = document.createElement('a'); link.href=url;link.download='amnesty-keeper-backup-'+START_DATE+'.json';
      document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(url);
    }
    return { render: render, renderMystery: renderMystery, snapshot: function(){return JSON.parse(JSON.stringify(state));}, save:save };
  }
  window.MotWLiveKeeper = { create:makeEngine, model: { safeState:safeState, timeDetails:timeDetails, nextPlan:nextPlan, clamp:clamp } };
})();