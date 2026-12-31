import type { Project } from './content';

// Each exercise has one observable test. The comparison and source material come
// from the filtered project so a withheld image never enters a public page.
type Exercise = {
  topic: string;
  title: string;
  question: string;
  answer: string;
  tryIt: string;
  comparison?: string;
  prompt?: string;
  image?: string;
};

export const exercises: Record<string, Exercise> = {
  'maison-en-abyme': {
    topic: 'Web & apps', title: 'Keep the house in place as the world changes',
    comparison: 'mea-vines-crema', prompt: 'mea-crema-study', image: 'mea-crema-concept',
    question: 'Which edges still line up?',
    answer: 'Watch the solar panels on the roof and the row of lower windows. Both stay recognisable as the vineyard becomes carved walnut. Now look at the near edge of the pool, where espresso spills over the lip.',
    tryIt: 'Mark three fixed edges on your source picture. Describe the materials you want to change and check each mark against the new image before animating anything.',
  },
  'clarke-christmas': {
    topic: 'Film', title: 'Carry a character through five winter shots',
    comparison: 'cc-wood-compare', prompt: 'cc-wood-move', image: 'cc-poster',
    question: 'Can you spot the forest changing?',
    answer: 'In take two, branches from another forest appear just above the dog. The dissolve starts about five and a half seconds in. Take three keeps the dog on one path.',
    tryIt: 'Pause two takes just before the cut. Follow one branch, one patch of snow and one edge of the coat. If the view breaks up halfway through a good take, try ending the shot there.',
  },
  'chippy-and-tinker': {
    topic: 'Film', title: 'Keep characters consistent between shots',
    comparison: 'ct-goodbye-height', prompt: 'ct-s07-goodbye',
    question: 'Which elf changed height?',
    answer: 'Look at the eyes and shoulders. Chippy shrank in the dance and stayed short in the first goodbye. The hats make it hard to tell. We remade the dance first, then used its final frame to start the goodbye.',
    tryIt: 'Pause your last good take. Check the feet, eye lines and clothes. Export that frame as the next reference. If you replace a shot, replace its reference too.',
  },
  'maison-du-lac': {
    topic: 'Architecture', title: 'Turn a 3D model into a sunlit interior',
    comparison: 'mdl-cmp-s01-clay-anchor', prompt: 's01-style-anchor', image: 'mdl-s02-vineyards-blue-hour',
    question: 'Which lines moved when the light changed?',
    answer: 'The lake horizon holds, but the ceiling edge shifts and the mountain grows. A convincing render can still change the design.',
    tryIt: 'Mark three edges on a clay render. Ask for a change of materials and light only, then overlay the result and check those edges before making the next view.',
  },
  'mara-veyre': {
    topic: 'Characters', title: 'Keep a face recognisable across models',
    comparison: 'mv-identity-hold', prompt: 'mv-anchor', image: 'mv-ep02-loft-flare',
    question: 'What tells you this is the same person?',
    answer: 'The light and the room change. The freckles, hazel eyes, copper-brown hair and hoops stay put. The second model got the same identity description and three reference images.',
    tryIt: 'Write a short list of fixed features. Reuse the exact wording in a different scene, then check each feature before you animate the still.',
  },
  'meraki-espresso': {
    topic: 'Web & apps', title: 'Check a dashboard when the readings stop',
    image: 'me-brewing', comparison: 'me-unverified-match',
    question: 'Did the recipe suddenly match?',
    answer: 'The recipe calls for 36 g and the machine reports 40 g. When that reading disappears the panel says “Machine already matches”. The offline test changed the connection alone. The panel can no longer tell whether the values agree.',
    tryIt: 'Take a comparison screen and remove one reading. Keep the target in place. Check the action button as well as the values, and give missing data its own state.',
  },
  'tools-homepage': {
    topic: 'Web & apps', title: 'Find creative tools by the job they do',
    image: 'th-tools-home', comparison: 'th-search-by-task',
    question: 'What if you know the job but forget the app?',
    answer: 'Searching for “voiceover” narrows 26 tools to two. ElevenLabs fits a narration job. A keyword also brings up Suno, a music tool. Every extra match costs the reader a decision.',
    tryIt: 'Take five apps you use. Give each two everyday tasks as search terms, then try to find a tool using just a verb or a job.',
  },
  'film-studio': {
    topic: 'Film', title: 'Reframe a wide film for a phone',
    comparison: 'fs-crop-vs-blur', image: 'fs-neon-city',
    question: 'What gets lost in a full-height crop?',
    answer: 'The source is more than twice as wide as it is tall. A portrait crop cuts into both faces. A blurred copy fills the extra space while the original shot stays intact.',
    tryIt: 'Preview the widest shot in a vertical frame. Check every face at both ends of the shot before applying the crop to the rest of the film.',
  },
  'kuca-adria': {
    topic: 'Architecture', title: 'Render a plan without moving the walls',
    comparison: 'ka-cmp-plan-drawing-render', prompt: 'ka-plan-lower-render',
    question: 'Which details would you add after rendering?',
    answer: 'Room names came last. A clean plan fixed the geometry, the image model added finishes, and a script placed the labels from the measured plan.',
    tryIt: 'Remove labels from a plan, describe the materials room by room and compare each opening with the original. Add the text only when the walls match.',
  },
  'kuca-adria-living-version': {
    topic: 'Architecture', title: 'Check a redesign from the same viewpoint',
    comparison: 'kalv-cmp-clay-aerial', prompt: 'kalv-picture-aerial',
    question: 'Where did the extra floor area go?',
    answer: 'The pavilion shortened from 30.6 to 25.8 metres and the family room disappeared from the west end. The camera stayed fixed, so the change in footprint is visible.',
    tryIt: 'Save your camera position before revising a model. Render the same untextured view after the edit and mark what moved before paying for polished pictures.',
  },
  'golf-coach': {
    topic: 'Web & apps', title: 'Test an AI coach with two sample players',
    prompt: 'golf-cue', comparison: 'golf-active-player',
    question: 'Which parts of the plan should change?',
    answer: 'Look at the selected player, the main drill and the first task of the week. All three change together. The login and the navigation stay the same.',
    tryIt: 'Use two fictional profiles with different goals. Switch between them and check the plan before you record a result. A correct name can hide an old recommendation.',
  },
  parlour: {
    topic: 'Web & apps', title: 'Build a party game with three AI agents',
    comparison: 'par-cmp-pug', prompt: 'par-art-job', image: 'par-tv-lobby',
    question: 'Which clue has gone missing?',
    answer: 'The pug. Mr Figgis can say that the thief has an animal, so a picture without the pug clears Lady Sprout by mistake. The full painting was right all along. The crop was not.',
    tryIt: 'List the details your pictures must show. Open every size you publish, down to the smallest, and tick off each detail. Write down anything a small picture cannot hold.',
  },
  muse: {
    prompt: 'muse-nye-pickup', image: 'muse-nye-7',
    topic: 'Film', title: 'Direct four DJ sets in a chat',
    question: 'When can you check who is at the decks?',
    answer: 'The New Year’s Eve set opens among the dancers. At seven seconds there is a clear view of both performers. Gray flagged a casting mistake in the first attempt, then supplied a reference for the second take.',
    tryIt: 'Pause on the first clear close-up. Check it against the intended person before you spend time judging the crowd, music or end titles.',
  },
};

/** A project's exercise. Its words are written for the private site, so the public build prints none for
    a partly cleared project, nor one that rests on a comparison it leaves out. */
export function exerciseFor(p: Project, isPublic: boolean): Exercise | undefined {
  const exercise = exercises[p.slug];
  if (!isPublic || !exercise) return exercise;
  if (p.approval === 'partial') return undefined;
  if (exercise.comparison && !p.comparisons.some(c => c.id === exercise.comparison)) return undefined;
  return exercise;
}

export function topic(p: Project) {
  return exercises[p.slug]?.topic ?? 'Other';
}
