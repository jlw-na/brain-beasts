// Game data: elements, species, foods and tuning numbers.
// Kept in one place so the balance is easy to adjust.
// `icon` fields are drawn SVG (icons.js), sized like text: use them in markup, not textContent.

import { icon, AVATAR_IDS } from './icons.js';
import { propSVG } from './sceneArt.js';

// ---------- Elements ----------
// Each element beats two others (its attacks do ELEMENT_BONUS times the damage) and is
// beaten by two. The three pairs left over are even: fire–electric, water–ice, grass–rock.
// `colour` is the starting body colour for every creature of that element; players can
// pick a lighter or darker shade from a band around it (see colourBand in creature.js).
export const ELEMENTS = {
  fire:     { label: 'Fire',     icon: icon('fire'), colour: '#ff6b3d', beats: ['grass', 'ice'] },
  water:    { label: 'Water',    icon: icon('water'), colour: '#3f8fe8', beats: ['fire', 'rock'] },
  grass:    { label: 'Grass',    icon: icon('grass'), colour: '#5cbf4a', beats: ['water', 'electric'] },
  electric: { label: 'Electric', icon: icon('electric'), colour: '#ffcf2e', beats: ['water', 'ice'] },
  ice:      { label: 'Ice',      icon: icon('ice'), colour: '#8fd8f0', beats: ['grass', 'rock'] },
  rock:     { label: 'Rock',     icon: icon('rock'), colour: '#b08560', beats: ['fire', 'electric'] },
};
export const ELEMENT_BONUS = 1.2;

/** Damage multiplier when an `attacker` element hits a `defender` element. */
export function elementBonus(attacker, defender) {
  return ELEMENTS[attacker]?.beats.includes(defender) ? ELEMENT_BONUS : 1;
}

// ---------- Species ----------
// Two per element. Each starts a little stronger in one stat, and that stat also picks
// how it grows up if it isn't trained (see `path` on a creature).
// `likes` and `dislikes` are a stat it enjoys or doesn't: in battle, the liked stat counts PREFERENCE.like
// times as much and the disliked one PREFERENCE.dislike times (behind the scenes; the numbers on screen are
// the trained ones). Three are all-rounders with neither. `bio` hints at it, shown when picked in the house.
// Each stat is liked by three species and disliked by three, so no stat is favoured overall.
export const SPECIES = {
  ember:  { name: 'Ember',   element: 'fire',     stats: { strength: 4, speed: 2, brains: 2 },
    bio: 'Ember is happy to train anything. A little bit of everything!' },
  flick:   { name: 'Flick',   element: 'fire',     stats: { strength: 2, speed: 4, brains: 2 },
    likes: 'speed', dislikes: 'strength', bio: 'Flick is too quick to catch, but those little paws hate heavy lifting.' },
  gilly:   { name: 'Gilly',   element: 'water',    stats: { strength: 2, speed: 2, brains: 4 },
    likes: 'brains', dislikes: 'speed', bio: 'Gilly loves a good puzzle, but never, ever rushes.' },
  splosh:  { name: 'Splosh',  element: 'water',    stats: { strength: 4, speed: 2, brains: 2 },
    likes: 'strength', dislikes: 'brains', bio: 'Splosh loves a big belly-flop. Thinking can wait!' },
  sprig:   { name: 'Sprig',   element: 'grass',    stats: { strength: 2, speed: 2, brains: 4 },
    bio: 'Sprig grows a little in every way. Train whatever you like!' },
  thistle: { name: 'Thistle', element: 'grass',    stats: { strength: 2, speed: 4, brains: 2 },
    likes: 'speed', dislikes: 'brains', bio: 'Thistle zooms through the bushes without stopping to think.' },
  buzzle:  { name: 'Buzzle',  element: 'electric', stats: { strength: 2, speed: 4, brains: 2 },
    likes: 'speed', dislikes: 'strength', bio: 'Buzzle is a zippy little flyer, but too tiny to push things around.' },
  nimbo:   { name: 'Nimbo',   element: 'electric', stats: { strength: 2, speed: 2, brains: 4 },
    likes: 'brains', dislikes: 'speed', bio: 'Nimbo is full of bright ideas, but drifts along slowly like a cloud.' },
  snowl:   { name: 'Snowl',   element: 'ice',      stats: { strength: 2, speed: 2, brains: 4 },
    likes: 'brains', dislikes: 'strength', bio: 'Snowl likes to fight smarter, not harder.' },
  flurry:  { name: 'Flurry',  element: 'ice',      stats: { strength: 4, speed: 2, brains: 2 },
    likes: 'strength', dislikes: 'brains', bio: 'Flurry gives the biggest bear hugs, but sums make its head spin.' },
  pebbit:  { name: 'Pebbit',  element: 'rock',     stats: { strength: 4, speed: 2, brains: 2 },
    likes: 'strength', dislikes: 'speed', bio: 'Pebbit is as strong as a rock, and just as slow.' },
  digby:   { name: 'Digby',   element: 'rock',     stats: { strength: 2, speed: 4, brains: 2 },
    bio: 'Digby digs into any job. Strong, fast or smart, all good!' },
};

