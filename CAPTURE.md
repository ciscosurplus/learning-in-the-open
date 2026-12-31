# Capture

How to record a step, a lesson or a side-by-side while the work is fresh. Each one takes about a minute. Everything lands in `projects/<slug>/` as plain YAML (see `docs/content-model.md`) and shows on the site after the next push to `main`.

## The habit

At the end of a working session, before closing the tool:

1. **One step** for what you did, with the tool and model.
2. **One lesson** if anything surprised you: what worked, what failed, what it cost, what you would do differently.
3. **One picture**, and if there is a first attempt and a better one, **one side-by-side**.

## Commands

Run from the repo folder. Anything you leave out is asked for.

```sh
npm run add -- step   maison-du-lac "Rendered the kitchen at dusk" --tools nano-banana --model "Nano Banana Pro"
npm run add -- lesson maison-du-lac "Lock the camera before changing the light" --kind worked
npm run add -- media  maison-du-lac ~/Downloads/kitchen-v1.png mdl-kitchen-v1 --title "Kitchen, first attempt"
npm run add -- media  maison-du-lac ~/Downloads/kitchen-v4.png mdl-kitchen-v4 --title "Kitchen, final" --featured
npm run add -- compare maison-du-lac mdl-kitchen-v1 mdl-kitchen-v4 --kind first-vs-final --title "Kitchen, first against final"
npm run add -- prompt maison-du-lac "Kitchen at dusk" --tools nano-banana --prompt "..."
npm run add -- cost   maison-du-lac --amount 120 --unit credits --what "Twelve Kling clips" --tools higgsfield
npm run add -- project new-slug "New project title"
npm run add -- help
```

- **Lesson kinds:** `worked`, `failed`, `cost`, `next` (what we would do differently).
- **Comparison kinds:** `first-vs-final`, `sketch-vs-render`, `model-vs-model`, `before-after-feedback`, `other`. Both sides must be images. For two videos, save a matching still from each first (`ffmpeg -ss 3 -i clip.mp4 -frames:v 1 still.png`) and add the stills.
- **Media ids** are unique across the whole repo, so start them with a short project code (`mdl-`, `ka-`, `kalv-`, `ct-`, `fs-`, `mv-`, `muse-`, `par-`).
- **Videos:** `--start 4 --duration 12` keeps the best 12 seconds from second 4. `--mute` drops the sound.

The media command never touches the original. It writes a compressed copy to `public/media/<slug>/` (JPEG up to 1600 px plus a thumb, or H.264 up to 1280 px plus a poster), strips metadata including GPS, and records the original's path so you can find it again.

For a short H.264 model test that already fits the web limits, run
`scripts/add-media.sh <slug> <file> <id> --keep-frames`. This keeps the compressed video stream intact,
drops audio and writes a poster. Use it for comparisons where re-encoding could change the result.

For a longer film, try `LITO_CRF=34 scripts/add-media.sh <slug> <file> <id> 0 48` to keep all 48 seconds
with sound. Increasing the H.264 constant rate factor above its default of 28 usually makes the file smaller
and loses some detail. Check the picture and the 8 MB limit. This setting does not affect `--keep-frames`.

## Before you push

```sh
npm run check     # size budget, secrets, private names, em dashes and emojis
npm run build     # validates every file and reference, then builds the site
```

`npm run check` also searches for the children's names from the elf film using a list kept outside the repo at `~/.config/learning-in-the-open/banned-terms.txt`. That list exists only on this Mac, so always run the check here before pushing.

## Rules that do not bend

- Originals stay on the Mac. Only the compressed web versions are committed. The repo stays under 300 MB and no file goes over 8 MB.
- Never the children's names from the elf film, and never a real child's face.
- Anything showing a real person's likeness carries `approval: needed`. The private site shows it with a mark; a public build (`npm run build:public`) leaves it out.
- Client work (Kuća Adria and its Living Version) is `approval: partial`: new items stay private unless the same picture or film is already public, when they can be marked `cleared`. See Approval in `docs/content-model.md`.
- Nothing from NTT DATA, Pacelayer or Wispnet business material, research-studio, or any client-confidential repo.
- No keys, tokens or passwords, ever. The site's login lives only in Coolify.
- British English, no em dashes, no emojis.

## Where things are

| What | Where |
|---|---|
| A project's record | `projects/<slug>/` (`project.yml`, `steps.yml`, `lessons.yml`, `prompts.yml`, `costs.yml`, `media.yml`, `comparisons.yml`) |
| Web media | `public/media/<slug>/` |
| The tool stack | `tools.yml` |
| Field reference | `docs/content-model.md` |
| People who learn in the open | `research/learning-in-the-open-examples.md` |
| The site | `src/`, built by Astro, served by nginx on Coolify at https://lab.ngnc.net (behind a login) |
