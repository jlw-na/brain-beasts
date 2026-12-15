// The house: an animated storybook home where all of the player's creatures live and move around
// (Bedroom for sleeping creatures, Playroom, and Sunny Garden), plus a collection strip along the
// bottom and a toggle to visit the Boss House (all twelve unique bosses, where defeated bosses look
// injured and trudge around sadly).

import { SPECIES, ELEMENTS, STAGE_NAMES, BOSSES, bioOf } from './data.js';
import { creatureSVG, eggSVG, shade } from './creature.js';
import { bossSpec, makeBoss, newBoss, upgradeBoss } from './battle.js';
import { mysteryEggSVG, discoEggSVG, discoBallSVG } from './specialArt.js';
import { sfx } from './sound.js';
import { icon, starRow } from './icons.js';
import { leave } from './transition.js';
import { bedroomDecor, kitchenDecor, gardenDecor, throneDecor, trainingDecor, treasureDecor } from './houseArt.js';

const escapeHtml = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

/** How many species have an adult, out of how many species there are. */
export function collection(profile) {
  const all = Object.keys(SPECIES);
  const grown = all.filter(sp => profile.creatures.some(c => c.species === sp && c.stage >= 2)).length;
  return { grown, total: all.length, ready: grown === all.length };
}

/** Species the player has no creature of yet. */
export function missingSpecies(profile) {
  return Object.keys(SPECIES).filter(sp => !profile.creatures.some(c => c.species === sp));
}

/** Species an egg could still be found for: ones the player has no creature of, and no egg waiting for. */
export function eggableSpecies(profile) {
  const waiting = profile.eggs || [];
  return missingSpecies(profile).filter(sp => !waiting.includes(sp));
}

/** True while a boss egg (where the player picks the species) would still have something new to hatch. */
export function eggPrizeLeft(profile) {
  const picks = (profile.eggs || []).filter(e => e === 'pick').length;
  return eggableSpecies(profile).length > picks;
}

/**
 * ctx: { app, profile, moodOf(cr), toast(text), onPick(index), onHatchEgg(egg), onDisco(), onParty(), onExit() }
 * Returns a cleanup function that stops walking timers.
 */