// How much more (or less) a species' liked (or disliked) stat counts in battle.
export const PREFERENCE = { like: 1.25, dislike: 0.8 };

/** A creature's bio (see SPECIES), told with its own name if it has been given one. */
export function bioOf(cr) {
  const sp = SPECIES[cr.species] || SPECIES.ember;
  return sp.bio.replace(sp.name, cr.name || sp.name);
}

/** The stat multipliers for a species in battle: { strength, speed, brains }, 1 unless liked or disliked. */
export function preferenceOf(species) {
  const sp = SPECIES[species] || {};
  return Object.fromEntries(['strength', 'speed', 'brains'].map(id =>
    [id, id === sp.likes ? PREFERENCE.like : id === sp.dislikes ? PREFERENCE.dislike : 1]));
}

export const elementOf = species => (SPECIES[species] || SPECIES.ember).element;

// ---------- Stats and training ----------
// Strength: harder hits. Speed: more turns. Brains: more "Super!" hits.
// Training also shapes how a creature grows up: strong ones get bulkier, fast ones
// sleeker with longer legs, smart ones slimmer with bigger heads and a gem.
export const STATS = [
  { id: 'strength', icon: icon('strength'), label: 'Strong', game: 'Copy me!' },
  { id: 'speed',    icon: icon('speed'), label: 'Fast',   game: 'In order!' }, // training.js shows the order instead
  { id: 'brains',   icon: icon('brains'), label: 'Smart',  game: 'Add them up!' },
];
export const STAT_IDS = STATS.map(s => s.id);

// Most training points a creature can have at each growth stage, all three stats added up, so growing up
// matters and a creature can put them all into one stat to be really strong, fast or smart. Stats are kept
// when a creature grows up; the cap just rises.
export const TRAIN_CAP = [45, 90, 150];

