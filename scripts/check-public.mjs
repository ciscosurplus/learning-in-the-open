#!/usr/bin/env node
// Proves what the public build holds. Run after `npm run build:public`; it inspects dist/.
//
// It works out from the project records, separately from src/lib/content.ts, what must stay out,
// then searches every page for it: withheld pictures and films, withheld text, the names of
// withheld projects, and paths on the Mac. It then lists what each partly cleared project shows.
// Exits 1 if anything withheld is found.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import YAML from 'yaml';
import { exercises } from '../src/lib/home.ts';

const root = new URL('..', import.meta.url).pathname;
const dist = join(root, 'dist');
if (!existsSync(join(dist, 'index.html'))) {
  console.error('No dist/ to inspect. Run `npm run build:public` first.');
  process.exit(1);
}

const failures = [];
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
const squash = (s) => s.replace(/\s+/g, ' ').trim().toLowerCase();
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s) => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&(\w+);/g, (m, n) => ENTITIES[n] ?? m);
const visible = (html) => decode(html.replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, '\n'));

// ---- what is public and what is withheld, read from the records

const load = (slug, name) => {
  const file = join(root, 'projects', slug, `${name}.yml`);
  return existsSync(file) ? YAML.parse(readFileSync(file, 'utf8')) ?? [] : [];
};
const projects = readdirSync(join(root, 'projects'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => {
  const all = Object.fromEntries(['media', 'comparisons', 'steps', 'lessons', 'prompts', 'costs'].map((n) => [n, load(e.name, n)]));
  return { ...load(e.name, 'project'), slug: e.name, ...all };
});
/** The words in a record, without its `public:` text, ids, dates and file names. */
const SKIP = new Set(['public', 'public_url', 'id', 'slug', 'date', 'file', 'thumb', 'captions', 'tools', 'media', 'cover', 'before', 'after', 'kind', 'unit', 'approval', 'live_url']);
const words = (v, key) => {
  if (SKIP.has(key)) return [];
  if (typeof v === 'string') return [v];
  if (Array.isArray(v)) return v.flatMap((x) => words(x));
  return v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => words(x, k)) : [];
};

const shownMedia = new Map(); // id -> item
const hidden = []; // { where, text }
const open = []; // text that may be shown
const hide = (where, record) => words(record).forEach((text) => hidden.push({ where, text }));
for (const p of projects) {
  const free = p.approval === 'none' || p.approval === undefined;
  for (const m of p.media) if ((free && m.approval !== 'needed') || (p.approval === 'partial' && m.approval === 'cleared')) shownMedia.set(m.id, { ...m, slug: p.slug });
}
const usesHidden = (r) => [...(r.media ?? []), r.before, r.after].some((id) => id && !shownMedia.has(id));
for (const p of projects) {
  const free = p.approval === 'none' || p.approval === undefined;
  const { media, comparisons, steps, lessons, prompts, costs, ...head } = p;
  if (!free) hide(`${p.slug}/project.yml`, head);
  else {
    if (p.public?.summary) hidden.push({ where: `${p.slug}/project.yml`, text: p.summary });
    open.push(p.title, p.public?.summary ?? p.summary);
  }
  if (p.public) open.push(...Object.values(p.public));
  for (const [name, list] of Object.entries({ media, comparisons, steps, lessons, prompts, costs })) {
    for (const r of list) {
      if (free && r.approval !== 'needed' && !usesHidden(name === 'media' ? {} : r)) open.push(...words(r));
      else hide(`${p.slug}/${name}.yml "${String(r.title ?? r.what ?? r.id).slice(0, 40)}"`, r);
      if (r.approval === 'cleared') open.push(...Object.values(r.public ?? {}));
    }
  }
  const lesson = exercises[p.slug];
  if (lesson && (!free || (lesson.comparison && !comparisons.some((c) => c.id === lesson.comparison && c.approval !== 'needed' && !usesHidden(c))))) hide(`home.ts exercise for ${p.slug}`, lesson);
}
// Pages written apart from the projects: open to read, but they must not name a project that is not.
for (const name of ['tools.yml', ...readdirSync(join(root, 'research')).filter((f) => f.endsWith('.md')).map((f) => `research/${f}`)]) {
  const text = readFileSync(join(root, name), 'utf8');
  open.push(text);
  for (const p of projects.filter((x) => x.approval === 'needed' || x.approval === 'partial')) {
    const short = squash(p.title.split(/[,:·]/)[0]);
    if (short.includes(' ') && squash(text).includes(short)) failures.push(`${name} names ${p.slug}, which is not open: reword it`);
  }
}
const openText = squash(open.join(' \n '));

// ---- what dist/ holds

const files = walk(dist);
const TEXT = new Set(['.html', '.json', '.xml', '.txt', '.vtt', '.webmanifest']);
const pages = files.filter((f) => TEXT.has(extname(f))).map((f) => {
  const raw = readFileSync(f, 'utf8');
  return { name: relative(dist, f), raw, text: squash(`${extname(f) === '.html' ? visible(raw) : ''} ${decode(raw)}`) };
});

