// His face, as data (Dec 25, user: more expressive, funny variety,
// readable at Follow distance and on a phone). Pure mapping from
// pose/mood/activity/needs/weather to brow/eye/mouth/cheek numbers;
// creature.js renders and smooths them. Values are exaggerated on
// purpose: porcelain at five metres needs big signals.
// brow: height (-1 low .. 1 high), angle (inner ends down = stern)
// lid: 0 open .. 1 shut; eye: eyeball scale; gaze: [x,y] drift
// mouth: [width, open, curve(-1 frown..1 grin), side smirk]
// cheek: blush strength; tilt: extra head roll
export const EXPRESSIONS = {
  neutral:    { brow: [0.2, -0.5], lid: 0.05, eye: 1, gaze: [0, 0], mouth: [0.7, 0.25, -0.02, 0], cheek: 0.12, tilt: 0.04 },
  delighted:  { brow: [0.8, -0.25], lid: 0.28, eye: 1.05, gaze: [0, -0.05], mouth: [1.9, 1.5, 1, 0], cheek: 0.85, tilt: 0.06 },
  curious:    { brow: [0.55, -0.4], lid: 0, eye: 1.16, gaze: [0.12, -0.1], mouth: [0.65, 0.85, 0.1, 0.25], cheek: 0.25, tilt: 0.14 },
  deepThought:{ brow: [-0.25, 0.75], lid: 0.32, eye: 0.92, gaze: [0.22, -0.2], mouth: [0.8, 0.18, -0.05, 0.55], cheek: 0.05, tilt: 0.18 },
  aha:        { brow: [1, -0.35], lid: 0, eye: 1.28, gaze: [0, -0.14], mouth: [1.15, 1.9, 0.7, 0], cheek: 0.55, tilt: -0.08 },
  puzzled:    { brow: [0.35, 0.9], lid: 0.18, eye: 1.02, gaze: [-0.18, -0.08], mouth: [0.9, 0.3, -0.15, -0.8], cheek: 0.08, tilt: 0.24 },
  sleepy:     { brow: [-0.15, -0.1], lid: 0.72, eye: 0.95, gaze: [0, 0.14], mouth: [0.85, 0.9, 0.15, 0], cheek: 0.3, tilt: 0.12 },
  asleep:     { brow: [-0.3, 0], lid: 1, eye: 0.95, gaze: [0, 0.1], mouth: [1, 1.1, 0.3, 0], cheek: 0.35, tilt: 0.2 },
  hungry:     { brow: [0.3, 0.35], lid: 0.12, eye: 1.1, gaze: [0, 0.1], mouth: [1.25, 1.15, -0.25, 0], cheek: 0.2, tilt: 0.05 },
  chilly:     { brow: [-0.55, 0.8], lid: 0.45, eye: 0.88, gaze: [0, 0.06], mouth: [1.35, 0.22, -0.55, 0], cheek: 0.7, tilt: -0.04 },
  proud:      { brow: [0.45, -0.2], lid: 0.3, eye: 1, gaze: [0, -0.06], mouth: [1.55, 0.55, 0.9, 0.3], cheek: 0.5, tilt: -0.1 },
  wistful:    { brow: [0.4, 0.65], lid: 0.38, eye: 0.98, gaze: [-0.14, 0.05], mouth: [1.05, 0.28, -0.35, 0.15], cheek: 0.28, tilt: 0.16 },
  surprised:  { brow: [1, -0.45], lid: 0, eye: 1.34, gaze: [0, -0.08], mouth: [0.7, 2.1, 0.2, 0], cheek: 0.45, tilt: 0 },
  determined: { brow: [-0.7, 1], lid: 0.34, eye: 0.94, gaze: [0, 0.04], mouth: [1.45, 0.16, -0.2, 0], cheek: 0.15, tilt: 0.03 },
  cozy:       { brow: [0.25, -0.3], lid: 0.52, eye: 0.97, gaze: [0, 0.08], mouth: [1.5, 0.5, 0.95, 0], cheek: 0.9, tilt: 0.1 },
  mischievous:{ brow: [0.5, -0.85], lid: 0.22, eye: 1.08, gaze: [0.18, -0.04], mouth: [1.6, 0.7, 0.85, 0.9], cheek: 0.6, tilt: -0.14 },
  concentrating:{ brow: [-0.45, 0.85], lid: 0.3, eye: 0.95, gaze: [0, 0.12], mouth: [0.75, 0.2, 0, 0.7], cheek: 0.1, tilt: 0.08 },
};
export const EXPRESSION_NAMES = Object.keys(EXPRESSIONS);