export const TRAINING = {
  energyCost: 15,
  foodCost: 5,
  minEnergy: 20,
  xp: 10,
  tokens: 3,                  // ~3 tokens per training session
  resetPrice: 25,             // tokens to reset a creature's trained stats (keeps stage and XP)
  countdownMs: 700,           // per number in "3, 2, 1"
  // Strong: 3 educational variants — Copy the Combo (working memory), Heavy Lifter (comparing numbers/sums),
  // Power Match (visual pairs memory). `pads` is how many element boxes are shown in Combo (3 to 6).
  strength: { rounds: 5, pads: 5, shortest: 3, longest: 5, stepMs: 650, padSize: 130, pairs: 4, twoStars: 3, threeStars: 4 },
  // Fast: 3 educational variants — Dash in Order (counting/alphabet/skip counting), Element Sort (fast matching
  // and categorising), Quick Word (phonics & spelling).
  speed: { durationMs: 20000, set: 6, size: 110, orders: ['count', 'abc'], hintMs: 4000, twoStars: 9, threeStars: 15 },
  // Smart: 3 educational variants — Chalkboard Sums (addition/times), What Comes Next? (patterns & sequences),
  // Missing Number (counting, subtraction & solving for ?).
  brains: { questions: 5, maxAddend: 9, twoStars: 3, threeStars: 5 },    // right first time
  // Changes for each age band, laid over the settings above (7–8 uses them as they are).
  ages: {
    toddler: {
      strength: { rounds: 4, pads: 3, shortest: 1, longest: 3, stepMs: 950, padSize: 148, pairs: 2, twoStars: 2, threeStars: 3 },
      speed: { durationMs: 25000, set: 3, size: 136, orders: ['count'], upTo: 5, dots: true, hintMs: 1800, twoStars: 4, threeStars: 7 },
      brains: { questions: 4, sums: 'upTo5', near: [1, 2], twoStars: 2, threeStars: 4 },
    },
    little: {
      strength: { pads: 4, shortest: 2, longest: 4, stepMs: 800, padSize: 138, pairs: 3, twoStars: 2, threeStars: 4 },
      speed: { set: 5, size: 124, orders: ['count'], upTo: 10, dots: true, hintMs: 2500, twoStars: 6, threeStars: 10 },
      brains: { sums: 'upTo10', near: [2, 3] },
    },
    middle: {},
    big: {
      strength: { pads: 6, longest: 6, stepMs: 550, padSize: 124, pairs: 5, threeStars: 5 },
      speed: { orders: ['mix', 'twos', 'fives'], hintMs: 5000, twoStars: 10, threeStars: 15 },
      brains: { sums: 'times', tables: [2, 5, 10], timesShare: 0.7, minAddend: 5, maxAddend: 15 },
    },
  },
};

// Age bands, set in parental controls for each player. Older saves have none and play as 7–8.
export const AGES = [
  { id: 'toddler', label: '3–4' },
  { id: 'little',  label: '5–6' },
  { id: 'middle',  label: '7–8' },
  { id: 'big',     label: '9+' },
];
export const DEFAULT_AGE = 'middle';
export const ageOf = profile => (AGES.some(a => a.id === profile?.age) ? profile.age : DEFAULT_AGE);

