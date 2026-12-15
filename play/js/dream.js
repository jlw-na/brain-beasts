// Dreams: when you put a creature to sleep, play one calm bedtime game picked at random (stars or sheep,
// never more than three of the same in a row across sleeps):
//   Stars: join the stars to draw a picture before the moon timer runs out.
//   Sheep: counting sheep. Lead a sleepy sheep along a winding path to the fence before the moon timer runs out.
// How well you do earns a 1–3 star sleep rating that speeds up energy recovery while the creature sleeps, then
// prompts the player to visit the house and look after another creature.

import { sfx } from './sound.js';
import { icon, starRow } from './icons.js';

// Pictures to draw, as star positions in a 100 x 100 box, in the order to join them.
// A picture is closed (the last star joins back to the first) unless it says `open`. A star can be visited
// twice (the umbrella goes back to the middle of its canopy).
const PICTURES = [
  { icon: '⭐', pts: [[50, 8], [76, 90], [8, 38], [92, 38], [24, 90]] },
  { icon: '💎', pts: [[50, 8], [88, 40], [50, 92], [12, 40]] },
  { icon: '🏠', pts: [[20, 90], [20, 45], [50, 12], [80, 45], [80, 90]] },
  { icon: '❤️', pts: [[50, 30], [66, 12], [86, 16], [92, 36], [50, 90], [8, 36], [14, 16], [34, 12]] },
  { icon: '⛵', pts: [[50, 8], [80, 60], [94, 60], [78, 88], [22, 88], [6, 60], [50, 60]] },
  { icon: '🚀', pts: [[50, 6], [66, 30], [66, 70], [80, 92], [20, 92], [34, 70], [34, 30]] },
  { icon: '🐟', pts: [[92, 50], [70, 24], [40, 26], [20, 46], [6, 26], [6, 74], [20, 54], [40, 74], [70, 76]] },
  { icon: '🌙', pts: [[62, 6], [36, 14], [20, 34], [18, 60], [32, 82], [60, 94], [46, 74], [40, 50], [46, 26]] },
  { icon: '👑', pts: [[10, 86], [10, 30], [30, 56], [50, 14], [70, 56], [90, 30], [90, 86], [50, 86]] },
  { icon: '⚡', pts: [[62, 4], [24, 54], [46, 54], [34, 96], [78, 40], [56, 40], [72, 4]] },
  { icon: '🐱', pts: [[18, 8], [38, 30], [62, 30], [82, 8], [88, 50], [74, 80], [50, 92], [26, 80], [12, 50]] },
  { icon: '🌼', pts: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(k => {
    const a = -Math.PI / 2 + (k * Math.PI) / 6, r = k % 2 ? 22 : 45;
    return [Math.round(50 + r * Math.cos(a)), Math.round(50 + r * Math.sin(a))];
  }) },
  { icon: '☂️', open: true, pts: [[30, 84], [40, 94], [50, 84], [50, 46], [29, 40], [8, 46], [20, 26], [50, 10], [80, 26], [92, 46], [71, 40], [50, 46]] },
  { icon: '🌲', pts: [[50, 4], [72, 30], [60, 30], [80, 56], [66, 56], [92, 82], [58, 82], [58, 96], [42, 96], [42, 82], [8, 82], [34, 56], [20, 56], [40, 30], [28, 30]] },
  { icon: '🦋', pts: [[50, 30], [70, 8], [92, 18], [86, 46], [60, 52], [84, 66], [78, 90], [56, 80], [50, 62], [44, 80], [22, 90], [16, 66], [40, 52], [14, 46], [8, 18], [30, 8]] },
  { icon: '🐌', open: true, pts: [[6, 88], [94, 88], [88, 76], [72, 76], [72, 44], [56, 22], [32, 26], [22, 48], [32, 68], [52, 66], [56, 48], [44, 42]] },
];
const DECOYS = 5; // faint stars around a picture that aren't part of it

const HIT_PX = 44; // how close a finger has to come to a star, in screen pixels

