// The secret egg and the dance party. Once every species is grown up, the egg on the house's roof can
// be hatched: it cracks open into a disco ball, which rises to the ceiling, the lights come on and
// every creature dances in, one by one, to a disco beat. Tap a dancer to make it spin.
// Afterwards the disco ball lives on the roof, and tapping it starts the party again.
//
// Kept light for the A9: the dancers, beams and lights only move with transform and opacity, and the
// floor changes colour once a beat.

import { PARTY } from './data.js';
import { creatureSVG } from './creature.js';
import { discoEggSVG, discoBallSVG } from './specialArt.js';
import { icon } from './icons.js';
import { sfx, discoMusic, PARTY_BPM } from './sound.js';

const DANCES = ['bounce', 'sway', 'hop', 'wiggle', 'spin-hop', 'side-step'];
const BEAMS = ['#ff5fa8', '#54a0ff', '#ffe14d', '#5cc46a', '#a77bff', '#ff9a3c'];

/**
 * ctx: { app, profile, hatch: boolean, onHatched(), onExit() }
 * hatch: true starts with the egg to crack (the first time); false goes straight to the party.
 * Returns a cleanup function that stops the music and timers.
 */
export function openParty(ctx) {
  const { app, profile } = ctx;
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  let stopMusic = null;
  const beat = 60 / PARTY_BPM;

  app.innerHTML = `
    <div class="party${ctx.hatch ? ' dark' : ''}" style="--beat:${beat.toFixed(3)}s">
      <div class="party-beams">${BEAMS.map((c, i) => `<div class="beam" style="--c:${c};--i:${i}"></div>`).join('')}</div>
      <div class="party-floor" id="floor">${'<i></i>'.repeat(24)}</div>
      <div class="party-ball" id="ball">${discoBallSVG()}</div>
      <div class="dancers" id="dancers"></div>
      <div class="party-egg" id="egg"></div>
      <button class="icon-btn close-btn corner" id="back" aria-label="Back">✖</button>
    </div>`;
  const $ = s => app.querySelector(s);
  const partyEl = $('.party');
  $('#back').addEventListener('click', () => { sfx.tap(); ctx.onExit(); });

  // ---------- Hatching the secret egg ----------
  function hatch() {
    let taps = 0;
    const egg = $('#egg');
    egg.innerHTML = `<div class="party-egg-art">${discoEggSVG(0, PARTY.hatchTaps)}</div><div class="tap-hint">${icon('tapHand')}</div>`;
    const art = egg.querySelector('.party-egg-art');
    const onTap = e => {
      e.preventDefault();
      if (taps >= PARTY.hatchTaps) return;
      taps++;
      sfx.crack();
      sfx.star(taps);
      art.innerHTML = discoEggSVG(taps, PARTY.hatchTaps);
      art.classList.remove('shake'); void art.offsetWidth; art.classList.add('shake');
      // Each tap lights the room a little more.
      partyEl.style.setProperty('--glow', (taps / PARTY.hatchTaps).toFixed(2));
      if (taps >= PARTY.hatchTaps) {
        art.removeEventListener('pointerdown', onTap);
        later(() => {
          sfx.fanfare();
          const flash = document.createElement('div');
          flash.className = 'flash';
          partyEl.appendChild(flash);
          later(() => flash.remove(), 900);
          egg.remove();
          ctx.onHatched();
          partyEl.classList.remove('dark');
          partyEl.classList.add('ball-born');
          later(start, 1600);
        }, 350);
      }
    };
    art.addEventListener('pointerdown', onTap);
  }

  // ---------- The party ----------
  function start() {
    partyEl.classList.remove('dark', 'ball-born');
    partyEl.classList.add('on');
    const floor = $('#floor');
    stopMusic = discoMusic(n => {
      // Calm mode (Settings) changes the floor's colours every four beats, fading, instead of flashing every beat.
      const calm = document.body.classList.contains('calm');
      floor.className = `party-floor b${(calm ? n >> 2 : n) % 4}`;
      if (n % 8 === 0) sparkles();
    });

    const dancers = $('#dancers');
    profile.creatures.forEach((cr, i) => {
      const d = document.createElement('button');
      d.className = 'dancer';
      d.setAttribute('aria-label', cr.name);
      // Come in from alternate sides, one at a time.
      d.style.setProperty('--from', i % 2 ? '60vw' : '-60vw');
      d.style.animationDelay = `${(i * beat).toFixed(2)}s`;
      d.innerHTML = `<span class="dance ${DANCES[i % DANCES.length]}" style="animation-delay:${((i % 4) * beat * 0.5).toFixed(2)}s">${creatureSVG(cr, 'happy')}</span>`;
      d.addEventListener('pointerdown', e => {
        e.preventDefault();
        sfx.star(i);
        d.classList.remove('twirl'); void d.offsetWidth; d.classList.add('twirl');
        note(d);
      });
      dancers.appendChild(d);
    });
  }

  function note(d) {
    const n = document.createElement('div');
    n.className = 'party-note';
    n.textContent = ['🎵', '🎶', '✨', '💖'][Math.floor(Math.random() * 4)];
    d.appendChild(n);
    later(() => n.remove(), 1200);
  }

  // A few notes and sparkles rise from random dancers every two bars.
  function sparkles() {
    const all = app.querySelectorAll('.dancer');
    for (let k = 0; k < 3 && all.length; k++) note(all[Math.floor(Math.random() * all.length)]);
  }

  if (ctx.hatch) hatch(); else start();

  return () => {
    timers.forEach(clearTimeout);
    timers.clear();
    if (stopMusic) stopMusic();
  };
}
