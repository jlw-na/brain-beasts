// Battle backdrops, drawn in the storybook style (plum ink outlines, flat two-tone colour).
//
// Everyday battles pick one of three arenas at random; boss battles always use the moonlit castle.
// Each arena is one still SVG that fills the battle (sliced to fit, so the middle always shows, with the
// horizon a little above half way where the old flat backdrop had it), plus a few light moving extras
// drawn as their own small layers: drifting clouds, falling leaves or snow, flickering torches. The moving
// parts only ever move with transforms, so the big picture behind them is painted once and never again
// (the old iPad's A9 can't afford to repaint a full-screen picture every frame).

import { INK } from './icons.js';

export const ARENAS = ['field', 'autumn', 'snow'];
export const BOSS_ARENA = 'castle';

/** A random everyday arena. */
export const pickArena = () => ARENAS[Math.floor(Math.random() * ARENAS.length)];

const W = 1600, H = 1000, HORIZON = 560;
const S = `stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"`;
const S2 = `stroke="${INK}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"`;

/** The same "random" scatter every time, so an arena always looks the same. */
function seeded(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}
const f = n => n.toFixed(0);

/** Point on a quadratic curve, for bunting along a sagging string. */
const quad = (p0, p1, p2, t) => (1 - t) * (1 - t) * p0 + 2 * (1 - t) * t * p1 + t * t * p2;

function sky(id, top, bottom) {
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs>
    <rect width="${W}" height="${HORIZON + 20}" fill="url(#${id})"/>`;
}

// ---------------------------------------------------------------- Sunny tournament field
function field() {
  const rnd = seeded(7);
  // Bunting: two sagging strings of little flags across the sky.
  const flagCols = ['#ff6b6b', '#ffd04d', '#5ec2ff', '#7ad66b', '#ff9ec4', '#b59cff'];
  const bunting = (y0, sag, n, offset) => {
    let out = `<path d="M-20 ${y0}Q800 ${y0 + sag * 2} 1620 ${y0}" fill="none" stroke="${INK}" stroke-width="4"/>`;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const x = quad(-20, 800, 1620, t), y = quad(y0, y0 + sag * 2, y0, t);
      const c = flagCols[(i + offset) % flagCols.length];
      out += `<path d="M${f(x - 26)} ${f(y)}L${f(x + 26)} ${f(y)}L${f(x)} ${f(y + 58)}z" fill="${c}" ${S2}/>`;
    }
    return out;
  };
  // Wooden fence along the far edge of the field.
  let fence = `<path d="M0 ${HORIZON - 40}H${W}M0 ${HORIZON - 12}H${W}" stroke="${INK}" stroke-width="16"/>
    <path d="M0 ${HORIZON - 40}H${W}M0 ${HORIZON - 12}H${W}" stroke="#e0a868" stroke-width="9"/>`;
  for (let x = 20; x < W; x += 92) fence += `<rect x="${x}" y="${HORIZON - 64}" width="20" height="72" rx="5" fill="#c98a4b" ${S2}/>`;
  // Grass tufts.
  let tufts = '';
  for (let i = 0; i < 26; i++) {
    const x = rnd() * W, y = HORIZON + 30 + rnd() * 400;
    if (Math.abs(x - 800) < 620 && y > 690 && y < 950) continue; // keep them off the sand ring
    tufts += `<path d="M${f(x - 14)} ${f(y)}l6-20 6 14 6-22 6 18 4-10" fill="none" stroke="#5aa845" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  const pennant = (x, c) => `<rect x="${x - 6}" y="250" width="12" height="${HORIZON - 230}" rx="5" fill="#fffdf8" ${S2}/>
    <path d="M${x + 6} 256l96 30-96 30z" fill="${c}" ${S2}/><circle cx="${x}" cy="246" r="12" fill="#ffd04d" ${S2}/>`;
  const bale = x => `<rect x="${x}" y="${HORIZON + 30}" width="150" height="96" rx="20" fill="#f5cf62" ${S}/>
    <path d="M${x + 12} ${HORIZON + 62}h126M${x + 12} ${HORIZON + 94}h126" stroke="#d6a53a" stroke-width="5" stroke-linecap="round"/>
    <path d="M${x + 44} ${HORIZON + 30}v96M${x + 106} ${HORIZON + 30}v96" stroke="#c9873d" stroke-width="7"/>`;
  return `${sky('sky-field', '#8fd3ff', '#e4f5ff')}
    <circle cx="300" cy="190" r="70" fill="#ffe066" ${S}/>
    <circle cx="300" cy="190" r="98" fill="#fff3a8" opacity="0.35"/>
    <path d="M-20 ${HORIZON - 30}C200 360 420 380 640 ${HORIZON - 40}S1100 330 1300 420 1560 380 1640 ${HORIZON - 40}V${HORIZON}H-20z" fill="#b9e4a0" ${S}/>
    <path d="M-20 ${HORIZON - 10}C260 430 520 440 760 ${HORIZON - 20}S1260 430 1640 ${HORIZON - 20}V${HORIZON}H-20z" fill="#9fd884" ${S}/>
    ${bunting(60, 70, 15, 0)}
    ${pennant(110, '#ff6b6b')}${pennant(1480, '#5ec2ff')}
    ${fence}
    <rect y="${HORIZON - 4}" width="${W}" height="${H - HORIZON + 4}" fill="#8fd06a"/>
    <path d="M0 ${HORIZON - 4}H${W}" stroke="${INK}" stroke-width="5"/>
    <path d="M0 ${HORIZON + 60}C400 ${HORIZON + 40} 1200 ${HORIZON + 80} ${W} ${HORIZON + 50}V${H}H0z" fill="#7fc45d" opacity="0.5"/>
    <ellipse cx="800" cy="840" rx="700" ry="150" fill="#f3d995" ${S}/>
    <ellipse cx="800" cy="852" rx="600" ry="112" fill="#fbe7b3"/>
    <ellipse cx="800" cy="840" rx="700" ry="150" fill="none" stroke="#fffaf0" stroke-width="6" stroke-dasharray="26 30" opacity="0.8"/>
    ${bale(40)}${bale(1410)}
    ${tufts}`;
}

