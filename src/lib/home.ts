/*
  What the home page shows, picked from the content so the page follows the projects as they grow:
  the hero film, the chapters of one project from first frame to final, the latest steps, a few
  recent lessons, the photograph that develops beside them and the tools. No picture is used twice
  on the page. Only items that need no approval lead the page, so the private and public builds
  open on the same work.
*/
import type { Media, Project, Site, Step, Lesson } from './content';
import { landscape } from './media';

// the films and renders to open on, in order of preference, when they exist (chosen by eye from the
// featured media); anything else falls back to the first featured landscape film, then image
const HERO_PREFERENCE = ['mdl-film-dusk', 'mdl-film-hero-loop', 'mdl-film-above-the-vines'];
const DEVELOP_PREFERENCE = ['mdl-s01-v4-cinematic', 'mdl-s02-vineyards-blue-hour', 'mdl-s10-pool-v02', 'mdl-s03-aerial'];

const open = (m: Media, p?: Project) => m.approval !== 'needed' && (!p || p.approval !== 'needed');

export interface Chapter { step: Step; media: Media }
export interface Home {
  hero?: Media; // a video (its poster in the frame) or an image
  chapters: { project: Project; list: Chapter[] } | null;
  latest: { step: Step; media?: Media }[];
  latestPic?: Media;
  lessons: Lesson[];
  develop?: Media;
  covers: Set<string>;
}

export function pickHome(site: Site): Home {
  const used = new Set<string>();
  const projectOf = (m: Media) => site.project(m.project);
  const all = [...site.media.values()];

  // the project cards show their covers: those are taken first
  const covers = new Set<string>();
  for (const p of site.projects) {
    const c = p.media.find(m => m.id === p.cover) ?? p.media.find(m => m.featured && m.kind === 'image') ?? p.media[0];
    if (c) { covers.add(c.id); used.add(c.id); }
  }

  // the hero: the strongest film, never one that needs approval
  const openFeatured = all.filter(m => m.featured && open(m, projectOf(m)) && landscape(m));
  const hero = HERO_PREFERENCE.map(id => site.media.get(id)).find(m => m && open(m, projectOf(m)))
    ?? openFeatured.find(m => m.kind === 'video')
    ?? openFeatured.find(m => m.kind === 'image');
  if (hero) used.add(hero.id);

  // the chapters: the open project whose steps carry the most landscape images, three or four of its
  // steps from the first to the last, each with a picture not used elsewhere on the page
  let chapters: Home['chapters'] = null;
  const candidates = site.projects
    .filter(p => p.approval !== 'needed')
    .map(p => {
      const withPics = p.steps.map(step => ({ step, media: step.media.map(id => site.media.get(id)).find(m => m && m.kind === 'image' && landscape(m) && open(m, p) && !used.has(m.id)) }))
        .filter((c): c is Chapter => !!c.media);
      return { project: p, withPics };
    })
    .filter(c => c.withPics.length >= 3)
    .sort((a, b) => b.withPics.length - a.withPics.length || a.project.order - b.project.order);
  if (candidates.length) {
    const { project, withPics } = candidates[0];
    const n = Math.min(4, withPics.length);
    const picks: Chapter[] = [];
    const seenMedia = new Set<string>();
    for (let i = 0; i < n; i++) {
      // spread evenly from the first to the last step that has a picture
      const at = Math.round((i * (withPics.length - 1)) / (n - 1));
      const c = withPics[at];
      if (!seenMedia.has(c.media.id)) { picks.push(c); seenMedia.add(c.media.id); }
    }
    if (picks.length >= 3) {
      picks.forEach(c => used.add(c.media.id));
      chapters = { project, list: picks };
    }
  }

  // the photograph that develops beside the lessons: a strong render from another part of the work
  const develop = DEVELOP_PREFERENCE.map(id => site.media.get(id)).find(m => m && open(m, projectOf(m)) && !used.has(m.id))
    ?? all.find(m => m.featured && m.kind === 'image' && landscape(m) && open(m, projectOf(m)) && !used.has(m.id) && m.project !== chapters?.project.slug)
    ?? all.find(m => m.kind === 'image' && landscape(m) && open(m, projectOf(m)) && !used.has(m.id));
  if (develop) used.add(develop.id);

  // the latest steps, newest first, beside one picture: the newest of theirs that is open and wide, else
  // the newest open render not shown above
  const latest = site.steps.slice(0, 4).map(step => ({ step, media: undefined as Media | undefined }));
  const fromSteps = site.steps.slice(0, 12).flatMap(st => st.media.map(id => site.media.get(id)))
    .find((m): m is Media => !!m && m.kind === 'image' && landscape(m) && open(m, projectOf(m)) && !used.has(m.id));
  const latestPic = fromSteps
    ?? [...all].sort((a, b) => (a.date < b.date ? 1 : -1)).find(m => m.kind === 'image' && landscape(m) && open(m, projectOf(m)) && !used.has(m.id));
  if (latestPic) used.add(latestPic.id);

  // a few recent lessons: newest first, short enough to read whole, a different kind each where they can be
  const shortOnes = site.lessons.filter(l => l.body.length <= 220 && l.title.length <= 70);
  const lessons: Lesson[] = [];
  for (const l of shortOnes) {
    if (lessons.length >= 3) break;
    if (!lessons.some(x => x.kind === l.kind)) lessons.push(l);
  }
  for (const l of shortOnes) {
    if (lessons.length >= 3) break;
    if (!lessons.includes(l)) lessons.push(l);
  }
  lessons.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  return { hero, chapters, latest, latestPic, lessons, develop, covers };
}