export function openHouse(ctx) {
  const { app, profile } = ctx;
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
  const stopTimers = () => { timers.forEach(clearTimeout); timers.clear(); };
  let view = 'home'; // 'home' | 'bosses'

  // The rooms are laid out for the screen's size: draw them again after turning the iPad.
  let resizeTimer = 0;
  const onResize = () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { if (app.querySelector('.house')) render(); }, 250); };
  window.addEventListener('resize', onResize);

  // Little thought bubbles a creature shows now and then when it stops, to suit the room it is in.
  const EMOTES = {
    bedroom: ['zzz', 'heart', 'star', 'moon'],
    playroom: ['cake', 'fish', 'heart', 'fun', 'food'],
    garden: ['sun', 'heart', 'sparkle', 'fun', 'star'],
    boss: ['crown', 'pow', 'strength', 'battle', 'trophy'],
    defeated: ['injured', 'plaster', 'zzz'],
  };

  function emote(w, kind) {
    const list = EMOTES[kind] || EMOTES.garden;
    const bubble = document.createElement('span');
    bubble.className = 'walker-emote';
    bubble.innerHTML = icon(list[Math.floor(Math.random() * list.length)]);
    w.appendChild(bubble);
    later(() => bubble.remove(), 1900);
  }

  /**
   * Drive gentle left/right strolling for all `.walker.roaming` sprites inside `root`. They move with a
   * transform (no layout work on each frame, which the A9 would feel with a dozen walkers), stop for a
   * moment between strolls, and sometimes hop or show a thought bubble.
   */
  function startWalking(root) {
    const walkers = [...root.querySelectorAll('.walker.roaming')];
    walkers.forEach((w, idx) => {
      const sad = w.classList.contains('defeated');
      const floor = w.parentElement;
      const kind = sad ? 'defeated' : w.classList.contains('boss-walker') ? 'boss' : floor.dataset.room;
      const art = w.querySelector('.walker-art');
      let curPct = parseFloat(w.dataset.x || '50');
      const at = pct => `translate3d(${((pct / 100) * (floor.clientWidth || 700) - (w.offsetWidth || 100) / 2).toFixed(1)}px, 0, 0)`;
      w.style.left = '0';
      w.style.transform = at(curPct);

      function step() {
        if (!w.isConnected) return;
        const fw = floor.clientWidth || 700;
        const ww = w.offsetWidth || 100;
        const minPct = Math.max(4, ((ww * 0.55) / fw) * 100);
        const maxPct = Math.min(96, 100 - minPct);
        // Pick a fresh destination at least 14% away so each stroll looks purposeful.
        let nextPct = curPct;
        for (let tries = 0; tries < 8; tries++) {
          const cand = minPct + Math.random() * Math.max(4, maxPct - minPct);
          if (Math.abs(cand - curPct) >= 14) { nextPct = cand; break; }
        }
        const dist = Math.abs(nextPct - curPct);
        const speed = sad ? 5.5 : 13; // % of floor width per second
        const dur = Math.max(1400, Math.round((dist / speed) * 1000));
        const facingLeft = nextPct < curPct;
        art.classList.toggle('face-left', facingLeft);
        w.classList.add('stepping');
        w.style.transition = `transform ${dur}ms linear`;
        w.style.transform = at(nextPct);
        curPct = nextPct;
        later(() => {
          if (!w.isConnected) return;
          w.classList.remove('stepping');
          const r = Math.random();
          if (r < 0.4) emote(w, kind);
          else if (r < 0.6 && !sad) {
            art.classList.remove('hop'); void art.offsetWidth; art.classList.add('hop');
            later(() => art.classList.remove('hop'), 650);
          }
          later(step, (sad ? 1800 : 1000) + Math.random() * (sad ? 2400 : 2200));
        }, dur);
      }
      later(step, 350 + (idx % 6) * 320 + Math.random() * 500);
    });
  }

  function render() {
    stopTimers();
    closePick();
    if (view === 'bosses') renderBossHouse();
    else renderMyHouse();
  }

  // ==================== My House ====================
  function renderMyHouse() {
    const col = collection(profile);
    const eggs = (profile.eggs || []).filter(e => e === 'pick').length;
    const found = (profile.eggs || []).filter(e => e !== 'pick' && SPECIES[e]);
    const beatenCount = (profile.bossesBeaten || []).length;

    // Place creatures into floors: sleeping creatures nap upstairs in the bedroom;
    // awake creatures spread across the playroom, sunny garden, and (when crowded) bedroom.
    const floors = { bedroom: [], playroom: [], garden: [] };
    const awake = [];
    profile.creatures.forEach((cr, i) => {
      if (cr.asleep) floors.bedroom.push({ cr, i });
      else awake.push({ cr, i });
    });
    awake.forEach((item, k) => {
      if (k % 3 === 0) floors.playroom.push(item);
      else if (k % 3 === 1) floors.garden.push(item);
      else if (floors.bedroom.length < 4) floors.bedroom.push(item);
      else floors.playroom.push(item);
    });

    const walkerHTML = (list) => list.map(({ cr, i }, idx) => {
      const el = ELEMENTS[SPECIES[cr.species].element];
      const isActive = i === profile.active;
      const startX = list.length === 1 ? 50 : 15 + (70 * idx) / Math.max(1, list.length - 1);
      const sleepTag = cr.asleep ? `<span class="walker-sleep">${icon('zzz')} ${Math.round(cr.energy)}%</span>` : '';
      return `
        <button class="walker${cr.asleep ? ' napping' : ' roaming'}${isActive ? ' active' : ''}" data-i="${i}" data-x="${startX.toFixed(1)}" style="left:${startX.toFixed(1)}%" aria-label="${escapeHtml(cr.name)}">
          ${cr.bossBeaten ? `<span class="walker-crown">${icon('crown')}</span>` : ''}
          ${sleepTag}
          <span class="walker-art">${creatureSVG(cr, ctx.moodOf(cr))}</span>
          <span class="walker-tag">${el.icon} ${escapeHtml(cr.name)}</span>
        </button>`;
    }).join('');

    // Compact 12-species collection bar along the bottom so the whole collection goal stays visible.
    const shelf = Object.keys(SPECIES).map(sp => {
      const el = ELEMENTS[SPECIES[sp].element];
      const index = profile.creatures.findIndex(c => c.species === sp);
      const tint = `background:${shade(el.colour, 0.78)};border-color:${el.colour}`;
      if (index < 0) {
        return `<div class="shelf-slot empty" style="${tint}" title="Not found yet">
          <span class="shelf-art">${creatureSVG({ species: sp, stage: 0, colour: el.colour }, 'happy')}</span>
          <span class="shelf-q">?</span>
        </div>`;
      }
      const cr = profile.creatures[index];
      const isActive = index === profile.active;
      return `<button class="shelf-slot${isActive ? ' active' : ''}${cr.asleep ? ' sleeping' : ''}" data-i="${index}" style="${tint}" aria-label="${escapeHtml(cr.name)}">
        <span class="shelf-art">${creatureSVG(cr, ctx.moodOf(cr))}</span>
        ${cr.asleep ? `<span class="shelf-zz">${icon('zzz')}</span>` : ''}
        <span class="shelf-stars">${starRow(cr.stage + 1, cr.stage + 1)}</span>
      </button>`;
    }).join('');

    const roof = profile.disco
      ? `<button class="roof-slot disco" id="roof" aria-label="Dance party">${discoBallSVG()}</button>`
      : col.ready
        ? `<button class="roof-slot ready" id="roof" aria-label="Secret egg">${discoEggSVG()}</button>`
        : `<button class="roof-slot locked" id="roof" aria-label="Secret egg">${discoEggSVG()}<span class="roof-lock">${icon('lock')}</span></button>`;

    app.innerHTML = `
      <div class="screen house-screen">
        <button class="icon-btn close-btn corner" id="back" aria-label="Back">✖</button>
        <div class="house-top-right">
          ${eggs || found.length ? `<div class="house-eggs">
            ${eggs ? `<button class="house-egg-btn" data-egg="pick" aria-label="Egg to hatch"><span class="house-egg">${mysteryEggSVG()}</span>${eggs > 1 ? `<b>×${eggs}</b>` : ''}</button>` : ''}
            ${found.map(sp => `<button class="house-egg-btn" data-egg="${sp}" aria-label="Egg to hatch"><span class="house-egg">${eggSVG(sp)}</span></button>`).join('')}
          </div>` : ''}
          <button class="boss-house-btn" id="to-bosses" aria-label="Boss House">${icon('crown')}<span>Bosses ${beatenCount}/12</span></button>
        </div>
        <div class="house">
          <div class="roof">
            ${roof}
            <span class="roof-count${col.ready ? ' done' : ''}">${starRow(3)} ${col.grown}/${col.total}</span>
          </div>
          <div class="house-interior">
            <div class="floor bedroom" data-room="bedroom">
              <div class="floor-decor">${bedroomDecor()}</div>
              ${walkerHTML(floors.bedroom)}
            </div>
            <div class="floor playroom" data-room="playroom">
              <div class="floor-decor">${kitchenDecor()}</div>
              ${walkerHTML(floors.playroom)}
            </div>
            <div class="floor garden" data-room="garden">
              <div class="floor-decor">${gardenDecor()}</div>
              ${walkerHTML(floors.garden)}
            </div>
          </div>
          <div class="collection-shelf">${shelf}</div>
        </div>
      </div>`;

    app.querySelector('#back').addEventListener('click', () => { sfx.tap(); ctx.onExit(); });
    app.querySelector('#to-bosses').addEventListener('click', () => { sfx.tap(); view = 'bosses'; leave(app); render(); });
    app.querySelectorAll('[data-i]').forEach(btn => btn.addEventListener('click', () => {
      sfx.tap();
      showPick(+btn.dataset.i);
    }));
    app.querySelectorAll('.shelf-slot.empty').forEach(r => r.addEventListener('click', () => {
      sfx.no();
      r.classList.remove('shake'); void r.offsetWidth; r.classList.add('shake');
    }));
    app.querySelectorAll('.house-egg-btn').forEach(b => b.addEventListener('click', () => { sfx.tap(); ctx.onHatchEgg(b.dataset.egg); }));
    const roofBtn = app.querySelector('#roof');
    roofBtn.addEventListener('click', () => {
      if (profile.disco) { sfx.tap(); ctx.onParty(); return; }
      if (col.ready) { sfx.tap(); ctx.onDisco(); return; }
      sfx.no();
      roofBtn.classList.remove('shake'); void roofBtn.offsetWidth; roofBtn.classList.add('shake');
      ctx.toast(`Raise all ${col.total} Adults! ⭐⭐⭐`);
    });
    startWalking(app);
  }

  // ==================== Boss House ====================
  function renderBossHouse() {
    if (!Array.isArray(profile.bossesBeaten)) profile.bossesBeaten = [];
    profile.boss = upgradeBoss(profile.boss);
    if (profile.boss && profile.bossesBeaten.includes(profile.boss.id)) profile.boss = null;
    if (!profile.boss) {
      profile.boss = newBoss(profile);
      if (ctx.persist) ctx.persist();
    }
    const beaten = new Set(profile.bossesBeaten);
    const activeBossId = profile.boss?.id || null;
    // Four bosses per floor across three castle levels.
    const tiers = [BOSSES.slice(0, 4), BOSSES.slice(4, 8), BOSSES.slice(8, 12)];

    const bossRow = list => list.map((b, idx) => {
      const isBeaten = beaten.has(b.id);
      const isNext = !isBeaten && b.id === activeBossId;
      const spec = bossSpec(b.id);
      const boss = makeBoss(spec);
      // Defeated bosses lose their crown, look injured with plasters, and trudge around sadly.
      const drawBoss = isBeaten ? { ...boss, outfit: { hat: null, glasses: null, neck: null } } : boss;
      const mood = isBeaten ? 'injured' : 'ok';
      const el = ELEMENTS[SPECIES[b.species].element];
      const startX = 14 + (72 * idx) / 3;
      // "King Ember" → "King" over "Ember", so the whole name fits instead of being cut short.
      const gap = b.name.indexOf(' ');
      const [title, given] = gap > 0 ? [b.name.slice(0, gap), b.name.slice(gap + 1)] : ['', b.name];
      return `
        <button class="walker roaming boss-walker${isBeaten ? ' defeated' : ''}${isNext ? ' next-boss' : ''}" data-boss="${b.id}" data-x="${startX.toFixed(1)}" style="left:${startX.toFixed(1)}%" aria-label="${escapeHtml(b.name)}">
          ${isNext ? `<span class="boss-next-tag">${icon('battle')} Next!</span>` : isBeaten ? `<span class="boss-beaten-tag">✔ ${icon('injured')}</span>` : ''}
          <span class="walker-art">${creatureSVG(drawBoss, mood)}</span>
          <span class="walker-tag boss-tag"><span>${el.icon} ${escapeHtml(title)}</span><span>${escapeHtml(given)}</span></span>
        </button>`;
    }).join('');

    app.innerHTML = `
      <div class="screen house-screen boss-house-screen">
        <button class="icon-btn close-btn corner" id="back" aria-label="Back">✖</button>
        <div class="house-top-right">
          <button class="boss-house-btn my-house-btn" id="to-home" aria-label="My House">${icon('house')}<span>My House</span></button>
        </div>
        <div class="house">
          <div class="roof boss-roof">
            <div class="boss-roof-title">${icon('crown')} Boss House</div>
            <span class="roof-count${beaten.size === 12 ? ' done' : ''}">${icon('trophy')} ${beaten.size}/12</span>
          </div>
          <div class="house-interior boss-interior">
            <div class="floor boss-floor throne-room"><div class="floor-decor">${throneDecor()}</div>${bossRow(tiers[0])}</div>
            <div class="floor boss-floor training-hall"><div class="floor-decor">${trainingDecor()}</div>${bossRow(tiers[1])}</div>
            <div class="floor boss-floor treasure-vault"><div class="floor-decor">${treasureDecor()}</div>${bossRow(tiers[2])}</div>
          </div>
        </div>
      </div>`;

    app.querySelector('#back').addEventListener('click', () => { sfx.tap(); ctx.onExit(); });
    app.querySelector('#to-home').addEventListener('click', () => { sfx.tap(); view = 'home'; leave(app); render(); });
    app.querySelectorAll('[data-boss]').forEach(btn => btn.addEventListener('click', () => {
      const b = BOSSES.find(x => x.id === btn.dataset.boss);
      if (!b) return;
      if (beaten.has(b.id)) {
        sfx.no();
        btn.classList.remove('shake'); void btn.offsetWidth; btn.classList.add('shake');
        ctx.toast(`${b.name}: Ouch! You beat me! 🤕`);
      } else {
        sfx.cast(SPECIES[b.species].element);
        ctx.toast(`${b.name} — Battle me with an Adult! ⚔️`);
      }
    }));
    startWalking(app);
  }

  // ==================== Picking a creature ====================
  // A card with the creature, its name and a short bio that hints at what it likes to train; Play takes it home.
  function closePick() {
    app.querySelector('.pick-overlay')?.remove();
  }

  function showPick(i) {
    const cr = profile.creatures[i];
    if (!cr) return;
    closePick();
    const el = ELEMENTS[SPECIES[cr.species].element];
    const overlay = document.createElement('div');
    overlay.className = 'confirm-overlay pick-overlay';
    overlay.innerHTML = `
      <div class="confirm-card pick-card" style="--el:${el.colour}">
        <button class="icon-btn close-btn pick-close" aria-label="Close">✖</button>
        <div class="pick-art">${creatureSVG(cr, ctx.moodOf(cr))}</div>
        <h2 class="confirm-title">${el.icon} ${escapeHtml(cr.name)}</h2>
        <div class="pick-stars">${starRow(cr.stage + 1, 3)} <span>${STAGE_NAMES[cr.stage]}</span></div>
        <p class="pick-bio">${escapeHtml(bioOf(cr))}</p>
        <button class="big-btn" id="pick-go">${icon('play')} Play!</button>
      </div>`;
    app.querySelector('.house-screen').appendChild(overlay);
    const close = () => { sfx.tap(); overlay.remove(); };
    overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
    overlay.querySelector('.pick-close').addEventListener('click', close);
    overlay.querySelector('#pick-go').addEventListener('click', () => { sfx.tap(); ctx.onPick(i); });
  }

  render();
  return () => {
    stopTimers();
    clearTimeout(resizeTimer);
    window.removeEventListener('resize', onResize);
  };
}