// 1. Every picture and film in dist/ belongs to a public item, and no withheld id is on a page.
const allowed = new Map([...shownMedia.values()].flatMap((m) => [m.file, m.thumb, m.captions].filter(Boolean).map((f) => [f, m.id])));
const served = files.map((f) => relative(dist, f)).filter((f) => f.startsWith('media/'));
for (const f of served) if (!allowed.has(f)) failures.push(`${f} is in dist/ but is not a public item`);
for (const p of projects) for (const m of p.media) {
  if (shownMedia.has(m.id)) continue;
  for (const page of pages) if (page.raw.includes(m.file) || page.raw.includes(m.thumb) || page.raw.includes(`media-${m.id}"`)) failures.push(`${page.name} refers to the withheld item ${m.id}`);
}

// 2. No withheld sentence. Short fragments are left out: they are shared with ordinary page wording.
const sentences = (s) => s.split(/(?<=[.!?;:])\s+|\n+/).map(squash).filter((x) => x.length >= 25);
const seen = new Set();
for (const { where, text } of hidden) for (const s of sentences(text)) {
  if (seen.has(s) || openText.includes(s)) continue;
  seen.add(s);
  for (const page of pages) if (page.text.includes(s)) failures.push(`${page.name} prints withheld text from ${where}: "${s.slice(0, 80)}"`);
}

// 3. No withheld project by name or address, no trace of the family film, no path on the Mac.
const never = [/\bchippy\b/, /\btinker\b/, /\belf\b/, /\belves\b/, /\/family\//, /\/users\//, /~\/downloads/];
for (const page of pages) {
  for (const re of never) if (re.test(page.text)) failures.push(`${page.name} matches ${re}`);
  for (const p of projects.filter((x) => x.approval === 'needed')) {
    const name = squash(p.title.split(/[,:·]/)[0]);
    if (page.text.includes(p.slug) && p.slug !== 'muse') failures.push(`${page.name} names the withheld project ${p.slug}`);
    if (page.text.includes(`/projects/${p.slug}/`) || (name.includes(' ') && page.text.includes(name))) failures.push(`${page.name} names the withheld project ${p.slug}`);
  }
}

// 4. A partly cleared project never speaks of the client or their feedback: not on its own page, not
//    in the words written for other pages, and not in the label above one of its comparisons.
const CLIENT = /.{0,40}\b(client|feedback|budget|invoice)\b.{0,40}/;
for (const p of projects.filter((x) => x.approval === 'partial')) {
  for (const r of [p, ...p.media, ...p.comparisons]) {
    const bad = squash(Object.values(r.public ?? {}).join(' ')).match(CLIENT);
    if (bad) failures.push(`the public wording of ${r.id ?? p.slug} says "${bad[0]}"`);
  }
  for (const c of p.comparisons) {
    const cleared = c.approval === 'cleared';
    if (cleared && c.kind === 'before-after-feedback' && !c.cleared_by) failures.push(`${c.id} shows client feedback and is cleared without "cleared_by"`);
    for (const page of pages) {
      const at = page.raw.search(new RegExp(`id="${c.id}"|#${c.id}"`));
      if (at < 0) continue;
      if (!cleared) { failures.push(`${page.name} shows the withheld comparison ${c.id}`); continue; }
      const end = page.raw.indexOf('</article>', at);
      const bad = extname(page.name) === '.html' && end > at && squash(visible(`<${page.raw.slice(at, end)}`)).match(CLIENT);
      if (bad) failures.push(`${page.name} labels ${c.id} "${bad[0]}"`);
    }
  }
  const page = pages.find((x) => x.name === `projects/${p.slug}/index.html`);
  if (!page) { failures.push(`${p.slug} is partly cleared but has no page`); continue; }
  const said = squash(visible(page.raw));
  const bad = said.match(CLIENT);
  if (bad) failures.push(`${page.name} says "${bad[0]}"`);

  console.log(`\n${p.slug}: "${p.public?.title}"`);
  console.log(`  ${p.public?.summary}`);
  const mine = p.media.filter((m) => shownMedia.has(m.id));
  console.log(`  ${mine.length} of ${p.media.length} pictures and films are public:`);
  for (const m of mine) console.log(`    ${page.raw.includes(m.file) ? ' ' : '?'} ${m.id}: ${[m.public.title, m.public.caption].filter(Boolean).join(' | ')}\n        ${m.public_url}`);
  const pairs = p.comparisons.filter((c) => c.approval === 'cleared');
  console.log(`  ${pairs.length} of ${p.comparisons.length} comparisons are public:`);
  for (const c of pairs) {
    const on = pages.filter((x) => x.name.endsWith('.html') && x.raw.includes(`id="${c.id}"`)).map((x) => `/${x.name.replace('index.html', '')}`);
    if (!on.length) failures.push(`${c.id} is cleared but is on no page`);
    console.log(`      ${c.id}: ${Object.values(c.public).join(' | ')}\n        on ${on.join(' and ')}${c.cleared_by ? `, cleared by ${c.cleared_by}` : ''}`);
  }
  console.log(`  Withheld: ${p.media.length - mine.length} pictures and films, ${p.comparisons.length - pairs.length} comparisons, ${p.steps.length} steps, ${p.lessons.length} lessons, ${p.prompts.length} prompts, ${p.costs.length} costs.`);
}

console.log(`\nChecked ${pages.length} pages and indexes and ${served.length} media files against ${seen.size} withheld sentences and ${projects.reduce((n, p) => n + p.media.length, 0) - shownMedia.size} withheld items.`);
for (const f of new Set(failures)) console.log(`FAIL: ${f}`);
console.log(failures.length ? `${new Set(failures).size} problem(s) found.` : 'Nothing withheld is in the public build.');
process.exit(failures.length ? 1 : 0);
