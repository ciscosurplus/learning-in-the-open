/*
  Real marks for the tools that have one in a permitted set (the design kit's icons.mjs: gilbarbara/logos
  CC0 in colour, Simple Icons CC0 in one colour), fetched once into public/assets/icons/tools with
  their credits in icons-credits.json. A tool with no real mark there (Higgsfield, Google Flow, Veo,
  Nano Banana, HeyGen, HyperFrames, Remotion, Muse, Kling, Canva, CapCut, Napkin) and Suno, whose only
  mark is a wordmark too small to read at chip size, are named in type,
  never drawn. ChatGPT takes its maker's mark, the OpenAI icon. Each mark is its owner's trademark.
*/
export interface Icon {
  src: string;
  w: number; // the mark's own proportions at 40px, as icons.mjs measured them
  h: number;
  ink?: boolean; // a black mark (turned light on a dark ground by icon.css)
}

const at = (file: string, w: number, h: number, ink = false): Icon => ({ src: `/assets/icons/tools/${file}`, w, h, ink });

export const TOOL_ICONS: Record<string, Icon> = {
  elevenlabs: at('elevenlabs.svg', 25, 40, true),
  blender: at('blender.svg', 40, 33),
  claude: at('claude.svg', 40, 40),
  'claude-code': at('claude-code.svg', 40, 25),
  gemini: at('gemini.svg', 40, 40),
  'ai-studio': at('google-aistudio.svg', 38, 40, true),
  antigravity: at('antigravity.svg', 40, 37),
  picsart: at('picsart.svg', 29, 40),
  descript: at('descript-icon.svg', 30, 40),
  ffmpeg: at('ffmpeg-icon.svg', 40, 38),
  coolify: at('coolify.svg', 40, 40),
  postiz: at('postiz.svg', 36, 40),
  immich: at('immich.svg', 40, 40),
  youtube: at('youtube.svg', 40, 28),
  instagram: at('instagram.svg', 40, 40, true),
  tiktok: at('tiktok.svg', 35, 40),
  chatgpt: at('openai-icon.svg', 39, 40, true),
  x: at('x.svg', 39, 40, true),
};

/** The icon at a given box size, keeping the mark's proportions inside a square of `size`. */
export function iconAt(id: string, size: number): (Icon & { width: number; height: number }) | null {
  const i = TOOL_ICONS[id];
  if (!i) return null;
  const k = size / Math.max(i.w, i.h);
  return { ...i, width: Math.round(i.w * k), height: Math.round(i.h * k) };
}
