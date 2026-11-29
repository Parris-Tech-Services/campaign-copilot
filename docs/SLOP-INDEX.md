# Slop index for the Amnesty / Monster of the Week writing

**Prepared 29 November 2026. Tool: `tools/slop-index.mjs`, patterns in `tools/slop-patterns.json`, exceptions in `tools/slop-allow.json`.**

This applies the originality research's slop-score model (see `research-originality/ANTISLOP.md` and `ORIGINALITY.md` in the projects folder) to the Keeper writing in this repository, and then uses it to actually edit the writing.

```bash
npm run slop                 # score the corpus, worst first, with the flagged spots
npm run slop:check           # CI gate: fails if any document scores above 6
node tools/slop-index.mjs --boilerplate   # sentences repeated across documents
node tools/slop-index.mjs --json          # machine-readable
```

## 1. Result

Measured with the same tool before and after this pass, over the same 35 documents:

| | Before | After |
|---|---|---|
| Documents | 35 | 35 |
| Words | 52,315 | 52,305 |
| Mean score | **3.60** | **1.80** |
| Worst document | **17.31** (*revise*) | **5.22** (*watch*) |
| Documents in *revise* (>15) | 1 | **0** |
| Documents in *watch* (5–15) | 4 | 1 |

Bands are the research suite's heuristic thresholds (ok ≤5, watch ≤15, revise >15). They are not validated; they are tuned for narrative prose, and this corpus is reference documentation, so treat the number as a prompt for editing rather than a verdict.

## 2. What the score is

Weighted hits per 1,000 words, from the same model as `slop_lint.py`:

| Category | Weight | What it catches |
|---|---|---|
| `words` | 1.0 | Stock vocabulary (*delve, crucial, showcase, testament, resonate*…) |
| `phrases` | 3.0 | Stock constructions (*a testament to*, *a sense of X*, *serves as a*…) |
| `negative_parallelism` | 4.0 | "not X, but Y" framing |
| `vacuum_negation` | 3.0 | "she is not a vending machine / he is not a villain" — disclaiming a role instead of showing the want |
| `participial_significance` | 3.0 | Tacked-on "…, underscoring that…" clauses |
| `dash_cluster` | 3.0 | Two or more em dashes in one sentence |
| `paragraph_aphorism` | 3.0 | Tidy closing moral |
| `em_dash_excess` | 1.0 | Em-dash rate above 3 per 1,000 words |
| `repeated_openers`, `repeated_trigrams` | 2.0 / 1.5 | Consecutive sentences starting the same way; phrases repeating 6+ times |
| `rule_of_three` | **0.25** | Triplets — heavily down-weighted here (see §4) |
| `corpus_boilerplate` | 2.0 | Sentences repeated verbatim across three or more documents |

## 3. What the first run actually found

The headline was not vocabulary. The corpus has **22 stock-word hits across 52,000 words**, and roughly half of those were false positives or canon (*Beacon* is Duck Newton's sword; *whispers* and *echoes* are deliberate imagery). The real findings:

1. **Dash density, not dash presence.** Four documents were carrying 8–13 prose em dashes per 1,000 words, mostly as clause-bracketing. The worst offender was the session 02 Keeper prep added in the same commit series.
2. **Role-disclaiming negations** in the NPC dossiers: "She is not a faction to win, but a person with a job", "She is not a vending machine for magic items". Both were doing the work of a description without describing anything.
3. **Inline counts formatted as dash-soup**: three countdowns written as `Day — one apparent return; Shadows — contradictory recollections; …`, which was hard to read at the table anyway.

Template sameness between dossiers was **not** a problem: the only phrases shared across four or more documents are JSON schema keys.

## 4. Calibration decisions (and what they cost)

A metric that punishes documentation conventions produces busywork, so four things were deliberately excluded. Each is a judgement, not a fact:

- **Tables are scored.** The research tool strips Markdown table rows; most Keeper prose lives in tables here (situation boards, clue architecture, NPC dossiers), so stripping them would hide the writing.
- **Structural dashes are not.** Link titles (`[Session 01 debrief — recorded actual play](…)`), bold labels (`**READ ALOUD — ORIGINAL TABLE TEXT**`), labelled bullets (`- **5:15 pm** — Pigeon…`) and stat lines (`Crushing claws — 3-harm, hand`) are formatting, not prose. Only running-prose dashes count.
- **Sentences end at a line break.** Otherwise joining JSON fields invents "repetition" nobody wrote, which is exactly how the first run scored Janelle at 19.
- **Triplets are worth 0.25, not 0.5.** "trails, campgrounds, tree resources" and "Minister of the Arcane, researcher and later magic teacher" are content, not a rhetorical tic. Reference documentation enumerates.
- **Epistemic hedges are excluded entirely.** *May*, *not necessarily* and *unconfirmed* are how these documents mark evidence boundaries. Scoring them would push the Keeper writing away from accuracy and into confident nonsense — the opposite of the goal.

**Deliberate exceptions** live in `tools/slop-allow.json` with a reason each, and are subtracted and printed rather than ignored. At present: one line of Moira's dialogue, and *Beacon/Minerva* as canonical proper nouns.

## 5. What was edited

- **Dash reduction**, sentence by sentence, in the session 02 prep, the Kepler Incident aftermath, the live Keeper guide and one paragraph of the Sylvain gazetteer. Clause-bracketing dashes became commas, full stops or brackets.
- **Role disclaimers rewritten** as descriptions: the Interpreter now "has a job, and it is enormous"; Janelle's knowledge "comes from her by degrees, never on demand".
- **Stock diction replaced**: *crucial* → *the weakness that matters*; *serves as* → *is*; *a sense of normalcy* → *get back to an ordinary week*; *additionally suggests* → *also suggests*.
- **Three inline countdowns restructured** into lists, which is a readability improvement first and a metric improvement second.
- **Two negation frames in the Sylvain gazetteer** rewritten (the Quell "was never a king"; a photograph "can work normally").

Not touched on purpose: the **session 01 debrief** stays in the voice that recorded it — its remaining score comes from chronological repetition, and rewriting somebody's account of what happened at the table to satisfy a heuristic would be vandalism. It is the only document still in the *watch* band. **Mira and Oren are not renamed** anywhere; that is still the open canon decision from `ORIGINALITY.md`.

## 6. Using it while writing

1. Write, then run `npm run slop` on what changed.
2. Read only the flagged lines, and decide each one by hand. Delete what the flag is right about; leave what it is wrong about, and add a waiver if it will keep coming back.
3. Re-run. If the score went up because of a deliberate choice, raise the cap in `package.json` in a commit that says why.
4. Run `npm run slop:check` before pushing. CI also runs it, so a regression fails the build.

The loop that matters is step 2: the tool is external feedback for an editing pass. Models correct their own prose badly without something from outside pointing at the specific spots.

## 7. Limits

- **This is a quality check, not an AI detector.** Detectors of this kind misfire badly, including on non-native English.
- **Per-1,000-word scoring amplifies short documents.** One flagged sentence in a 250-word dossier scores like nine in a 2,000-word guide.
- **The corpus is documentation.** Keeper reference prose repeats proper nouns and enumerates by design; the fiction-shaped weights had to be loosened to fit, and the resulting number is therefore softer than it would be on story text.
- **Two remaining sources of noise**: `rule_of_three` still fires on ordinary lists, and `repeated_trigrams` fires on the campaign's own subject phrases. Both are down-weighted rather than fixed.
- **No player testing.** Whether tighter prose is more *fun* at the table is not answered here.