export const BATTLE = {
  // Who wins: each side's strength is its total stats plus a bonus per growth stage, times
  // the element bonus if it has the advantage. Win chance = 0.5 + winSlope x (share - 0.5),
  // kept between winMin and winMax, so training helps but the underdog has a real chance.
  stageStrength: 12, winSlope: 1.2, winMin: 0.2, winMax: 0.8,

  // How the battle plays out (the story shown on screen). Each stat gets a total exponential weight of 0.55
  // split across two signature jobs, centred on an even build (1/3 each), so equal point spend stays fair
  // while every attribute visibly plays differently:
  //   Strength: heavy damage (strDmg 0.42) + toughness/guard reducing incoming damage (strDef 0.13)
  //   Speed:    faster turn gauge / double-strikes (spdRate 0.42) + nimble dodges (spdDodge 0.13)
  //   Brains:   frequent "Super!" crits (intCrit 0.45) + sharp precision damage (intDmg 0.10)
  hpBase: 30, hpPerStage: 10,
  dmgBase: 6, dmgPerStage: 0.25,        // damage grows 25% per growth stage
  statPower: 0.55,
  strDmg: 0.42, strDef: 0.13,
  spdRate: 0.42, spdDodge: 0.13,
  intCrit: 0.45, intDmg: 0.10,
  critBase: 0.20, critMin: 0.05, critMax: 0.85, critMult: 2,
  baseDodge: 0.05, dodgeMin: 0.02, dodgeMax: 0.30,
  luckMin: 0.75, luckMax: 1.25,         // hidden luck on every hit
  maxTurns: 80,                         // safety stop
  storyTries: 200,                      // attempts to find a story that matches the chosen winner

  minHealthToBattle: 0.3,               // need 30% health to start a battle
  energyCost: 10, foodCost: 5,
  sleepHealPerSec: 0.1,
  // Wild opponents: their total stats compared with yours, and the rewards.
  // Costing model: a 15–20 min session earns ~45–60 tokens (care ~12, 4 trainings ~12, 4–5 battles ~25–35).
  levels: [
    { id: 'easy',   icon: icon('easy'),   label: 'Easy',   statMult: 0.2,  tokens: 4,  xp: 10, eggChance: 0.025 },
    { id: 'medium', icon: icon('medium'), label: 'Medium', statMult: 0.8,  tokens: 8,  xp: 15, eggChance: 0.04 },
    { id: 'hard',   icon: icon('hard'),   label: 'Hard',   statMult: 1.5,  tokens: 14, xp: 25, eggChance: 0.07 },
  ],
  // The three opponents stay the same until one of them is beaten; then all three change. Or pay to change them.
  rerollPrice: 5,
  loseTokens: 2,
  stepMs: 1100,                         // time per attack in the battle animation (9+ speed)
  // Battle pace by age band: multiplier on battle & timing-bar durations (1 = current speed for 9+,
  // 2 = half that speed for 3–4, evenly spaced in between).
  agePace: {
    toddler: 2,
    little:  1.67,
    middle:  1.33,
    big:     1,
  },
};

export const PATTERNS = ['plain', 'spots', 'stripes'];

export const AVATARS = AVATAR_IDS;

export const FOODS = [
  { id: 'apple', icon: icon('apple'), label: 'Apple', food: 20, fun: 0,  energy: 0 },
  { id: 'fish',  icon: icon('fish'), label: 'Fish',  food: 30, fun: 0,  energy: 5 },
  { id: 'cake',  icon: icon('cake'), label: 'Cake',  food: 10, fun: 15, energy: 0 },
];

// Growth stages: 0 baby, 1 kid, 2 grown-up. A creature grows up when it reaches TRAIN_CAP[stage]
// through training (battles and care give coins, not growth).
export const STAGE_NAMES = ['Baby', 'Kid', 'Adult'];

export const TUNING = {
  // Points lost per minute while awake (meters run 0 to 100).
  foodPerMin: 1 / 6,
  funPerMin: 1 / 8,
  energyPerMin: 1 / 10,
  // While asleep in the game, energy comes back quickly. The bedtime dream gives a 1–3 star sleep rating
  // that speeds up recovery (index 0 = skipped, 1–3 = stars earned).
  sleepEnergyPerSec: 0.5,
  sleepMultipliers: [1, 1.3, 2.2, 3.5],
  // Dreams: tracing a star picture with 8 lines while asleep gives this much energy straight away (more or
  // less for bigger or smaller pictures).
  dreamEnergy: 12,
  // Meters only change while the game is open. A gap longer than this between clock
  // ticks means the game was closed or the iPad was asleep, so that time is skipped.
  maxTickGapSec: 15,
  hatchTaps: 6,
  playCatches: 5,
  ballLifeMs: 2600,
  // Rewards (coins only; growth comes from training up to TRAIN_CAP)
  tokensFeed: 1,
  tokensPlay: 3,
  tokensSleep: 1,
  tickleCooldownMs: 700,
  tokensGrow: 15,                       // the growing-up celebration
};

