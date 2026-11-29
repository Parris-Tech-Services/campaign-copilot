# Campaign Copilot

A simple, versatile web app for D&D 5e players to use during live sessions. Helps you think clearly, track quests, manage NPCs, and get AI-assisted suggestions for what to do next.

## Features

- **Session Brain**: Type what just happened and get 3 suggested next options
- **Quest & Rumour Tracker**: Keep track of all open quests, filter by location, toggle status
- **NPC & Business Notes**: Manage NPCs and business venture ideas
- **LocalStorage Persistence**: All data saved locally in your browser
- **Dark Theme**: Easy on the eyes for low-light gaming sessions
- **Responsive Design**: Works on desktop and mobile

## Monster of the Week — Amnesty Keeper page

**Post-Beast campaign continuation:** [The Kepler Incident — Aftermath & Pairing 14198](docs/adventures/AMNESTY_KEPLER_INCIDENT_AFTERMATH.md) — Keeper-only spoilers, combined gate anomaly, disaster aftermath and three linked mysteries. Proposed events remain subject to table continuity.

**Mystery Clock (Priority 4):** [Open the evolving Friday mystery timeline](https://parris-tech-services.github.io/campaign-copilot/motw/?tab=mystery) · [Moon/gate guide](docs/adventures/MOTW_MYSTERY_TIMELINE_MOON_GATE_GUIDE.md). Proposed incidents remain editable and never auto-occur. Phase estimates follow the 2018 historical full moon; actual gate opening requires observed real or reflected moonlight and a Keeper confirmation. Both the clock and incidents share the Live Desk JSON state.
**Slop index:** [`npm run slop`](docs/SLOP-INDEX.md) scores the Keeper writing for stock vocabulary, stock structures, dash clustering and repetition, and `npm run slop:check` holds the CI ratchet. The first pass took the corpus mean from 3.60 to 1.80 and the worst document from 17.31 to 5.22. Deliberate exceptions are listed with reasons in `tools/slop-allow.json`.

**Session 01 actual play:** the first session is recorded as continuity rather than podcast canon — [debrief](docs/adventures/AMNESTY_SESSION_01_2026-11-29.md) and [episode 2 Keeper prep](docs/adventures/AMNESTY_SESSION_02_KEEPER_PREP.md). The Mystery Clock ships a **Load Session 01 record** action: it writes the four played beats and marks the Owens briefing altered, and it never resolves the campsite baselines, the gate log, an NPC death or the Visitor's directive by itself.

**Live Keeper dashboard:** [Open the session desk](https://parris-tech-services.github.io/campaign-copilot/motw/?tab=live) · [Operating guide](docs/adventures/MOTW_LIVE_KEEPER_GUIDE.md). The screen shares the existing clue and countdown state, tracks current scenes and harm, and can export/restore a local session JSON file. It is **Keeper-only in content, not access-controlled**: do not share the public site with players.

**Development priorities:** [Five-item Monster of the Week live-session engine to-do list](docs/adventures/MOTW_SESSION_ENGINE_TODO.md) — Keeper dashboard, hunter sheets, interactive Kepler map, evolving in-game timeline, and session memory. Includes a spoiler-safe publishing prerequisite and testable acceptance criteria. These are **planned**, not yet implemented.

The Amnesty workspace has two front ends over the same content: the React panel in
`src/components/MonsterOfTheWeekPanel.tsx` and the standalone Keeper page at
`motw/index.html` (mirrored to `public/motw/index.html`).

Keeper NPC dossiers live in exactly one place: `src/data/amnestyNpcs.json`. Edit that
file, then regenerate the embedded copy inside the standalone page:

```bash
npm run npcs:sync    # rewrite the dossier payload in both Amnesty page copies
npm run npcs:check   # fail if the committed copies are stale (CI runs this)
```

Every dossier keeps podcast-established material separate from Keeper portrayal, carries
a spoiler tier, and stores original sample dialogue — never transcribed podcast lines.

Each dossier also carries two stat layers, both flagged as Keeper preparation rather than
podcast canon: a Monster of the Week note (bystanders have no harm track; threats and allies
get Harm capacity, Armour, attacks and a weakness) and a collapsed D&D 5e conversion for the
D&D dashboard.

## Kepler atlas — three interactive maps

The Keeper workspace includes three generated SVG maps of fictional Kepler, West Virginia:

- **The approach** — the valley, Mount Kepler, the national forest and the rough position of the Lodge and gate.
- **Riverside and Topside** — the street-level reading of the valley town and the old ski village above it.
- **The hunt** — Lot 5, the trail network, the Lodge, the gateway clearing and the canon one-mile Abomination radius.

Drag to pan, scroll to zoom, click a numbered marker for evidence-labelled detail (summary, Keeper note,
places, people and clues), and mark places discovered. The viewer reads `motw/maps/kepler-maps.json` plus one
SVG per map.

Terrain is *plausible* Appalachian ridge-and-valley form generated from an elevation model — contours, drainage
and spot heights — not a survey. Kepler is fictional and the episodes never fix distances, so the maps carry a
schematic scale bar and no mileage claims.

```bash
npm run maps:sync    # regenerate the three maps and their shared place data
npm run maps:check   # fail if the committed maps are stale (CI runs this)
```

## Tech Stack

- **React 19** + **TypeScript**
- **Vite** for fast development
- **TailwindCSS** for styling
- **localStorage** for data persistence

## Getting Started

### Prerequisites

- Node.js 18+ (20.19.0+ recommended)
- npm

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

The app will be available at `http://localhost:5173`

### Build

```bash
npm run build
```

### Preview Production Build

```bash
npm run preview
```

## Project Structure

```
src/
├── components/
│   ├── SessionPanel.tsx      # Main AI suggestion panel
│   ├── QuestTracker.tsx      # Quest management
│   └── NPCBusinessPanel.tsx  # NPCs and business ideas
├── aiClient.ts               # AI suggestion abstraction (ready for LLM)
├── storage.ts                # localStorage helpers
├── types.ts                  # TypeScript type definitions
├── App.tsx                   # Main app component
└── main.tsx                   # Entry point
```

## LLM Setup (Groq)

- The backend can call Groq's OpenAI-compatible chat API. Store your secrets in a `.env` file at the project root:

```bash
GROQ_API_KEY=YOUR_REAL_KEY_HERE
GROQ_MODEL=llama3-70b-8192
GROQ_BASE_URL=https://api.groq.com/openai/v1
```

- The server entry (`server/index.ts`) loads environment variables via `dotenv`. The server will prefer Groq when `GROQ_API_KEY` is set, otherwise it will use `OPENAI_API_KEY` if configured. All LLM calls are performed server-side; the API key is never exposed to the browser.


## Usage

1. **Set Current Location**: Enter your current location (e.g., "Seahaven", "Two Weeks at Sea")
2. **Describe What Happened**: Type the most recent development in the session
3. **Get Suggestions**: Click "Suggest Next 3 Options" to get AI-assisted ideas
4. **Track Quests**: Add quests, set their status, and filter by location
5. **Manage NPCs**: Keep notes on NPCs you meet, their roles, and locations
6. **Business Ideas**: Track business ventures and opportunities
7. **Export / Import**: At the end of a session you can export the active campaign to a JSON file (Downloads). Next time, use the Import button in the Campaigns panel to load that file — the app will overwrite local data and reload so you can continue where you left off.

## Documentation

Additional documentation is available in the [`docs/`](./docs/) folder:

- [Implementation Status](./docs/IMPLEMENTATION_STATUS.md) - Current feature status
- [Prompt Status](./docs/PROMPT_STATUS.md) - Which prompts have been implemented
- [Quick Start Guide](./docs/QUICK_START.md) - Quick setup instructions
- [Setup Guide](./docs/SETUP_GUIDE.md) - Detailed setup instructions
- [Test Checklist](./docs/TEST_CHECKLIST.md) - Testing procedures
- [Server Documentation](./docs/server-README.md) - Backend API documentation

## Future Features (Planned)

- v0.2: Hub/Lead model, smarter rule-based suggestions
- v0.3: Real LLM integration (OpenAI API)
- v0.4: D&D Beyond character integration
- v0.5: Screenshot analysis for VTT suggestions

## License

MIT
