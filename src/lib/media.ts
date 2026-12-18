import type { Media } from './content';

/** The thumb's own size: images are cut to 640px on the long edge, a video's poster is the video's size. */
export function thumbSize(m: Media): { width: number; height: number } {
  if (!m.width || !m.height) return { width: 640, height: 480 };
  if (m.kind === 'video') return { width: m.width, height: m.height };
  const k = Math.min(1, 640 / Math.max(m.width, m.height));
  return { width: Math.round(m.width * k), height: Math.round(m.height * k) };
}

/** The full file's size, never zero. */
export function fullSize(m: Media): { width: number; height: number } {
  return { width: m.width || 1600, height: m.height || 900 };
}

export const landscape = (m: Media) => m.width >= m.height * 1.2;

/** The best picture of a project to stand for it: the cover, else a featured image, else any. */
export function pictureOf(media: Media[], preferred?: string): Media | undefined {
  return media.find(m => m.id === preferred) ?? media.find(m => m.featured && m.kind === 'image') ?? media.find(m => m.kind === 'image') ?? media[0];
}
