// Element attack effects for battles: fireballs, water drops, leaves, lightning,
// ice shards and thrown rocks, plus a burst where they land.
// Each effect is a few small shapes moved with the Web Animations API, animating
// only transform and opacity so the old iPad's graphics chip does the work.

// Shapes are drawn pointing right (the way they travel) in a -50..50 box.
const SHOTS = {
  fire: `<path d="M46 0C46 24 20 34 -6 28C-24 24 -38 14 -50 0C-38 -14 -24 -24 -6 -28C20 -34 46 -24 46 0Z" fill="#ff5a1f"/>
    <path d="M40 0C40 17 22 24 4 20C-10 17 -20 10 -30 0C-20 -10 -10 -17 4 -20C22 -24 40 -17 40 0Z" fill="#ffb12e"/>
    <circle cx="20" cy="0" r="15" fill="#fff3a0"/>`,
  water: `<path d="M-48 0C-30 -6 -8 -28 16 -28A28 28 0 0 1 16 28C-8 28 -30 6 -48 0Z" fill="#3f8fe8" stroke="#1d5fb0" stroke-width="5"/>
    <ellipse cx="22" cy="-10" rx="9" ry="6" fill="#d6ecff"/>`,
  grass: `<path d="M-46 0C-30 -30 30 -34 46 0C30 34 -30 30 -46 0Z" fill="#5cbf4a" stroke="#2f7a32" stroke-width="5"/>
    <path d="M-46 0H36M-8 0L8 -14M12 0L26 -11M-8 0L8 14M12 0L26 11" stroke="#2f7a32" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  ice: `<path d="M48 0L4 -18L-44 -7L-44 7L4 18Z" fill="#dff6ff" stroke="#3d8fc4" stroke-width="5" stroke-linejoin="round"/>
    <path d="M48 0L4 -18L4 18Z" fill="#9fdcf7"/><path d="M-30 -2H0" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/>`,
  rock: `<path d="M-40 -10L-22 -38L14 -40L40 -16L42 18L18 40L-24 38L-44 14Z" fill="#9a7352" stroke="#5e4330" stroke-width="5" stroke-linejoin="round"/>
    <path d="M-22 -30L8 -32L-6 -14Z" fill="#c49a72"/><path d="M6 6L20 18L14 30" stroke="#5e4330" stroke-width="4" fill="none" stroke-linecap="round"/>`,
};

// Little bits that fly out where an attack lands, drawn in a -10..10 box.
const BITS = {
  fire:     c => `<circle r="8" fill="${c}"/>`,
  water:    c => `<path d="M0 -10C4 -4 8 0 8 3A8 8 0 0 1 -8 3C-8 0 -4 -4 0 -10Z" fill="${c}"/>`,
  grass:    c => `<path d="M-9 0C-5 -8 5 -8 9 0C5 8 -5 8 -9 0Z" fill="${c}"/><path d="M-9 0H7" stroke="#2f7a32" stroke-width="1.5"/>`,
  electric: c => `<path d="M0 -10L2.5 -2.5L10 0L2.5 2.5L0 10L-2.5 2.5L-10 0L-2.5 -2.5Z" fill="${c}"/>`,
  ice:      c => `<path d="M0 -10L5 0L0 10L-5 0Z" fill="${c}" stroke="#4fa6d6" stroke-width="1.5"/>`,
  rock:     c => `<path d="M-8 -3L-3 -8L5 -7L9 -1L6 7L-4 8L-9 3Z" fill="${c}"/>`,
};

const COLOURS = {
  fire:     ['#fff3a0', '#ffb12e', '#ff5a1f'],
  water:    ['#d6ecff', '#5fb0ff', '#2f7fe0'],
  grass:    ['#b6ec7a', '#5cbf4a', '#3d9a3a'],
  electric: ['#fffbd0', '#ffd52e', '#ffb000'],
  ice:      ['#ffffff', '#c9f1ff', '#7fd0f0'],
  rock:     ['#c9a27a', '#8d6a4a', '#d8cfc4'],
};

// How each element travels. count: how many shots; gap: ms between them;
// arc: how high the path curves (times the art size); spin: degrees turned on the way;
// aim: point along the path; spread: up/down spread of a volley (times the art size).
const MOVES = {
  fire:  { count: 1, arc: 0.12, aim: true, size: 0.3, trail: 4 },
  water: { count: 3, gap: 80, arc: 0.28, aim: true, size: 0.17 },
  grass: { count: 3, gap: 70, arc: 0.06, spin: 720, size: 0.21, spread: 0.12 },
  ice:   { count: 3, gap: 55, arc: 0, aim: true, size: 0.25, spread: 0.08, speed: 0.75 },
  rock:  { count: 1, arc: 0.5, spin: 540, size: 0.26 },
};

/** Three colours for an element's glow, lightest first (used by the Strong training's charge). */
export const elementGlow = element => COLOURS[element] || COLOURS.fire;

/** How long (ms) an element's attack animation takes from cast to impact, given `travel`. */
export function attackDuration(element, travel) {
  if (element === 'electric') return Math.round(travel * 0.3);
  const m = MOVES[element] || MOVES.fire;
  return Math.round(travel * (m.speed || 1) + (m.count - 1) * (m.gap || 0) * 0.5);
}

const svg = (inner, box) => `<svg viewBox="-${box} -${box} ${box * 2} ${box * 2}" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
const tr = (x, y, rot = 0, scale = 1) => `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg) scale(${scale})`;
const rnd = (a, b) => a + Math.random() * (b - a);

/**
 * layer: an absolutely positioned element covering the battle area (pointer-events: none).
 * Returns { attack(element, from, to, opts) -> ms until it lands, burst(element, at, size, big), shake(el) }.
 * Points are { x, y } in pixels inside the layer.
 */
export function attackEffects(layer) {
  function spawn(html, size) {
    const el = document.createElement('div');
    el.className = 'fx-bit';
    el.style.width = el.style.height = `${size}px`;
    el.style.marginLeft = el.style.marginTop = `${-size / 2}px`;
    el.innerHTML = html;
    layer.appendChild(el);
    return el;
  }
  function run(el, frames, opts) {
    const anim = el.animate(frames, { fill: 'both', ...opts });
    anim.onfinish = () => el.remove();
    return anim;
  }

  // Keyframes along a curved path from `from` to `to`.
  function along(from, to, { arc = 0, spin = 0, aim = false, scale = 1, fadeEnd = false, size = 0 }) {
    const dx = to.x - from.x, dy = to.y - from.y;
    const lift = arc * size;
    const frames = [];
    const n = 10;
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const x = from.x + dx * t;
      const y = from.y + dy * t - lift * 4 * t * (1 - t);
      const rot = aim ? (Math.atan2(dy - lift * 4 * (1 - 2 * t), dx) * 180) / Math.PI : spin * t * Math.sign(dx || 1);
      frames.push({ transform: tr(x, y, rot, scale), opacity: k === 0 ? 0.5 : fadeEnd && k === n ? 0 : 1 });
    }
    return frames;
  }

  // A zigzag lightning bolt from one point to the other, flickering.
  function lightning(from, to, travel, big) {
    const w = layer.clientWidth, h = layer.clientHeight;
    const dx = to.x - from.x, dy = to.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const pts = [];
    const segs = 7;
    for (let k = 0; k <= segs; k++) {
      const t = k / segs;
      const j = k === 0 || k === segs ? 0 : (k % 2 ? 1 : -1) * rnd(0.04, 0.09) * len;
      pts.push(`${(from.x + dx * t + nx * j).toFixed(1)},${(from.y + dy * t + ny * j).toFixed(1)}`);
    }
    const p = pts.join(' ');
    const wide = big ? 1.5 : 1;
    const el = document.createElement('div');
    el.className = 'fx-bolt';
    el.innerHTML = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
      <polyline points="${p}" fill="none" stroke="#ff9f1a" stroke-width="${18 * wide}" stroke-linejoin="round" stroke-linecap="round" opacity="0.6"/>
      <polyline points="${p}" fill="none" stroke="#ffe14a" stroke-width="${10 * wide}" stroke-linejoin="round" stroke-linecap="round"/>
      <polyline points="${p}" fill="none" stroke="#ffffff" stroke-width="${4 * wide}" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
    layer.appendChild(el);
    run(el, [{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 0.3, offset: 0.35 }, { opacity: 1, offset: 0.55 }, { opacity: 0.8, offset: 0.8 }, { opacity: 0 }],
      { duration: travel + 260, easing: 'linear' });
  }

  /**
   * Throw an attack. size: the art size in pixels (effects scale with it).
   * opts: { size, travel (ms), big (a "Super!" hit), miss }
   * Returns the time in ms until it lands.
   */
  function attack(element, from, to, { size, travel, big = false, heavy = false, miss = false }) {
    const dir = Math.sign(to.x - from.x) || 1;
    // A miss sails over the top and on past.
    const end = miss ? { x: to.x + dir * size * 0.55, y: to.y - size * 0.6 } : to;
    if (element === 'electric') {
      lightning(from, end, travel * 0.3, big || heavy);
      return attackDuration(element, travel);
    }
    const m = MOVES[element] || MOVES.fire;
    const dur = travel * (m.speed || 1);
    const scale = (big ? 1.45 : 1) * (heavy ? 1.2 : 1);
    const px = size * m.size;
    for (let k = 0; k < m.count; k++) {
      const off = m.spread ? (k - (m.count - 1) / 2) * m.spread * size : 0;
      const a = { x: from.x, y: from.y + off * 0.4 };
      const b = { x: end.x, y: end.y + off };
      const shot = spawn(svg(SHOTS[element], 50), px);
      run(shot, along(a, b, { ...m, scale, size, fadeEnd: miss }), { duration: dur, delay: k * (m.gap || 0), easing: 'linear' });
    }
    // Fireballs leave a trail of embers.
    for (let k = 0; k < (m.trail || 0); k++) {
      const ember = spawn(svg(BITS.fire(COLOURS.fire[k % 3]), 10), px * 0.35);
      run(ember, along(from, end, { ...m, aim: false, scale: scale * (1 - k * 0.18), size, fadeEnd: true }),
        { duration: dur, delay: 35 * (k + 1), easing: 'linear' });
    }
    return attackDuration(element, travel);
  }

  /** The splash where an attack lands. Bigger for a "Super!" hit. */
  function burst(element, at, size, big = false) {
    const cols = COLOURS[element] || COLOURS.fire;
    const n = big ? 10 : 6;
    const reach = size * (big ? 0.42 : 0.3);
    for (let k = 0; k < n; k++) {
      const ang = (k / n) * Math.PI * 2 + rnd(-0.3, 0.3);
      const dist = reach * rnd(0.6, 1.1);
      const drop = element === 'rock' || element === 'water' ? size * 0.12 : 0;
      const bit = spawn(svg(BITS[element](cols[k % cols.length]), 10), size * (big ? 0.11 : 0.085));
      const x = at.x + Math.cos(ang) * dist, y = at.y + Math.sin(ang) * dist;
      const spin = rnd(-200, 200);
      run(bit, [
        { transform: tr(at.x, at.y, 0, 0.5), opacity: 1 },
        { transform: tr(x, y + drop * 0.3, spin * 0.7, 1), opacity: 1, offset: 0.6 },
        { transform: tr(x, y + drop, spin, 0.9), opacity: 0 },
      ], { duration: big ? 650 : 500, easing: 'ease-out' });
    }
    // A ring that spreads out.
    const ring = spawn(svg(`<circle r="40" fill="none" stroke="${cols[1]}" stroke-width="9"/>`, 50), size * 0.5);
    run(ring, [{ transform: tr(at.x, at.y, 0, 0.2), opacity: 1 }, { transform: tr(at.x, at.y, 0, big ? 1.9 : 1.3), opacity: 0 }],
      { duration: 420, easing: 'ease-out' });
    // Rock attacks kick up dust.
    if (element === 'rock') {
      for (let k = 0; k < 3; k++) {
        const puff = spawn(svg('<circle r="40" fill="#e8dccb"/>', 50), size * 0.22);
        const x = at.x + (k - 1) * size * 0.15;
        run(puff, [{ transform: tr(x, at.y + size * 0.1, 0, 0.3), opacity: 0.9 }, { transform: tr(x, at.y - size * 0.05, 0, 1.4), opacity: 0 }],
          { duration: 600, delay: k * 40, easing: 'ease-out' });
      }
    }
    // A "Super!" hit gets a big star flash.
    if (big) {
      const pts = [];
      for (let k = 0; k < 20; k++) {
        const r = k % 2 ? 20 : 48;
        const a = (k / 20) * Math.PI * 2;
        pts.push(`${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`);
      }
      const star = spawn(svg(`<polygon points="${pts.join(' ')}" fill="${cols[0]}" stroke="${cols[2]}" stroke-width="4" stroke-linejoin="round"/>`, 50), size * 0.55);
      run(star, [{ transform: tr(at.x, at.y, 0, 0.3), opacity: 1 }, { transform: tr(at.x, at.y, 20, 1.2), opacity: 0.9, offset: 0.5 }, { transform: tr(at.x, at.y, 30, 1.3), opacity: 0 }],
        { duration: 450, easing: 'ease-out' });
    }
  }

  /** Give the whole battle a little shake (for "Super!" hits). */
  function shake(el) {
    if (document.body.classList.contains('calm')) return; // calm mode (Settings): no shaking
    el.animate([
      { transform: 'translate(0, 0)' }, { transform: 'translate(-9px, 4px)' }, { transform: 'translate(8px, -5px)' },
      { transform: 'translate(-6px, 3px)' }, { transform: 'translate(3px, -2px)' }, { transform: 'translate(0, 0)' },
    ], { duration: 320, easing: 'linear' });
  }

  return { attack, burst, shake };
}
