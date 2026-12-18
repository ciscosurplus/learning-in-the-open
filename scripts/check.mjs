#!/usr/bin/env node
// Repo guard: size budget, secrets, private names, house style.
// Run with `npm run check`. Exits 1 on any failure. Needs only Node 24 and git.
//
// Private names: if ~/.config/learning-in-the-open/banned-terms.txt exists (one term per line,
// kept outside the repo), every tracked or new text file is searched for each term. In CI the
// file does not exist and that check is skipped, so run `npm run check` locally before pushing.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, extname } from 'node:path';

const MB = 1024 * 1024;
const REPO_BUDGET = 300 * MB;
const MEDIA_BUDGET = 250 * MB;
const FILE_LIMIT = 8 * MB;
const PROJECT_BUDGETS = {
  'maison-du-lac': 55,
  'mara-veyre': 25,
  'chippy-and-tinker': 35,
  'film-studio': 25,
  'kuca-adria': 35,
  'kuca-adria-living-version': 35,
  'tools-homepage': 5,
  muse: 25,
};
const DEFAULT_PROJECT_BUDGET = 25;

const root = new URL('..', import.meta.url).pathname;
const failures = [];
const warnings = [];
const fail = (msg) => failures.push(msg);
const warn = (msg) => warnings.push(msg);

// Files git would commit: tracked plus untracked-but-not-ignored.
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], {
  cwd: root,
  encoding: 'utf8',
})
  .split('\0')
  .filter((f) => f && existsSync(join(root, f)));

