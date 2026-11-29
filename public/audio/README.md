# Narration audio

Rendered audio kept here for reuse. Source text for each file is in `source/`; voice ids and the model are in `voices.json`; rendered by `tools/narrate.mjs`.

```bash
export CARTESIA_API_KEY=...            # never commit the key
node tools/narrate.mjs --text public/audio/source/long-way-home.txt --voice ella --speed slow
```

Every render writes into `public/audio/<folder>/` in this repository and appends a line to `index.json`, so a file is never produced without a record of how it was made.

| File | Voice | Model | Length |
|---|---|---|---|
| `story/long-way-home-ella.mp3` | Ella – Caring Scout | sonic-3, slow | 3:18 |
| `story/one-more-pour-harlow.mp3` | Harlow – Warm Support | sonic-3, slow | 3:09 |
| `story/one-more-pour-julia.mp3` | Julia – Gentle Guide | sonic-3, slow | 3:04 |
| `story/one-more-pour-jade.mp3` | Jade – Steady Companion | sonic-3, slow | 2:40 |
| `story/long-way-home-jacqueline.mp3` | Jacqueline – Reassuring Agent | sonic-3, slow | 3:13 |
| `summary/slop-index-summary-clive.mp3` | Clive – Measured Expert | sonic-3 | 2:21 |
| `summary/slop-index-summary-ella.mp3` | Ella – Caring Scout | sonic-3 | 2:35 |

**Provenance and rights.** Audio generated through the repository owner's own Cartesia account from the texts in `source/`. The texts are original writing for this repository. Cartesia's terms apply to the generated audio; check them before publishing it anywhere.

**Do not commit `CARTESIA_API_KEY`.** `tools/narrate.mjs` reads it from the environment only.

**Visibility warning.** This repository is public. Anything committed here is public, whether or not the Pages site links to it. `audio/` is not part of the deployed site (`public/` is), but it is public in git history.
