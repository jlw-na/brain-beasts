// Growing up: a big moment, not just a banner. The screen goes dark, the creature hums and glows, then
// flickers between its old and new looks (as white shapes), faster and faster, until a flash shows it
// grown up, with a fanfare and a burst of stars. Then a card shows its stats: they are kept, and the
// striped "locked" end of each bar slides back, because growing up lets them be trained higher.

import { STATS, STAGE_NAMES } from './data.js';
import { creatureSVG } from './creature.js';
import { statBar } from './training.js';
import { sfx } from './sound.js';
import { COIN, starRow } from './icons.js';

// Gaps between flickers, in milliseconds: slow at first, then faster and faster.
const FLICKERS = [420, 360, 300, 250, 210, 175, 145, 120, 100, 85, 75, 65, 60, 55];

/**
 * host: the element to cover (the home screen). cr: the creature, already grown (stage and path updated).
 * tokens: the reward to show. onDone(): called after OK is tapped.
 * Returns a function that removes it straight away (when leaving the screen).
 */
export function celebrateGrowth({ host, cr, tokens, onDone }) {
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  const before = { ...cr, stage: cr.stage - 1, path: cr.path.slice(0, cr.stage - 1) };
  const shaped = STATS.find(s => s.id === cr.path[cr.stage - 1]); // which training shaped it: 💪, 👟 or 🧠

  const el = document.createElement('div');
  el.className = 'grow-event';
  el.innerHTML = `
    <div class="grow-stage">
      <div class="grow-rays"></div>
      <div class="grow-glow"></div>
      <div class="grow-art old">${creatureSVG(before, 'happy')}</div>
      <div class="grow-art new">${creatureSVG(cr, 'happy')}</div>
    </div>
    <div class="grow-card">
      <div class="grow-title">${starRow(cr.stage + 1, cr.stage + 1)} ${STAGE_NAMES[cr.stage]}! ${shaped ? shaped.icon : ''}</div>
      <div class="grow-stats">${STATS.map(s => `
        <div class="grow-stat"><span class="grow-stat-top">${s.icon}<b>${cr.stats[s.id]}</b></span></div>`).join('')}
      </div>
      ${statBar(cr.stats, cr.stage, cr.stage - 1)}
      <div class="grow-bottom"><span class="grow-reward">+${tokens} ${COIN}</span><button class="big-btn grow-ok">OK</button></div>
    </div>`;
  host.appendChild(el);

  // 1. Dark screen, a hum, and a shaking, glowing creature.
  requestAnimationFrame(() => el.classList.add('on'));
  later(() => { el.classList.add('charging'); sfx.charge(); }, 400);

  // 2. Flicker between old and new, as white shapes.
  let at = 1100;
  later(() => el.classList.add('silhouette'), at);
  FLICKERS.forEach((gap, i) => { at += gap; later(() => el.classList.toggle('show-new', i % 2 === 0), at); });

  // 3. Flash: there it is, grown up, in colour.
  at += 120;
  later(() => {
    el.classList.remove('silhouette', 'charging');
    el.classList.add('show-new', 'revealed');
    const flash = document.createElement('div');
    flash.className = 'flash';
    el.appendChild(flash);
    sfx.fanfare();
    for (let i = 0; i < 24; i++) {
      const c = document.createElement('div');
      c.className = 'confetti grow-confetti';
      c.textContent = ['⭐', '✨', '🎉', '💖'][i % 4];
      const a = (i / 24) * Math.PI * 2;
      c.style.setProperty('--dx', `${Math.cos(a) * (220 + (i % 3) * 60)}px`);
      c.style.setProperty('--dy', `${Math.sin(a) * (170 + (i % 3) * 50)}px`);
      el.querySelector('.grow-stage').appendChild(c);
    }
  }, at);

  // 4. The card: stats kept, locks sliding back, tokens, OK.
  later(() => el.classList.add('card-in'), at + 900);
  later(() => {
    el.querySelectorAll('.stat-lock').forEach(l => { l.style.left = `${l.dataset.to}%`; });
    sfx.chime();
  }, at + 1500);

  el.querySelector('.grow-ok').addEventListener('click', () => {
    sfx.tap();
    el.classList.add('out');
    later(() => { el.remove(); onDone(); }, 350);
  });

  return () => { timers.forEach(clearTimeout); timers.clear(); el.remove(); };
}
