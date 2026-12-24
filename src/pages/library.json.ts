import { fivePath, fiveTest, fiveTitle, fiveSource } from '../lib/five';
import { getSite } from '../lib/content';
import { exerciseFor } from '../lib/home';
import { lessonId } from '../lib/format';

// Index only the visible build, never the raw manifests or private source paths.
export function GET() {
  const site = getSite();
  const rows: { href: string; title: string; group: string; keywords: string }[] = [];
  const test = fiveTest(site);
  if (test) rows.push({
    href: fivePath, title: fiveTitle, group: 'Model test · Maison du Lac',
    keywords: [fiveSource, 'dining room S08 price scorecard Higgsfield', test.prompt.model].join(' '),
  });
  for (const p of site.projects) {
    const url = `/projects/${p.slug}/`;
    rows.push({ href: url, title: p.title, group: 'Project', keywords: exerciseFor(p, site.isPublic)?.title ?? p.kind });
    for (const l of p.lessons) rows.push({
      href: url + '#' + lessonId(l), title: l.title, group: 'Lesson · ' + p.title,
      keywords: [l.body, ...l.tools.map(t => site.tool(t).name)].join(' '),
    });
    for (const pr of p.prompts) rows.push({
      href: url + '#prompt-' + pr.id, title: pr.title, group: 'Prompt · ' + p.title,
      keywords: [pr.model, pr.prompt, pr.notes, ...pr.tools.map(t => site.tool(t).name)].join(' '),
    });
    for (const c of p.comparisons) rows.push({
      href: url + '#' + c.id, title: c.title, group: 'Comparison · ' + p.title, keywords: c.note ?? '',
    });
  }
  for (const t of site.tools.filter(t => t.known)) rows.push({
    href: '/tools/#' + t.id, title: t.name, group: 'Tool', keywords: [t.what, t.useFor].join(' '),
  });
  return Response.json(rows);
}