// ---------------------------------------------------------------- Autumn woods
function autumn() {
  const rnd = seeded(23);
  const leafCols = ['#f2994a', '#e9643c', '#ffc94d', '#d9773a'];
  // Two rows of round-topped trees: a faint far row, a bold near row.
  let far = '', near = '';
  for (let x = -40; x < W + 80; x += 120) {
    const h = 120 + rnd() * 70;
    far += `<circle cx="${f(x)}" cy="${f(HORIZON - h)}" r="${f(70 + rnd() * 20)}" fill="${['#f7c48a', '#f3ad7c', '#f8d690'][Math.floor(rnd() * 3)]}"/>`;
  }
  const tree = (x, y, r, c) => `<path d="M${x - 14} ${HORIZON + 6}V${y}h28v${HORIZON + 6 - y}z" fill="#9c623e" ${S}/>
    <circle cx="${x}" cy="${y - r * 0.55}" r="${r}" fill="${c}" ${S}/>
    <circle cx="${x - r * 0.55}" cy="${y - r * 0.1}" r="${r * 0.7}" fill="${c}" ${S}/>
    <circle cx="${x + r * 0.55}" cy="${y - r * 0.1}" r="${r * 0.7}" fill="${c}" ${S}/>
    <circle cx="${x}" cy="${y - r * 0.2}" r="${r * 0.8}" fill="${c}"/>
    <path d="M${x - r * 0.5} ${y - r * 0.9}q${r * 0.3} -${r * 0.35} ${r * 0.7} -${r * 0.25}" stroke="#fff" stroke-width="6" fill="none" opacity="0.5" stroke-linecap="round"/>`;
  [[90, 390, 110, '#e9643c'], [330, 430, 80, '#ffc94d'], [610, 450, 64, '#f2994a'], [1000, 440, 70, '#e9643c'],
    [1260, 420, 86, '#f2994a'], [1500, 380, 112, '#ffc94d']].forEach(([x, y, r, c]) => { near += tree(x, y, r, c); });
  // Fallen leaves on the path.
  let leaves = '';
  for (let i = 0; i < 46; i++) {
    const x = rnd() * W, y = HORIZON + 40 + rnd() * 420, a = rnd() * 180;
    leaves += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="16" ry="8" fill="${leafCols[i % 4]}" stroke="${INK}" stroke-width="2.5" transform="rotate(${f(a)} ${f(x)} ${f(y)})"/>`;
  }
  const mushroom = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">
    <path d="M-14 0v-34h28V0z" fill="#fff3df" ${S2}/>
    <path d="M-44 -30c0-34 88-34 88 0z" fill="#ff5a5a" ${S2}/>
    <circle cx="-18" cy="-44" r="7" fill="#fff"/><circle cx="12" cy="-50" r="6" fill="#fff"/><circle cx="26" cy="-36" r="5" fill="#fff"/></g>`;
  return `${sky('sky-autumn', '#ffc98f', '#fff0d2')}
    <circle cx="420" cy="150" r="64" fill="#fff1b8" opacity="0.8"/>
    <g opacity="0.75">${far}</g>
    <rect y="${HORIZON - 70}" width="${W}" height="80" fill="#f7c48a" opacity="0.6"/>
    ${near}
    <rect y="${HORIZON}" width="${W}" height="${H - HORIZON}" fill="#e2b56a"/>
    <path d="M0 ${HORIZON}H${W}" stroke="${INK}" stroke-width="5"/>
    <path d="M300 ${H}C500 820 520 700 700 ${HORIZON}h200C1080 700 1100 820 1300 ${H}z" fill="#efcc8a"/>
    <path d="M0 ${HORIZON + 40}C300 ${HORIZON + 20} 600 ${HORIZON + 60} 800 ${HORIZON + 40}S1300 ${HORIZON + 20} ${W} ${HORIZON + 50}" fill="none" stroke="#c99a4e" stroke-width="5" opacity="0.6"/>
    ${leaves}
    <path d="M1180 ${HORIZON + 150}h230a30 30 0 0 1 0 60h-230a30 30 0 0 1 0-60z" fill="#a86d43" ${S}/>
    <ellipse cx="1180" cy="${HORIZON + 180}" rx="22" ry="30" fill="#e8b07a" ${S2}/><ellipse cx="1180" cy="${HORIZON + 180}" rx="10" ry="14" fill="none" stroke="#a86d43" stroke-width="4"/>
    ${mushroom(150, HORIZON + 140, 1.2)}${mushroom(230, HORIZON + 170, 0.8)}${mushroom(1470, HORIZON + 330, 1)}`;
}

// ---------------------------------------------------------------- Snowy peaks
function snow() {
  const rnd = seeded(41);
  const peak = (x, top, w, c, cap) => `<path d="M${x - w} ${HORIZON + 10}L${x} ${top}L${x + w} ${HORIZON + 10}z" fill="${c}" ${S}/>
    <path d="M${x - w * 0.34} ${top + (HORIZON - top) * 0.34}L${x} ${top}L${x + w * 0.34} ${top + (HORIZON - top) * 0.34}l-${w * 0.12} 26-${w * 0.12}-30-${w * 0.1} 30z" fill="${cap}" ${S2}/>`;
  const pine = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">
    <rect x="-9" y="-10" width="18" height="30" fill="#8a5a3c" ${S2}/>
    <path d="M-60 -6L0 -78 60 -6z" fill="#3f8f6c" ${S2}/><path d="M-48 -56L0 -122 48 -56z" fill="#4fa57d" ${S2}/>
    <path d="M-34 -100L0 -150 34 -100z" fill="#5dba8c" ${S2}/>
    <path d="M-40 -60q20-10 40 0 20-10 36-2l-8-10H-30z" fill="#fff"/><path d="M-26 -104q14-8 26 0 14-8 22 0l-10-12H-16z" fill="#fff"/></g>`;
  let pines = '';
  [[120, HORIZON + 20, 1.3], [270, HORIZON + 10, 0.9], [1330, HORIZON + 14, 1], [1490, HORIZON + 24, 1.35], [560, HORIZON + 4, 0.6], [1070, HORIZON + 2, 0.55]]
    .forEach(([x, y, s]) => { pines += pine(x, y, s); });
  let drifts = '';
  for (let i = 0; i < 14; i++) {
    const x = rnd() * W, y = HORIZON + 60 + rnd() * 380;
    if (Math.abs(x - 800) < 560 && y > 700) continue;
    drifts += `<path d="M${f(x - 50)} ${f(y)}q50-34 100 0z" fill="#dfeaf8"/>`;
  }
  const snowman = (x, y) => `<g transform="translate(${x} ${y})">
    <circle cx="0" cy="0" r="58" fill="#fff" ${S}/><circle cx="0" cy="-86" r="42" fill="#fff" ${S}/>
    <circle cx="-14" cy="-94" r="6" fill="${INK}"/><circle cx="14" cy="-94" r="6" fill="${INK}"/>
    <path d="M0 -84l34 8-34 6z" fill="#ff8f3c" ${S2}/>
    <path d="M-42 -56q42 22 84 0l4 18q-46 24-92 0z" fill="#ff5a5a" ${S2}/>
    <rect x="-34" y="-148" width="68" height="18" rx="6" fill="${INK}"/><rect x="-24" y="-188" width="48" height="44" rx="6" fill="${INK}"/></g>`;
  return `${sky('sky-snow', '#a9d8ff', '#eef8ff')}
    ${peak(260, 190, 380, '#b9c9e8', '#fff')}${peak(1380, 160, 420, '#b9c9e8', '#fff')}
    ${peak(800, 120, 460, '#9fb4dc', '#fff')}${peak(560, 300, 300, '#c7d5ef', '#fff')}${peak(1080, 280, 320, '#c7d5ef', '#fff')}
    ${pines}
    <rect y="${HORIZON}" width="${W}" height="${H - HORIZON}" fill="#f7fbff"/>
    <path d="M0 ${HORIZON}H${W}" stroke="${INK}" stroke-width="5"/>
    ${drifts}
    <ellipse cx="800" cy="845" rx="660" ry="140" fill="#c4e8f8" ${S}/>
    <ellipse cx="800" cy="852" rx="560" ry="104" fill="#d7f1fb"/>
    <path d="M420 800l120-40M1000 900l150-46M640 920l90-28" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity="0.9"/>
    ${snowman(1460, HORIZON + 210)}`;
}

// ---------------------------------------------------------------- Boss: the moonlit castle
function castle() {
  const rnd = seeded(5);
  let stars = '';
  for (let i = 0; i < 60; i++) {
    const x = rnd() * W, y = rnd() * (HORIZON - 200), r = 2 + rnd() * 3.5;
    stars += `<circle cx="${f(x)}" cy="${f(y)}" r="${r.toFixed(1)}" fill="#fff6c8" opacity="${(0.5 + rnd() * 0.5).toFixed(2)}"/>`;
  }
  const tower = (x, w, top, roof) => `<rect x="${x - w / 2}" y="${top}" width="${w}" height="${HORIZON - top}" fill="#3d2c63" ${S}/>
    <path d="M${x - w / 2 - 14} ${top + 2}L${x} ${top - roof}L${x + w / 2 + 14} ${top + 2}z" fill="#6a46a8" ${S}/>
    <path d="M${x} ${top - roof}v-50" stroke="${INK}" stroke-width="5"/><path d="M${x + 2} ${top - roof - 50}l56 16-56 16z" fill="#ffd04d" ${S2}/>
    <rect x="${x - 14}" y="${top + 50}" width="28" height="44" rx="14" fill="#ffd66b" ${S2}/>`;
  let wallTop = '';
  for (let x = 470; x < 1130; x += 60) wallTop += `<rect x="${x}" y="318" width="34" height="34" fill="#3d2c63" ${S2}/>`;
  // Stone floor tiles in perspective, meeting at a point behind the castle gate.
  let tiles = '';
  for (let k = -9; k <= 9; k++) tiles += `<path d="M800 ${HORIZON}L${f(800 + k * 260)} ${H}" stroke="#2e2248" stroke-width="4"/>`;
  [600, 660, 740, 840, 960].forEach(y => { tiles += `<path d="M0 ${y}H${W}" stroke="#2e2248" stroke-width="4"/>`; });
  return `${sky('sky-castle', '#170f35', '#4a2f7a')}
    ${stars}
    <circle cx="250" cy="170" r="120" fill="#fff6c8" opacity="0.14"/>
    <circle cx="250" cy="170" r="84" fill="#fff2b3" ${S}/>
    <circle cx="220" cy="150" r="16" fill="#ebd278" opacity="0.6"/><circle cx="276" cy="198" r="11" fill="#ebd278" opacity="0.6"/>
    <path d="M-20 ${HORIZON}C200 420 400 460 600 440S1000 400 1200 450 1500 420 1640 460V${HORIZON}z" fill="#2c1f4d"/>
    <rect x="470" y="350" width="660" height="${HORIZON - 350}" fill="#33255a" ${S}/>
    ${wallTop}
    ${tower(470, 130, 230, 120)}${tower(1130, 130, 230, 120)}${tower(800, 170, 150, 150)}
    <path d="M730 ${HORIZON}v-90a70 70 0 0 1 140 0v90z" fill="#1d1436" ${S}/>
    <path d="M760 ${HORIZON}v-80M800 ${HORIZON}v-96M840 ${HORIZON}v-80" stroke="#6a5a8c" stroke-width="6"/>
    <rect x="560" y="380" width="60" height="120" fill="#c0392b" ${S2}/><path d="M560 500l30-24 30 24" fill="#33255a" ${S2}/>
    <rect x="980" y="380" width="60" height="120" fill="#c0392b" ${S2}/><path d="M980 500l30-24 30 24" fill="#33255a" ${S2}/>
    <path d="M574 410l16-12 16 12-6 22h-20z" fill="#ffd04d" ${S2}/><path d="M994 410l16-12 16 12-6 22h-20z" fill="#ffd04d" ${S2}/>
    <rect y="${HORIZON}" width="${W}" height="${H - HORIZON}" fill="#4b3b6e"/>
    ${tiles}
    <path d="M0 ${HORIZON}H${W}" stroke="${INK}" stroke-width="5"/>
    <ellipse cx="800" cy="845" rx="640" ry="128" fill="#ffd25a" opacity="0.12"/>
    <ellipse cx="800" cy="845" rx="640" ry="128" fill="none" stroke="#ffd25a" stroke-width="7" opacity="0.7"/>
    <ellipse cx="800" cy="845" rx="560" ry="100" fill="none" stroke="#ffd25a" stroke-width="4" stroke-dasharray="18 22" opacity="0.6"/>`;
}

const DRAW = { field, autumn, snow, castle };
const cache = {};

// Falling things, drawn as one 400px tile that a layer slides down by exactly one tile, so it loops seamlessly.
function fallTile(kind) {
  const rnd = seeded(kind === 'snow' ? 3 : 11);
  let body = '';
  for (let i = 0; i < (kind === 'snow' ? 9 : 4); i++) {
    const x = 20 + rnd() * 360, y = 20 + rnd() * 360;
    body += kind === 'snow'
      ? `<circle cx="${f(x)}" cy="${f(y)}" r="${(4 + rnd() * 5).toFixed(1)}" fill="#fff" stroke="#9fb4dc" stroke-width="1.5"/>`
      : `<ellipse cx="${f(x)}" cy="${f(y)}" rx="13" ry="7" fill="${['#f2994a', '#e9643c', '#ffc94d', '#d9773a'][i]}" stroke="${INK}" stroke-width="2" transform="rotate(${f(rnd() * 180)} ${f(x)} ${f(y)})"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">${body}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const cloud = (cls, top, width) => `<div class="arena-cloud ${cls}" style="top:${top}%;width:${width}px">
  <svg viewBox="0 0 220 100" aria-hidden="true"><path d="M40 86a30 30 0 0 1 4-58 40 40 0 0 1 74-12 32 32 0 0 1 56 20 26 26 0 0 1 6 50z" fill="#fff" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/></svg></div>`;

const torch = side => `<div class="arena-torch ${side}"><svg viewBox="0 0 60 200" aria-hidden="true">
  <rect x="22" y="70" width="16" height="130" rx="6" fill="#7a5236" stroke="${INK}" stroke-width="4"/>
  <path d="M10 62h40l-6 18H16z" fill="#a7b4cc" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/></svg>
  <div class="arena-flame"><svg viewBox="0 0 60 80" aria-hidden="true">
    <path d="M30 76c-16 0-24-11-22-24 2-12 12-17 12-34 9 6 12 14 11 22 4-4 6-9 5-16 11 9 18 19 18 30 0 13-9 22-24 22z" fill="#ff8a33" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M30 72c-8 0-12-6-11-12 1-6 6-9 7-16 6 5 7 9 6 13 3-2 4-4 4-7 5 5 7 9 7 13 0 6-5 9-13 9z" fill="#ffe066"/></svg></div></div>`;

/** The backdrop markup for an arena: the still picture and its moving extras. */
export function arenaHTML(id) {
  if (!DRAW[id]) id = ARENAS[0];
  if (!cache[id]) {
    cache[id] = `<svg class="arena-pic" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${DRAW[id]()}</svg>`;
  }
  let extras = '';
  if (id === 'field') extras = cloud('c1', 9, 200) + cloud('c2', 22, 140);
  else if (id === 'autumn' || id === 'snow') extras = `<div class="arena-fall ${id}" style="background-image:${fallTile(id)}"></div>`;
  else if (id === 'castle') extras = torch('left') + torch('right');
  return `<div class="arena-bg arena-${id}">${cache[id]}${extras}</div>`;
}
