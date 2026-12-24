/*
  The data contract (docs/content-model.md): every projects/<slug>/*.yml and tools.yml, read once at
  build time with the `yaml` package, checked, joined and sorted. Pages import the `site` object and
  never read files themselves.

  A broken reference or a missing required field fails the build with one message that names every
  file and entry at fault. Unknown tool ids only warn, and are listed. LITO_PUBLIC=1 makes the public
  build: every project and entry with `approval: needed` is left out, with every step, prompt and
  comparison that points at media left out, and no path on the Mac is kept. A project with
  `approval: partial` works the other way round: nothing in it is public except the pictures, films
  and comparisons marked `cleared`, and only in the words of their own `public:` text (clearedOnly).
*/
import fs from 'node:fs';
import path from 'node:path';
import { parse, YAMLParseError } from 'yaml';

// ---------------------------------------------------------------- types

/** needed: stays out of the public build. partial (projects only): only `cleared` entries are public. */
export type Approval = 'none' | 'needed' | 'partial' | 'cleared';

/** The only words a partly cleared project may print in the public build. */
export interface PublicText {
  title?: string;
  summary?: string;
  caption?: string;
  beforeLabel?: string;
  afterLabel?: string;
  note?: string;
}

export interface Tool {
  id: string;
  name: string;
  kind: string;
  url: string;
  what: string;
  useFor: string;
  known: boolean; // false for an id used in a project but missing from tools.yml
}

export interface Media {
  id: string;
  project: string;
  title: string;
  kind: 'image' | 'video';
  file: string; // site path, starting with /
  thumb: string; // site path, starting with /
  original?: string; // private build only
  date: string;
  tools: string[];
  model?: string;
  caption?: string;
  captions?: string; // English WebVTT track
  width: number;
  height: number;
  duration?: number;
  featured: boolean;
  approval: Approval;
  approvalReason?: string;
  publicUrl?: string; // where the same picture or film is already served to anyone
  public?: PublicText;
}

export interface Prompt {
  id: string;
  project: string;
  title: string;
  date: string;
  tools: string[];
  model?: string;
  prompt: string;
  notes?: string;
  media: string[];
  approval: Approval;
}

export interface Step {
  project: string;
  index: number; // position in the project's steps, oldest first, from 1
  date: string;
  title: string;
  tools: string[];
  model?: string;
  detail: string;
  prompt?: string; // the prompt text, resolved from prompts.yml when it names an entry
  promptId?: string;
  media: string[];
  approval: Approval;
  ref?: string; // private build only
}

export type LessonKind = 'worked' | 'failed' | 'cost' | 'next';

export interface Lesson {
  project: string;
  date: string;
  title: string;
  kind: LessonKind;
  body: string;
  tools: string[];
  approval: Approval;
  ref?: string; // private build only
}

export interface Cost {
  media: string[];
  project: string;
  date: string;
  tools: string[];
  amount: number;
  unit: string;
  what: string;
  approval: Approval;
  ref?: string; // private build only
}

export interface Comparison {
  id: string;
  project: string;
  title: string;
  kind: string;
  before: string;
  after: string;
  beforeLabel: string;
  afterLabel: string;
  note?: string;
  approval: Approval;
  approvalReason?: string;
  public?: PublicText;
}

export interface Project {
  slug: string;
  title: string;
  summary: string;
  kind: string;
  status: string;
  started: string;
  updated: string;
  order: number;
  liveUrl?: string;
  source: string[]; // private build only
  repo?: string;
  tools: string[];
  cover?: string;
  approval: Approval;
  approvalReason?: string;
  public?: PublicText;
  steps: Step[];
  lessons: Lesson[];
  prompts: Prompt[];
  costs: Cost[];
  media: Media[];
  comparisons: Comparison[];
}

export interface ToolUse {
  tool: Tool;
  projects: { project: Project; steps: number }[];
  steps: number;
  lessons: number;
  media: number;
}

export interface Site {
  isPublic: boolean;
  projects: Project[]; // by `order`
  tools: Tool[]; // tools.yml order, then unknown ids
  toolUses: ToolUse[]; // every tool in `tools`, with what used it
  media: Map<string, Media>;
  steps: Step[]; // newest first
  lessons: Lesson[]; // newest first
  comparisons: Comparison[]; // newest first (by the after image's date)
  unknownTools: string[];
  warnings: string[];
  project(slug: string): Project | undefined;
  tool(id: string): Tool;
}

// ---------------------------------------------------------------- the rules

