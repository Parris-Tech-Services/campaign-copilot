# Mystery timeline, lunar cycle and gate clock — Keeper operations

**Campaign:** *Amnesty: Hunt for the Beast* · **starting local time:** Friday 24 August 2018, 12:00 pm EDT (UTC−4).  
**Live UI:** https://parris-tech-services.github.io/campaign-copilot/motw/?tab=mystery  
**State:** Stored in the **existing Live Keeper session** key `campaign-copilot-motw-live-keeper-v1` rather than a separate clock or competing log. It is included in the same export/restore JSON.  
**Status:** Priority 4, source-grounded Keeper adaptation. **Locked schedule != unavoidable future.**

## What the Keeper now controls

The **Mystery Clock** screen is connected to the **Live Desk** and offers:

1. Current 2018 in-game **date and EDT time**, with 5/15/30/60-minute increments and exact input on the Live Desk; range from 24 August to 23 October 2018 while the US observes daylight time.
2. **Astronomical moon phase and approximate disc illumination** as the in-game clock advances, anchored to the verified 26 August 2018 11:56 UTC (7:56 am EDT) full moon.
3. Manual conditions: **daylight / twilight / nighttime**, **cloud cover / weather**, and whether **real moonlight directly reaches the stones**, is **reflected to them**, is **blocked** or is not known.
4. A **gate-state and actual-opening log**. It begins with **no recorded previous opening**. You explicitly record OPEN and CLOSED; it never assumes an opening, infers one from the moon phase or assigns a fictional cooldown.
5. The exact **locked campaign baseline** plus an editable *proposed* timing, outcome state and Keeper notes for each event.
6. Custom provisional events and a chronological activity history shared with the Live Desk.
7. Undo, locally saved session progress and JSON backup/restore inherited from Priority 1.

## Session 01 is now recorded actual play

The first session ran on **Sunday 29 November 2026** (in-world opening Friday 24 August 2018). Its [debrief](./AMNESTY_SESSION_01_2026-11-29.md) is **campaign continuity**, not podcast canon, and this clock assumes none of it.

Press **Load Session 01 record into this timeline** on the Mystery Clock to add the four beats the table actually played, mark the midday Owens briefing as **Altered**, and replace the default sheriff briefing with the recorded outcome. The action is idempotent and undoable, and it logs to the Live Desk.

| Recorded beat | Proposed minute | Canon status |
|---|---|---|
| Explosives defeat the Beast at the gate | Fri 24 Aug, 8:30 pm | **[PLAY]** The Beast died to explosives, **not** fire in Crooked Bend Cave. |
| Homeworld directive to eliminate Suzanne | 9:00 pm | **[PLAY]** Unresolved. Josh decides; the Keeper does not. |
| Warehouse: Suzanne and Crazy Dave found captive | 9:20 pm | **[PLAY]** Pete alive; no NPC death assigned. |
| Seized nuclear weapon detonates on the outskirts | 9:45 pm | **[PLAY]** Federal authorities were present; the hunters sheltered in the bunker. In-world end time unrecorded. |

**What the load action will not do**

- **It will not invent in-world times.** The four beats carry proposed minutes only, because the debrief records no clock times. Edit any beat whose actual time you know.
- **It will not resolve the Lot 5 campsite beats** — the Beast encounter, Pete missing, Pigeon's bonfire, the ranger call, the default response. The debrief records no campsite scene, so mark them **Altered** or **Prevented** yourself, or leave them unplayed.
- **It will not record a gate opening.** The victory happened at the arch, but no opening was established. The gate stays **unverified** until the fiction opens it.
- **It will not assign any NPC death, decide Kepler's fate, or settle Suzanne's allegiance.**

Everything still unrecorded — hunter names and sheets, bunker occupants, the nanoblade's tags, the gold, the session's end time, the gate's condition — is listed in the [episode 2 Keeper prep](./AMNESTY_SESSION_02_KEEPER_PREP.md), which also carries the **Ep. 2 prep** tab in the site.


## Locked opening — choose consequences, not a script

| Original baseline · Fri 24 Aug | Canon status | When your hunters interfere |
|---|---|---|
| **12:00 pm:** Sheriff Owens meets the three investigators he found online | **Keeper-created premise** (not a podcast scene) | Edit Owens's briefing to reflect exactly what he suspects. Do not give him knowledge of the Beast or Sylvain. |
| **5:15 pm:** Pigeon and Pete encounter the malformed bear | Beast encounter is in Episode 1; the minute is a **table choice** | Mark **Prevented**, **Altered** or **Occurred** as the fiction determines. |
| **5:20 pm:** Pete goes missing | Separation/missing Pete is in Episode 1; the minute is a **table choice** | If the hunters stop the attack, Pete might never vanish. Do not auto-create a missing person. |
| **5:35 pm:** Pigeon starts her protective bonfire | Bonfire is in Episode 1; minute is a **table choice** | If she escapes differently, this fire may be delayed or unnecessary. |
| **5:50 pm:** Rangers receive disturbance reports | Ranger/fire complaint is in Episode 1; minute is a **table choice** | Change or cancel the report if the scene has changed. |
| **6:10 pm:** Default response to Lot 5 | Duck arrives shortly after 6 in Episode 1; minute and **your hunters' arrival** are table choices | Your hunters can go somewhere else. |

Each baseline remains visible even when you edit its *proposed occurrence time*. Advancing the clock will **flag unresolved, due events for Keeper review**, never execute them automatically. Tick **Hunters altered the planned incident** on the Live Desk if their actions affect the opening chronology. The five incident outcomes are independent; resolving one does not blindly set the others.

