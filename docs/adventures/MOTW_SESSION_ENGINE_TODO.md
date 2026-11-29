# Monster of the Week — Live Session Engine To-do List

**Status:** Priorities **1 and 4 VERIFIED COMPLETE** (29 Nov 2026); priorities 2, 3 and 5 remain outstanding.  
**Priority order:** 1 → 5, with spoiler-safe separation required before any player-facing release.  
**Campaign:** *The Adventure Zone: Amnesty — Hunt for the Beast* for Dylan, Gilbert and Josh.  
**Current Keeper website:** https://parris-tech-services.github.io/campaign-copilot/motw/  
**Source of truth:** The existing standalone Keeper page (`motw/index.html`; mirrored to `public/motw/index.html`), relevant research in `docs/adventures/`, and canonical NPC records in `src/data/amnestyNpcs.json`.

## The five numbered priorities

### 1. [x] Build a live Keeper screen — VERIFIED COMPLETE

One low-friction screen for running an actual session, **without switching across six tabs**. Show simultaneously:
- [x] Current in-game date, time and active scene/location.
- [x] Dylan, Gilbert and Josh's current status.
- [x] Discovered clues (separate from unrevealed Keeper clues).
- [x] The Beast's harm and any other active threat states.
- [x] Six-stage threat countdown and current consequences.
- [x] NPCs at or near the active scene.
- [x] One-tap actions to record dialogue, reveal clues, open a map, advance time, update NPCs and resolve a move.
- [x] Ensure mobile usability and offline-friendly behaviour.

**Acceptance test:** During a simulated 3–5-hour session, a Keeper can update the time, track an NPC, record a clue and apply harm without losing the scene or opening unrelated tabs.

