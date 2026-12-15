// Battle maths. Everything random comes from a seeded generator, so the same
// two creatures and the same seed always give the same battle. That lets two
// iPads show an identical sibling battle later, from one shared seed.
//
// The three stats each do one job:
//   Strength: harder hits.   Speed: more turns.   Brains: more "Super!" hits.
// Elements add a small bonus: an attack on an element it beats does ELEMENT_BONUS damage.

import { BATTLE as B, BOSS, BOSSES, SPECIES, PATTERNS, STAT_IDS, TRAIN_CAP, elementOf, elementBonus, preferenceOf } from './data.js';
import { colourBand } from './creature.js';

/** Small, fast seeded random number generator (mulberry32). Returns 0 <= x < 1. */
export function seededRandom(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function newSeed() {
  return Math.floor(Math.random() * 4294967296);
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function maxHp(cr) {
  return Math.round((B.hpBase + B.hpPerStage * cr.stage) * (cr.hpMult || 1));
}

export const totalStats = cr => STAT_IDS.reduce((sum, id) => sum + (cr.stats[id] || 0), 0);

/** True once a creature has every training point it can ever have (the grown-up cap). */
export const fullyTrained = cr => cr.stage >= TRAIN_CAP.length - 1 && totalStats(cr) >= TRAIN_CAP[TRAIN_CAP.length - 1];

/** A fighter with the stats it fights with: its liked stat counts for more, its disliked one for less. */
function withPreference(cr) {
  const mult = preferenceOf(cr.species);
  const stats = {};
  for (const id of STAT_IDS) stats[id] = (cr.stats[id] || 0) * mult[id];
  return { ...cr, stats };
}

/** The element bonus `a` gets when attacking `b` (1 or ELEMENT_BONUS). */
export const matchup = (a, b) => elementBonus(elementOf(a.species), elementOf(b.species));

function strength(cr, foe) {
  const base = totalStats(cr) + B.stageStrength * cr.stage;
  // A hurt creature fights less well: at half health it has 75% of its strength.
  const health = clamp(cr.hp / maxHp(cr), 0, 1);
  return base * (0.5 + 0.5 * health) * matchup(cr, foe);
}

/**
 * Chance (0 to 1) that `a` beats `b`. Better training helps, but never past winMax.
 * Boss battles pass BOSS as `rule`: a steeper slope, so the stats count for much more.
 */
export function winChance(a, b, rule = B) {
  const sa = strength(a, b);
  const sb = strength(b, a);
  const share = sa / (sa + sb);
  return clamp(0.5 + rule.winSlope * (share - 0.5), rule.winMin, rule.winMax);
}

/**
 * How one fighter attacks the other. Each stat is measured as a share of the average total of both
 * fighters, so a battle lasts about as long at any level. Each stat's boost is e ^ (statPower x share):
 * multiplied together they only depend on the total, so no way of sharing out the points beats another
 * (see BATTLE.statPower). The boosts are centred on an even build, which gets 1x on each.
 */
function attacker(cr, foe, meanTotal, edge = 1) {
  const share = id => (cr.stats[id] || 0) / Math.max(1, meanTotal);
  const foeShare = id => (foe.stats[id] || 0) / Math.max(1, meanTotal);
  const bonus = matchup(cr, foe);
  const str = share('strength'), spd = share('speed'), brn = share('brains');
  const fStr = foeShare('strength'), fSpd = foeShare('speed');
  // Every stat has total exponential weight 0.55 split across two visible jobs, centred on 1/3 each.
  const dmg = B.dmgBase * (1 + B.dmgPerStage * cr.stage)
    * Math.exp(B.strDmg * (str - 1 / 3))
    * Math.exp(B.intDmg * (brn - 1 / 3))
    * Math.exp(-B.strDef * (fStr - 1 / 3))
    * bonus * edge;
  const rate = Math.exp(B.spdRate * (spd - 1 / 3));
  const crit = clamp((1 + B.critBase) * Math.exp(B.intCrit * (brn - 1 / 3)) - 1, B.critMin, B.critMax);
  const hitFactor = (1 - B.baseDodge) * Math.exp(-B.spdDodge * (fSpd - 1 / 3));
  const dodge = clamp(1 - hitFactor, B.dodgeMin, B.dodgeMax);
  return {
    rate, dmg, crit, dodge,
    strong: bonus > 1,
    heavy: str >= 0.45,
    fast: spd >= 0.45,
    smart: brn >= 0.45,
    foeFast: fSpd >= 0.4,
    foeTough: fStr >= 0.45,
  };
}

/**
 * Play out one possible battle from the stats and luck. Returns { winner, events, first }.
 * `edge` multiplies each side's damage ({ a, b }, 1 normally): only used to tell a story for a sure win.
 */
function playOut(a, b, rand, edge = { a: 1, b: 1 }) {
  const meanTotal = (totalStats(a) + totalStats(b)) / 2;
  const A = attacker(a, b, meanTotal, edge.a), Bt = attacker(b, a, meanTotal, edge.b);
  let hpA = a.hp;
  let hpB = b.hp;
  // Turn gauges fill at each fighter's speed; whoever fills theirs first attacks.
  // A faster creature fills up sooner, so it gets more turns (often two in a row).
  let gA = rand() * 0.5, gB = rand() * 0.5;
  let lastBy = null;
  const events = [];
  for (let n = 0; n < B.maxTurns && hpA > 0 && hpB > 0; n++) {
    const tA = (1 - gA) / A.rate, tB = (1 - gB) / Bt.rate;
    const by = tA <= tB ? 'a' : 'b';
    const t = Math.min(tA, tB);
    gA += t * A.rate;
    gB += t * Bt.rate;
    if (by === 'a') gA -= 1; else gB -= 1;
    const att = by === 'a' ? A : Bt;
    const quick = lastBy === by;
    lastBy = by;
    let type = 'hit';
    let dmg = 0;
    if (rand() < att.dodge) {
      type = att.foeFast ? 'dodge' : 'miss';
    } else {
      dmg = att.dmg * (B.luckMin + rand() * (B.luckMax - B.luckMin));
      if (rand() < att.crit) { dmg *= B.critMult; type = 'super'; }
      dmg = Math.max(1, Math.round(dmg));
    }
    if (by === 'a') hpB = Math.max(0, hpB - dmg); else hpA = Math.max(0, hpA - dmg);
    events.push({
      by, type, dmg,
      strong: att.strong && dmg > 0,
      heavy: att.heavy && dmg > 0,
      fast: att.fast,
      smart: att.smart,
      quick,
      guarded: att.foeTough && dmg > 0 && type === 'hit',
      gA: Math.round(clamp(gA, 0, 1) * 100),
      gB: Math.round(clamp(gB, 0, 1) * 100),
      hpA, hpB,
    });
  }
  let winner;
  if (hpA <= 0) winner = 'b';
  else if (hpB <= 0) winner = 'a';
  else winner = hpA / maxHp(a) >= hpB / maxHp(b) ? 'a' : 'b';
  return { winner, events, first: events[0]?.by || 'a' };
}

/**
 * Work out a whole battle in advance.
 * a, b: { species, stats: { strength, speed, brains }, stage, hp }   (hp is current health)
 * First the winner is picked from winChance() with hidden luck, then a battle
 * story is played out that ends that way, so the result feels earned on screen.
 * Same creatures + same seed = same battle, on any device.
 * Each fighter's liked and disliked stats are weighted first (see PREFERENCE in data.js).
 * A rule with winMin 1 is a sure win for `a` (a fully trained creature against a boss).
 * Returns { winner: 'a' | 'b', chance, events: [{ by, type: 'hit' | 'super' | 'miss', dmg, strong, hpA, hpB }], first }
 */
export function simulateBattle(a, b, seed, rule = B) {
  a = withPreference(a);
  b = withPreference(b);
  const rand = seededRandom(seed);
  const chance = winChance(a, b, rule);
  const winner = rand() < chance ? 'a' : 'b';
  for (let i = 0; i < B.storyTries; i++) {
    const story = playOut(a, b, rand);
    if (story.winner === winner) return { ...story, chance };
  }
  // Very lopsided match-ups rarely produce an upset story naturally: tell the
  // story with evened-out stats instead (still believable, and still seeded).
  const even = {};
  for (const k of STAT_IDS) even[k] = Math.round((a.stats[k] + b.stats[k]) / 2);
  let story;
  for (let i = 0; i < 2000; i++) {
    story = playOut({ ...a, stats: even }, { ...b, stats: even }, rand);
    if (story.winner === winner) return { ...story, chance };
  }
  // Still no luck (say, a hurt creature that must win against a tough boss): give the winner a bit more
  // punch each try until the story ends the right way.
  for (let boost = 1.1; ; boost += 0.1) {
    const edge = winner === 'a' ? { a: boost, b: 1 } : { a: 1, b: boost };
    story = playOut({ ...a, stats: even }, { ...b, stats: even }, rand, edge);
    if (story.winner === winner) return { ...story, chance };
  }
}

const WILD_NAMES = ['Wild', 'Sneaky', 'Bouncy', 'Grumpy', 'Speedy', 'Sleepy', 'Mighty', 'Tiny'];

/** Make a wild opponent at the player's growth stage, with total stats scaled by `mult`. */
export function makeWild(cr, mult, rand = Math.random) {
  const speciesIds = Object.keys(SPECIES);
  const species = speciesIds[Math.floor(rand() * speciesIds.length)];
  const total = Math.max(3, Math.round(totalStats(cr) * mult));
  // Start from the species' strengths, then share out the rest randomly.
  const base = SPECIES[species].stats;
  const weights = STAT_IDS.map(id => base[id] + 1);
  const weightSum = weights.reduce((x, y) => x + y, 0);
  const stats = { strength: 1, speed: 1, brains: 1 };
  for (let left = total - 3; left > 0; left--) {
    let r = rand() * weightSum;
    let j = 0;
    while (r >= weights[j]) { r -= weights[j]; j++; }
    stats[STAT_IDS[j]]++;
  }
  // Its looks follow its best stats, as if it had trained them.
  const ranked = [...STAT_IDS].sort((x, y) => stats[y] - stats[x]);
  const path = [ranked[0], stats[ranked[1]] >= stats[ranked[0]] * 0.75 ? ranked[1] : ranked[0]].slice(0, cr.stage);
  const band = colourBand(SPECIES[species].element);
  const wild = {
    name: `${WILD_NAMES[Math.floor(rand() * WILD_NAMES.length)]} ${SPECIES[species].name}`,
    species,
    colour: band[Math.floor(rand() * band.length)],
    pattern: PATTERNS[Math.floor(rand() * PATTERNS.length)],
    stage: cr.stage,
    stats,
    path,
  };
  wild.hp = maxHp(wild);
  return wild;
}

/**
 * The boss for a stored `{ species, colour, pattern, name }` (see newBoss): a grown-up of that species
 * wearing a crown, with BOSS.total stats shared out by its species' strengths, and extra health.
 */
export function makeBoss(spec) {
  const base = SPECIES[spec.species].stats;
  const weights = STAT_IDS.map(id => base[id] + 4);
  const sum = weights.reduce((x, y) => x + y, 0);
  const stats = {};
  STAT_IDS.forEach((id, j) => { stats[id] = Math.round((BOSS.total * weights[j]) / sum); });
  const ranked = [...STAT_IDS].sort((x, y) => stats[y] - stats[x]);
  const boss = {
    name: spec.name, species: spec.species, colour: spec.colour, pattern: spec.pattern,
    stage: BOSS.stage, stats, path: [ranked[0], ranked[0]], hpMult: BOSS.hpMult, boss: true,
    outfit: { hat: 'crown', glasses: null, neck: null },
  };
  boss.hp = maxHp(boss);
  return boss;
}

/** The stored-boss shape `{ id, species, colour, pattern, name }` for one of the twelve BOSSES. */
export function bossSpec(id) {
  const b = BOSSES.find(x => x.id === id) || BOSSES[0];
  return { id: b.id, species: b.species, colour: colourBand(SPECIES[b.species].element)[b.shade], pattern: b.pattern, name: b.name };
}

/**
 * Pick the player's next boss: one of the twelve they haven't beaten yet, other than `not` if there is a
 * choice. Returns its spec, or null once all twelve are beaten.
 */
export function newBoss(profile, not = null, rand = Math.random) {
  const beaten = profile.bossesBeaten || [];
  let left = BOSSES.filter(b => !beaten.includes(b.id));
  if (left.length > 1 && not) left = left.filter(b => b.id !== not);
  if (!left.length) return null;
  return bossSpec(left[Math.floor(rand() * left.length)].id);
}

/**
 * Upgrade older saved bosses to the twelve fixed BOSSES, and keep saved boss display names
 * in sync with `BOSSES` (e.g. if a species display name changes while its internal id stays the same).
 */
export function upgradeBoss(spec) {
  if (!spec) return spec;
  const b = spec.id
    ? BOSSES.find(x => x.id === spec.id)
    : BOSSES.find(x => x.species === spec.species);
  if (!b) return spec.id ? spec : null;
  return spec.id ? { ...spec, name: b.name } : bossSpec(b.id);
}

/** The three wild opponents for a creature, one per level. Kept on the creature until one is beaten. */
export function makeFoes(cr) {
  return { stage: cr.stage, list: B.levels.map(level => makeWild(cr, level.statMult)) };
}

/**
 * A friend battle between two teams of up to three. They fight one pair at a time; the winner stays in with
 * the health it has left, and the next creature of the losing side comes in fresh. Every creature starts at
 * full health. Deterministic: the same teams and seed give the same battle on both iPads.
 * Returns { winner: 'a' | 'b', rounds: [{ a, b, hpA, hpB, result }] } where a and b index the teams and
 * hpA / hpB are the health each starts that round with.
 */
export function simulateTeamBattle(teamA, teamB, seed) {
  const rand = seededRandom(seed);
  const rounds = [];
  let ia = 0, ib = 0;
  let hpA = maxHp(teamA[0]), hpB = maxHp(teamB[0]);
  while (ia < teamA.length && ib < teamB.length && rounds.length < 6) {
    const result = simulateBattle({ ...teamA[ia], hp: hpA }, { ...teamB[ib], hp: hpB }, Math.floor(rand() * 4294967296));
    rounds.push({ a: ia, b: ib, hpA, hpB, result });
    const last = result.events[result.events.length - 1];
    if (result.winner === 'a') {
      hpA = Math.max(1, last ? last.hpA : hpA);
      if (++ib < teamB.length) hpB = maxHp(teamB[ib]);
    } else {
      hpB = Math.max(1, last ? last.hpB : hpB);
      if (++ia < teamA.length) hpA = maxHp(teamA[ia]);
    }
  }
  return { winner: ia < teamA.length ? 'a' : 'b', rounds };
}

/** The same battle seen from the other side: 'a' and 'b' swapped. */
export function swapSides(result) {
  const flip = w => (w === 'a' ? 'b' : 'a');
  return {
    ...result,
    winner: flip(result.winner),
    first: flip(result.first),
    events: result.events.map(e => ({ ...e, by: flip(e.by), hpA: e.hpB, hpB: e.hpA })),
  };
}
