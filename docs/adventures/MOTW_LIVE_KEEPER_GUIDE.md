# Live Keeper Desk — Runbook for Hunt for the Beast

**Status:** Keeper-only browser workspace. Priority 1 of the five-item [session engine backlog](./MOTW_SESSION_ENGINE_TODO.md).  
**Live entry:** https://parris-tech-services.github.io/campaign-copilot/motw/  
**Direct link:** https://parris-tech-services.github.io/campaign-copilot/motw/?tab=live  
**Scope:** A practical control centre for the first *Monster of the Week* mystery. This is an unofficial, table-specific adaptation, not a reproduction of Griffin's game notes.

## What you see at a glance

The Live Desk combines eight areas **on one mobile-friendly screen**:

1. **Scene status:** in-game date/time, active location, discovered clue count and current danger stage.
2. **Clock and next planned incident:** advance 5, 15, 30 or 60 minutes; set an exact local date and time.
3. **Scene:** set the current place and describe the hunters' objective in your own words.
4. **Three hunter quick statuses:** Dylan, Gilbert and Josh's current harm and a plain-text status line.
5. **Shared clue tracker:** tick the same eight facts you can see in the original **Clues** tab.
6. **The Beast and infected wildlife:** change harm, track shell/core separately and consult the existing researched homebrew limits.
7. **Countdown and nearby NPCs:** update the six-stage threat, view likely contacts at the current scene and move an NPC to the scene.
8. **Activity journal and backup:** each meaningful action records a timestamp and location; export or restore the saved JSON.

The dashboard uses the **existing** `clues` and `stages` arrays, plus canonical dossiers in `src/data/amnestyNpcs.json`. Nothing here requires a D&D character sheet.

## Start the campaign — Friday 24 August 2018

**12:00 noon EDT:** The initial scene is Sheriff Owens' office, Kepler. He has sought out three independent investigators online and wishes to hire them to examine strange animal-related disturbances. The lunch meeting is a **Keeper-created premise**, not a recorded Episode 1 event. He has no knowledge of the Beast, gate, Sylvain, Pine Guard or eventual conspiracy. Be cautious about inventing precise police reports and lab results beyond what the podcast supports.

**The current planned incident timeline (chosen for this table, not stated by the podcast):**
- **5:15 pm** — Pigeon and Pete encounter the Beast while mushroom hunting.
- **5:20 pm** — Pete goes missing.
- **5:35 pm** — Pigeon starts the protective bonfire at Lot 5.
- **5:50 pm** — The ranger station receives disturbance reports.
- **6:10 pm** — Default response/arrival at the campsite.

The date is **Friday 24 August 2018**, moon **waxing gibbous ~96–98%**, with a full moon on **Sunday 26 August**. The clock does **not** establish a fixed time for the gate to open. Actual moonlight, including reflected moonlight, activates the stone arch, but the podcast does not give an automatic timetable.

**Crucial principle:** these are *scheduled possibilities*, not a script. If the hunters investigate the forest earlier and change events, tap **Hunters altered the planned incident**. Record the intervention and decide the consequences. The app deliberately does not make Pete vanish just because the in-game clock reaches 5:20 pm. The Mystery Clock now lets you mark every baseline as occurred, altered or prevented, preserving its original reference minute.

## During play — a practical operating sequence

### 1. Keep the clock truthful

Press **+5m**, **+15m**, **+30m** or **+60m** only when time genuinely passes. Use **Set exact time** for larger jumps or corrections. This screen now supports 60 days from 24 August 2018 (through 23 October, entirely in EDT). **Mystery Clock** provides the evolving event ledger, lunar phase estimate, manually observed light and actual gate activation log; see the [Priority 4 operator guide](./MOTW_MYSTERY_TIMELINE_MOON_GATE_GUIDE.md). The moon phase does not automatically open the gate.

### 2. Maintain the current scene

Choose a location, or **Custom location** for a newly discovered place. Set **Current scene/objective** to a short description such as 'Hunters interview the campsite manager about missing animals'. Tap **Save** to record it.

Use **Record dialogue**, **Record decision** and **Record consequence** for things that actually happen; the entry retains fictional time and place. Dialogue and decision tools use a short browser input window, rather than trying to transcribe everything.

### 3. Respond to hunter choices, not planned scenes