// ---------- Shop, Set Mastery & Achievements ----------
// Costing model based on ~45–60 coins earned per 15–20 min session (~400–500 per creature raised to Adult):
//   Utility:   reroll foes 5, paint 10, boss reroll 20, stat reset 25
//   Clothes:   everyday 15–25 (~0.5 session), styled 30–45 (~1 session), fancy 50–65 (~1.5 sessions),
//              Set Mastery items 90 (unlocked once all regular shop items in that slot are owned)
//   Backgrounds: 50–110 (1–2.5 sessions), Mastery background 150
//   Achievement items: free, unlocked automatically when their milestone is reached (like the boss crown).

export const SLOTS = [
  { id: 'hat',     icon: icon('hat') },
  { id: 'glasses', icon: icon('glasses') },
  { id: 'neck',    icon: icon('neck') },
];

// `art` picks the drawing in creature.js; `colour` tints it.
// Special flags:
//   bossOnly: true        — earned by beating a boss (only boss champions may wear it)
//   mastery: true         — unlocked to buy only after owning every regular shop item in the same slot
//   achievement: '<id>'   — earned automatically from ACHIEVEMENTS (not bought with coins)
export const CLOTHES = [
  // Hats — regular shop (12)
  { id: 'party-red',    slot: 'hat',     art: 'party',        colour: '#ff6b6b', price: 15 },
  { id: 'party-blue',   slot: 'hat',     art: 'party',        colour: '#54a0ff', price: 15 },
  { id: 'flower',       slot: 'hat',     art: 'flower',       colour: '#ff8fc8', price: 18 },
  { id: 'beanie-teal',  slot: 'hat',     art: 'beanie',       colour: '#38b6a8', price: 22 },
  { id: 'cap-red',      slot: 'hat',     art: 'cap',          colour: '#e84a4a', price: 25 },
  { id: 'cap-green',    slot: 'hat',     art: 'cap',          colour: '#3fae5a', price: 25 },
  { id: 'beret-pink',   slot: 'hat',     art: 'beret',        colour: '#e86ca8', price: 30 },
  { id: 'cowboy',       slot: 'hat',     art: 'cowboy',       colour: '#b8763e', price: 35 },
  { id: 'viking',       slot: 'hat',     art: 'viking',       colour: '#7d8fa6', price: 42 },
  { id: 'dino-hood',    slot: 'hat',     art: 'dino',         colour: '#5cbf4a', price: 45 },
  { id: 'wizard',       slot: 'hat',     art: 'wizard',       colour: '#7a5ad8', price: 50 },
  { id: 'pirate',       slot: 'hat',     art: 'pirate',       colour: '#3b3347', price: 58 },
  // Hats — set mastery & achievements
  { id: 'galaxy-crown', slot: 'hat',     art: 'galaxyCrown',  colour: '#ffd35c', price: 90, mastery: true },
  { id: 'grad-cap',     slot: 'hat',     art: 'gradCap',      colour: '#3b4a7a', price: 0,  achievement: 'smart-pro' },
  { id: 'champ-helm',   slot: 'hat',     art: 'champHelm',    colour: '#f5b82e', price: 0,  achievement: 'battle-hero' },
  { id: 'crown',        slot: 'hat',     art: 'crown',        colour: '#ffc93c', price: 0,  bossOnly: true },

  // Glasses — regular shop (8)
  { id: 'round',        slot: 'glasses', art: 'round',        colour: '#3b2f2a', price: 18 },
  { id: 'heart',        slot: 'glasses', art: 'heart',        colour: '#ff5c8a', price: 25 },
  { id: 'star',         slot: 'glasses', art: 'star',         colour: '#ff5fa8', price: 28 },
  { id: 'cat-eye',      slot: 'glasses', art: 'catEye',       colour: '#2ec4b6', price: 32 },
  { id: 'sunnies',      slot: 'glasses', art: 'sunnies',      colour: '#222222', price: 35 },
  { id: 'goggles',      slot: 'glasses', art: 'goggles',      colour: '#c48a3a', price: 42 },
  { id: 'monocle',      slot: 'glasses', art: 'monocle',      colour: '#f2b82e', price: 48 },
  { id: 'visor',        slot: 'glasses', art: 'visor',        colour: '#42d4ff', price: 55 },
  // Glasses — set mastery & achievements
  { id: 'rainbow-shades', slot: 'glasses', art: 'rainbowShades', colour: '#ffd35c', price: 90, mastery: true },
  { id: 'speed-goggles',  slot: 'glasses', art: 'speedGoggles',  colour: '#3f8fe8', price: 0,  achievement: 'fast-pro' },

  // Neck — regular shop (11)
  { id: 'bowtie-red',   slot: 'neck',    art: 'bowtie',       colour: '#e84a4a', price: 15 },
  { id: 'bowtie-gold',  slot: 'neck',    art: 'bowtie',       colour: '#ffb52e', price: 15 },
  { id: 'bandana',      slot: 'neck',    art: 'bandana',      colour: '#2ec4b6', price: 20 },
  { id: 'scarf-red',    slot: 'neck',    art: 'scarf',        colour: '#e84a4a', price: 24 },
  { id: 'scarf-blue',   slot: 'neck',    art: 'scarf',        colour: '#3d7fe0', price: 24 },
  { id: 'lei',          slot: 'neck',    art: 'lei',          colour: '#ff7eb6', price: 28 },
  { id: 'tie-blue',     slot: 'neck',    art: 'tie',          colour: '#3f7fd8', price: 30 },
  { id: 'bell',         slot: 'neck',    art: 'bell',         colour: '#e84a4a', price: 34 },
  { id: 'necklace',     slot: 'neck',    art: 'necklace',     colour: '#fff4e0', price: 42 },
  { id: 'amulet',       slot: 'neck',    art: 'amulet',       colour: '#9c6bff', price: 48 },
  { id: 'cape-red',     slot: 'neck',    art: 'cape',         colour: '#e84a4a', price: 58 },
  // Neck — set mastery & achievements
  { id: 'royal-cape',   slot: 'neck',    art: 'royalCape',    colour: '#6c3fb5', price: 90, mastery: true },
  { id: 'gold-medal',   slot: 'neck',    art: 'goldMedal',    colour: '#ffc93c', price: 0,  achievement: 'strong-pro' },
];