// The drawing box for each game, [width, height], with a margin of 6 all round. Stars fit a square; the sheep's
// long path needs the whole width of the sky (a square would make the path too thin for a finger).
const BOX = { stars: [100, 100], sheep: [240, 100] };
const MARGIN = 6;

// Counting sheep, in its wide box.
const SHEEP = {
  road: 18,          // width of the path
  slackPx: 14,       // a finger this far outside the path (screen pixels) still counts as on it, for wobbly fingers
  unitsPerSec: 17,   // time to lead the sheep along the path: its length over this (about 30 s for two rows)
  hurry: 6,          // the timer turns pink for the last few seconds
  energyPerPath: 24, // energy for leading the sheep the whole way along a path, given bit by bit (more on longer ones)
  pathLength: 520,   // the length that energyPerPath is for
  fenceEnergy: 4,    // and a little more when it hops the fence
};

// Shortest distance from point q to the line from a to b.
function segDist(q, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy);
}

// The shapes a sheep's path can take, as points in its 240 x 100 box for a smooth curve to pass through. Each
// ends near the right edge, where the fence goes, and keeps its lanes far enough apart that the road
// (18 wide) never touches itself except where a loop crosses over.
const wob = n => (Math.random() * 2 - 1) * n;
const ROADS = {
  // Across the sky to the left, round the bend and back to the right.
  twoRows: () => [0, 1].flatMap(r => {
    const xs = Array.from({ length: 9 }, (_, k) => 10 + 27.5 * k);
    return (r ? xs : xs.reverse()).map(x => [x, 22 + r * 56 + wob(8)]);
  }),
  // Back and forth three times, from the top left.
  threeRows: () => [0, 1, 2].flatMap(r => {
    const xs = Array.from({ length: 7 }, (_, k) => 14 + 36 * k);
    return (r % 2 ? xs.reverse() : xs).map(x => [x, 14 + r * 36 + wob(3)]);
  }),
  // Big rolling waves from left to right.
  waves: () => {
    const lift = 32 + wob(4), n = 10 + 2 * Math.floor(Math.random() * 2);
    return Array.from({ length: n + 1 }, (_, k) => [10 + (220 * k) / n, 50 + [0, -1, 0, 1][k % 4] * lift + wob(3)]);
  },
  // Up and down the hills: down, round the bottom, up, round the top, five times across.
  hills: () => {
    const out = [];
    for (let c = 0; c < 5; c++) {
      const x = 22 + 46 * c + wob(4);
      const ys = [14, 50, 86];
      (c % 2 ? ys.reverse() : ys).forEach(y => out.push([x + wob(3), y]));
    }
    out[out.length - 1] = [out[out.length - 1][0], 80];
    out.push([230, 88]);
    return out;
  },
  // Along a wavy line with two loop-the-loops.
  loops: () => {
    // Round the circle from the bottom: up the right side, over the top and down the left, then on.
    const b = 86, R = 28;
    const loop = cx => [[cx - 30, b], ...[60, 0, -60, -120, 180, 120].map(a => [cx + R * Math.cos(a * Math.PI / 180), b - R + R * Math.sin(a * Math.PI / 180)]), [cx + 30, b]];
    return [[10, b - 6 + wob(4)], ...loop(68 + wob(4)), [120, b - 10 + wob(4)], ...loop(172 + wob(4)), [230, b - 4]];
  },
};

/**
 * A drawn sheep facing right, about 25 units long, with its feet at 0, 0: a fluffy cloud of wool on four
 * dark legs, a dark face with floppy ears, a woolly fringe and a big eye.
 */
const INK = '#3b2d47';
const WOOL = [[-6.5, -8.6, 3], [-3.4, -10.6, 3.1], [0.2, -11.2, 3.1], [3.6, -10.2, 2.8], [-8.4, -6, 2.4],
  [-6.2, -4.4, 2.6], [-2.4, -3.8, 2.8], [1.6, -3.9, 2.8], [4.6, -5.6, 2.5], [-1.4, -7.2, 4.6], [-10.2, -8.4, 1.5]];