export const PROJECT_KINDS = ['concept-house', 'film', 'creator-series', 'website', 'music-video', 'photo', 'tools'];
export const PROJECT_STATUSES = ['live', 'in-progress', 'paused', 'done'];
export const LESSON_KINDS: LessonKind[] = ['worked', 'failed', 'cost', 'next'];
/** A pair that shows a client's feedback. Its name is private: clearedOnly() never passes it on. */
const FEEDBACK = 'before-after-feedback';
export const COMPARISON_KINDS = ['first-vs-final', 'sketch-vs-render', 'model-vs-model', FEEDBACK, 'other'];
export const COST_UNITS = ['credits', 'GBP', 'USD', 'EUR'];
const PROJECT_APPROVALS: Approval[] = ['none', 'needed', 'partial'];
const TEXT_APPROVALS: Approval[] = ['none', 'needed'];
const MEDIA_KINDS = ['image', 'video'];
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, 'public');
const IS_PUBLIC = /^(1|true|yes)$/i.test(process.env.LITO_PUBLIC ?? '');
// `astro dev` tolerates a missing tools.yml while other work is still writing it; `astro build` needs it
const IS_DEV = Boolean(import.meta.env?.DEV);

// ---------------------------------------------------------------- reading

class Problems {
  errors: string[] = [];
  warnings: string[] = [];
  error(where: string, msg: string) { this.errors.push(`${where}: ${msg}`); }
  warn(where: string, msg: string) { this.warnings.push(`${where}: ${msg}`); }
}

const rel = (p: string) => path.relative(ROOT, p).split(path.sep).join('/');

function readYaml(file: string, P: Problems, required: boolean): unknown {
  if (!fs.existsSync(file)) {
    if (required) P.error(rel(file), 'the file is missing');
    return undefined;
  }
  const text = fs.readFileSync(file, 'utf8');
  try {
    return parse(text) ?? undefined;
  } catch (e) {
    const where = e instanceof YAMLParseError && e.linePos ? `${rel(file)} line ${e.linePos[0].line}` : rel(file);
    P.error(where, `YAML does not parse (${(e as Error).message.split('\n')[0]})`);
    return undefined;
  }
}

function asList(data: unknown, file: string, P: Problems): Record<string, unknown>[] {
  if (data === undefined || data === null) return [];
  if (!Array.isArray(data)) { P.error(rel(file), 'expected a list of entries (each starting with "- ")'); return []; }
  return data.map((d, i) => {
    if (d && typeof d === 'object' && !Array.isArray(d)) return d as Record<string, unknown>;
    P.error(`${rel(file)} entry ${i + 1}`, 'expected a mapping of fields');
    return {};
  });
}

// ---------------------------------------------------------------- fields

/** One entry being read: its fields are checked one by one and every fault names the entry. */
class Entry {
  constructor(public data: Record<string, unknown>, public where: string, private P: Problems) {}

  private val(key: string) { return this.data[key]; }
  private missing(key: string) { const v = this.val(key); return v === undefined || v === null || v === ''; }

  str(key: string, required = true): string {
    const v = this.val(key);
    if (this.missing(key)) { if (required) this.P.error(this.where, `"${key}" is required`); return ''; }
    if (typeof v === 'number' || typeof v === 'boolean') return String(v);
    if (typeof v !== 'string') { this.P.error(this.where, `"${key}" must be text`); return ''; }
    return v.trim();
  }

  opt(key: string): string | undefined { const s = this.str(key, false); return s || undefined; }