**Implemented:** [Live Desk](https://parris-tech-services.github.io/campaign-copilot/motw/?tab=live), integrated directly into `motw/index.html`, using `motw/live-keeper.js` and `motw/live-keeper.css` (mirrored under `public/motw/`). Shared legacy clue and countdown state, in-game EDT clock, scene editing, hunter quick-status, Beast shell/core and wildlife harm, NPC locations, activity history, 2d6 move resolver, undo, JSON export/restore, a scoped offline cache, and a full [operator manual](./MOTW_LIVE_KEEPER_GUIDE.md).

**Verification evidence:** [Successful independent source and live-browser verification](https://github.com/Parris-Tech-Services/campaign-copilot/actions/runs/46227867471). Includes 10 Live Desk interaction tests, existing NPC integration tests, syntax/source-of-truth parity checks, a passing production build, and Chrome mobile-width checks of the live site, map routes, full documents, and in-app manual.

**Limits:** This is a **Keeper** command desk, not a secure player portal; the GitHub Pages material remains public. Its three hunter quick-status fields are **not** complete playbooks (priority 2). Offline caching is implemented but can be evicted by browsers; independent aeroplane-mode verification on the Keeper's actual device remains recommended. Session memory is local/exportable, **not cloud-synchronised** (priority 5). Exact moon/gate scheduling and branching event automation remain priority 4.

### 2. [ ] Add three proper Monster of the Week hunter sheets — CRITICAL

Dylan, Gilbert and Josh each need a genuine MotW hunter tracker, distinct from D&D 5e characters:
- [ ] Ratings, harm, Luck, experience and improvement tracking.
- [ ] Selected playbook, playbook moves, history and equipment.
- [ ] Editable hunter details; don't assume a playbook until confirmed. The current table has discussed Dylan as a Flake, Josh as a Visitor and Gilbert as undecided — treat these as **editable provisional notes**, not enforced choices.
- [ ] A quick `2d6 + rating` roll helper displaying **10+ / 7–9 / 6 or less**, with move-specific guidance where the table has the rules.
- [ ] Link to official Evil Hat playbooks/move references instead of reproducing copyrighted rulebook text.

**Acceptance test:** All three hunters can be tracked through a conflict, a failed roll, injury, Luck spending and experience gain; the roll result is visible and can be recorded.

### 3. [ ] Make the Kepler investigation map interactive — CRITICAL

Upgrade the **existing schematic map**, not invent a precise canonical street plan:
- [ ] Tap Amnesty Lodge to see its current NPCs and established clues.
- [ ] Tap Park and Camp RV Lot 5 to see Pigeon's incident, evidence and the 5:15–6:10 pm opening timeline.
- [ ] Pin forest trails, Cryptonomica, town, stone gate and other established locations, with clear **canon vs Keeper invention** labels.
- [ ] Mark places visited, leads investigated and clues revealed.
- [ ] Add independent **Keeper-only** and **player-safe** views/layers (see security prerequisite below).
- [ ] Preserve the explicit 'not to scale / distances unknown' notice; don't invent route durations.

**Acceptance test:** Open the map, select a location, reveal one clue to players, and update its investigation status without exposing unrevealed secrets.

### 4. [x] Create an evolving mystery timeline and moon/gate clock — VERIFIED COMPLETE

Start with the agreed **Friday 24 August 2018, lunchtime meeting with Sheriff Owens**, while preserving the locked earlier research and distinguishing newly agreed table continuity from podcast canon:
- [x] Advance in-game clock using user-selectable increments plus exact-time entry.
- [x] Store Sheriff's briefing as **Keeper-developed** unless directly sourced; he has plausible wildlife reports, not knowledge of the Beast or the Pine Guard's secrets.
- [x] Show the locked baseline: Pigeon and Pete meet the Beast **5:15 pm**, Pete disappears **5:20 pm**, fire starts **5:35 pm**, incident reported **5:50 pm**, default hunter response **6:10 pm** (EDT).
- [x] Make those events **planned**, with actual outcomes changeable by hunter intervention. Preserve initial agreed continuity unless explicitly changed.
- [x] Track moon phase (waxing gibbous, roughly 96–98% on the chosen date; next full moon 26 August 2018), night/day, weather/light condition and the forest gateway's potential for activation.
- [x] Do **not** turn the gate into a full-moon-only timer or falsely assign an exact canonical opening minute. Moonlight (including reflected moonlight) is the relevant mechanism.
- [x] Record significant hunter choices in a chronological event log; show consequences rather than auto-running a script.

**Acceptance test:** Starting from Friday noon, the Keeper advances time, notes a player intervention before 5:15 pm, and sees the affected planned incident flagged for review rather than inevitably happening.

**Implemented:** [Live Mystery Clock](https://parris-tech-services.github.io/campaign-copilot/motw/?tab=mystery) integrated with Priority 1's saved clock and activity log. The Keeper can mark scheduled incidents as **Planned / Occurred / Altered / Prevented**; reschedule only their proposed occurrence while retaining the originally locked baseline; add/remove custom beats; save outcome notes and a sourced sheriff briefing; and flag interventions. Advancing time never silently resolves an event, changes Pete's fate or opens the gate. The moon-phase model is anchored to the historically observed **26 Aug 2018 11:56 UTC / 7:56 am EDT** full moon, with *approximate* subsequent phase percentages. Weather, daylight/twilight/night and actual direct/reflected/blocked moonlight are manually entered; the gate activation log begins with **no confirmed earlier opening** and only changes when the Keeper records it. The 60-day in-game calendar uses EDT throughout. See [operation and source guide](./MOTW_MYSTERY_TIMELINE_MOON_GATE_GUIDE.md).

**Verification:** [Source/build and public headless-Chrome tests PASSED](https://github.com/Parris-Tech-Services/campaign-copilot/actions/runs/46228692110). The dedicated `tests/motwMystery.test.ts` tests Friday noon, the historical full-moon anchor, waxing phase, prevention and rescheduling, lack of automatic event resolution, manual gate opening and persistence. Existing `tests/motwLive.test.ts` remain green. CI verifies source parity, syntax, build, both documentation readers and the real mobile-width website route.

**Source boundaries and limitations:** The sheriff hiring and minute-level chronology are **this table's continuity, not exact podcast timestamps**. Phase and illumination outside the historical full-moon anchor are approximate; moonrise/moonset, altitude, clouds and forest geometry are not automatically computed. The website is publicly accessible, is **not a player-safe portal**, and stores state locally with JSON backup/restore, not secure cross-device sync (still Priority 5). Other pending priorities **2, 3 and 5** remain outstanding.

### 5. [ ] Build reliable session memory, backup and continuity — HIGH

Move beyond one browser-only note field:
- [ ] Every clue records **who learned it, where, when, from whom and precisely what was revealed**.
- [ ] NPC motivations, knowledge, relationships and current whereabouts update after play.
- [ ] Locations can change status (unvisited, investigated, disturbed, secured, etc.).
- [ ] Save events, decisions, harm, countdown changes and handouts in a chronological session log.
- [ ] Offer **export, import and backup** of complete campaign state, with versioned format and validation.
- [ ] Support multiple devices through a secure authenticated sync mechanism **only after** the player/Keeper permissions design is implemented.
- [ ] Provide recap generation from actual session events with explicit differentiation between recorded facts and suggested prose.

**Acceptance test:** Export campaign state, restore in a clean browser, and verify all hunter stats, revealed clues, notes, NPC relationships, time and map progress match.

## Security prerequisite — before any player-facing release

- [ ] The current Keeper site and linked Markdown files are on **public GitHub Pages**, so **spoiler toggles or hidden UI elements are not access control**.
- [ ] Create a separate player-safe publication/data build that **never includes secret Beast weaknesses, NPC hidden motives, Sylvain finale spoilers or unrevealed countdown values in publicly accessible assets**.
- [ ] If real player login and shared state are needed, use a server-side authentication/authorization design and test that unauthenticated players cannot download private data. A separate unguessable URL alone is insufficient protection.
- [ ] Keep the comprehensive Keeper documents separate from player handouts; validate the final deployed assets with an anonymous access test.

## Explicitly out of scope for the first milestone

- Full D&D-style tactical battle grid or initiative tracking.
- Elaborate AI story generation that overrides player decisions.
- Invented street-accurate maps, fictional coordinates, or a fixed automatic gateway timetable.
- Copying proprietary GM tools or copyrighted playbook/rulebook text.

## Implementation / verification requirements

- [ ] Reuse current location guides, NPC data, timeline and Beast stats; **no second conflicting source of truth**.
- [ ] Add unit tests for rule state and persistence plus real browser tests for phone-width UI.
- [ ] Run the production build and live GitHub Pages smoke test; check `?view=motw` redirect and the standalone `/motw/` route.
- [ ] Keep D&D dashboard state isolated from MotW state.
- [ ] Record explicit **VERIFIED COMPLETE / PARTIALLY COMPLETE / BLOCKED** for each numbered item based on deployed test evidence, not on a green build alone.

**Related files:** [Adventure guide](./AMNESTY_HUNT_FOR_THE_BEAST_EPISODES_1_TO_5_FAN_RUN_SHEET.md) · [Locked calendar](./AMNESTY_BEAST_HUNT_LOCKED_CAMPAIGN_CALENDAR.md) · [Kepler Gazetteer](./KEPLER_WV_SETTING_GAZETTEER_KEEPER_ONLY.md) · [Sylvain Gazetteer](./SYLVAIN_BEYOND_THE_GATE_KEEPER_GAZETTEER.md).
