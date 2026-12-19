#!/usr/bin/env node
// Add a step, lesson, prompt, cost, media item or comparison to a project in a minute.
// Run `npm run add -- help` for the commands. Anything required that is missing is asked for.

import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import YAML from 'yaml';

const root = new URL('..', import.meta.url).pathname;
const today = () => new Date().toLocaleDateString('en-CA');
const KINDS = {
  lesson: ['worked', 'failed', 'cost', 'next'],
  compare: ['first-vs-final', 'sketch-vs-render', 'model-vs-model', 'before-after-feedback', 'other'],
  unit: ['credits', 'GBP', 'USD', 'EUR'],
};

const HELP = `Usage: npm run add -- <command> <slug> [values] [--option value ...]

  project <slug> "Title"                      start a new project folder
  step    <slug> "What we did"   --detail --tools a,b --model --prompt --media id,id --date --ref
  lesson  <slug> "The lesson"    --kind worked|failed|cost|next --body --tools --ref
  prompt  <slug> "Title"         --prompt --tools --model --notes --media
  cost    <slug>                 --amount --unit credits|GBP|USD|EUR --what --tools
  media   <slug> <file> <id>     --title --caption --tools --model --start --duration --featured --mute
  compare <slug> <before> <after> --title --kind first-vs-final|sketch-vs-render|model-vs-model|before-after-feedback|other
                                 --before-label --after-label --note

Dates default to today. Lists are comma separated. Media ids are unique across the repo,
so start them with a short project code (mdl-, ka-, ct-). Examples:

  npm run add -- step maison-du-lac "Rendered the kitchen at dusk" --tools nano-banana --model "Nano Banana Pro"
  npm run add -- lesson maison-du-lac "Lock the camera before the light" --kind worked
  npm run add -- media maison-du-lac ~/Downloads/kitchen.png mdl-kitchen-dusk --featured
  npm run add -- compare maison-du-lac mdl-kitchen-v1 mdl-kitchen-dusk --kind first-vs-final
`;

function parse(argv) {
  const pos = [];
  const opt = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) opt[key] = true;
      else opt[key] = argv[++i];
    } else pos.push(a);
  }
  return { pos, opt };
}

const rl = stdin.isTTY ? createInterface({ input: stdin, output: stdout }) : null;
async function ask(label, { required = false, choices = null, fallback = '' } = {}) {
  if (!rl) {
    if (required) throw new Error(`Missing ${label}. Pass it as an option.`);
    return fallback;
  }
  const hint = choices ? ` (${choices.join(' | ')})` : fallback ? ` [${fallback}]` : required ? '' : ' (optional)';
  for (;;) {
    const answer = (await rl.question(`${label}${hint}: `)).trim() || fallback;
    if (choices && answer && !choices.includes(answer)) {
      console.log(`  Pick one of: ${choices.join(', ')}`);
      continue;
    }
    if (required && !answer) continue;
    return answer;
  }
}
const list = (v) => (v && v !== true ? String(v).split(',').map((s) => s.trim()).filter(Boolean) : undefined);
const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && !(Array.isArray(v) && !v.length)));

function projectDir(slug) {
  const dir = join(root, 'projects', slug);
  if (!existsSync(join(dir, 'project.yml'))) throw new Error(`No project "${slug}". Start one with: npm run add -- project ${slug} "Title"`);
  return dir;
}
function readList(file) {
  if (!existsSync(file)) return [];
  return YAML.parse(readFileSync(file, 'utf8')) || [];
}
function append(file, entry) {
  const block = YAML.stringify([clean(entry)], { lineWidth: 0 });
  const current = existsSync(file) ? readFileSync(file, 'utf8') : '';
  if (!current.trim() || current.trim() === '[]') writeFileSync(file, block);
  else appendFileSync(file, (current.endsWith('\n') ? '' : '\n') + block);
  YAML.parse(readFileSync(file, 'utf8'));
  console.log(`Added to ${file.replace(root, '')}:\n${block}`);
}
function touch(slug, date) {
  const file = join(projectDir(slug), 'project.yml');
  const doc = YAML.parseDocument(readFileSync(file, 'utf8'));
  if (String(doc.get('updated') || '') < date) {
    doc.set('updated', date);
    writeFileSync(file, doc.toString({ lineWidth: 0 }));
  }
}
function allMediaIds() {
  const ids = new Set();
  const base = join(root, 'projects');
  for (const slug of existsSync(base) ? execFileSync('ls', [base], { encoding: 'utf8' }).split('\n').filter(Boolean) : []) {
    for (const m of readList(join(base, slug, 'media.yml'))) ids.add(m.id);
  }
  return ids;
}
function approvalFor(slug) {
  const p = YAML.parse(readFileSync(join(projectDir(slug), 'project.yml'), 'utf8'));
  return p.approval === 'needed' || p.approval === 'partial' ? { approval: 'needed', approval_reason: p.approval_reason || 'Needs approval' } : {};
}

