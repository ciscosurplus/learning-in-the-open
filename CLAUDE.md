# CLAUDE.md

Guidance for agents working in this repository. Read README.md, CAPTURE.md and docs/content-model.md first.

## Rules that do not bend

- **Sources are read only.** Never edit, move, delete or commit anything in the source projects (~/Downloads/maison-du-lac, film-studio, kuca-adria, kuca-adria-living-version, tools-homepage, the mara-veyre repo, the parlour repo). Only compressed web versions made with `scripts/add-media.sh` come into this repo.
- **The children in the elf film.** Never write their names anywhere (files, ids, captions, prompts, commit messages, PRs). Quote prompts with `[child]`. Never commit a frame showing a real child. `npm run check` searches for the names using `~/.config/learning-in-the-open/banned-terms.txt`, which lives only on Gray's Mac: run it locally before every push.
- **Approval.** Anything showing a real person's likeness, or frames of the elf film, needs Gray's say: `approval: needed` with a reason. Kuća Adria and its Living Version are client work and `approval: partial`: Gray has cleared only what is already public on adria.ngnc.net or adria-living.ngnc.net, each item marked `cleared` with its `public_url`, and five comparisons of the two designs, each marked with `cleared_by`. Anything unmarked there stays private, and their steps, lessons, prompts and costs always do. See Approval in docs/content-model.md, and run `npm run check:public` after `npm run build:public`. The site stays behind its login until Gray approves going public.
- **Out of scope.** Nothing from NTT DATA, Pacelayer or Wispnet business material, research-studio, or any client-confidential repo.
- **No secrets.** No keys, tokens or passwords in the repo. The basic auth credentials and the webhook secret live only in Coolify. Reading the application through the Coolify API returns them, so select only the fields you need and never print a whole record.
- **Size.** The repo stays under 300 MB, `public/media` under 250 MB, no file over 8 MB. `npm run check` enforces it.
- **House style.** British English, no em dashes, no emojis.

## Site rules

- Astro, static output, no client framework. Production serves `dist/` from nginx with a Content-Security-Policy that allows only same-origin files, so no inline scripts, `<style>` blocks or `style=""` attributes.
- The build validates every project file and reference (`src/lib/content.ts`). A broken reference fails the build with the file named.
- Design follows the design-taste-frontend skill; `.taste-skill/` holds its deal history and waivers.

## Deploy

Pushing to `main` deploys to https://lab.ngnc.net through Coolify. Ask Gray before changing anything on Coolify or making the site public.