Use the shared clue checkboxes when the hunters genuinely learn a fact. Unchecking returns a clue to unrevealed status and logs the correction. Ordinary failed rolls should introduce consequences, not destroy an essential clue. The clue state is shared with the separate **Clues** tab and survives a refresh on the same device.

The **Map** shortcut opens the existing conceptual Kepler/Sylvain maps. They are not scale-accurate or route-time calibrated. The dedicated interactive map with pins and separate player-facing reveals is Priority 3.

### 4. Handle harm and threats without making the game D&D

The first session's **homebrew Beast** uses the existing guide's **10-harm capacity, 1 armour**, crushing claws **3-harm hand**, rush **2-harm close**, and **fire as the defining weakness**. The NPC dossier additionally suggests an **exposed core with 2-harm capacity and 0 armour**. The core is a secondary phase; don't automatically expose it just because the shell's harm reaches ten. The **infected wildlife minion** has **3-harm capacity and 0 armour** in the homebrew.

The dashboard lets you increment or reduce each harm value and manually change shell/core phase. These are **Keeper adaptations**, not established original Griffin McElroy monster statistics. Bystanders do **not** have arbitrary harm tracks. Three hunter harm counters are *quick scene tracking only*; full playbook-specific moves, Luck, XP and improvement belong to Priority 2.

**Roll a move** opens a rating prompt and rolls 2d6 + modifier, showing **10+**, **7–9** or **6 or below**. Use official move wording from Evil Hat to decide exact outcomes.

### 5. Advance the threat when the fiction demands it

The six stages — Day, Shadows, Sunset, Dusk, Nightfall, Midnight — are Keeper preparation for what could happen if the Beast is left unchecked. A missed roll does not automatically move the clock one full stage. The selected stage is shared with **Countdown**.

### 6. Update NPC presence

The nearby list is based on canonical NPC location notes (22 dossiers) plus **local overrides** you make in play. Move a selected NPC to the current scene when the players meet or relocate them. This does not rewrite their canonical research dossier; it's a session-specific location overlay. Use **All NPCs** to consult motives, knowledge, cautions and original tabletop dialogue.

## Persistence, undo and recovery

- The live screen saves to the browser key `campaign-copilot-motw-live-keeper-v1`. The original clue/countdown/notes store remains `campaign-copilot-motw-amnesty-v1`. D&D state is separate.
- **Undo last change** reverts the latest in-session tracked action, including shared clue/countdown changes. The undo stack is in memory and resets on refresh; do not assume it provides permanent version history.
- **Export session JSON** downloads the live scene, log, quick hunter statuses, threat counters, shared clues and countdown, plus legacy notes.
- **Restore session JSON** validates the export and asks for confirmation before replacing the local state. Use a trusted file that you exported; don't import strangers' saves.
- Only the **latest 200 activity entries** are retained in the quick browser log; export meaningful records regularly.
- The standalone app attempts to cache its public shell, maps and research for use **after at least one successful online visit**. Browser cache eviction, service-worker restrictions, private browsing or cleared site data can break offline access. Test your device offline before relying on it.
- There is currently **no automatic cross-device syncing**. A local export/import is not cloud backup.

## Spoilers and privacy

The Keeper website and Markdown sources are **publicly accessible** on GitHub Pages. **Do not give players the Keeper URL**. Hiding a section or choosing a tab does not protect the secret Beast weakness, NPC motivations or later Sylvain lore. Secure player-safe publishing is a separate prerequisite before a public player view is launched. Avoid recording real-world passwords, medical records or sensitive information in session notes.

## How to verify priority 1

Open `/motw/` on a phone and confirm:
1. The Live Desk loads without a blank page, displaying Friday noon and Sheriff Owens' office.
2. Add 15 minutes, change the scene and mark Pigeon's first clue discovered.
3. Apply one harm to the Beast; use Undo and confirm it reverses.
4. Advance the countdown to Sunset and confirm it also appears in **Countdown**.
5. Move an NPC to the current scene; confirm their presence in the nearby list.
6. Record a decision, refresh, and confirm it is still in Session activity.
7. Export JSON, change a value, restore the export and confirm the earlier value returns.
8. After loading it online, try the page in aeroplane mode to check whether your browser retained its public offline shell.

**Not part of Priority 1:** complete hunter playbooks (Priority 2), interactive player-safe investigation pins (Priority 3), durable relational memory and secure authenticated multi-device syncing (Priority 5).
