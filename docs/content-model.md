# Content model

Everything the site shows comes from plain YAML files in `projects/<slug>/` and from `tools.yml`. Media files live in `public/media/<slug>/`. One folder per project. For a guided exercise, add the project slug, question, explanation and optional comparison and prompt IDs in `src/lib/home.ts`. Other projects still appear in the library.

House style for all text: British English, no em dashes (use a comma, colon or full stop), no emojis, plain sentences. Dates are ISO `YYYY-MM-DD`.

## projects/<slug>/project.yml (required)

```yaml
slug: maison-du-lac              # same as the folder name, lowercase kebab
title: Maison du Lac
summary: One or two plain sentences on what it is and what was learnt.
kind: concept-house              # concept-house | film | creator-series | website | music-video | photo | tools
status: live                     # live | in-progress | paused | done
started: 2026-10-01
updated: 2026-12-17
order: 1                         # position on the home page
live_url: https://maison.ngnc.net        # optional
source:                          # where the originals live on Gray's Mac (never committed)
  - ~/Downloads/maison-du-lac
repo: ciscosurplus/maison-du-lac         # optional, private repos are fine to name
tools: [higgsfield, nano-banana, blender]  # ids from tools.yml
cover: mdl-hero-dusk             # a media id from media.yml
public:                          # optional: words the public build prints instead of the ones above
  title: Maison du Lac           # (required, with summary, when approval is partial)
  summary: A concept house above Lake Geneva.
approval: none                   # none | needed | partial (see Approval below)
approval_reason: ""              # e.g. "Client work" or "Shows a real person's likeness"
```

## projects/<slug>/steps.yml (dated log, oldest first)

```yaml
- date: 2026-10-03
  title: Wrote the brief and the site story        # short, past tense
  tools: [claude]                                   # tool ids
  model: Claude Opus 4.5                            # optional, free text (model name and version as recorded)
  detail: One to three sentences on what was done and why.
  prompt: optional short prompt text, or the id of an entry in prompts.yml
  media: [mdl-brief-board]                          # optional media ids
  ref: 01_Brief/MDL_Brief_v02.md                    # optional, path in the source project the fact came from
```

## projects/<slug>/lessons.yml

```yaml
- date: 2026-10-05
  title: Lock the camera before changing the light
  kind: worked          # worked | failed | cost | next   (next = what we would do differently)
  body: One to three sentences, specific and checkable.
  tools: [higgsfield]
  ref: _AI_Markdown/notes.md   # optional source path
```

## projects/<slug>/prompts.yml (optional)

```yaml
- id: kitchen-dusk
  title: Kitchen at dusk
  date: 2026-10-07
  tools: [nano-banana]
  model: Nano Banana Pro
  prompt: |
    The prompt exactly as recorded (trim very long ones, mark the cut with [...]).
  notes: What it produced and what changed next time.
  media: [mdl-kitchen-dusk]
```

## projects/<slug>/costs.yml (optional, only what is recorded)

```yaml
- date: 2026-11-02
  tools: [higgsfield]
  amount: 120
  unit: credits         # credits | GBP | USD | EUR
  what: Twelve Kling 2.5 clips at 10 credits each
  media: [mdl-clip]     # optional, links the cost to its output and inherits its visibility
  ref: 06_Film/log.md
```

## projects/<slug>/media.yml (the manifest)

```yaml
- id: mdl-hero-dusk               # unique across the whole repo: prefix with a short project code
  title: The house at dusk from the lake
  kind: image                     # image | video
  file: media/maison-du-lac/hero-dusk.jpg       # path under public/, the committed web version
  thumb: media/maison-du-lac/hero-dusk-thumb.jpg  # images: small version; videos: the poster frame
  original: ~/Downloads/maison-du-lac/04_Renders/MDL_R07_dusk_v03.png   # never committed
  date: 2026-10-12
  tools: [nano-banana]
  model: Nano Banana Pro
  caption: One sentence a visitor would want to know.
  width: 1600
  height: 900
  captions: media/maison-du-lac/film.vtt  # optional English WebVTT track for a video
  duration: 8.0                   # videos only, seconds
  featured: true                  # optional: shows in the project's best-of strip
  approval: needed                # optional: needed for client work or a real person's likeness
  approval_reason: Client work
```

In a partly cleared project, an item that may be public carries these instead:

```yaml
  approval: cleared
  public_url: https://adria.ngnc.net/img/b024556fc54e7a90-2400.webp   # where it is already public
  public:                         # the only words the public build prints about it
    title: From the air, high over the pool and the terraces
    caption: The house from the air on its dry hillside.   # optional
```

## projects/<slug>/comparisons.yml (side-by-side sliders)