  date(key: string): string {
    const v = this.val(key);
    // the yaml package keeps 2026-10-03 as a string under the core schema; a Date would come from a custom tag
    const s = v instanceof Date ? v.toISOString().slice(0, 10) : this.str(key);
    if (!s) return '';
    if (!ISO.test(s) || Number.isNaN(Date.parse(`${s}T00:00:00Z`)) || new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) !== s) {
      this.P.error(this.where, `"${key}" must be an ISO date YYYY-MM-DD (found "${s}")`);
      return '';
    }
    return s;
  }

  oneOf<T extends string>(key: string, allowed: readonly T[], fallback?: T): T {
    if (this.missing(key) && fallback !== undefined) return fallback;
    const s = this.str(key) as T;
    if (s && !allowed.includes(s)) this.P.error(this.where, `"${key}" must be one of ${allowed.join(', ')} (found "${s}")`);
    return s;
  }

  num(key: string, required = true): number | undefined {
    const v = this.val(key);
    if (this.missing(key)) { if (required) this.P.error(this.where, `"${key}" is required`); return undefined; }
    const n = typeof v === 'number' ? v : Number(v);
    if (!Number.isFinite(n)) { this.P.error(this.where, `"${key}" must be a number (found "${String(v)}")`); return undefined; }
    return n;
  }

  bool(key: string): boolean {
    const v = this.val(key);
    if (v === undefined || v === null) return false;
    if (typeof v !== 'boolean') { this.P.error(this.where, `"${key}" must be true or false`); return false; }
    return v;
  }

  list(key: string): string[] {
    const v = this.val(key);
    if (v === undefined || v === null || v === '') return [];
    if (typeof v === 'string') return [v.trim()].filter(Boolean);
    if (!Array.isArray(v)) { this.P.error(this.where, `"${key}" must be a list, like [a, b]`); return []; }
    return v.map(x => String(x ?? '').trim()).filter(Boolean);
  }

  /** The `public:` block: the words the public build prints in place of the private ones. */
  publicText(): PublicText | undefined {
    const v = this.val('public');
    if (v === undefined || v === null) return undefined;
    if (typeof v !== 'object' || Array.isArray(v)) { this.P.error(this.where, '"public" must be a mapping of fields'); return undefined; }
    const allowed = ['title', 'summary', 'caption', 'before_label', 'after_label', 'note'];
    for (const k of Object.keys(v)) if (!allowed.includes(k)) this.P.error(this.where, `"public.${k}" is not a public text field (use ${allowed.join(', ')})`);
    const t = new Entry(v as Record<string, unknown>, `${this.where} public`, this.P);
    return { title: t.opt('title'), summary: t.opt('summary'), caption: t.opt('caption'), beforeLabel: t.opt('before_label'), afterLabel: t.opt('after_label'), note: t.opt('note') };
  }

  /** Approval of a picture, film or comparison. In a partly cleared project, unmarked means needed. */
  itemApproval(partial: boolean): Approval {
    if (!partial) return this.oneOf('approval', TEXT_APPROVALS, 'none');
    return this.oneOf<Approval>('approval', ['needed', 'cleared'], 'needed');
  }
}

// ---------------------------------------------------------------- house style

