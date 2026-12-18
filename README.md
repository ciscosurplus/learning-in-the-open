# Learning in the Open

One place for everything we are making while learning AI creative tools: the concept houses, the films, the Muse videos, the pictures, and the websites around them.

For each piece of work it keeps:

- **The steps**: what we did, in order, with the tool, model and prompt at each stage.
- **The lessons**: what worked, what failed, what it cost, what we would do differently.
- **The showcase**: the best photos and videos, with side-by-sides (first attempt against final, drawing against render, one model against another).

It also builds a website, deployed on Coolify at https://lab.ngnc.net behind a login, that shows the examples and the learning behind them.

Sources it draws on (each stays in its own project, untouched): Maison du Lac, Film Studio and the Chippy and Tinker film, the tools homepage, Kuća Adria and its Living Version, the Mara Veyre series and the Muse DJ sets.

Private repository. Nothing here goes public until Gray approves it.

## Add something

See [CAPTURE.md](CAPTURE.md). In short:

```sh
npm run add -- step   maison-du-lac "What we did" --tools higgsfield --model "Seedance 2.5"
npm run add -- lesson maison-du-lac "What it taught us" --kind worked
npm run add -- media  maison-du-lac ~/Downloads/render.png mdl-render-name --featured
npm run add -- compare maison-du-lac mdl-first mdl-final --kind first-vs-final
```

## Layout

```
projects/<slug>/       project.yml, steps.yml, lessons.yml, prompts.yml, costs.yml, media.yml, comparisons.yml
public/media/<slug>/   compressed web versions only; originals stay on the Mac (see each media item's original:)
tools.yml              the tool stack and what each tool is used for
research/              people who learn AI creative work in the open, and what to copy from them
docs/content-model.md  every field, the media rules and the size budget
scripts/               add-media.sh (compress one file), capture.mjs (npm run add), check.mjs (npm run check)
src/                   the Astro site: src/lib/content.ts reads and validates the YAML at build time
Dockerfile, nginx.conf the production image (static files served by nginx with a strict CSP)
```

## Run it

```sh
npm install
npm run dev            # http://localhost:4321
npm run check          # size budget, secrets, private names, em dashes and emojis
npm run build          # private build: everything, with approval marks
npm run build:public   # public build: leaves out anything marked approval: needed
```

## Deploy

Coolify at https://dev.ngnc.net, project "Learning in the Open", application `learning-in-the-open`, Dockerfile build pack, port 80, health check `/healthz`. It builds `main` from this repo through a read-only deploy key, and a push to `main` deploys through a GitHub webhook. HTTP basic auth is switched on in the application's settings; the username and password exist only in Coolify. HTTPS and DNS are handled by Cloudflare for all of `ngnc.net`.
