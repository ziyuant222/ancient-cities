# Audio sources and licences

## Music: complete creator-produced recordings, not project synthesis

The rejected procedural BGM has been replaced by **two complete recordings by Kevin MacLeod**, distributed under **Creative Commons Attribution 4.0 (CC BY 4.0)**. These files are **not CC0 and not original music by this project**. No film/game soundtrack extraction, signup, credentials, paid service or generative model was used.

Required credit (retain in an accessible site credits/source link as well as with redistributed audio):

> “Guzheng City” and “Ripples” — Kevin MacLeod ([incompetech.com](https://incompetech.com/)). Licensed under [Creative Commons: By Attribution 4.0](https://creativecommons.org/licenses/by/4.0/). Modified for this project by loudness normalization, 20 ms edge fades and MP3 re-encoding; complete compositions retained.

The full legal terms are included in [CC-BY-4.0.txt](CC-BY-4.0.txt). Recording-specific URLs, identifiers, source/output SHA-256 hashes and measurements are also available in [music-licenses.json](music-licenses.json). CC BY permits commercial use, redistribution and adaptation with attribution; neither NC nor ND applies. No endorsement by the artist is implied.

### Verified original-creator evidence

Verified on 2026-12-31 against the creator's own [machine-readable catalog](https://incompetech.com/music/royalty-free/pieces.json), which powers the original track pages below (`fetch('pieces.json')` in their HTML). Each exact track entry supplies its ISRC, filename, direct recording URL, `license` and `credit`; this is a licence for these recordings, not a public-domain-composition claim. The raw creator HTML and catalog snapshot are retained locally in `.local/retry/music/`.

| Runtime file | Exact title / artist | Original creator page | Direct recording | Licence |
| --- | --- | --- | --- | --- |
| `bgm-day.mp3` | Guzheng City / Kevin MacLeod; ISRC USUAN2100001 | [Track page](https://incompetech.com/music/royalty-free/index.html?Search=Search&isrc=USUAN2100001) | [Creator MP3](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Guzheng%20City.mp3) | CC BY 4.0 |
| `bgm-night.mp3` | Ripples / Kevin MacLeod; ISRC USUAN1100691 | [Track page](https://incompetech.com/music/royalty-free/index.html?Search=Search&isrc=USUAN1100691) | [Creator MP3](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Ripples.mp3) | CC BY 4.0 |

Selection rationale is based on the **creator's descriptions, not a claimed human audition**: Guzheng City lists guzheng and dhol percussion, “Bright, Calming, Relaxed”, 104 BPM; Ripples is described as a solitary plucked-string piece, “Calming, Mystical, Relaxed”, 57 BPM. Ripples' instrument field says “Koto” while its prose says “Chinese guzheng”; we do not resolve that discrepancy by inventing a performance provenance. These are modern background compositions, **not Tang music reconstructions or evidence of authentic historical instrumentation**. Their recording/sampling method is not established here.

### Preparation and measurements

Both compositions retain the entire source timeline and cadence, with no arbitrary loop splice, rearrangement, added instrument, tempo change or pitch change. FFmpeg 8.1 / libmp3lame performs two-pass **linear** loudness normalization (target -24 LUFS, ceiling -3 dBTP, LRA target 11), 20 ms safety fades at the outer edges, then 128 kbps / 44.1 kHz stereo MP3 encoding. Linear mode was verified; there is no dynamic normalization/compression in the prepared files. Exact FFmpeg filters and measurements are saved in `.local/retry/music/preparation-report.json` and the per-file FFmpeg logs.

| File | Encoded duration | Bytes | Integrated LUFS | True peak | SHA-256 |
| --- | ---: | ---: | ---: | ---: | --- |
| `bgm-day.mp3` | 114.076735 s | 1,826,493 | -24.45 | -7.25 dBTP | `56ccae942e933759075d65be023c662ea4b5e2ad128471d5c2ed526a3cc36636` |
| `bgm-night.mp3` | 205.453061 s | 3,288,504 | -24.45 | -6.64 dBTP | `562e2fc7a88bab2f3683a8ca9bb224076c87156f8ce9965158a40505af7c6075` |

Original downloaded SHA-256:

- Guzheng City: `7d117a43cad22ff05b32340f2bd331368c48342f503eab85b1e5c403043d4be6` (3,654,552 bytes).
- Ripples: `a2a2c0df863955d4ae4801aae7cf51c716e255aadfd7e87419228c5c5182c87c` (8,220,237 bytes).

The two shipped music files total 5,114,997 bytes. All eight MP3 files total **6,314,343 bytes (6.022 MiB)**: slightly over the old 6 MiB limit, below the replacement budget of 12 MiB. Shortening a composition solely to meet the old duration assertion would defeat this replacement.

Reproduce from the repository root:

```sh
node scripts/prepare-music.mjs
# Or reuse a verified local cache containing guzheng-city.mp3 and ripples.mp3:
node scripts/prepare-music.mjs --source-dir=/path/to/cache
node --test tests/music-assets.test.mjs
```

The preparation script downloads only these two source recordings if missing and refuses a source SHA-256 mismatch. It never substitutes synthesized music. Requires Node.js, curl, ffprobe and FFmpeg with libmp3lame; no runtime network dependency on the creator. FFmpeg versions can change MP3 bytes, so compare the resulting report before updating the pinned manifest. Do not silently accept a changed upstream recording.

**Audition is still required.** Compact processed excerpts are `.local/retry/music/day-audition.mp3` (first 32 s) and `night-audition.mp3` (first 40 s), each with a preview-only ending fade. I could decode and measure the audio but could not actually listen; neither the catalog adjectives nor LUFS/FFT measurements demonstrate that the music sounds pleasant or fits the scene. The user is the final listening judge. If either piece is unsuitable, keep music off rather than restoring the rejected oscillators. Full assets—not excerpts—are used by the runtime. These are finite compositions, not claimed gapless loops; playback must preserve a pause between repetitions and must not superimpose independent day/night melodies.

## Unchanged original ambience and hoof effects

Only the **six files below** remain project-original procedural audio (现代原创环境音 / 原创合成), released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Optional credit: 城阙志 contributors. They are not field recordings or historical soundscape evidence. No third-party sample was used for these six assets. Existing `src/scene/people/street.mp3` is outside this directory; see [film sources](../film/SOURCES.md) for its separate provenance.

| File | Duration | Bytes | SHA-256 |
| --- | ---: | ---: | --- |
| `amb-market.mp3` | 28 s | 224,672 | `faac79369bd2c75dd6c244e13ec37a7cde77cd04bc6757aa3885db0433a150b7` |
| `amb-street.mp3` | 36 s | 288,819 | `ca5911be43795bcfc577fbe658debc1ca8453e5b502a45d4a5a1830992522acc` |
| `amb-woods.mp3` | 32 s | 256,639 | `b07dae5fdc49d584b8a9f4ae9d887b20eb4fbc492fc6a5559e4d0f920bebcae8` |
| `amb-water.mp3` | 24 s | 192,677 | `bafcc1deeac6b5b77559725d96cf92175dfb8f97e9db0bba625e3d931afaff07` |
| `amb-night.mp3` | 28 s | 224,660 | `e8649b1905f0f8c7f9958f930de9a21e73b5fd196aa5383871755736d927d905` |
| `hoof.mp3` | 1.38 s | 11,879 | `6d430c4ef8694cffc0d25098eeebf65acb70f2c49136615bed1c13ed696445c5` |

`node scripts/audio-synth.mjs` now regenerates only those ambient/hoof files and **cannot overwrite either licensed BGM**, including with `--only=bgm-day` or `--only=bgm-night`. Its old score helpers remain unused for compatibility, not as a music fallback. The old `.local/audio-preview/soundscape-preview.wav` belongs to the rejected score and is not a current audition. Code remains under the repository's [MIT licence](../../LICENSE).