```yaml
- id: mdl-kitchen-first-final
  title: Kitchen, first attempt against final
  kind: first-vs-final        # first-vs-final | sketch-vs-render | model-vs-model | before-after-feedback | other
  before: mdl-kitchen-v01     # media ids, both images, ideally the same aspect ratio
  after: mdl-kitchen-v04
  before_label: First attempt, Nano Banana 2
  after_label: Final, Nano Banana Pro with a plan reference
  note: What changed between the two and why.
```

The slider needs two images. For a video comparison, add a matching still from each video as an image media item and compare those; reference the videos in the note or as their own media items.

## Approval

The private site shows everything, with marks. `npm run build:public` shows only what has been approved.

| Project `approval` | In the public build |
|---|---|
| `none` (default) | Everything except entries marked `approval: needed`. Steps, prompts and comparisons that use a withheld picture go with it. Steps, lessons, prompts, costs, media and comparisons can all be marked. |
| `needed` | Nothing. |
| `partial` | Nothing except the pictures, films and comparisons marked `approval: cleared`, in their own `public:` words. An unmarked item stays out. |

In a `partial` project, steps, lessons, prompts, costs, tools, models, dates and the private titles, captions and notes never reach the public build, and they cannot be cleared. A comparison can be cleared only when both of its sides are, and needs `public:` with a `title`, `before_label` and `after_label` (a `note` is optional). Write the `public:` words from what the public site already says.

A `before-after-feedback` comparison tells the story of the client's feedback even when both pictures are public. Clear one only when Gray has said yes to that pair, and record it as `cleared_by: "Gray, <date>"`; the build fails without it. Its `public:` words describe the two designs as they stand and never mention the feedback, and the public build labels it "Side by side".

`npm run check:public` inspects the public build, lists what each partly cleared project shows, and fails if anything withheld is in it. CI runs it on every pull request.

## tools.yml (repo root)

Canonical tool ids. Use these in every file. If a project used a tool that is not here, use a lowercase kebab id and list it in your report so it can be added.

`higgsfield`, `google-flow`, `veo`, `nano-banana`, `heygen`, `hyperframes`, `remotion`, `elevenlabs`, `blender`, `muse`, `suno`, `kling`, `claude`, `claude-code`, `gemini`, `chatgpt`, `ai-studio`, `antigravity`, `picsart`, `canva`, `capcut`, `descript`, `napkin`, `ffmpeg`, `coolify`, `postiz`, `immich`, `x`, `youtube`, `instagram`, `tiktok`.

Models (Veo 3.1, Nano Banana Pro, Kling 2.5, Soul, Seedance and so on) go in the `model` field as free text. `veo` and `nano-banana` are also tool ids so they can be credited on the tools page.

## Media rules

- Only curated, compressed web versions are committed. Originals stay on the Mac and are referenced by `original:`.
- Use `scripts/add-media.sh` to make web versions: images become a JPEG at most 1600 px on the long edge plus a 640 px thumb; videos become H.264 at most 1280 px on the long edge plus a poster frame. Metadata (including GPS) is stripped.
- Budget: `public/media` stays under 250 MB, the whole repo under 300 MB. Per project: maison-du-lac 55 MB, mara-veyre 25 MB, film-studio 60 MB, kuca-adria 35 MB, kuca-adria-living-version 35 MB, tools-homepage 5 MB, muse 25 MB. No single file over 8 MB. Use short excerpts by default. A full viewing copy can fit the same limits by lowering its bitrate or resolution. Check the full picture and audio for private material before adding it.
- Privacy: no children's names from the elf film anywhere in the repo, no real children's faces, nothing from NTT DATA, Pacelayer, Wispnet, research-studio or any client-confidential repo, and no keys, tokens or passwords.
- Kuća Adria (both versions) is client work: `approval: partial` on the project. An item is `cleared` only when the same picture or film is on adria.ngnc.net or adria-living.ngnc.net without a login, with that address as its `public_url`. Everything else stays `needed`. On 20 December 2026 Gray also cleared five pairs that set the two designs side by side (aerial, pool house, bedroom view, wellness and konoba); that yes covers no other comparison.
- Anything showing a real person's likeness: `approval: needed` with the reason.

## tools.yml schema

```yaml
- id: higgsfield
  name: Higgsfield
  kind: video          # image | video | voice | music | 3d | motion | assistant | code | publishing | hosting | model
  url: https://higgsfield.ai
  what: One sentence on what the tool is (checked against the vendor's own site).
  use_for: What Gray uses it for in these projects, finishing the sentence "Used for ...".
```

The site works out which projects used each tool from the project files, so do not list projects here.
