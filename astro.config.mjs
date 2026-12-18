import { defineConfig } from 'astro/config';
import { readdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The public build (LITO_PUBLIC=1) leaves out every project, picture and film that needs Gray's
// approval. Astro copies all of public/ into dist, so once the pages are written this removes every
// file under dist/media that no page refers to: a withheld render is never served, even by its address.
async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}

function pruneMedia() {
  return {
    name: 'lito-prune-media',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        if (!/^(1|true|yes)$/i.test(process.env.LITO_PUBLIC ?? '')) return;
        const root = fileURLToPath(dir);
        const used = new Set();
        for (const file of (await walk(root)).filter((f) => f.endsWith('.html'))) {
          const html = await readFile(file, 'utf8');
          for (const m of html.matchAll(/\/media\/[^"'\s<>)]+/g)) used.add(decodeURI(m[0]));
        }
        const mediaDir = path.join(root, 'media');
        let removed = 0;
        try {
          for (const file of await walk(mediaDir)) {
            const url = '/' + path.relative(root, file).split(path.sep).join('/');
            if (!used.has(url)) { await rm(file); removed += 1; }
          }
          // folders left empty (a withheld project's) go too
          for (const sub of await readdir(mediaDir, { withFileTypes: true })) {
            if (sub.isDirectory() && (await readdir(path.join(mediaDir, sub.name))).length === 0) await rm(path.join(mediaDir, sub.name), { recursive: true });
          }
        } catch (e) {
          if (e.code !== 'ENOENT') throw e;
        }
        logger.info(`public build: ${removed} media files no page uses were left out of dist/media`);
      },
    },
  };
}

// Static output only. Stylesheets are never inlined and every script is a file of
// its own, so the site works under the Content-Security-Policy in nginx.conf
// (script-src 'self'; style-src 'self') with no hashes or 'unsafe-inline'.
export default defineConfig({
  output: 'static',
  vite: {
    // Local working files stay outside the development server.
    server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.private/**'] } },
  },
  trailingSlash: 'always',
  build: {
    format: 'directory',
    inlineStylesheets: 'never',
  },
  devToolbar: {
    enabled: false,
  },
  integrations: [pruneMedia()],
});