Use the note beside each event to record **the actual result**. Keep the research chronology intact as a reference, not an inevitability.

### Noon with Sheriff Owens

Sheriff Owens can reasonably hire outsiders because of odd animal activity. He has no secret briefing on the Abomination, does not know the gate or the Pine Guard, and was not a participant in the recorded episode opening. The podcast does **not** provide a complete week of police reports for Sunday–Thursday. Avoid presenting invented missing dogs, glowing light, composite tracks or black slime in police custody as confirmed canon. The editable briefing makes these choices explicit.

## The lunar calculation: exact versus approximate

- **Verified historical full moon:** **Sunday 26 August 2018 at 11:56 UTC / 7:56 am EDT**.
- **Friday 24 August:** **waxing gibbous**; the simple cycle model returns approximately **96–97% illuminated**, consistent with the table's agreed **96–98%** and the original Episode 1 'waxing, nearly full' narration.
- **Later dates:** a **29.530588853-day** average synodic month anchored at the 2018 full moon gives approximate phase and illumination. This is a planning estimate, **not an ephemeris**, and doesn't claim exact future full-moon instants.
- The clock stores **local EDT civil time** for the first 60 days beginning 24 August 2018. That entire selected period precedes the November 2018 DST change; the Australian device timezone does **not** affect the displayed in-game time.
- The software deliberately **does not guess exact moonrise, moonset, moon altitude, the gate's orientation, woodland occlusion, weather or which beam touches the arch**. Record these when you establish them in play.

## How to use the gate honestly

The Sylvain research and original episode material establish a **three-stone arch** activated by **genuine moonlight**, and a compact mirror or shield can reflect moonlight to the arch. No universal **full-moon-only gate**, **24-hour cooldown**, **automatic midnight opening** or precise Beast transit timestamp is supported.

1. If the characters approach the arch, record what they **actually observe** under **Conditions around the arch**. Weather and day/night are manual Keeper observations.
2. If direct moonlight or *reflected genuine moonlight* reaches the stones, you may narrate the portal's activation **as supported by the fiction**.
3. Press **Record gate OPEN** only once it truly opens; this timestamps the fact in the campaign's in-game time and records the light source.
4. Press **Record gate CLOSED** if it closes. A closed portal can reopen on genuine moonlight; there is no automatic cooldown.
5. **Last confirmed opening** remains **unknown** until you manually record one. **Next opening** remains conditional, never a fictional exact timestamp.

**The moon's fullness does not prove a visible beam is hitting the stones.** A nearby full moon is not permission to treat a shaded, cloud-covered arch as open. Likewise, the absence of the full moon is not proof a bright, directly or indirectly moonlit arch cannot open.

The suggested arrival of the Beast on the previous Sunday is a **possible table invention**, not a canon timestamp and **not an entry generated automatically** by this tool. Abomination-arrival cycles and gateway access are separate questions.

## During a session

1. Start on **Live Desk**, confirm the active scene and in-game time.
2. Open **Mystery Clock**. Review the next proposed event and what the hunters have already done.
3. Advance time only when a fictional interval actually passes. New or overdue beats remain **Planned** until you decide their outcome.
4. Mark **Occurred / Altered / Prevented** and write the actual outcome. You may adjust a future proposed time, while preserving the original reference minute.
5. Add **a new potential event** to reflect hunter choices, a new witness, a delayed patrol or an approaching threat. Unlike a static countdown, each beat can have its own time, place, notes and outcome.
6. Use the existing Live Desk session journal to record dialogue, rolls, physical clues and consequences; the new clock reuses these entries. Use **Export session JSON** to back up the entire current state.

## Limitations and safety

- **Keeper-only, publicly hosted material.** The public website and research Markdown are not authenticated. Do not share the Keeper URL or secret data with players.
- **No cross-device sync.** State is on one browser unless explicitly exported/imported.
- **No automatic weather API or planetarium.** Actual clouds, canopy, weather, moonrise/moonset and gate activation require Keeper observation/ruling.
- **No forced events.** Even after 5:20 pm, Pete's status remains Planned until you record what happened.
- **Not official stats or podcast-provided dates.** The chosen 2018 year, minute-level incident chronology and sheriff hiring scene are this table's continuity, not direct transcription.

## Sources

- [Official Amnesty Episode 1 transcript](https://maximumfun.org/transcripts/adventure-zone/amnesty-episode-1-transcript/) — opening waxing moon, campsite, Pigeon, Pete.
- [Official Amnesty Episode 3 PDF](https://maximumfun.org/wp-content/uploads/2019/10/TAZ090-Amnesty03-Episode-3.pdf) — compact mirror and actual moonlight.
- [Sky & Telescope, August 2018 Moon Data](https://skyandtelescope.org/wp-content/uploads/Moon_Data_Aug2018.pdf) — 26 August 11:56 UTC full moon.
- [Locked campaign calendar](./AMNESTY_BEAST_HUNT_LOCKED_CAMPAIGN_CALENDAR.md) and [Sylvain canon gazetteer](./SYLVAIN_BEYOND_THE_GATE_KEEPER_GAZETTEER.md) — scope and canon boundaries.

**Developer note:** `motw/mystery-clock.js` encapsulates the phase estimation, canonical baselines, state normalisation and custom-event/gate controls. `motw/live-keeper.js` owns the session, audit history and localStorage. Mirror changes to `public/motw/` and test live access from `/motw/?tab=mystery`.
