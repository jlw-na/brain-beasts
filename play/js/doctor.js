// The doctor: your creature has sore spots, and you drag a plaster from the box onto each one.
// When every spot is covered it is all better. Free, quick and gentle, so losing a battle is never a big deal.

import { sfx } from './sound.js';
import { icon } from './icons.js';
import { hueOf } from './creature.js';

const SPOTS = 3;
const SNAP_PX = 90;     // how near a sore spot a plaster has to be let go to stick
const LIFT_PX = 56;     // a dragged plaster floats this far above a finger, so the finger doesn't hide it

// Sore spots throb red, unless the creature is reddish itself (fire, rock): then they take whichever of these
// bright colours stands out most against it. As [hue, 'r, g, b'].
const SORE_COLOURS = [[0, '255, 42, 42'], [275, '160, 60, 255'], [215, '30, 110, 255']];
function soreColour(hex) {
  const h = hueOf(hex || '#ffffff');
  if (h === null) return SORE_COLOURS[0][1];
  const away = hue => { const d = Math.abs(h - hue) % 360; return Math.min(d, 360 - d); };
  if (away(0) >= 90) return SORE_COLOURS[0][1];
  return SORE_COLOURS.reduce((a, b) => (away(b[0]) > away(a[0]) ? b : a))[1];
}

/**
 * ui: { scene, wrap, cr, maxHp, toast, onHealed(), onClose() }
 * Returns a function that closes the doctor straight away.
 */
export function openDoctor(ui) {
  const { scene, wrap, cr } = ui;
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
  const drags = new Set(); // functions that stop each plaster being dragged right now

  const healthy = cr.hp >= ui.maxHp;
  // Find the sore spots before the doctor's layer covers the creature (they are found by touching it).
  const spots = healthy ? [] : findSpots(wrap);

  const layer = document.createElement('div');
  layer.className = 'doctor-layer';
  layer.innerHTML = `
    <div class="train-hud"><div class="train-instruction">${icon('doctor')} ${healthy ? 'All healthy!' : 'Plasters on the sore spots!'}</div>
      <div class="plaster-count">${healthy ? icon('heart') : icon('plaster').repeat(SPOTS)}</div></div>
    <button class="icon-btn close-btn train-close" aria-label="Close">✖</button>
    ${healthy ? '' : `<div class="plaster-box">${`<div class="plaster-src">${icon('plaster')}</div>`.repeat(SPOTS)}</div>`}`;
  scene.appendChild(layer);
  scene.classList.add('clinic');

  // The sore spots sit on the creature itself, so they stay put if the screen turns.
  const sores = document.createElement('div');
  sores.className = 'sores';
  sores.style.setProperty('--sore', soreColour(cr.colour));
  sores.innerHTML = spots.map(([x, y]) => `<div class="sore" style="left:${x * 100}%;top:${y * 100}%"></div>`).join('');
  wrap.appendChild(sores);

  function close() {
    timers.forEach(clearTimeout);
    timers.clear();
    drags.forEach(stop => stop());
    layer.remove();
    sores.remove();
    scene.classList.remove('clinic');
    ui.onClose();
  }
  layer.querySelector('.train-close').addEventListener('click', () => { sfx.tap(); close(); });
  if (healthy) return close;

  let placed = 0;
  const count = layer.querySelector('.plaster-count');
  const centre = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  const inLayer = p => { const r = layer.getBoundingClientRect(); return { x: p.x - r.left, y: p.y - r.top }; };

  // A see-through plaster glides from the box to the first sore spot, until a plaster is picked up.
  let hint = null;
  later(() => {
    const from = inLayer(centre(layer.querySelector('.plaster-src')));
    const to = inLayer(centre(sores.firstChild));
    hint = document.createElement('div');
    hint.className = 'drag-hint';
    hint.innerHTML = `${icon('plaster')}<span>${icon('tapHand')}</span>`;
    layer.appendChild(hint);
    const at = (p, s = 1) => `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) scale(${s})`;
    hint.animate([
      { transform: at(from, 0.8), opacity: 0 },
      { transform: at(from), opacity: 0.85, offset: 0.15 },
      { transform: at(to), opacity: 0.85, offset: 0.7 },
      { transform: at(to), opacity: 0 },
    ], { duration: 2400, iterations: Infinity, easing: 'ease-in-out' });
  }, 700);
  const stopHint = () => { if (hint) { hint.remove(); hint = null; } };

  layer.querySelectorAll('.plaster-src').forEach(src => src.addEventListener('pointerdown', e => {
    if (src.classList.contains('lifted') || src.classList.contains('used') || placed >= SPOTS) return;
    e.preventDefault();
    stopHint();
    sfx.tap();
    src.classList.add('lifted');
    const ghost = document.createElement('div');
    ghost.className = 'plaster dragging';
    ghost.innerHTML = icon('plaster');
    layer.appendChild(ghost);
    const lift = e.pointerType === 'mouse' ? 0 : LIFT_PX;
    let at = { x: e.clientX, y: e.clientY - lift };
    const place = () => { const p = inLayer(at); ghost.style.left = `${p.x}px`; ghost.style.top = `${p.y}px`; };
    place();

    const move = ev => {
      if (ev.pointerId !== e.pointerId) return;
      at = { x: ev.clientX, y: ev.clientY - lift };
      place();
    };
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', drop);
      window.removeEventListener('pointercancel', drop);
      drags.delete(stop);
    };
    const drop = ev => {
      if (ev.pointerId !== e.pointerId) return;
      stop();
      // The nearest sore spot still to be covered, if the plaster is close enough to it.
      let best = null, bestD = SNAP_PX;
      sores.querySelectorAll('.sore:not(.healed)').forEach(s => {
        const c = centre(s);
        const d = Math.hypot(c.x - at.x, c.y - at.y);
        if (d < bestD) { best = s; bestD = d; }
      });
      if (ev.type === 'pointerup' && best) stick(src, ghost, best);
      else slideBack(src, ghost);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', drop);
    drags.add(stop);
  }));

  function slideBack(src, ghost) {
    sfx.whoosh();
    const home = inLayer(centre(src));
    ghost.classList.add('returning');
    ghost.style.left = `${home.x}px`;
    ghost.style.top = `${home.y}px`;
    later(() => { ghost.remove(); src.classList.remove('lifted'); }, 260);
  }

  function stick(src, ghost, sore) {
    ghost.remove();
    src.classList.remove('lifted');
    src.classList.add('used');
    sore.classList.add('healed');
    const p = document.createElement('div');
    p.className = 'plaster stuck';
    p.innerHTML = icon('plaster');
    p.style.left = sore.style.left;
    p.style.top = sore.style.top;
    p.style.transform = `translate(-50%, -50%) rotate(${Math.round(Math.random() * 70 - 35)}deg)`;
    sores.appendChild(p);
    sfx.pop();
    placed++;
    count.innerHTML = icon('heart').repeat(placed) + icon('plaster').repeat(SPOTS - placed);
    const creature = wrap.querySelector('#creature');
    if (creature) { creature.classList.remove('giggle'); void creature.offsetWidth; creature.classList.add('giggle'); later(() => creature.classList.remove('giggle'), 500); }
    if (placed < SPOTS) return;

    sfx.heal();
    ui.onHealed();
    layer.querySelector('.train-instruction').innerHTML = `${icon('heart')} All better!`;
    for (let i = 0; i < 10; i++) {
      const s = document.createElement('div');
      s.className = 'confetti';
      s.innerHTML = [icon('sparkle'), icon('heart')][i % 2];
      s.style.left = '50%';
      s.style.top = '55%';
      const a = (i / 10) * Math.PI * 2;
      s.style.setProperty('--dx', `${Math.cos(a) * 180}px`);
      s.style.setProperty('--dy', `${Math.sin(a) * 140}px`);
      layer.appendChild(s);
    }
    later(close, 2400);
  }

  return close;
}

