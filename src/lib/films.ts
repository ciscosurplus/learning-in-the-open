import type { Site } from './content';
import { duration } from './format';

export function films(site: Site) {
  if (site.isPublic || !site.project('chippy-and-tinker')) return [];
  return ['ct-complete', 'ct-final'].flatMap(id => {
    const media = site.media.get(id);
    if (!media) return [];
    return [{
      captions: media.captions,
      src: media.file,
      poster: media.thumb,
      title: id === 'ct-complete' ? 'Complete edition' : 'Final cut',
      length: (media.duration ?? 0) < 60
        ? '0:' + String(Math.round(media.duration ?? 0)).padStart(2, '0')
        : duration(media.duration),
    }];
  });
}