const woolCircles = extra => WOOL.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + extra}"/>`).join('');
const SHEEP_SVG = `
<g transform="scale(1.3)">
  <g class="sheep-legs" stroke-linecap="round" stroke-width="1.7">
    <line x1="-5.2" y1="-5" x2="-5.6" y2="-0.2" stroke="#5c4b6b"/><line x1="2.6" y1="-5" x2="2.9" y2="-0.2" stroke="#5c4b6b"/>
    <line x1="-3" y1="-5" x2="-3.4" y2="0" stroke="${INK}"/><line x1="4.8" y1="-5" x2="5.2" y2="0" stroke="${INK}"/>
  </g>
  <g transform="translate(0 -2)">
  <g fill="${INK}">${woolCircles(0.9)}</g>
  <g fill="#fdfbff">${woolCircles(0)}</g>
  <ellipse cx="8.2" cy="-8.2" rx="2.8" ry="3.5" fill="${INK}" transform="rotate(-18 8.2 -8.2)"/>
  <ellipse cx="5.9" cy="-9.2" rx="1.9" ry="0.85" fill="${INK}" transform="rotate(30 5.9 -9.2)"/>
  <ellipse cx="5.9" cy="-9.2" rx="1.2" ry="0.4" fill="#f2a0b6" transform="rotate(30 5.9 -9.2)"/>
  <g fill="#fdfbff" stroke="${INK}" stroke-width="0.6">
    <circle cx="6.6" cy="-11.4" r="1.3"/><circle cx="8.2" cy="-12.2" r="1.4"/><circle cx="9.6" cy="-11.2" r="1.1"/>
  </g>
  <circle cx="8.9" cy="-9" r="1.05" fill="#fff"/><circle cx="9.2" cy="-8.9" r="0.55" fill="${INK}"/>
  <circle cx="9.35" cy="-9.15" r="0.2" fill="#fff"/>
  <ellipse cx="9.4" cy="-6.6" rx="0.9" ry="0.5" fill="#f2a0b6" opacity="0.8"/>
  <path d="M8.5 -5.6q0.5 0.4 1 0" stroke="#9c8aab" stroke-width="0.4" fill="none" stroke-linecap="round"/>
  </g></g>`;

// Remember the last few dream games across sleeps so the same one doesn't come up more than three times running.
let lastMode = '';
let modeStreak = 0;
let lastStarIcon = '';
let lastRoadShape = '';

/**
 * Open a single bedtime dream over the scene.
 * ui: {
 *   scene,
 *   hasOtherCreatures: boolean,
 *   multipliers: [1, 1.3, 2.2, 3.5],
 *   onRated(rating: 0 | 1 | 2 | 3),
 *   onSwitchHouse(),
 *   onDone(),
 * }
 * Returns a function that closes the dream completely (on waking or leaving the screen).
 */