/**
 * Pick SPOTS places on the creature's body (not its face, outfit or the empty space around it), spread
 * apart, as fractions of the creature's box. Found by testing a grid of points to see what is under each.
 */
function findSpots(wrap) {
  const w = wrap.getBoundingClientRect();
  const fill = wrap.querySelector('.body-fill');
  if (!fill || !w.width) return [[0.42, 0.62], [0.58, 0.7], [0.5, 0.82]].slice(0, SPOTS);
  const b = fill.getBoundingClientRect(); // the creature's outline, whatever its size
  const onBody = (x, y) => {
    const el = document.elementFromPoint(x, y);
    return !!el && wrap.contains(el) && !!el.closest('.body-fill, g[clip-path]') && !el.closest('.outfit');
  };
  const inside = [], edge = [];
  const N = 11;
  const d = Math.min(b.width, b.height) * 0.05;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const x = b.left + b.width * (0.08 + (0.84 * i) / (N - 1));
      const y = b.top + b.height * (0.08 + (0.84 * j) / (N - 1));
      if (!onBody(x, y)) continue;
      // Best well inside the body: the points a little way off each side are on it too.
      const p = [(x - w.left) / w.width, (y - w.top) / w.height];
      (onBody(x - d, y) && onBody(x + d, y) && onBody(x, y - d) && onBody(x, y + d) ? inside : edge).push(p);
    }
  }
  const shuffle = list => { for (let i = list.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [list[i], list[k]] = [list[k], list[i]]; } return list; };
  const found = [...shuffle(inside), ...shuffle(edge)];
  // Take spots that aren't too close together (relaxing the gap if the creature is small).
  const size = Math.min(b.width, b.height) / w.width;
  for (const gap of [0.4, 0.28, 0.16, 0].map(g => g * size)) {
    const picked = [];
    for (const p of found) {
      if (picked.every(q => Math.hypot(p[0] - q[0], p[1] - q[1]) >= gap)) picked.push(p);
      if (picked.length === SPOTS) return picked;
    }
  }
  // Nothing found (should not happen): three places where every creature has a body.
  return [[0.42, 0.62], [0.58, 0.7], [0.5, 0.82]].slice(0, SPOTS);
}