// Home scene backgrounds. The sky is the `.bg-<id>` class in style.css; `sun` is the sky picture (top right,
// drawn SVG markup); `hills` are two storybook hills [back, front] drawn over the ground (decorHTML in shop.js);
// `clouds` adds two drifting clouds; `rainbow` draws a pastel rainbow arch; `decor` are drawn storybook props
// placed in the scene: `{ prop: '<name>' }`, `{ icon: icon('...') }`, or `{ flower: colour }`. Zero raw emoji.
const SUN = icon('sun');
export const BACKGROUNDS = [
  { id: 'meadow',     price: 0,   sun: SUN, hills: ['#d3ecbd', '#aedb8f'], clouds: true,
    decor: [{ flower: '#ff9ec4', left: 7, bottom: 8, size: 46 }, { flower: '#fff', left: 13, bottom: 4, size: 40 }, { flower: '#b9a3ff', left: 86, bottom: 9, size: 46 }] },
  { id: 'beach',      price: 50,  sun: SUN, hills: ['#5bc4eb', '#f5da93'], clouds: true,
    decor: [{ prop: 'palm', left: 4, bottom: 16, size: 120 }, { prop: 'shell', left: 82, bottom: 7, size: 48 }, { prop: 'starfish', left: 19, bottom: 5, size: 38 }] },
  { id: 'forest',     price: 55,  sun: SUN, hills: ['#9ccf86', '#6fae5a'],
    decor: [{ prop: 'tree', left: 3, bottom: 20, size: 126 }, { prop: 'pine', left: 80, bottom: 22, size: 108 }, { prop: 'mushroom', left: 84, bottom: 5, size: 48 }] },
  { id: 'candy',      price: 65,  sun: propSVG('lollipop'), hills: ['#ffd6e7', '#ffb5d5'], clouds: true,
    decor: [{ prop: 'cupcake', left: 7, bottom: 9, size: 74 }, { prop: 'candy', left: 82, bottom: 11, size: 62 }, { prop: 'doughnut', left: 17, bottom: 23, size: 48 }] },
  { id: 'snow',       price: 75,  sun: SUN, hills: ['#e6f2fc', '#ffffff'], clouds: true,
    decor: [{ prop: 'snowman', left: 5, bottom: 10, size: 96 }, { prop: 'snowPine', left: 81, bottom: 22, size: 98 }] },
  { id: 'bedroom',    price: 80,  sun: propSVG('pictureFrame'),
    decor: [{ prop: 'teddy', left: 6, bottom: 8, size: 74 }, { prop: 'plant', left: 83, bottom: 10, size: 76 }] },
  { id: 'underwater', price: 85,  sun: propSVG('bubbles'), hills: ['#6bb7cf', '#4693b0'],
    decor: [{ prop: 'coral', left: 5, bottom: 9, size: 88 }, { prop: 'tropicalFish', left: 16, bottom: 56, size: 58 }, { prop: 'octopus', left: 81, bottom: 10, size: 82 }] },
  { id: 'space',      price: 100, sun: propSVG('planet'), hills: ['#493b7a', '#6d5fa3'],
    decor: [{ prop: 'rocket', left: 6, bottom: 38, size: 70 }, { prop: 'sparkleStar', left: 14, bottom: 72, size: 36 }, { prop: 'sparkleStar', left: 76, bottom: 58, size: 32 }] },
  { id: 'volcano',    price: 110, sun: propSVG('volcano'), hills: ['#6e4850', '#4a3038'],
    decor: [{ icon: icon('fire'), left: 8, bottom: 13, size: 64 }, { prop: 'boulder', left: 79, bottom: 9, size: 72 }, { prop: 'sparkleStar', left: 26, bottom: 68, size: 32 }] },
  // Set Mastery & Achievement backgrounds
  { id: 'castle',     price: 150, mastery: true, sun: SUN, rainbow: true, hills: ['#e7d6ff', '#c9b3f5'], clouds: true,
    decor: [{ prop: 'castle', left: 4, bottom: 18, size: 116 }, { prop: 'sparkleStar', left: 82, bottom: 62, size: 42 }, { flower: '#ffd35c', left: 84, bottom: 9, size: 46 }] },
  { id: 'arena-gold', price: 0, achievement: 'grow-master', sun: icon('trophy'), hills: ['#ffe79e', '#ffd15c'], clouds: true,
    decor: [{ prop: 'banner', left: 6, bottom: 14, size: 84 }, { prop: 'banner', left: 83, bottom: 14, size: 84 }, { prop: 'sparkleStar', left: 24, bottom: 68, size: 36 }] },
];