export function openDream(ui) {
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };

  const layer = document.createElement('div');
  layer.className = 'dream-layer';
  layer.innerHTML = `
    <div class="dream-sky">
      <svg class="dream-svg" xmlns="http://www.w3.org/2000/svg"></svg>
      <div class="dream-reveal"></div>
      <div class="sheep-timer"><span class="sheep-timer-icon">${icon('moon')}</span><div class="sheep-timer-bar"><div class="sheep-timer-fill"></div></div></div>
    </div>
    <button class="icon-btn close-btn dream-close" aria-label="Skip dream">✖</button>`;
  ui.scene.appendChild(layer);
  const svg = layer.querySelector('.dream-svg');
  const reveal = layer.querySelector('.dream-reveal');
  const timerFill = layer.querySelector('.sheep-timer-fill');

  let mode = Math.random() < 0.5 ? 'stars' : 'sheep';
  if (mode === lastMode && modeStreak >= 3) mode = mode === 'stars' ? 'sheep' : 'stars';
  modeStreak = mode === lastMode ? modeStreak + 1 : 1;
  lastMode = mode;

  let tracing = false;   // finger is down
  let clock = null;      // timer for the end of time, once the player starts
  let deadline = 0;      // timestamp when the timer runs out
  let totalSecs = 0;
  let finished = false;  // true once this single bedtime dream has ended

  function stopClock() {
    if (clock) { clearTimeout(clock); timers.delete(clock); clock = null; }
    timerFill.style.transform = getComputedStyle(timerFill).transform;
    timerFill.style.transition = 'none';
  }

  function startClock(secs, onExpire) {
    if (clock) return;
    totalSecs = secs;
    deadline = Date.now() + secs * 1000;
    void timerFill.offsetWidth;
    timerFill.style.transition = `transform ${secs}s linear, background-color 0.5s`;
    timerFill.style.transform = 'scaleX(0)';
    clock = later(onExpire, secs * 1000);
    later(() => { if (!finished) timerFill.classList.add('hurry'); }, Math.max(0, (secs - SHEEP.hurry) * 1000));
  }

  function showRating(rating) {
    const mult = (ui.multipliers || [1, 1.3, 2.2, 3.5])[rating] || 1;
    reveal.classList.remove('show');
    svg.style.opacity = '0.25';
    ui.onRated(rating);
    if (rating === 3) sfx.chime();
    else if (rating === 2) sfx.ding();
    else sfx.tap();
    const label = rating === 3 ? 'Sweet dreams!' : rating === 2 ? 'Cosy nap!' : 'Sleepy time!';
    const speedLabel = `${Number.isInteger(mult) ? mult : mult.toFixed(1)}×`;
    const card = document.createElement('div');
    card.className = 'dream-result';
    card.innerHTML = `
      <div class="result-stars">${starRow(rating)}</div>
      <div class="dream-result-title">${label}</div>
      <div class="dream-result-speed">${icon('moon')} ${speedLabel} ${icon('energy')}</div>
      <div class="dream-result-actions">
        ${ui.hasOtherCreatures ? `<button class="big-btn" id="dream-house">${icon('house')} Switch!</button>` : ''}
        <button class="big-btn${ui.hasOtherCreatures ? ' alt' : ''}" id="dream-ok">OK</button>
      </div>`;
    layer.appendChild(card);
    layer.querySelector('.dream-close').style.display = 'none';
    card.querySelector('#dream-house')?.addEventListener('click', () => { sfx.tap(); ui.onSwitchHouse(); });
    card.querySelector('#dream-ok').addEventListener('click', () => { sfx.tap(); ui.onDone(); });
  }

  // Pointer position in the drawing box, and how many box units one screen pixel is.
  function toBox(e) {
    const r = svg.getBoundingClientRect();
    const scale = (BOX[mode][0] + MARGIN * 2) / r.width;
    return { x: (e.clientX - r.left) * scale - MARGIN, y: (e.clientY - r.top) * scale - MARGIN, px: scale };
  }

  // ==================== Stars ====================
  let pic = null;        // the picture being drawn
  let reached = 0;       // how many stars have been reached (0 = not started)
  let decoys = [];

  function newPicture() {
    const choices = PICTURES.filter(p => p.icon !== lastStarIcon);
    pic = choices[Math.floor(Math.random() * choices.length)];
    lastStarIcon = pic.icon;
    reached = 0;
    reveal.classList.remove('show');
    reveal.textContent = pic.icon;
    decoys = scatterDecoys(pic);
    timerFill.style.transition = 'none';
    timerFill.style.transform = 'scaleX(1)';
    timerFill.classList.remove('hurry');
    drawStars();
  }

  // Stars to reach in all: a closed picture ends back at the first one.
  const stops = () => pic.pts.length + (pic.open ? 0 : 1);
  // The star to reach next: after the last one, back to the first to close the picture.
  const nextIndex = () => reached % pic.pts.length;
  const starSeconds = () => Math.max(16, Math.round(stops() * 2.5));

  function drawStars() {
    const pts = pic.pts;
    let lines = '';
    for (let k = 1; k < reached; k++) {
      const a = pts[k - 1], b = pts[k % pts.length];
      lines += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`;
    }
    const stars = pts.map((p, k) => {
      const lit = k < reached || finished;
      const next = !finished && k === nextIndex();
      return `${next ? `<circle class="dream-ring" cx="${p[0]}" cy="${p[1]}" r="6"/>` : ''}
        <circle class="dream-star${lit ? ' lit' : ''}" cx="${p[0]}" cy="${p[1]}" r="${lit ? 3.4 : 2.8}"/>`;
    }).join('');
    const faint = decoys.map(([x, y], k) => `<circle class="dream-decoy" cx="${x}" cy="${y}" r="1.8" style="animation-delay:${-k * 0.7}s"/>`).join('');
    svg.innerHTML = `${faint}<g class="dream-lines${finished ? ' done' : ''}">${lines}</g>
      <line class="dream-band" x1="0" y1="0" x2="0" y2="0" style="display:none"/>${stars}`;
  }

  function reach() {
    if (!clock) startClock(starSeconds(), starsTimeUp);
    sfx.star(reached);
    reached++;
    if (reached >= stops()) finishPicture();
    else drawStars();
  }

  function finishPicture() {
    if (finished) return;
    finished = true;
    tracing = false;
    stopClock();
    drawStars();
    sfx.chime();
    reveal.classList.add('show');
    const rem = totalSecs ? Math.max(0, (deadline - Date.now()) / (totalSecs * 1000)) : 1;
    const rating = rem >= 0.4 ? 3 : 2;
    later(() => showRating(rating), 1300);
  }

  function starsTimeUp() {
    clock = null;
    if (finished) return;
    finished = true;
    tracing = false;
    stopClock();
    sfx.snore();
    const prog = reached / stops();
    const rating = prog >= 0.6 ? 2 : 1;
    later(() => showRating(rating), 1100);
  }

  function checkStars(e) {
    if (finished || !pic) return;
    if (!clock) startClock(starSeconds(), starsTimeUp);
    const p = toBox(e);
    const target = pic.pts[nextIndex()];
    if (Math.hypot(p.x - target[0], p.y - target[1]) <= HIT_PX * p.px) reach();
    // A stretchy line from the last star to the finger, while tracing.
    const band = svg.querySelector('.dream-band');
    if (band && tracing && reached > 0 && !finished) {
      const from = pic.pts[reached - 1];
      band.setAttribute('x1', from[0]);
      band.setAttribute('y1', from[1]);
      band.setAttribute('x2', p.x.toFixed(1));
      band.setAttribute('y2', p.y.toFixed(1));
      band.style.display = '';
    }
  }

  /** A few faint stars away from the picture's stars and lines, so the picture has to be found among them. */
  function scatterDecoys(p) {
    const segs = p.pts.slice(1).map((b, k) => [p.pts[k], b]);
    if (!p.open) segs.push([p.pts[p.pts.length - 1], p.pts[0]]);
    const out = [];
    for (let tries = 0; out.length < DECOYS && tries < 200; tries++) {
      const q = [4 + Math.random() * 92, 4 + Math.random() * 92];
      const clear = segs.every(([a, b]) => segDist(q, a, b) > 9) && out.every(o => Math.hypot(q[0] - o[0], q[1] - o[1]) > 16);
      if (clear) out.push(q.map(Math.round));
    }
    return out;
  }

  // ==================== Counting sheep ====================
  let road = null;       // { pts: [[x, y]...], seconds } evenly spaced, one unit apart
  let at = 0;            // how far along the path the sheep is (index into road.pts)
  let leading = false;   // the finger has picked the sheep up and is leading it
  let lost = false;      // the finger strayed off the path: the sheep stopped and waits to be picked up again
  let sheepEl = null, travelled = null, roadEl = null, ringEl = null;
  // The finger's trail while leading the sheep, so children can see where they went. If the finger strays
  // off the path, the rest of that touch is drawn in red (`offPts`) with a ring where it left the path.
  // Both stay until the sheep is picked up again.
  let fingerPts = [], offPts = [], straying = false;
  let fingerEl = null, offEl = null, offMark = null;

  /**
   * A long winding path in one of several shapes (never the same twice in a row), sometimes upside down, always
   * ending at the fence on the right. A smooth curve through wobbly points, spaced evenly so progress is fair
   * everywhere along it.
   */
  function newRoad() {
    const names = Object.keys(ROADS).filter(n => n !== lastRoadShape);
    lastRoadShape = names[Math.floor(Math.random() * names.length)];
    const flip = Math.random() < 0.5;
    const knots = ROADS[lastRoadShape]().map(([x, y]) => [x, flip ? 100 - y : y]);
    const raw = [];
    for (let k = 0; k < knots.length - 1; k++) {
      const p0 = knots[Math.max(0, k - 1)], p1 = knots[k], p2 = knots[k + 1], p3 = knots[Math.min(knots.length - 1, k + 2)];
      for (let n = 0; n < 24; n++) {
        const t = n / 24, t2 = t * t, t3 = t2 * t;
        const c = (a, b, c2, d) => 0.5 * (2 * b + (-a + c2) * t + (2 * a - 5 * b + 4 * c2 - d) * t2 + (-a + 3 * b - 3 * c2 + d) * t3);
        raw.push([c(p0[0], p1[0], p2[0], p3[0]), c(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    raw.push(knots[knots.length - 1]);
    // Even spacing: a point every unit along the curve.
    const pts = [raw[0]];
    let want = 1, run = 0;
    for (let k = 1; k < raw.length; k++) {
      const a = raw[k - 1], b = raw[k];
      const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
      while (seg > 0 && run + seg >= want) {
        const f = (want - run) / seg;
        pts.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
        want++;
      }
      run += seg;
    }
    pts.push(raw[raw.length - 1]);
    return { pts, seconds: Math.round(pts.length / SHEEP.unitsPerSec) };
  }

  const ptsAttr = pts => pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

  function newSheep() {
    road = newRoad();
    at = 0;
    leading = false;
    lost = false;
    timerFill.style.transition = 'none';
    timerFill.style.transform = 'scaleX(1)';
    timerFill.classList.remove('hurry');
    const end = road.pts[road.pts.length - 1];
    svg.innerHTML = `
      <polyline class="sheep-road-edge" points="${ptsAttr(road.pts)}" stroke-width="${SHEEP.road + 2.4}"/>
      <polyline class="sheep-road" points="${ptsAttr(road.pts)}" stroke-width="${SHEEP.road}"/>
      <polyline class="sheep-road-line" points="${ptsAttr(road.pts)}"/>
      <polyline class="sheep-travelled" points=""/>
      <g class="sheep-fence" transform="translate(${(end[0] + 3).toFixed(1)} ${(end[1] + 4).toFixed(1)})">
        <rect x="-1" y="-12" width="2.4" height="13" rx="1"/><rect x="7" y="-12" width="2.4" height="13" rx="1"/>
        <rect x="-2.5" y="-9.5" width="13.4" height="2.2" rx="1"/><rect x="-2.5" y="-4.5" width="13.4" height="2.2" rx="1"/>
      </g>
      <circle class="sheep-ring show" r="14"/>
      <g class="sheep"><g class="sheep-bob">${SHEEP_SVG}</g></g>
      <polyline class="sheep-finger" points=""/>
      <polyline class="sheep-finger-off" points=""/>
      <circle class="sheep-off-mark" r="4.5" cx="-50" cy="-50"/>`;
    sheepEl = svg.querySelector('.sheep');
    travelled = svg.querySelector('.sheep-travelled');
    roadEl = svg.querySelector('.sheep-road');
    ringEl = svg.querySelector('.sheep-ring');
    fingerEl = svg.querySelector('.sheep-finger');
    offEl = svg.querySelector('.sheep-finger-off');
    offMark = svg.querySelector('.sheep-off-mark');
    clearTrail();
    placeSheep();
  }

  function drawTrail() {
    fingerEl.setAttribute('points', ptsAttr(fingerPts));
    offEl.setAttribute('points', ptsAttr(offPts));
  }

  function clearTrail() {
    fingerPts = [];
    offPts = [];
    straying = false;
    offMark.classList.remove('show');
    drawTrail();
  }

  /** Add a finger position to a trail, skipping tiny moves and keeping the newest few hundred points. */
  function addPoint(list, p) {
    const last = list[list.length - 1];
    if (last && Math.hypot(p.x - last[0], p.y - last[1]) < 0.8) return;
    list.push([p.x, p.y]);
    if (list.length > 600) list.shift();
  }

  // Where the sheep stands, and the middle of it (for picking it up).
  const sheepAt = () => road.pts[at];
  const sheepMiddle = () => [sheepAt()[0], sheepAt()[1] - 7];

  function placeSheep() {
    const p = sheepAt();
    // It faces the way the path goes.
    const ahead = road.pts[Math.min(road.pts.length - 1, at + 3)], behind = road.pts[Math.max(0, at - 3)];
    const flip = ahead[0] < behind[0] - 0.3 ? ' scale(-1 1)' : '';
    sheepEl.setAttribute('transform', `translate(${p[0].toFixed(1)} ${(p[1] + 3).toFixed(1)})${flip}`);
    const m = sheepMiddle();
    ringEl.setAttribute('cx', m[0].toFixed(1));
    ringEl.setAttribute('cy', m[1].toFixed(1));
    travelled.setAttribute('points', ptsAttr(road.pts.slice(0, at + 1)));
  }

  function showWaiting() {
    sheepEl.classList.toggle('waiting', lost);
    roadEl.classList.toggle('lost', lost);
    ringEl.classList.toggle('show', !leading && !finished);
  }

  /** A finger down: it has to be on the sheep to pick it up. */
  function pickUpSheep(e) {
    if (!road || finished) return;
    const p = toBox(e), m = sheepMiddle();
    if (Math.hypot(p.x - m[0], p.y - m[1]) > 14 + HIT_PX * 0.5 * p.px) {
      ringEl.classList.remove('nudge'); void ringEl.getBBox(); ringEl.classList.add('nudge');
      return;
    }
    leading = true;
    lost = false;
    clearTrail();
    addPoint(fingerPts, p);
    if (!clock) startClock(road.seconds, sheepTimeUp);
    sfx.tap();
    showWaiting();
  }

  /** Off the path: the sheep stops, and has to be picked up again where it stands. */
  function strayed() {
    leading = false;
    lost = true;
    sfx.no();
    showWaiting();
  }

  let lastNoteAt = 0;
  function checkSheep(e) {
    if (!road || finished) return;
    const p = toBox(e);
    if (straying) { addPoint(offPts, p); drawTrail(); return; }
    if (!leading) return;
    addPoint(fingerPts, p);
    let best = -1, bestD = Infinity;
    const from = Math.max(0, at - 10), to = Math.min(road.pts.length - 1, at + 12);
    for (let k = from; k <= to; k++) {
      const d = Math.hypot(p.x - road.pts[k][0], p.y - road.pts[k][1]);
      if (d < bestD) { bestD = d; best = k; }
    }
    if (bestD > SHEEP.road / 2 + SHEEP.slackPx * p.px) {
      // Mark where the finger left the path, and keep drawing (in red) where it goes until it lifts.
      const last = fingerPts[fingerPts.length - 2] || fingerPts[0];
      offPts = [last.slice(), [p.x, p.y]];
      straying = true;
      offMark.setAttribute('cx', p.x.toFixed(1));
      offMark.setAttribute('cy', p.y.toFixed(1));
      offMark.classList.remove('show'); void offMark.getBBox(); offMark.classList.add('show');
      drawTrail();
      strayed();
      return;
    }
    drawTrail();
    if (best <= at) return;
    at = best;
    placeSheep();
    if (at - lastNoteAt >= 28) {
      lastNoteAt = at;
      sfx.star(Math.floor((at / road.pts.length) * 10));
    }
    if (at >= road.pts.length - 1) hopFence();
  }

  function hopFence() {
    if (finished) return;
    finished = true;
    clearTrail();
    leading = false;
    lost = false;
    stopClock();
    showWaiting();
    sfx.hop();
    later(() => sfx.baa(), 250);
    const end = road.pts[road.pts.length - 1];
    sheepEl.animate([
      { transform: `translate(${end[0]}px, ${end[1] + 3}px)` },
      { transform: `translate(${end[0] + 7}px, ${end[1] - 12}px)`, offset: 0.45 },
      { transform: `translate(${end[0] + 16}px, ${end[1] + 3}px)`, opacity: 1, offset: 0.8 },
      { transform: `translate(${end[0] + 22}px, ${end[1] + 3}px)`, opacity: 0 },
    ], { duration: 900, easing: 'ease-in-out', fill: 'forwards' });
    later(() => showRating(3), 1200);
  }

  // Out of time: the sheep curls up where it got to, and the sleep rating reflects how far it got.
  function sheepTimeUp() {
    clock = null;
    if (finished) return;
    finished = true;
    leading = false;
    lost = false;
    stopClock();
    showWaiting();
    sfx.snore();
    sheepEl.classList.add('asleep');
    const [x, y] = sheepMiddle();
    svg.insertAdjacentHTML('beforeend', `<text class="sheep-zz" x="${(x + 4).toFixed(1)}" y="${(y - 8).toFixed(1)}">💤</text>`);
    const prog = at / Math.max(1, road.pts.length - 1);
    const rating = prog >= 0.55 ? 2 : 1;
    later(() => showRating(rating), 1300);
  }

  // ==================== Wiring ====================
  const check = e => (mode === 'sheep' ? checkSheep(e) : checkStars(e));
  svg.addEventListener('pointerdown', e => {
    e.preventDefault();
    tracing = true;
    if (mode === 'sheep') pickUpSheep(e);
    else check(e);
  });
  svg.addEventListener('pointermove', e => {
    if (!tracing) return;
    e.preventDefault();
    check(e);
  });
  const lift = () => {
    tracing = false;
    straying = false;
    const band = svg.querySelector('.dream-band');
    if (band) band.style.display = 'none';
    if (mode === 'sheep' && road && !finished) { leading = false; showWaiting(); }
  };
  svg.addEventListener('pointerup', lift);
  svg.addEventListener('pointercancel', lift);
  svg.addEventListener('pointerleave', lift);

  layer.querySelector('.dream-close').addEventListener('click', () => {
    sfx.tap();
    lift();
    stopClock();
    ui.onRated(0);
    ui.onDone();
  });

  // The drawing is as big as the sky allows, leaving room for the moon timer below (and updates on rotation).
  const sky = layer.querySelector('.dream-sky');
  function fit() {
    const [w, h] = BOX[mode].map(n => n + MARGIN * 2);
    svg.setAttribute('viewBox', `${-MARGIN} ${-MARGIN} ${w} ${h}`);
    const unit = Math.min((sky.clientWidth * 0.94) / w, ((sky.clientHeight - 116) * 0.96) / h);
    if (unit > 0) { svg.setAttribute('width', Math.floor(w * unit)); svg.setAttribute('height', Math.floor(h * unit)); }
  }
  window.addEventListener('resize', fit);

  layer.classList.toggle('sheep-mode', mode === 'sheep');
  fit();
  if (mode === 'sheep') { newSheep(); sfx.baa(); } else { newPicture(); }

  return function close() {
    timers.forEach(clearTimeout);
    timers.clear();
    window.removeEventListener('resize', fit);
    layer.remove();
  };
}