// 1. Size budget.
let total = 0;
let media = 0;
const perProject = {};
for (const f of files) {
  const size = statSync(join(root, f)).size;
  total += size;
  if (size > FILE_LIMIT) fail(`${f} is ${(size / MB).toFixed(1)} MB, over the 8 MB per-file limit`);
  const m = f.match(/^public\/media\/([^/]+)\//);
  if (m) {
    media += size;
    perProject[m[1]] = (perProject[m[1]] || 0) + size;
  }
}
if (total > REPO_BUDGET) fail(`repo files total ${(total / MB).toFixed(1)} MB, over the 300 MB budget`);
if (media > MEDIA_BUDGET) fail(`public/media totals ${(media / MB).toFixed(1)} MB, over the 250 MB budget`);
for (const [slug, size] of Object.entries(perProject)) {
  const budget = (PROJECT_BUDGETS[slug] ?? DEFAULT_PROJECT_BUDGET) * MB;
  if (size > budget) fail(`public/media/${slug} is ${(size / MB).toFixed(1)} MB, over its ${budget / MB} MB budget`);
}

// 2. Files that must never be committed.
for (const f of files) {
  const base = f.split('/').pop();
  if (/^\.env(\..*)?$/.test(base) || /\.(pem|key|p12|pfx)$/i.test(base) || /^id_(rsa|ed25519|ecdsa)/.test(base)) {
    fail(`${f} looks like a secret file`);
  }
  if (/client_secret.*\.json$/i.test(base)) fail(`${f} looks like an OAuth client secret`);
}

// 3. Text scans.
const TEXT = new Set(['.md', '.yml', '.yaml', '.json', '.mjs', '.js', '.ts', '.astro', '.css', '.html', '.vtt', '.txt', '.sh', '.svg', '.conf', '']);
const textFiles = files.filter((f) => TEXT.has(extname(f).toLowerCase()) && !f.endsWith('package-lock.json'));

const SECRET_PATTERNS = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'a private key'],
  [/\bgh[pousr]_[A-Za-z0-9]{30,}/, 'a GitHub token'],
  [/\bsk-[A-Za-z0-9_-]{20,}/, 'an API key (sk-)'],
  [/\bsk_[a-z]{2,}_[A-Za-z0-9]{20,}/, 'an API key (sk_)'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'an AWS access key'],
  [/\bAIza[0-9A-Za-z_-]{35}\b/, 'a Google API key'],
  [/\bxox[abposr]-[A-Za-z0-9-]{10,}/, 'a Slack token'],
  [/\b[0-9]+\|[A-Za-z0-9]{40}\b/, 'a Coolify API token'],
  [/(?<![\w/.-])[a-f0-9]{64}(?![\w.-])/, 'a 64-character hex secret'],
  [/(api[_ -]?key|secret|password|passwd|token)\s*[:=]\s*['"]?[A-Za-z0-9_\-+/=]{16,}/i, 'a key, password or token assignment'],
];

// Content must not draw on these sources. Checked only in content files, where a mention
// would mean material from them has crept in.
const CONTENT = (f) => /^(projects\/|tools\.yml$|research\/|public\/media\/)/.test(f);
const FORBIDDEN_SOURCES = [/NTT\s*DATA/i, /Pacelayer/i, /Wispnet/i, /research-studio/i];

const bannedFile = join(homedir(), '.config', 'learning-in-the-open', 'banned-terms.txt');
const banned = existsSync(bannedFile)
  ? readFileSync(bannedFile, 'utf8')
      .split('\n')
      .map((t) => t.trim())
      .filter((t) => t.length >= 3 && !t.startsWith('#'))
  : null;
if (!banned) warn('private names list not found, so the names check was skipped (expected in CI)');
const bannedRes = (banned || []).map((t) => new RegExp(`\\b${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i'));

const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F000}-\u{1F2FF}]/u;
const PROSE = (f) => /\.(md|ya?ml)$/i.test(f) || /^src\/.*\.astro$/.test(f);

for (const f of textFiles) {
  const text = readFileSync(join(root, f), 'utf8');
  const lines = text.split('\n');
  lines.forEach((line, i) => {
    const at = `${f}:${i + 1}`;
    for (const [re, what] of SECRET_PATTERNS) {
      if (re.test(line)) fail(`${at} may contain ${what}`);
    }
    bannedRes.forEach((re) => {
      if (re.test(line)) fail(`${at} contains a private name from the local banned list`);
    });
    if (CONTENT(f)) {
      for (const re of FORBIDDEN_SOURCES) if (re.test(line)) fail(`${at} mentions a source that must stay out (${re.source})`);
    }
    if (PROSE(f)) {
      if (line.includes('—')) fail(`${at} has an em dash`);
      if (EMOJI.test(line)) fail(`${at} has an emoji`);
    }
  });
}

// 4. Every media file under public/media is listed in a manifest, and the reverse.
const listed = new Set();
for (const f of files.filter((p) => /^projects\/[^/]+\/media\.ya?ml$/.test(p))) {
  for (const m of readFileSync(join(root, f), 'utf8').matchAll(/^\s+(?:file|thumb|captions):\s*(\S+)/gm)) {
    const rel = m[1].replace(/^['"]|['"]$/g, '');
    listed.add(`public/${rel}`);
    if (!existsSync(join(root, 'public', rel))) fail(`${f} points at public/${rel}, which does not exist`);
  }
}
for (const f of files.filter((p) => p.startsWith('public/media/'))) {
  if (!listed.has(f)) warn(`${f} is not listed in any media.yml`);
}

const mb = (n) => `${(n / MB).toFixed(1)} MB`;
console.log(`Repo files: ${files.length}, ${mb(total)} of 300 MB. Media: ${mb(media)} of 250 MB.`);
for (const [slug, size] of Object.entries(perProject).sort()) {
  console.log(`  ${slug.padEnd(28)} ${mb(size).padStart(9)} of ${PROJECT_BUDGETS[slug] ?? DEFAULT_PROJECT_BUDGET} MB`);
}
for (const w of warnings) console.log(`warn: ${w}`);
for (const f of failures) console.log(`FAIL: ${f}`);
console.log(failures.length ? `${failures.length} problem(s) found.` : 'All checks passed.');
process.exit(failures.length ? 1 : 0);