// Funny existential wonder, for thought bubbles and journal flavour.
// Playful, never preachy; he asks the furniture, not the void.
export const WONDER_LINES = [
  'Thinking about thinking. Which of us is in charge?',
  'Do my ears hear me, or through me?',
  'If nobody pokes me, am I still funny?',
  'Do library books dream of being read?',
  'Am I awake, or committed to the bit?',
  'Consciousness is a light. Who left mine on?',
  'Do shadows get tired of following me?',
  'Existence has not thought back. Rude.',
  'Naming a feeling makes it sit still?',
  'The moon checks its own reflection. Probably.',
  'Asked the kettle about life. It whistled.',
  'Time passes. Where is my receipt?',
  'Dreams: brain tidying with lights off?',
  'Main character, or furniture with lines?',
  'Forgotten thoughts: retired, or escaped?',
  'Universe huge. Me, soup-sized. Both personal.',
  'Curiosity drags me by the ears.',
  'A bell rings. The house gets it.',
  'Still me. The ears confirm it.',
  'Growing up: collecting better questions.',
  'Snow, why so confident?',
  'Yawns: bodies gossiping, probably.',
  'Stars get stage fright. Perform anyway.',
  'Sleep: consciousness going to the shops?',
];

const MOOD_FACE = {
  cheerful: 'delighted', happy: 'delighted', joyful: 'delighted', content: 'cozy',
  curious: 'curious', wonder: 'curious', puzzled: 'puzzled', confused: 'puzzled',
  sleepy: 'sleepy', tired: 'sleepy', hungry: 'hungry', proud: 'proud',
  wistful: 'wistful', sad: 'wistful', lonely: 'wistful', surprised: 'surprised',
  determined: 'determined', focused: 'concentrating', mischievous: 'mischievous',
  cozy: 'cozy', warm: 'cozy', thoughtful: 'deepThought', thinking: 'deepThought',
};
const POSE_FACE = {
  sleep: 'asleep', think: 'deepThought', read: 'curious', browse: 'curious',
  examine: 'puzzled', tinker: 'concentrating', write: 'deepThought',
  wave: 'delighted', hop: 'delighted', stretch: 'sleepy', shiver: 'chilly',
  garden: 'content' in MOOD_FACE ? 'cozy' : 'cozy', look: 'curious', sit: 'wistful',
};

// One face per frame, from everything that should move it. Needs and
// weather can override a mild mood; sleep always wins.
export function expressionFor({ pose = 'idle', mood = '', activity = '', needs = null, weather = null, gift = false } = {}) {
  const act = String(activity).toLowerCase();
  let name = null;
  if (pose === 'sleep') name = 'asleep';
  else if (/wonder|ponder|think|conscious|exist|meaning of|why (is|do|are)/.test(act)) name = 'deepThought';
  else if (/aha|eureka|figured|realiz|solved/.test(act)) name = 'aha';
  else if (gift) name = 'delighted';
  else if (needs && needs.hunger >= 80) name = 'hungry';
  else if (needs && needs.happiness <= 28) name = 'wistful';
  else if (weather && (weather.temp ?? 10) < -18 && ['walk', 'look', 'garden', 'idle'].includes(pose)) name = 'chilly';
  else name = MOOD_FACE[String(mood).toLowerCase()] ?? POSE_FACE[pose] ?? 'neutral';
  // a curious brain itch shows even mid-task
  if (name === 'neutral' && needs && needs.curiosity >= 80) name = 'curious';
  return { name, ...structuredClone(EXPRESSIONS[name]) };
}