// Achievements that award unique gear (shown in the shop with progress until unlocked).
export const ACHIEVEMENTS = [
  { id: 'strong-pro',  reward: 'gold-medal',    icon: icon('strength'), label: '10 Strong trainings', target: 10, count: p => p.progress?.trainStrong || 0 },
  { id: 'fast-pro',    reward: 'speed-goggles', icon: icon('speed'),    label: '10 Fast trainings',   target: 10, count: p => p.progress?.trainFast || 0 },
  { id: 'smart-pro',   reward: 'grad-cap',      icon: icon('brains'),   label: '10 Smart trainings',  target: 10, count: p => p.progress?.trainSmart || 0 },
  { id: 'battle-hero', reward: 'champ-helm',    icon: icon('battle'),   label: 'Win 50 battles',      target: 50, count: p => p.progress?.battlesWon || 0 },
  { id: 'grow-master', reward: 'arena-gold',    icon: icon('star'),     label: 'Raise 3 Adults',      target: 3,  count: p => Math.max(p.progress?.adultsGrown || 0, (p.creatures || []).filter(c => c.stage >= 2).length) },
];

/** Check achievements for `profile`; unlocks any newly earned rewards and returns the unlocked ACHIEVEMENTS. */
export function checkAchievements(profile) {
  if (!profile) return [];
  if (!Array.isArray(profile.owned)) profile.owned = [];
  const unlocked = [];
  for (const a of ACHIEVEMENTS) {
    if (!profile.owned.includes(a.reward) && a.count(profile) >= a.target) {
      profile.owned.push(a.reward);
      unlocked.push(a);
    }
  }
  return unlocked;
}