async function main() {
  const { pos, opt } = parse(process.argv.slice(2));
  const [cmd, slug, ...rest] = pos;
  if (!cmd || cmd === 'help' || opt.help) return console.log(HELP);
  if (!slug) throw new Error('Give the project slug, for example maison-du-lac.');
  const date = opt.date || today();

  switch (cmd) {
    case 'project': {
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) throw new Error('Slugs are lowercase words joined by hyphens.');
      const dir = join(root, 'projects', slug);
      if (existsSync(dir)) throw new Error(`projects/${slug} already exists.`);
      const title = rest[0] || (await ask('Title', { required: true }));
      const summary = opt.summary || (await ask('One-line summary', { required: true }));
      const kind = opt.kind || (await ask('Kind', { choices: ['concept-house', 'film', 'creator-series', 'website', 'music-video', 'photo', 'tools'] }));
      mkdirSync(dir, { recursive: true });
      mkdirSync(join(root, 'public', 'media', slug), { recursive: true });
      const project = clean({
        slug, title, summary, kind, status: 'in-progress', started: date, updated: date, order: 99,
        source: list(opt.source), tools: list(opt.tools) || [], cover: opt.cover,
        approval: opt.approval === true || opt.approval === 'needed' ? 'needed' : 'none',
        approval_reason: typeof opt.approval === 'string' && opt.approval !== 'needed' ? opt.approval : undefined,
      });
      writeFileSync(join(dir, 'project.yml'), YAML.stringify(project, { lineWidth: 0 }));
      for (const f of ['steps', 'lessons', 'prompts', 'costs', 'media', 'comparisons']) writeFileSync(join(dir, `${f}.yml`), '[]\n');
      console.log(`Started projects/${slug}/. Add media, then set cover: in project.yml.`);
      break;
    }
    case 'step': {
      const file = join(projectDir(slug), 'steps.yml');
      append(file, {
        date,
        title: rest[0] || (await ask('What we did', { required: true })),
        tools: list(opt.tools) || list(await ask('Tools (ids, comma separated)')),
        model: opt.model || (await ask('Model')),
        detail: opt.detail || (await ask('Detail, one to three sentences')),
        prompt: opt.prompt,
        media: list(opt.media),
        ref: opt.ref,
      });
      break;
    }
    case 'lesson': {
      append(join(projectDir(slug), 'lessons.yml'), {
        date,
        title: rest[0] || (await ask('The lesson, in one line', { required: true })),
        kind: opt.kind || (await ask('Kind', { required: true, choices: KINDS.lesson })),
        body: opt.body || (await ask('Why, or what to do instead')),
        tools: list(opt.tools),
        ref: opt.ref,
      });
      break;
    }
    case 'prompt': {
      const title = rest[0] || (await ask('Title', { required: true }));
      append(join(projectDir(slug), 'prompts.yml'), {
        id: opt.id || `${slug.split('-').map((w) => w[0]).join('')}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`,
        title,
        date,
        tools: list(opt.tools) || list(await ask('Tools (ids, comma separated)')),
        model: opt.model || (await ask('Model')),
        prompt: opt.prompt || (await ask('Prompt', { required: true })),
        notes: opt.notes,
        media: list(opt.media),
      });
      break;
    }
    case 'cost': {
      const amount = Number(opt.amount || (await ask('Amount', { required: true })));
      if (Number.isNaN(amount)) throw new Error('Amount must be a number.');
      append(join(projectDir(slug), 'costs.yml'), {
        date,
        tools: list(opt.tools) || list(await ask('Tools (ids, comma separated)')),
        amount,
        unit: opt.unit || (await ask('Unit', { required: true, choices: KINDS.unit })),
        what: opt.what || (await ask('What it paid for', { required: true })),
        ref: opt.ref,
      });
      break;
    }
    case 'media': {
      const [src, id] = rest;
      if (!src || !id) throw new Error('Usage: media <slug> <file> <id>');
      projectDir(slug);
      if (allMediaIds().has(id)) throw new Error(`Media id ${id} is already used.`);
      const args = [slug, src, id];
      if (opt.start || opt.duration) args.push(String(opt.start || 0), String(opt.duration || 30));
      if (opt.mute) args.push('--mute');
      const out = execFileSync(join(root, 'scripts', 'add-media.sh'), args, { encoding: 'utf8' });
      const made = YAML.parse(out.split('\n').filter((l) => !l.startsWith('#')).join('\n'))[0];
      const taken = new Date(statSync(src).mtime).toLocaleDateString('en-CA');
      append(join(projectDir(slug), 'media.yml'), {
        id,
        title: opt.title || (await ask('Title', { required: true })),
        kind: made.kind,
        file: made.file,
        thumb: made.thumb,
        original: made.original,
        date: opt.date || taken,
        tools: list(opt.tools) || list(await ask('Tools (ids, comma separated)')),
        model: opt.model || (await ask('Model')),
        caption: opt.caption || (await ask('Caption, one sentence')),
        width: made.width,
        height: made.height,
        duration: made.duration,
        featured: opt.featured ? true : undefined,
        ...approvalFor(slug),
      });
      break;
    }
    case 'compare': {
      const [before, after] = rest;
      if (!before || !after) throw new Error('Usage: compare <slug> <before-id> <after-id>');
      const ids = allMediaIds();
      for (const m of [before, after]) if (!ids.has(m)) throw new Error(`No media item with id ${m}. Add it first with the media command.`);
      const title = opt.title || (await ask('Title', { required: true }));
      append(join(projectDir(slug), 'comparisons.yml'), {
        id: opt.id || `${before}-vs-${after}`,
        title,
        kind: opt.kind || (await ask('Kind', { required: true, choices: KINDS.compare })),
        before,
        after,
        before_label: opt['before-label'] || (await ask('Before label', { fallback: 'Before' })),
        after_label: opt['after-label'] || (await ask('After label', { fallback: 'After' })),
        note: opt.note || (await ask('What changed and why')),
      });
      break;
    }
    default:
      console.log(HELP);
      process.exitCode = 64;
  }
}

main()
  .then(() => {
    const [cmd, slug] = parse(process.argv.slice(2)).pos;
    if (['step', 'lesson', 'media', 'compare', 'prompt', 'cost'].includes(cmd) && slug && !process.exitCode) touch(slug, today());
  })
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => rl?.close());