const EM_DASH = /\s*\u2014\s*/g;
const EMOJI = /\p{Extended_Pictographic}\uFE0F?|\p{Emoji_Presentation}|\uFE0F/gu;
const KEEP = /[©®™]/u; // the copyright, registered and trade mark signs are text, not emojis
const MAC_PATH = /(?:~\/|\/Users\/)[^\s"'(),;]*/g;

/** Applies the house style to one string read from the files: an em dash becomes a comma, emojis go. */
function tidy(s: string, where: string, P: Problems): string {
  let out = s;
  if (EM_DASH.test(out)) { EM_DASH.lastIndex = 0; out = out.replace(EM_DASH, ', '); P.warn(where, 'an em dash was set as a comma (house style)'); }
  const emoji = out.match(EMOJI)?.filter(c => !KEEP.test(c));
  if (emoji && emoji.length) { out = out.replace(EMOJI, c => (KEEP.test(c) ? c : '')).replace(/ {2,}/g, ' '); P.warn(where, 'an emoji was left out (house style)'); }
  return out;
}

/** Walks an object and tidies every string in place. */
function tidyAll<T>(value: T, where: string, P: Problems): T {
  if (typeof value === 'string') return tidy(value, where, P) as T;
  if (Array.isArray(value)) return value.map(v => tidyAll(v, where, P)) as T;
  if (value && typeof value === 'object') {
    for (const k of Object.keys(value)) (value as Record<string, unknown>)[k] = tidyAll((value as Record<string, unknown>)[k], where, P);
  }
  return value;
}

/** In the public build, a path on the Mac never reaches a page: it is cut from any text that carries one. */
function scrubPaths<T>(value: T, where: string, P: Problems): T {
  if (typeof value === 'string') {
    if (!MAC_PATH.test(value)) return value;
    MAC_PATH.lastIndex = 0;
    P.warn(where, 'a path on the Mac was cut from the text for the public build');
    return value.replace(MAC_PATH, 'a file on the Mac') as T;
  }
  if (Array.isArray(value)) return value.map(v => scrubPaths(v, where, P)) as T;
  if (value && typeof value === 'object') {
    for (const k of Object.keys(value)) (value as Record<string, unknown>)[k] = scrubPaths((value as Record<string, unknown>)[k], where, P);
  }
  return value;
}

const sitePath = (p: string) => (p.startsWith('/') ? p : `/${p}`);
const byDateAsc = <T extends { date: string }>(a: T, b: T) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
const byDateDesc = <T extends { date: string }>(a: T, b: T) => -byDateAsc(a, b);
/** sort by date, keeping the file's order within a day (Array.prototype.sort is stable) */
const stable = <T>(list: T[], cmp: (a: T, b: T) => number) => [...list].sort(cmp);

// ---------------------------------------------------------------- tools.yml

function readTools(P: Problems): Tool[] {
  const file = path.join(ROOT, 'tools.yml');
  if (!fs.existsSync(file)) {
    if (IS_DEV) { P.warn('tools.yml', 'the file is missing; tool names fall back to their ids until it exists'); return []; }
    P.error('tools.yml', 'the file is missing (the build needs it to name and describe every tool)');
    return [];
  }
  const seen = new Set<string>();
  return asList(readYaml(file, P, true), file, P).map((d, i) => {
    const e = new Entry(d, `tools.yml entry ${i + 1}${d.id ? ` (${String(d.id)})` : ''}`, P);
    const id = e.str('id');
    if (id && !SLUG.test(id)) P.error(e.where, `"id" must be lowercase kebab, like google-flow (found "${id}")`);
    if (id && seen.has(id)) P.error(e.where, `the id "${id}" is listed twice`);
    seen.add(id);
    return { id, name: e.str('name'), kind: e.str('kind'), url: e.str('url', false), what: e.str('what'), useFor: e.str('use_for', false), known: true };
  });
}

// ---------------------------------------------------------------- one project

function readProject(slug: string, P: Problems): Project | null {
  const dir = path.join(ROOT, 'projects', slug);
  const f = (name: string) => path.join(dir, name);
  const where = (name: string) => `projects/${slug}/${name}`;

  const pdata = readYaml(f('project.yml'), P, true);
  if (pdata === undefined) return null;
  if (typeof pdata !== 'object' || Array.isArray(pdata)) { P.error(where('project.yml'), 'expected a mapping of fields'); return null; }
  const pe = new Entry(pdata as Record<string, unknown>, where('project.yml'), P);

  const declared = pe.str('slug');
  if (declared && declared !== slug) P.error(pe.where, `"slug" is "${declared}" but the folder is "${slug}"; they must match`);
  if (!SLUG.test(slug)) P.error(pe.where, `the folder name "${slug}" must be lowercase kebab`);

  const project: Project = {
    slug,
    title: pe.str('title'),
    summary: pe.str('summary'),
    kind: pe.oneOf('kind', PROJECT_KINDS),
    status: pe.oneOf('status', PROJECT_STATUSES),
    started: pe.date('started'),
    updated: pe.date('updated'),
    order: pe.num('order') ?? 999,
    liveUrl: pe.opt('live_url'),
    source: pe.list('source'),
    repo: pe.opt('repo'),
    tools: pe.list('tools'),
    cover: pe.opt('cover'),
    approval: pe.oneOf('approval', PROJECT_APPROVALS, 'none'),
    approvalReason: pe.opt('approval_reason'),
    public: pe.publicText(),
    steps: [], lessons: [], prompts: [], costs: [], media: [], comparisons: [],
  };
  if (project.started && project.updated && project.updated < project.started) P.error(pe.where, `"updated" (${project.updated}) is before "started" (${project.started})`);
  if (project.liveUrl && !/^https:\/\//.test(project.liveUrl)) P.error(pe.where, `"live_url" must start with https:// (found "${project.liveUrl}")`);
  if (!project.cover) P.error(pe.where, '"cover" is required (a media id from media.yml)');
  const partial = project.approval === 'partial';
  if (partial && !(project.public?.title && project.public.summary)) P.error(pe.where, 'a partly cleared project needs "public" with a "title" and a "summary"');

  // media.yml
  project.media = asList(readYaml(f('media.yml'), P, true), f('media.yml'), P).map((d, i) => {
    const e = new Entry(d, `${where('media.yml')} entry ${i + 1}${d.id ? ` (${String(d.id)})` : ''}`, P);
    const m: Media = {
      id: e.str('id'),
      project: slug,
      title: e.str('title'),
      kind: e.oneOf('kind', MEDIA_KINDS) as Media['kind'],
      file: sitePath(e.str('file')),
      thumb: sitePath(e.str('thumb')),
      original: e.opt('original'),
      date: e.date('date'),
      tools: e.list('tools'),
      model: e.opt('model'),
      caption: e.opt('caption'),
      captions: e.opt('captions') ? sitePath(e.str('captions')) : undefined,
      width: e.num('width') ?? 0,
      height: e.num('height') ?? 0,
      duration: e.num('duration', false),
      featured: e.bool('featured'),
      approval: e.itemApproval(partial),
      approvalReason: e.opt('approval_reason'),
      publicUrl: e.opt('public_url'),
      public: e.publicText(),
    };
    if (m.publicUrl && !/^https:\/\//.test(m.publicUrl)) P.error(e.where, `"public_url" must start with https:// (found "${m.publicUrl}")`);
    if (m.approval === 'cleared' && !(m.publicUrl && m.public?.title)) P.error(e.where, 'a cleared item needs "public_url" (where it is already public) and "public" with a "title"');
    if (m.width <= 0 || m.height <= 0) { if (e.data.width !== undefined && e.data.height !== undefined) P.error(e.where, '"width" and "height" must be above 0'); }
    if (m.captions && (m.kind !== 'video' || !m.captions.endsWith('.vtt'))) P.error(e.where, 'captions require a video and a .vtt file');
    for (const key of ['file', 'thumb', 'captions'] as const) {
      const p = m[key];
      if (!p) continue;
      if (p === '/') continue;
      if (p.includes('..')) { P.error(e.where, `"${key}" must stay under public/ (found "${p}")`); continue; }
      if (!fs.existsSync(path.join(PUBLIC_DIR, p))) P.error(e.where, `"${key}" points at public${p}, which does not exist`);
    }
    return m;
  });

  // prompts.yml (optional)
  project.prompts = asList(readYaml(f('prompts.yml'), P, false), f('prompts.yml'), P).map((d, i) => {
    const e = new Entry(d, `${where('prompts.yml')} entry ${i + 1}${d.id ? ` (${String(d.id)})` : ''}`, P);
    return {
      id: e.str('id'), project: slug, title: e.str('title'), date: e.date('date'), tools: e.list('tools'),
      model: e.opt('model'), prompt: e.str('prompt'), notes: e.opt('notes'), media: e.list('media'),
      approval: e.oneOf('approval', TEXT_APPROVALS, 'none'),
    };
  });
  const promptIds = new Map(project.prompts.map(p => [p.id, p]));

  // steps.yml
  project.steps = stable(asList(readYaml(f('steps.yml'), P, true), f('steps.yml'), P).map((d, i) => {
    const e = new Entry(d, `${where('steps.yml')} entry ${i + 1}${d.title ? ` ("${String(d.title).slice(0, 48)}")` : ''}`, P);
    const raw = e.opt('prompt');
    const named = raw ? promptIds.get(raw) : undefined;
    return {
      project: slug, index: 0, date: e.date('date'), title: e.str('title'), tools: e.list('tools'), model: e.opt('model'),
      detail: e.str('detail'), prompt: named ? named.prompt : raw, promptId: named?.id, media: e.list('media'),
      approval: e.oneOf('approval', TEXT_APPROVALS, 'none'), ref: e.opt('ref'),
    };
  }), byDateAsc);
  project.steps.forEach((s, i) => { s.index = i + 1; });

  // lessons.yml
  project.lessons = asList(readYaml(f('lessons.yml'), P, true), f('lessons.yml'), P).map((d, i) => {
    const e = new Entry(d, `${where('lessons.yml')} entry ${i + 1}${d.title ? ` ("${String(d.title).slice(0, 48)}")` : ''}`, P);
    return { project: slug, date: e.date('date'), title: e.str('title'), kind: e.oneOf('kind', LESSON_KINDS), body: e.str('body'), tools: e.list('tools'), approval: e.oneOf('approval', TEXT_APPROVALS, 'none'), ref: e.opt('ref') };
  });

  // costs.yml (optional)
  project.costs = stable(asList(readYaml(f('costs.yml'), P, false), f('costs.yml'), P).map((d, i) => {
    const e = new Entry(d, `${where('costs.yml')} entry ${i + 1}`, P);
    return { project: slug, date: e.date('date'), tools: e.list('tools'), media: e.list('media'), amount: e.num('amount') ?? 0, unit: e.oneOf('unit', COST_UNITS), what: e.str('what'), approval: e.oneOf('approval', TEXT_APPROVALS, 'none'), ref: e.opt('ref') };
  }), byDateAsc);

  // comparisons.yml (optional)
  project.comparisons = asList(readYaml(f('comparisons.yml'), P, false), f('comparisons.yml'), P).map((d, i) => {
    const e = new Entry(d, `${where('comparisons.yml')} entry ${i + 1}${d.id ? ` (${String(d.id)})` : ''}`, P);
    const c: Comparison = {
      id: e.str('id'), project: slug, title: e.str('title'), kind: e.oneOf('kind', COMPARISON_KINDS), before: e.str('before'), after: e.str('after'),
      beforeLabel: e.str('before_label'), afterLabel: e.str('after_label'), note: e.opt('note'),
      approval: e.itemApproval(partial), approvalReason: e.opt('approval_reason'), public: e.publicText(),
    };
    if (c.approval === 'cleared') {
      if (!(c.public?.title && c.public.beforeLabel && c.public.afterLabel)) P.error(e.where, 'a cleared comparison needs "public" with a "title", "before_label" and "after_label"');
      if (c.kind === FEEDBACK && !e.opt('cleared_by')) P.error(e.where, `a ${FEEDBACK} comparison tells the story of the client's feedback, so clearing it needs Gray's yes to that pair: record it as "cleared_by"`);
    }
    return c;
  });

  return project;
}

// ---------------------------------------------------------------- a partly cleared project

/**
 * The public face of a project with `approval: partial`, built up from nothing: the cleared pictures,
 * films and comparisons, in their `public:` words. Steps, lessons, prompts, costs, tools, models, dates
 * and every private title or caption are never copied, so a field added later stays out by default.
 */
function clearedOnly(p: Project): Project {
  const media = p.media.filter(m => m.approval === 'cleared').map((m): Media => ({
    id: m.id, project: m.project, kind: m.kind, file: m.file, thumb: m.thumb,
    title: m.public!.title!, caption: m.public!.caption, publicUrl: m.publicUrl,
    width: m.width, height: m.height, duration: m.duration, featured: m.featured,
    date: '', tools: [], approval: 'cleared',
  }));
  const shown = new Set(media.map(m => m.id));
  const comparisons = p.comparisons.filter(c => c.approval === 'cleared' && shown.has(c.before) && shown.has(c.after)).map((c): Comparison => ({
    id: c.id, project: c.project, kind: c.kind === FEEDBACK ? 'other' : c.kind, before: c.before, after: c.after,
    title: c.public!.title!, beforeLabel: c.public!.beforeLabel!, afterLabel: c.public!.afterLabel!, note: c.public!.note,
    approval: 'cleared',
  }));
  return {
    slug: p.slug, title: p.public!.title!, summary: p.public!.summary!, kind: p.kind, status: p.status, order: p.order,
    liveUrl: p.liveUrl, cover: p.cover, approval: 'partial', media, comparisons,
    started: '', updated: '', source: [], tools: [], steps: [], lessons: [], prompts: [], costs: [],
  };
}

// ---------------------------------------------------------------- the whole site

function build(): Site {
  const P = new Problems();
  const tools = readTools(P);
  const toolIds = new Set(tools.map(t => t.id));

  const projectsDir = path.join(ROOT, 'projects');
  const slugs = fs.existsSync(projectsDir)
    ? fs.readdirSync(projectsDir, { withFileTypes: true }).filter(d => d.isDirectory() && !d.name.startsWith('.')).map(d => d.name).sort()
    : [];
  let projects = slugs.map(s => readProject(s, P)).filter((p): p is Project => p !== null);

  // unique ids across the repo: media, comparisons, prompts within a project
  const allMedia = new Map<string, Media>();
  const comparisonIds = new Map<string, string>();
  for (const p of projects) {
    for (const m of p.media) {
      if (!m.id) continue;
      if (allMedia.has(m.id)) P.error(`projects/${p.slug}/media.yml (${m.id})`, `the media id is also used in projects/${allMedia.get(m.id)!.project}/media.yml; ids must be unique across the repo`);
      else allMedia.set(m.id, m);
    }
    for (const c of p.comparisons) {
      if (!c.id) continue;
      if (comparisonIds.has(c.id)) P.error(`projects/${p.slug}/comparisons.yml (${c.id})`, `the comparison id is also used in projects/${comparisonIds.get(c.id)}/comparisons.yml`);
      else comparisonIds.set(c.id, p.slug);
    }
    const seenPrompt = new Set<string>();
    for (const pr of p.prompts) {
      if (pr.id && seenPrompt.has(pr.id)) P.error(`projects/${p.slug}/prompts.yml (${pr.id})`, 'the prompt id is listed twice');
      seenPrompt.add(pr.id);
    }
  }

  // every media id referenced exists
  const mustExist = (id: string, where: string, what: string) => {
    if (!allMedia.has(id)) P.error(where, `${what} "${id}" is not a media id in any media.yml`);
  };
  for (const p of projects) {
    if (p.cover) mustExist(p.cover, `projects/${p.slug}/project.yml`, 'cover');
    if (p.cover && allMedia.get(p.cover)?.kind === 'video') P.warn(`projects/${p.slug}/project.yml`, `cover "${p.cover}" is a video; its poster frame is shown`);
    p.steps.forEach(s => s.media.forEach(id => mustExist(id, `projects/${p.slug}/steps.yml step ${s.index} ("${s.title.slice(0, 48)}")`, 'media')));
    p.prompts.forEach(pr => pr.media.forEach(id => mustExist(id, `projects/${p.slug}/prompts.yml (${pr.id})`, 'media')));
    p.costs.forEach(cost => cost.media.forEach(id => mustExist(id, `projects/${p.slug}/costs.yml (${cost.what})`, 'media')));
    p.comparisons.forEach(c => {
      const where = `projects/${p.slug}/comparisons.yml (${c.id})`;
      for (const id of [c.before, c.after]) {
        if (!id) continue;
        mustExist(id, where, 'media');
        if (c.approval === 'cleared' && allMedia.get(id) && allMedia.get(id)!.approval !== 'cleared') P.error(where, `it is cleared, but "${id}" is not; both sides must be cleared first`);
        if (allMedia.get(id)?.kind === 'video') P.error(where, `"${id}" is a video; a comparison needs two images (add a still of the video as an image media item)`);
      }
    });
  }

  // tool ids exist in tools.yml: warn, never fail, and list them
  const unknown = new Map<string, Set<string>>();
  const noteTools = (ids: string[], where: string) => ids.forEach(id => {
    if (toolIds.has(id)) return;
    if (!unknown.has(id)) unknown.set(id, new Set());
    unknown.get(id)!.add(where);
  });
  for (const p of projects) {
    noteTools(p.tools, `projects/${p.slug}/project.yml`);
    p.steps.forEach(s => noteTools(s.tools, `projects/${p.slug}/steps.yml`));
    p.lessons.forEach(l => noteTools(l.tools, `projects/${p.slug}/lessons.yml`));
    p.prompts.forEach(x => noteTools(x.tools, `projects/${p.slug}/prompts.yml`));
    p.costs.forEach(c => noteTools(c.tools, `projects/${p.slug}/costs.yml`));
    p.media.forEach(m => noteTools(m.tools, `projects/${p.slug}/media.yml`));
  }
  if (tools.length) for (const [id, wheres] of unknown) P.warn(`tool id "${id}"`, `not in tools.yml (used in ${[...wheres].join(', ')})`);

  if (P.errors.length) {
    const list = P.errors.map(e => `  - ${e}`).join('\n');
    throw new Error(`Learning in the Open: the content has ${P.errors.length} problem${P.errors.length > 1 ? 's' : ''} to fix before the site can build:\n${list}\n(See docs/content-model.md.)`);
  }

  // house style on every text the pages print (em dashes, emojis)
  for (const p of projects) tidyAll(p, `projects/${p.slug}`, P);
  for (const t of tools) tidyAll(t, 'tools.yml', P);

  // ---------------------------------------------------------------- the public build
  if (IS_PUBLIC) {
    projects = projects.filter(p => p.approval !== 'needed').map(p => (p.approval === 'partial' ? clearedOnly(p) : p));
    for (const p of projects) {
      const gone = new Set(p.media.filter(m => m.approval === 'needed').map(m => m.id));
      // media from a project that is left out is gone too
      for (const [id, m] of allMedia) if (!projects.some(q => q.slug === m.project)) gone.add(id);
      const keeps = (ids: string[]) => ids.every(id => !gone.has(id));
      p.media = p.media.filter(m => !gone.has(m.id));
      p.steps = p.steps.filter(s => s.approval !== 'needed' && keeps(s.media));
      p.lessons = p.lessons.filter(l => l.approval !== 'needed');
      p.costs = p.costs.filter(c => c.approval !== 'needed' && keeps(c.media));
      p.prompts = p.prompts.filter(x => x.approval !== 'needed' && keeps(x.media));
      p.comparisons = p.comparisons.filter(c => c.approval !== 'needed' && keeps([c.before, c.after]));
      const promptsLeft = new Set(p.prompts.map(x => x.id));
      p.steps.forEach(s => { if (s.promptId && !promptsLeft.has(s.promptId)) { s.prompt = undefined; s.promptId = undefined; } });
      if (p.cover && gone.has(p.cover)) {
        const next = p.media.find(m => m.featured && m.kind === 'image') ?? p.media.find(m => m.kind === 'image') ?? p.media[0];
        P.warn(`projects/${p.slug}/project.yml`, `the cover "${p.cover}" needs approval, so the public build shows ${next ? `"${next.id}"` : 'no cover'}`);
        p.cover = next?.id;
      }
      p.title = p.public?.title ?? p.title;
      p.summary = p.public?.summary ?? p.summary;
      // nothing on Gray's Mac reaches the public build
      p.source = [];
      p.media.forEach(m => { m.original = undefined; });
      p.steps.forEach(s => { s.ref = undefined; });
      p.lessons.forEach(l => { l.ref = undefined; });
      p.costs.forEach(c => { c.ref = undefined; });
      scrubPaths(p, `projects/${p.slug}`, P);
    }
    scrubPaths(tools, 'tools.yml', P);
  }

  projects.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));

  const media = new Map<string, Media>();
  projects.forEach(p => p.media.forEach(m => media.set(m.id, m)));

  // tools: tools.yml order, then any unknown id that is still used, named by its id
  const usedIds = new Set<string>();
  for (const p of projects) {
    [p.tools, ...p.steps.map(s => s.tools), ...p.lessons.map(l => l.tools), ...p.prompts.map(x => x.tools), ...p.costs.map(c => c.tools), ...p.media.map(m => m.tools)]
      .forEach(ids => ids.forEach(id => usedIds.add(id)));
  }
  const unknownTools = [...usedIds].filter(id => !toolIds.has(id)).sort();
  const allTools: Tool[] = [
    ...tools,
    ...unknownTools.map(id => ({ id, name: id, kind: '', url: '', what: '', useFor: '', known: false })),
  ];
  const toolMap = new Map(allTools.map(t => [t.id, t]));

  const toolUses: ToolUse[] = allTools.map(tool => {
    const per = projects.map(project => ({
      project,
      steps: project.steps.filter(s => s.tools.includes(tool.id)).length,
      used: project.tools.includes(tool.id)
        || project.steps.some(s => s.tools.includes(tool.id))
        || project.lessons.some(l => l.tools.includes(tool.id))
        || project.media.some(m => m.tools.includes(tool.id))
        || project.prompts.some(x => x.tools.includes(tool.id))
        || project.costs.some(c => c.tools.includes(tool.id)),
    })).filter(x => x.used).map(({ project, steps }) => ({ project, steps }));
    return {
      tool,
      projects: per,
      steps: per.reduce((n, x) => n + x.steps, 0),
      lessons: projects.reduce((n, p) => n + p.lessons.filter(l => l.tools.includes(tool.id)).length, 0),
      media: projects.reduce((n, p) => n + p.media.filter(m => m.tools.includes(tool.id)).length, 0),
    };
  });

  const comparisonDate = (c: Comparison) => media.get(c.after)?.date ?? media.get(c.before)?.date ?? '';

  const site: Site = {
    isPublic: IS_PUBLIC,
    projects,
    tools: allTools,
    toolUses,
    media,
    steps: stable(projects.flatMap(p => p.steps), byDateDesc),
    lessons: stable(projects.flatMap(p => p.lessons), byDateDesc),
    comparisons: stable(projects.flatMap(p => p.comparisons), (a, b) => (comparisonDate(a) < comparisonDate(b) ? 1 : comparisonDate(a) > comparisonDate(b) ? -1 : 0)),
    unknownTools,
    warnings: P.warnings,
    project: slug => projects.find(p => p.slug === slug),
    tool: id => toolMap.get(id) ?? { id, name: id, kind: '', url: '', what: '', useFor: '', known: false },
  };

  if (P.warnings.length) {
    console.warn(`[learning-in-the-open] ${IS_PUBLIC ? 'public' : 'private'} build, ${P.warnings.length} content note${P.warnings.length > 1 ? 's' : ''}:\n${P.warnings.map(w => `  - ${w}`).join('\n')}`);
  }
  return site;
}

let cached: Site | null = null;
/** The site's content, read and checked once per build. */
export function getSite(): Site {
  if (!cached) cached = build();
  return cached;
}