// Changing colour shade or pattern after hatching.
export const PAINT_PRICE = 10;

// ---------- Boss battles, the collection and the dance party (phase 5) ----------
export const BOSS = {
  minStage: 2,                 // adults only
  total: 135,                  // its stats added up, shared out by its species' strengths
  stage: 2,
  hpMult: 1.6,                 // more health, so boss battles last longer
  winSlope: 3, winMin: 0.03, winMax: 0.85,
  energyCost: 20, foodCost: 10,
  tokens: 30, xp: 40,          // plus an egg, while there are creatures you don't have
  tokensNoEgg: 45,             // once you have all twelve
  loseTokens: 4, loseXp: 8,
  rerollPrice: 20,             // pay to meet a different boss instead
};

// The twelve bosses, one of each species. Each can be beaten once per player; the current one stays until
// it is beaten (or the player pays to meet a different one). `shade` is 0 or 1: the two darkest of its
// element's colours.
export const BOSSES = [
  { id: 'king-ember',   species: 'ember',  name: 'King Ember',    shade: 0, pattern: 'stripes' },
  { id: 'queen-flick',   species: 'flick',   name: 'Queen Flick',   shade: 1, pattern: 'spots' },
  { id: 'giant-gilly',   species: 'gilly',   name: 'Giant Gilly',   shade: 0, pattern: 'spots' },
  { id: 'mega-splosh',   species: 'splosh',  name: 'Mega Splosh',   shade: 1, pattern: 'stripes' },
  { id: 'queen-sprig',   species: 'sprig',   name: 'Queen Sprig',   shade: 0, pattern: 'spots' },
  { id: 'king-thistle',  species: 'thistle', name: 'King Thistle',  shade: 1, pattern: 'stripes' },
  { id: 'mega-buzzle',   species: 'buzzle',  name: 'Mega Buzzle',   shade: 0, pattern: 'stripes' },
  { id: 'giant-nimbo',   species: 'nimbo',   name: 'Giant Nimbo',   shade: 1, pattern: 'spots' },
  { id: 'queen-snowl',   species: 'snowl',   name: 'Queen Snowl',   shade: 0, pattern: 'spots' },
  { id: 'king-flurry',   species: 'flurry',  name: 'King Flurry',   shade: 1, pattern: 'stripes' },
  { id: 'giant-pebbit',  species: 'pebbit',  name: 'Giant Pebbit',  shade: 0, pattern: 'spots' },
  { id: 'mega-digby',    species: 'digby',   name: 'Mega Digby',    shade: 1, pattern: 'stripes' },
];

// Friend battles (two iPads, through the PC): each player brings up to three creatures. They fight one at
// a time; the winner stays in with the health it has left. Nobody gets hurt for real and it costs nothing.
export const VERSUS = {
  teamSize: 3,
  winTokens: 10, loseTokens: 4,
  startDelayMs: 4000,          // both iPads start the battle at the same moment, this long after joining
  pollMs: 1200,
};

// Twelve grown-ups (one of every species) earn the secret egg, which hatches into a disco ball and a
// dance party for every creature. The party can be started again any time from the house.
export const PARTY = {
  hatchTaps: 10, // the party's tempo is the recording's own: PARTY_BPM in sound.js
};
