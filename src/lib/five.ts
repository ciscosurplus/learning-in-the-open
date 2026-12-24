import scores from '../../projects/maison-du-lac/five.json';
import type { Site } from './content';

export const fivePath = '/projects/maison-du-lac/five/';
export const fiveSource = 'https://five.ngnc.net/';
export const fiveTitle = 'Five seconds, five AI video models';
export const fivePrompt = 'five-dining-track';

// Work only with the visible build. If a take is withheld the whole test stays out.
export function fiveTest(site: Site) {
  const house = site.project('maison-du-lac');
  const prompt = house?.prompts.find(p => p.id === fivePrompt);
  const reference = site.media.get('mdl-five-reference');
  const film = site.media.get('mdl-five-all');
  const graphic = site.media.get('mdl-five-scores');
  const cover = site.media.get('mdl-five-cover');
  if (!house || !prompt || !reference || !film || !graphic || !cover) return null;

  const takes = scores.flatMap(score => {
    const clip = site.media.get(score.id);
    const first = site.media.get(score.id + '-first');
    const last = site.media.get(score.id + '-last');
    const cost = house.costs.find(c => c.media.includes(score.id));
    const comparison = house.comparisons.find(c => c.before === first?.id && c.after === last?.id);
    if (!clip || !first || !last || !cost || !comparison) return [];
    const { fidelity, realism, motion, detail } = score;
    if (clip.kind !== 'video' || !clip.model || cost.unit !== 'USD' || cost.amount <= 0 ||
      [fidelity, realism, motion, detail].some(v => !Number.isFinite(v) || v < 0 || v > 10)) {
      throw new Error(`projects/maison-du-lac/five.json: invalid take, estimate or scores for ${score.id}`);
    }
    const visual = (fidelity * 30 + realism * 25 + motion * 25 + detail * 20) / 100;
    return [{...score, name: clip.model, clip, first, last, comparison, usd: cost.amount, visual}];
  });
  if (takes.length !== 5 || new Set(takes.map(t => t.id)).size !== 5) {
    if (site.isPublic) return null;
    throw new Error('projects/maison-du-lac/five.json: expected five distinct takes with frames, comparisons and estimates');
  }
  const cheapest = Math.min(...takes.map(t => t.usd));
  const results = takes.map(t => {
    const price = 10 * cheapest / t.usd;
    return {...t, price, overall: t.visual * .85 + price * .15};
  });
  const total = takes.reduce((sum,t) => sum + t.usd, 0);
  return { house, prompt, reference, film, graphic, cover, results, total };
}
