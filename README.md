# Learning in the Open

One place for everything we are making while learning AI creative tools: the concept houses, the films, the Muse videos, the pictures, and the websites around them.

For each piece of work it keeps:

- **The steps**: what we did, in order, with the tool, model and prompt at each stage.
- **The lessons**: what worked, what failed, what it cost, what we would do differently.
- **The showcase**: the best photos and videos, with side-by-sides (first attempt against final, drawing against render, one model against another).

It also builds a website, deployed on Coolify at https://lab.ngnc.net behind a login, that shows the examples and the learning behind them.

Sources it draws on (each stays in its own project, untouched): Maison du Lac, Film Studio and the Chippy and Tinker film, Tools Home (Toolbox), Meraki Espresso, the Golf Coach app with synthetic test profiles, Kuća Adria and its Living Version, the Mara Veyre series, the Muse DJ sets the Parlour party game, Maison en Abyme and the Special Delivery Christmas card.

The GitHub repository is public. The site login and approval filters protect the hosted site and its public build only. Files committed to Git are accessible separately on GitHub.

## Explore the library

Each project opens with a short exercise. Compare two frames, reveal the lesson, then follow the steps or copy the prompt. The homepage filters projects by subject. The [prompt library](https://lab.ngnc.net/prompts/) lets you search the wording, filter by tool or project and open related comparisons. Use the slash key to search across projects, lessons, comparisons, prompts and tools. Bookmarks are local to the browser.

The full 2:06 Chippy and Tinker edition and the 44-second final cut include the original family dedications and spoken greetings, approved for the login-protected site. Keep personal names out of text, prompts, captions and filenames. Both films and their WebVTT tracks stay out of the public build. Source masters and local preview copies stay outside the repository.

### Five seconds, five AI video models

[The Maison du Lac test](https://lab.ngnc.net/projects/maison-du-lac/five/) uses the five compressed H.264 picture streams from [the original experiment](https://five.ngnc.net/). The player compares the first 120 frames of each. The stills retain the original endpoints. Price and visual scores are derived from the API estimates in `costs.yml` and the marks in `projects/maison-du-lac/five.json`. Changing the price weight only affects the current view.

### 31 December studies

The [six image studies](https://lab.ngnc.net/#studies) on the site pair each 2K concept with its image prompt and a comparison. Only approved studies appear in the public build. The Christmas card uses its review build with painted stand-ins for family photos. Its private URL is deliberately omitted. The globe film is a landscape preview rendered locally from the original camera script.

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
src/lib/home.ts        the exercise, question, comparison and prompt for each project
src/pages/library.json.ts   search index generated from visible content only
Dockerfile, nginx.conf the production image (static files served by nginx with a strict CSP)
```

## Run it

```sh
npm install
npm run dev            # http://localhost:4321
npm run check          # size budget, secrets, private names, em dashes and emojis
npm run build          # private build: everything, with approval marks
npm run build:public   # public build: leaves out everything Gray has not approved
npm run check:public   # proves it: lists what is shown, fails if anything withheld is there
```

## Deploy

Coolify at https://dev.ngnc.net, project "Learning in the Open", application `learning-in-the-open`, Dockerfile build pack, port 80, health check `/healthz`. It builds `main` from this repo through a read-only deploy key, and a push to `main` deploys through a GitHub webhook. HTTP basic auth is switched on in the application's settings; the username and password exist only in Coolify. HTTPS and DNS are handled by Cloudflare for all of `ngnc.net`.
