/* Small helpers the pages share: dates, labels, counts. British English, no em dashes. */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** 2026-10-03 -> "3 Oct 2026" */
export function day(iso: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** 2026-10-03 -> "3 Oct" (the year left off when it is the year the build runs in) */
export function dayShort(iso: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return y === new Date().getFullYear() ? `${d} ${MONTHS[m - 1]}` : `${d} ${MONTHS[m - 1]} ${y}`;
}

/** 2026-10-03 -> "October 2026" */
export function month(iso: string): string {
  if (!iso) return '';
  const [y, m] = iso.split('-').map(Number);
  return `${MONTHS_LONG[m - 1]} ${y}`;
}

/** "3 Oct to 17 Dec 2026", or one date when both are the same day */
export function span(from: string, to: string): string {
  if (!from) return day(to);
  if (!to || from === to) return day(from);
  const [y1] = from.split('-');
  const [y2] = to.split('-');
  if (y1 === y2) {
    const [, m, d] = from.split('-').map(Number);
    return `${d} ${MONTHS[m - 1]} to ${day(to)}`;
  }
  return `${day(from)} to ${day(to)}`;
}

/** 1 -> "1 step", 3 -> "3 steps" */
export function count(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;
}

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
/** 3 -> "three" (or "Three" at the start of a sentence); 13 and up stay as figures */
export function numberWord(n: number, capital = false): string {
  const w = n >= 0 && n < WORDS.length ? WORDS[n] : n.toLocaleString('en-GB');
  return capital ? w.charAt(0).toUpperCase() + w.slice(1) : w;
}

/** 8.0 -> "8 seconds", 74 -> "1:14" */
export function duration(s?: number): string {
  if (!s || s <= 0) return '';
  if (s < 60) return `${Math.round(s)} seconds`;
  const m = Math.floor(s / 60);
  const r = Math.round(s % 60);
  return `${m}:${String(r).padStart(2, '0')}`;
}

export const KIND_LABEL: Record<string, string> = {
  'concept-house': 'Concept house',
  film: 'Film',
  'creator-series': 'Creator series',
  website: 'Website',
  'music-video': 'Music video',
  photo: 'Photography',
  tools: 'Tools',
};

export const STATUS_LABEL: Record<string, string> = {
  live: 'Live',
  'in-progress': 'In progress',
  paused: 'Paused',
  done: 'Done',
};

export const LESSON_LABEL: Record<string, string> = {
  worked: 'What worked',
  failed: 'What failed',
  cost: 'What it cost',
  next: 'What we would change',
};

export const LESSON_SHORT: Record<string, string> = {
  worked: 'Worked',
  failed: 'Failed',
  cost: 'Cost',
  next: 'Next time',
};

export const COMPARISON_LABEL: Record<string, string> = {
  'first-vs-final': 'First attempt against final',
  'sketch-vs-render': 'Drawing against render',
  'model-vs-model': 'One model against another',
  'before-after-feedback': 'Before and after feedback',
  other: 'Side by side',
};

export const TOOL_KIND_LABEL: Record<string, string> = {
  image: 'Images',
  video: 'Video',
  voice: 'Voice',
  music: 'Music',
  '3d': '3D',
  motion: 'Motion graphics',
  assistant: 'Assistant',
  code: 'Code',
  publishing: 'Publishing',
  hosting: 'Hosting',
  model: 'Model',
};

export function money(amount: number, unit: string): string {
  const n = amount.toLocaleString('en-GB', { maximumFractionDigits: 2 });
  if (unit === 'GBP') return `£${n}`;
  if (unit === 'USD') return amount.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 4 });
  if (unit === 'EUR') return `€${n}`;
  return `${n} ${amount === 1 ? 'credit' : 'credits'}`;
}

/** The first sentence of a text, for places that hold one line. */
export function firstSentence(text: string): string {
  const m = text.match(/^.*?[.!?](?=\s|$)/);
  return (m ? m[0] : text).trim();
}

/** A fragment id from any text. */
export function slugify(text: string): string {
  return text.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
}

export const lessonId = (lesson: { project: string; title: string }) =>
  `lesson-${lesson.project}-${slugify(lesson.title)}`;
