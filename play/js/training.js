// Training: a menu of three stats, each with a short mini-game that also practises something.
//   Strong: the creature punches a combo on four pads; copy it (memory). Each combo copied charges up a big
//           attack, which it lets go at the punching bag at the end.
//   Fast:   tap the targets in order, 1, 2, 3 or A, B, C (counting, the alphabet, thinking quickly); the
//           creature zips over to each one.
//   Smart:  the creature writes a sum on a chalkboard; add the two small numbers and pick the answer.
// Every try earns 1 to 3 stars, which become stat points (up to the cap on all three stats added up for the
// creature's growth stage). The home screen applies the costs and rewards.

import { STATS, STAT_IDS, SPECIES, TRAIN_CAP, TRAINING as TR, elementOf } from './data.js';
import { sfx } from './sound.js';
import { attackEffects, elementGlow } from './attackFx.js';
import { icon, COIN, starRow } from './icons.js';
import { punchBagSVG } from './sceneArt.js';

const escapeHtml = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

const TOP_CAP = TRAIN_CAP[TRAIN_CAP.length - 1];
const pointsOf = stats => STAT_IDS.reduce((sum, id) => sum + (stats[id] || 0), 0);
const hasTrainedStats = cr => {
  const base = (SPECIES[cr.species] || SPECIES.ember).stats;
  return STAT_IDS.some(id => (cr.stats[id] || 0) !== (base[id] || 0));
};

// Strong's element pads (up to 6, scaled by age band: 3 for 3–4, 4 for 5–6, 5 for 7–8, 6 for 9+).
// Each has its own element picture, soft pastel fill, bright glow (`lit`) and note (sfx.pad).
const PADS = [
  { icon: 'fire',     colour: '#ffd9cc', lit: '#ff7a4d' },
  { icon: 'water',    colour: '#d6e9ff', lit: '#5ca3ff' },
  { icon: 'grass',    colour: '#dcf3cf', lit: '#74d158' },
  { icon: 'electric', colour: '#fff1bf', lit: '#ffd23f' },
  { icon: 'ice',      colour: '#dcf4fc', lit: '#7ad8f5' },
  { icon: 'rock',     colour: '#ebdccc', lit: '#c49368' },
];

// Fast's orders. `at(i)` is the label on the i-th target from the start (i from 0); `wrap`, if any, is how many
// there are before it starts again. `label` is the instruction at the top, so it shows the order without words.
const letter = i => String.fromCharCode(65 + (i % 26));
const ORDERS = {
  count: { label: '1, 2, 3…', at: i => String(i + 1) },
  abc:   { label: 'A, B, C…', at: letter, wrap: 26 },
  twos:  { label: '2, 4, 6…', at: i => String(2 * (i + 1)) },
  fives: { label: '5, 10, 15…', at: i => String(5 * (i + 1)) },
  mix:   { label: '1, A, 2, B…', at: i => (i % 2 ? letter((i - 1) / 2) : String(i / 2 + 1)) },
};
// Each age band's orders are taken in turn (from a random one after loading), so Fast isn't the same every time.
let orderTurn = Math.floor(Math.random() * 6);

// Three distinct educational variants per stat, rotated in turn so every session feels fresh.
const VARIANTS = {
  strength: ['combo', 'heavy', 'pairs'],
  speed:    ['order', 'sort', 'word'],
  brains:   ['sums', 'pattern', 'missing'],
};
const variantTurn = { strength: 0, speed: 0, brains: 0 };

// Word lists for Fast's Quick Word phonics/spelling game, grouped by age band.
const WORDS = {
  toddler: [
    ['🐱', 'CAT'], ['🐶', 'DOG'], ['☀️', 'SUN'], ['🐝', 'BEE'],
    ['🐟', 'FISH'], ['🍎', 'APPLE'], ['⭐', 'STAR'], ['🐸', 'FROG'],
  ],
  little: [
    ['🐱', 'CAT'], ['🐶', 'DOG'], ['☀️', 'SUN'], ['🐝', 'BEE'], ['🎩', 'HAT'],
    ['🐷', 'PIG'], ['🚌', 'BUS'], ['🦊', 'FOX'], ['🐞', 'BUG'], ['☕', 'CUP'],
  ],
  middle: [
    ['🐟', 'FISH'], ['🐸', 'FROG'], ['⭐', 'STAR'], ['🦆', 'DUCK'], ['🎂', 'CAKE'],
    ['🌳', 'TREE'], ['🌙', 'MOON'], ['🐦', 'BIRD'], ['⛵', 'BOAT'], ['🐻', 'BEAR'],
  ],
  big: [
    ['🍎', 'APPLE'], ['🐯', 'TIGER'], ['🐳', 'WHALE'], ['☁️', 'CLOUD'], ['🚂', 'TRAIN'],
    ['❤️', 'HEART'], ['🌱', 'PLANT'], ['🤖', 'ROBOT'], ['👑', 'CROWN'], ['🏖️', 'BEACH'],
  ],
};

/**
 * The training points bar: all three stats side by side in their own colours, measured against the
 * grown-up limit, with the part still locked at this age striped. `lockFrom` (a stage) draws the lock
 * where it was at that stage, ready to slide back when growing up.
 */
export function statBar(stats, stage, lockFrom = stage) {
  const pct = n => Math.min(100, (n / TOP_CAP) * 100);
  const lock = TRAIN_CAP[lockFrom] < TOP_CAP ? `<span class="stat-lock" style="left:${pct(TRAIN_CAP[lockFrom])}%" data-to="${pct(TRAIN_CAP[stage])}"></span>` : '';
  const fills = STAT_IDS.map(id => `<span class="stat-fill stat-${id}" style="width:${pct(stats[id] || 0)}%"></span>`).join('');
  return `<span class="stat-bar">${fills}${lock}</span>`;
}

/**
 * Open the training menu inside the scene.
 * ui: { scene, wrap, creatureEl, cr, age, play, toast, floatText, onFinish({ stat, stars, gain }), onClose(),
 *       onGame(on): called with true when a game starts and false back at the menu, for the music }
 * Returns a function that closes training straight away (used when leaving the screen).
 */
export function openTraining(ui) {
  const { scene, cr } = ui;
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
  const stopTimers = () => { timers.forEach(clearTimeout); timers.clear(); };
  // A game's settings for this player's age band.
  const cfgFor = game => ({ ...TR[game], ...(TR.ages[ui.age] || {})[game] });

  const layer = document.createElement('div');
  layer.className = 'train-layer';
  scene.appendChild(layer);

  function close() {
    stopTimers();
    if (releaseHold) releaseHold();
    resetCreature(0);
    layer.remove();
    ui.onClose();
  }

  // ---------- Menu ----------
  function menu() {
    stopTimers();
    if (ui.onGame) ui.onGame(false); // the menu keeps the home music
    const full = pointsOf(cr.stats) >= TRAIN_CAP[cr.stage];
    const canReset = hasTrainedStats(cr) && typeof ui.onResetStats === 'function';
    layer.innerHTML = `
      <div class="train-menu">
        <button class="icon-btn close-btn train-close" aria-label="Close">✖</button>
        <h2 class="train-title">Train!</h2>
        <div class="train-cards">
          ${STATS.map(s => `
            <button class="train-card" data-stat="${s.id}">
              <span class="train-icon">${s.icon}</span>
              <span class="train-label">${s.label}</span>
              <span class="train-value">${cr.stats[s.id]}</span>
            </button>`).join('')}
        </div>
        <div class="train-bar-row">
          ${statBar(cr.stats, cr.stage)}
          ${canReset ? `<button class="train-reset" id="reset-stats" aria-label="Reset stats">
            <span class="reset-idle">${icon('reset')} Reset</span>
            <span class="reset-price">${COIN} ${TR.resetPrice}</span>
          </button>` : ''}
        </div>
      </div>`;
    layer.querySelector('.train-close').addEventListener('click', () => { sfx.tap(); close(); });
    const resetBtn = layer.querySelector('#reset-stats');
    if (resetBtn) {
      // Resetting undoes a lot of training, so a grown-up has to answer the Parents sum first.
      resetBtn.addEventListener('click', () => {
        const coins = ui.getTokens ? ui.getTokens() : 0;
        if (coins < TR.resetPrice) {
          sfx.no();
          ui.play(resetBtn, 'shake', 350);
          ui.toast(`Need ${TR.resetPrice} coins!`);
          return;
        }
        sfx.tap();
        const doReset = () => {
          if (!layer.isConnected) return;
          sfx.buy();
          ui.onResetStats();
          ui.toast('Stats reset! 🔄');
          menu();
        };
        if (!ui.askGrownUp) { doReset(); return; }
        ui.askGrownUp({
          title: `${icon('reset')} Reset ${escapeHtml(cr.name)}'s stats?`,
          text: `Clears all trained points, for ${COIN} ${TR.resetPrice}.`,
          onPass: doReset,
        });
      });
    }
    layer.querySelectorAll('.train-card').forEach(btn => btn.addEventListener('click', () => {
      const stat = btn.dataset.stat;
      if (full) {
        sfx.no();
        ui.toast(cr.stage < 2 ? 'Max! Grow up for more ⭐' : 'Max! ⭐');
        return;
      }
      if (cr.energy < TR.minEnergy) {
        sfx.no();
        ui.play(ui.creatureEl, 'no', 700);
        ui.toast('Too tired! 😴');
        return;
      }
      sfx.tap();
      countdown(stat);
    }));
  }

  // ---------- 3, 2, 1, Go! ----------
  function countdown(stat) {
    if (ui.onGame) ui.onGame(true); // a game is starting: its soft music
    const info = STATS.find(s => s.id === stat);
    const variant = VARIANTS[stat][variantTurn[stat]++ % VARIANTS[stat].length];
    const orders = cfgFor('speed').orders;
    const order = variant === 'order' ? orders[orderTurn++ % orders.length] : null;
    const title = variant === 'order' ? ORDERS[order].label
      : variant === 'combo' ? 'Copy me!'
      : variant === 'heavy' ? 'Pick the heavier!'
      : variant === 'pairs' ? 'Match pairs!'
      : variant === 'sort' ? 'Catch the match!'
      : variant === 'word' ? (ui.age === 'toddler' ? 'First letter!' : 'Spell it!')
      : variant === 'pattern' ? "What's next?"
      : variant === 'missing' ? (ui.age === 'toddler' ? 'How many?' : 'Find the ?')
      : cfgFor('brains').sums === 'times' ? 'Work it out!' : info.game;
    layer.innerHTML = `<button class="icon-btn close-btn train-close" aria-label="Close">✖</button>
                       <div class="train-hud"><div class="train-instruction">${info.icon} ${title}</div></div>
                       <div class="countdown"></div>`;
    layer.querySelector('.train-close').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); sfx.tap(); close(); });
    const num = layer.querySelector('.countdown');
    const steps = ['3', '2', '1', 'Go!'];
    steps.forEach((s, i) => later(() => {
      num.textContent = s;
      ui.play(num, 'count-pop');
      if (i < 3) sfx.tap(); else sfx.coin();
    }, i * TR.countdownMs));
    later(() => {
      num.remove();
      if (variant === 'combo') strengthGame();
      else if (variant === 'heavy') heavyGame();
      else if (variant === 'pairs') pairsGame();
      else if (variant === 'order') speedGame(order);
      else if (variant === 'sort') sortGame();
      else if (variant === 'word') wordGame();
      else if (variant === 'pattern') patternGame();
      else if (variant === 'missing') missingGame();
      else brainsGame();
    }, steps.length * TR.countdownMs);
  }

  function starsFor(score, cfg) {
    return score >= cfg.threeStars ? 3 : score >= cfg.twoStars ? 2 : 1;
  }

  // A shrinking bar along the top that shows time or questions left.
  function progressBar() {
    const bar = document.createElement('div');
    bar.className = 'train-progress';
    bar.innerHTML = '<div class="train-progress-fill"></div>';
    layer.querySelector('.train-hud').appendChild(bar);
    return bar.firstChild;
  }

  /** Smoothly empty the progress bar over `ms`. */
  function runDown(fill, ms) {
    fill.style.transition = `width ${ms}ms linear`;
    requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = '0%'; }));
  }

  function setScore(html) {
    let el = layer.querySelector('.train-score');
    if (!el) {
      el = document.createElement('div');
      el.className = 'train-score';
      layer.querySelector('.train-hud').appendChild(el);
    }
    el.innerHTML = html;
  }

  // ---------- Moving the creature around during a game ----------
  // The real creature (its .creature-wrap in the scene) is moved with a transform, then put back.
  const wrap = ui.wrap;
  let homeSpot = null; // its own centre-bottom point inside the layer, measured before moving it
  function measureHome() {
    wrap.style.transition = '';
    wrap.style.transform = '';
    const L = layer.getBoundingClientRect();
    const r = wrap.getBoundingClientRect();
    homeSpot = { x: r.left + r.width / 2 - L.left, y: r.bottom - L.top, w: r.width, h: r.height, L };
    return homeSpot;
  }
  /** Put the creature's feet (centre-bottom) at x, y in the layer, at `scale`, gliding over `ms`. */
  function moveCreature(x, y, scale, ms = 0) {
    if (!homeSpot) measureHome();
    wrap.style.transformOrigin = '50% 100%';
    wrap.style.transition = ms ? `transform ${ms}ms cubic-bezier(.3,.8,.4,1)` : 'none';
    wrap.style.transform = `translateX(-50%) translate(${(x - homeSpot.x).toFixed(1)}px, ${(y - homeSpot.y).toFixed(1)}px) scale(${scale})`;
  }
  function resetCreature(ms = 350) {
    ui.creatureEl.classList.remove('zip', 'writing', 'charging');
    if (!homeSpot) return;
    homeSpot = null;
    if (!ms) { wrap.style.transition = ''; wrap.style.transform = ''; wrap.style.transformOrigin = ''; return; }
    wrap.style.transition = `transform ${ms}ms ease-out`;
    wrap.style.transform = '';
    setTimeout(() => { if (!homeSpot) { wrap.style.transition = ''; wrap.style.transformOrigin = ''; } }, ms + 20);
  }

  // While a tapping game runs there are no buttons in the layer that need a click, so the touches themselves
  // are cancelled too: that stops Safari treating fast taps as a double-tap zoom or a scroll. Taps are read
  // from pointerdown, which has already happened by then. Released before the result's OK button appears.
  let releaseHold = null;
  function holdStill() {
    const stop = e => { if (e.cancelable) e.preventDefault(); };
    const opts = { passive: false };
    const types = ['touchstart', 'touchmove', 'touchend', 'dblclick'];
    types.forEach(t => layer.addEventListener(t, stop, opts));
    releaseHold = () => { types.forEach(t => layer.removeEventListener(t, stop, opts)); releaseHold = null; };
    return releaseHold;
  }

  // ---------- Strong: copy the creature's combo on the element pads; each combo copied charges up a big attack ----------
  // Watching a sequence and playing it back trains working memory. The combo gets one punch longer after each
  // one copied and one shorter after a slip, so it stays about as long as this player can manage.
  function strengthGame() {
    const cfg = cfgFor('strength');
    const element = elementOf(cr.species);
    const activePads = PADS.slice(0, Math.max(3, Math.min(PADS.length, cfg.pads || 4)));
    let round = 0;        // combos shown so far
    let right = 0;        // combos copied without a slip
    let length = cfg.shortest;
    let combo = [];       // the pads to punch, in order
    let step = 0;         // how many of them have been copied so far
    let copying = false;  // the player's turn
    const release = holdStill();
    const fill = progressBar();
    setScore(`${icon('strength')} 0`);
    const pill = layer.querySelector('.train-instruction');
    const say = (lead, text) => { pill.innerHTML = `${lead} ${text}`; ui.play(pill, 'bump', 400); };

    const bag = document.createElement('div');
    bag.className = 'punch-bag';
    bag.style.left = '4%';
    bag.innerHTML = `<div class="bag-rope"></div><div class="bag-body">${punchBagSVG()}</div>`;
    layer.appendChild(bag);
    const fxLayer = document.createElement('div');
    fxLayer.className = 'fx-layer';
    layer.appendChild(fxLayer);
    const fx = attackEffects(fxLayer);

    const home = measureHome();
    const L = home.L;
    const hudBottom = layer.querySelector('.train-hud').getBoundingClientRect().bottom - L.top;
    const wide = L.width >= L.height * 1.05;
    const gap = 14;

    // Position the creature and element pads cleanly so bigger pads never overlap the creature or HUD.
    let crX = home.x, crY = home.y, crScale = 1;
    let padSize = cfg.padSize;
    let cols = activePads.length <= 4 ? 2 : 3;
    const pads = document.createElement('div');
    pads.className = 'combo-pads';

    if (wide) {
      // Landscape: shift the punching bag slightly left and move the creature left of centre, leaving plenty
      // of room on the right for big element pads.
      bag.style.left = '4%';
      crX = L.width * 0.34;
      crScale = 0.9;
      moveCreature(crX, crY, crScale, 250);
      const availW = L.width * 0.50 - 24;
      const availH = L.height - hudBottom - 30;
      const rows = Math.ceil(activePads.length / cols);
      padSize = Math.floor(Math.min(cfg.padSize, (availW - gap * (cols - 1)) / cols, (availH - gap * (rows - 1)) / rows));
    } else {
      // Portrait: place the element pads centred below the HUD, and keep the creature below them.
      pads.classList.add('row');
      cols = activePads.length === 4 ? 4 : 3;
      const rows = Math.ceil(activePads.length / cols);
      const availW = L.width - 28;
      const availH = (L.height - hudBottom) * (rows > 1 ? 0.50 : 0.32);
      padSize = Math.floor(Math.min(cfg.padSize, (availW - gap * (cols - 1)) / cols, (availH - gap * (rows - 1)) / rows));
      pads.style.top = `${hudBottom + 14}px`;
      if (rows > 1) {
        const padsBottom = hudBottom + 14 + rows * padSize + gap * (rows - 1);
        const roomBelow = L.height - padsBottom - 8;
        crScale = Math.min(1, Math.max(0.62, roomBelow / (home.h * 0.92)));
        moveCreature(home.x, home.y, crScale, 250);
      }
    }

    // The charge: a glowing ball in the element's colours, held in front of the creature. It grows with every
    // punch copied; a slip loses what that combo had added so far.
    const [light, mid, deep] = elementGlow(element);
    const orbAt = { x: crX - home.w * crScale * 0.36, y: crY - home.h * crScale * 0.45 };
    const orb = document.createElement('div');
    orb.className = 'charge-orb';
    orb.style.left = `${orbAt.x}px`;
    orb.style.top = `${orbAt.y}px`;
    orb.style.background = `radial-gradient(circle, #fff 0 18%, ${light} 30%, ${mid} 52%, ${deep} 64%, rgba(255,255,255,0) 72%)`;
    orb.innerHTML = '<i class="orb-ring"></i>';
    layer.appendChild(orb);
    const charge = () => Math.min(1.25, (right + (copying ? step / combo.length : 0)) / cfg.threeStars);
    const orbScale = () => 0.18 + charge() * 0.9;
    const sizeOrb = () => { orb.style.transform = `translate(-50%, -50%) scale(${orbScale().toFixed(3)})`; };
    sizeOrb();

    const iconPx = Math.round(padSize * 0.56);
    // Laid out as explicit rows (a short last row is centred), never left to flex-wrap: Safari can round the
    // box a fraction of a pixel narrower than two pads and stack them all in one column off the bottom.
    const padHtml = (p, i) => `
      <button class="combo-pad" data-pad="${i}" aria-label="${p.icon}"
        style="width:${padSize}px; height:${padSize}px; font-size:${iconPx}px; --pad:${p.colour}; --lit:${p.lit}">${icon(p.icon)}</button>`;
    const rowCount = Math.ceil(activePads.length / cols);
    pads.innerHTML = Array.from({ length: rowCount }, (_, r) =>
      `<div class="combo-row">${activePads.slice(r * cols, r * cols + cols).map((p, k) => padHtml(p, r * cols + k)).join('')}</div>`).join('');
    if (wide) {
      // Keep the whole block inside the scene, below the HUD.
      const h = rowCount * padSize + gap * (rowCount - 1);
      const mid = hudBottom + (L.height - hudBottom) * 0.5;
      pads.style.top = `${Math.max(hudBottom + h / 2 + 6, Math.min(L.height - h / 2 - 10, mid))}px`;
    }
    layer.appendChild(pads);
    const padList = [...pads.querySelectorAll('.combo-pad')];
    const padEl = i => padList[i];

    // A spark that flies from a pad into the ball.
    function spark(i) {
      const r = padEl(i).getBoundingClientRect();
      const dx = r.left + r.width / 2 - L.left - orbAt.x, dy = r.top + r.height / 2 - L.top - orbAt.y;
      const s = document.createElement('div');
      s.className = 'charge-spark';
      s.style.left = `${orbAt.x}px`;
      s.style.top = `${orbAt.y}px`;
      s.style.background = activePads[i].lit;
      layer.appendChild(s);
      const anim = s.animate([
        { transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(1.4)`, opacity: 1 },
        { transform: 'translate(0px, 0px) scale(0.4)', opacity: 0.3 },
      ], { duration: 320, easing: 'ease-in' });
      anim.onfinish = () => s.remove();
    }

    // Never the same pad twice running: in the creature's go that just looks like one long punch.
    function makeCombo(n) {
      const out = [];
      while (out.length < n) {
        const p = Math.floor(Math.random() * activePads.length);
        if (p !== out[out.length - 1]) out.push(p);
      }
      return out;
    }

    // The creature's go: it punches each pad of the combo in turn, then it's the player's go.
    function show() {
      if (round >= cfg.rounds) { letGo(); return; }
      round++;
      fill.style.width = `${100 - ((round - 1) / cfg.rounds) * 100}%`;
      combo = makeCombo(length);
      step = 0;
      copying = false;
      pads.classList.remove('ready');
      ui.creatureEl.classList.remove('charging');
      say(icon('eyes'), 'Watch!');
      combo.forEach((p, i) => later(() => {
        ui.play(padEl(p), 'lit', cfg.stepMs * 0.7);
        sfx.pad(p);
        ui.play(ui.creatureEl, 'punch', 200);
      }, 700 + i * cfg.stepMs));
      later(() => {
        copying = true;
        pads.classList.add('ready');
        ui.creatureEl.classList.add('charging');
        say(icon('tapHand'), 'Your turn!');
      }, 700 + combo.length * cfg.stepMs);
    }

    pads.addEventListener('pointerdown', e => {
      const btn = e.target.closest('.combo-pad');
      if (!btn) return;
      e.preventDefault();
      if (!copying) return;
      const p = +btn.dataset.pad;
      if (p !== combo[step]) { slip(btn); return; }
      step++;
      ui.play(btn, 'lit', 250);
      sfx.pad(p);
      spark(p);
      sizeOrb();
      if (step === combo.length) copied();
    });

    function copied() {
      copying = false;
      right++;
      length = Math.min(cfg.longest, length + 1);
      setScore(`${icon('strength')} ${right}`);
      pads.classList.remove('ready');
      ui.creatureEl.classList.remove('charging');
      sizeOrb();
      later(() => {
        sfx.ding();
        ui.play(ui.creatureEl, 'jump', 500);
        // Each star reached makes the ball glow brighter.
        if (right === cfg.twoStars || right === cfg.threeStars) {
          orb.classList.toggle('two', right >= cfg.twoStars);
          orb.classList.toggle('three', right >= cfg.threeStars);
          ui.floatText(starRow(right >= cfg.threeStars ? 3 : 2), '#e0663a');
        }
      }, 250);
      later(show, 1200);
    }

    // A slip: a gentle "no", the pad it should have been lights up, and what this combo had added fizzles away.
    function slip(btn) {
      const want = combo[step];
      copying = false;
      length = Math.max(cfg.shortest, length - 1);
      pads.classList.remove('ready');
      ui.creatureEl.classList.remove('charging');
      sfx.no();
      ui.play(btn, 'shake', 400);
      sizeOrb();
      later(() => { ui.play(padEl(want), 'lit', 700); sfx.pad(want); }, 450);
      later(show, 1800);
    }

    // After the last combo, let it go: the ball flies at the bag and bursts.
    function letGo() {
      say(icon('pow'), 'Pow!');
      pads.classList.add('gone');
      const b = bag.querySelector('.bag-body').getBoundingClientRect();
      const to = { x: b.left + b.width / 2 - L.left, y: b.top + b.height / 2 - L.top };
      const big = right >= cfg.twoStars;
      sfx.cast(element);
      ui.play(ui.creatureEl, 'jump', 500);
      const sc = orbScale();
      const flight = orb.animate([
        { transform: `translate(-50%, -50%) scale(${sc})` },
        { transform: `translate(-50%, -50%) translate(${(to.x - orbAt.x).toFixed(1)}px, ${(to.y - orbAt.y).toFixed(1)}px) scale(${sc * 0.8})` },
      ], { duration: 320, easing: 'ease-in', fill: 'forwards' });
      flight.onfinish = () => {
        orb.remove();
        fx.burst(element, to, 160 + charge() * 200, big);
        if (big) { sfx.superHit(); fx.shake(scene); } else sfx.hit();
        bag.classList.add('bag-fly');
      };
      later(() => {
        release();
        bag.remove();
        fxLayer.remove();
        pads.remove();
        result('strength', starsFor(right, cfg));
      }, 1100);
    }

    show();
  }

  // ---------- Fast: tap the targets in order (1, 2, 3… or A, B, C…); the creature zips over to each one ----------
  // Finding the next one among the others, quickly, practises counting, the alphabet and thinking fast. A wrong
  // tap just wobbles; the one to find pulses after a wrong tap, or after a while without one.
  function speedGame(order) {
    const cfg = cfgFor('speed');
    const ord = ORDERS[order] || ORDERS.count;
    const wrap = cfg.upTo || ord.wrap || Infinity;
    const s = cfg.size;
    let hits = 0;
    let next = 0;       // how far along the order the target to tap next is
    let setStart = 0;   // where along the order the targets on screen began
    let targets = [];   // the targets still on screen
    let running = true;
    let hintTimer = null;
    const release = holdStill();
    runDown(progressBar(), cfg.durationMs);
    setScore(`${icon('speed')} 0`);

    // The creature shrinks a little so it can dash about, and starts where it is.
    const home = measureHome();
    const L = home.L;
    const small = Math.min(0.5, (s * 1.9) / home.h);
    const height = home.h * small;
    let at = { x: home.x, y: home.y };
    moveCreature(at.x, at.y, small, 250);
    ui.creatureEl.classList.add('zip');

    // A streak from where it was to where it is going.
    function trail(from, to) {
      const t = document.createElement('div');
      t.className = 'zip-trail';
      const dx = to.x - from.x, dy = to.y - from.y;
      t.style.left = `${from.x}px`;
      t.style.top = `${from.y - height * 0.45}px`;
      t.style.width = `${Math.hypot(dx, dy).toFixed(1)}px`;
      t.style.transform = `rotate(${Math.atan2(dy, dx).toFixed(3)}rad)`;
      layer.appendChild(t);
      later(() => t.remove(), 380);
    }

    // Targets keep clear of the instructions and score at the top...
    const hud = layer.querySelector('.train-hud').getBoundingClientRect();
    const hudLeft = hud.left - L.left - 12, hudRight = hud.right - L.left + 12, hudBottom = hud.bottom - L.top + 8;

    /** Spots (top-left corners) for up to n targets, apart from each other, squeezing closer if they don't fit. */
    function spots(n) {
      const maxX = Math.max(10, L.width - s - 10), maxY = Math.max(10, L.height - s - 10);
      const out = [];
      for (let gap = 1.3; out.length < n && gap > 0.6; gap -= 0.15) {
        for (let tries = 0; out.length < n && tries < 150; tries++) {
          const x = 10 + Math.random() * (maxX - 10), y = 10 + Math.random() * (maxY - 10);
          // (x < 105: the close button in the top left corner, as the other target games do.)
          const onHud = y < hudBottom && ((x + s > hudLeft && x < hudRight) || x < 105);
          // ...and of the creature, so it can be seen dashing off.
          const onCreature = Math.hypot(x + s / 2 - at.x, y + s / 2 - (at.y - height * 0.45)) < (s + height) * 0.45;
          if (!onHud && !onCreature && out.every(o => Math.hypot(o.x - x, o.y - y) > s * gap)) out.push({ x, y });
        }
      }
      if (!out.length) out.push({ x: 10, y: maxY });
      return out;
    }

    // The next few in the order. A set stops at the end (Z, or 10 for the little ones), which starts the next.
    function deal() {
      const n = Math.min(cfg.set, wrap - (next % wrap));
      setStart = next;
      targets = spots(n).map((p, k) => {
        const i = next + k;
        const text = ord.at(i % wrap);
        const num = +text;
        // Counting dots in rows of five (6 to 10 make a second row), each row only as wide as its dots.
        const dots = cfg.dots && num >= 1 && num <= 10
          ? `<span class="dash-dots" style="grid-template-columns: repeat(${Math.min(num, 5)}, 11px)">${'<i></i>'.repeat(num)}</span>` : '';
        const t = document.createElement('button');
        t.className = `dash-target pop-in${text.length > 2 ? ' long' : ''}${dots ? ' dotty' : ''}`;
        t.dataset.i = i;
        t.style.cssText = `left:${p.x.toFixed(1)}px; top:${p.y.toFixed(1)}px; width:${s}px; height:${s}px; animation-delay:${k * 70}ms`;
        t.innerHTML = `<span class="dash-label">${text}</span>${dots}`;
        // Drop the pop-in once done, or it would play again after a wobble.
        t.addEventListener('animationend', () => { t.classList.remove('pop-in'); t.style.animationDelay = ''; }, { once: true });
        layer.appendChild(t);
        return t;
      });
      sfx.pop();
      waitForHint();
    }

    function hint() {
      const t = targets.find(x => +x.dataset.i === next);
      if (t) t.classList.add('hint');
    }
    function waitForHint() {
      if (hintTimer) { clearTimeout(hintTimer); timers.delete(hintTimer); }
      hintTimer = later(hint, cfg.hintMs);
    }

    layer.addEventListener('pointerdown', onTap);
    function onTap(e) {
      const t = e.target.closest('.dash-target');
      if (!t || !running) return;
      e.preventDefault();
      if (+t.dataset.i !== next) {
        sfx.no();
        ui.play(t, 'shake', 400);
        hint();
        return;
      }
      const place = next - setStart; // 0 for the first of this set, 1 for the next...
      next++;
      hits++;
      setScore(`${icon('speed')} ${hits}`);
      sfx.whoosh();
      targets = targets.filter(x => x !== t);
      t.classList.add('gone');
      const box = { x: parseFloat(t.style.left), y: parseFloat(t.style.top) };
      const spot = { x: box.x + s / 2, y: box.y + s * 0.95 };
      trail(at, spot);
      at = spot;
      moveCreature(spot.x, spot.y, small, 170);
      ui.play(ui.creatureEl, 'zip-hop', 400);
      later(() => {
        t.remove();
        sfx.star(place); // a note a step higher for each one in the set
        const boom = document.createElement('div');
        boom.className = 'target-hit';
        boom.innerHTML = icon('pow');
        boom.style.left = `${box.x}px`;
        boom.style.top = `${box.y}px`;
        boom.style.width = boom.style.height = `${s}px`;
        layer.appendChild(boom);
        later(() => boom.remove(), 400);
      }, 160);
      if (targets.length) waitForHint();
      else later(() => { if (running) deal(); }, 400);
    }

    deal();
    later(() => {
      running = false;
      layer.removeEventListener('pointerdown', onTap);
      release();
      targets.forEach(t => t.remove());
      result('speed', starsFor(hits, cfg));
    }, cfg.durationMs);
  }

  // ---------- Smart: in the classroom, the creature writes a sum on the board; pick the answer from three ----------
  function brainsGame() {
    const cfg = cfgFor('brains');
    let asked = 0;
    let right = 0;
    const fill = progressBar();
    setScore(`${icon('brains')} 0`);
    const panel = document.createElement('div');
    panel.className = 'quiz classroom';
    layer.appendChild(panel);
    fitPanel(panel);

    // The creature stands at the side of the board, a little smaller, holding a stick of chalk.
    // Side by side when the iPad is on its side; in portrait the board and answers go across the top and the
    // creature stands underneath, to the left.
    const home = measureHome();
    const L = home.L;
    const tall = L.height > L.width * 1.05;
    panel.classList.toggle('tall', tall);
    const colW = L.width * 0.33;
    const drawn = [0.68, 0.84, 1][cr.stage]; // babies and kids are drawn smaller inside the same box
    const scale = Math.min(0.9, (tall
      ? Math.min((L.height * 0.4) / home.h, (L.width * 0.5) / home.w)
      : Math.min((colW * 0.95) / home.w, (L.height * 0.62) / home.h)) / drawn);
    const feet = { x: tall ? L.width * 0.3 : colW * 0.52, y: L.height - 6 };
    moveCreature(feet.x, feet.y, scale, 400);
    const chalk = document.createElement('div');
    chalk.className = 'chalk';
    const body = scale * drawn;
    chalk.style.left = `${feet.x + home.w * body * 0.36}px`;
    chalk.style.top = `${feet.y - home.h * body * 0.5}px`;
    layer.appendChild(chalk);

    // Counting dots under each number, in rows of five, for kids still learning to add. Each group is only
    // as wide as its dots, so small numbers sit snugly either side of the plus instead of off to one side.
    const dots = (n, cls) => `<span class="quiz-dots ${cls}" style="grid-template-columns: repeat(${Math.max(1, Math.min(n, 5))}, 16px)">${'<i></i>'.repeat(n)}</span>`;

    // A times sum drawn as rows of dots, the smaller number down the side (5 × 7 is 5 rows of 7) so it is
    // never more than 5 rows and fits on the board. Past 50 there are too many dots to count, so it's left out.
    const grid = (a, b) => {
      if (a * b > 50) return '';
      const rows = Math.min(a, b), cols = Math.max(a, b);
      const [size, gap] = rows > 3 ? [7, 2] : [14, 4];
      const row = `<span class="quiz-dots qb" style="grid-template-columns: repeat(${cols}, ${size}px); gap: ${gap}px">${`<i style="width:${size}px;height:${size}px"></i>`.repeat(cols)}</span>`;
      return `<span class="quiz-rows" style="gap: ${gap}px">${row.repeat(rows)}</span>`;
    };

    const roll = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));

    /** The next sum for this age band: { a, b, times, answer, options } with three different options. */
    function question() {
      let a, b, times = false;
      if (cfg.sums === 'upTo5') {
        // Tiny sums for 3–4 year olds: totals from 2 to 5, with counting dots on both sides.
        const total = roll(2, 5);
        a = roll(1, total - 1);
        b = total - a;
      } else if (cfg.sums === 'upTo10') {
        // Totals from 1 to 10, split any way, so 10 + 0 and 9 + 1 both come up.
        const total = roll(1, 10);
        a = roll(0, total);
        b = total - a;
      } else if (cfg.sums === 'times' && Math.random() < cfg.timesShare) {
        times = true;
        const table = cfg.tables[roll(0, cfg.tables.length - 1)];
        const other = roll(1, 10);
        [a, b] = Math.random() < 0.5 ? [table, other] : [other, table];
      } else {
        a = roll(cfg.minAddend || 1, cfg.maxAddend);
        b = roll(cfg.minAddend || 1, cfg.maxAddend);
      }
      const answer = times ? a * b : a + b;
      const options = new Set([answer]);
      if (times) {
        // One row more or one row fewer: the mistakes kids really make with times tables.
        for (const n of shuffle([a * (b - 1), a * (b + 1), (a - 1) * b, (a + 1) * b]).concat([answer + 1, answer + 2])) {
          if (options.size < 3 && n > 0) options.add(n);
        }
      } else {
        // Two wrong answers close to the right one, so guessing by size doesn't work.
        // They stay inside the answers this band can have, so none is an obvious odd one out.
        const [lo, hi] = cfg.near || [1, 3];
        const least = cfg.sums === 'upTo5' ? 1 : cfg.sums === 'upTo10' ? 0 : 2 * (cfg.minAddend || 1);
        const most = cfg.sums === 'upTo5' ? 6 : cfg.sums === 'upTo10' ? 10 : 2 * cfg.maxAddend;
        while (options.size < 3) {
          const near = answer + (Math.random() < 0.5 ? -1 : 1) * roll(lo, hi);
          if (near >= least && near <= most) options.add(near);
        }
      }
      return { a, b, times, answer, options };
    }

    /** The creature scribbles for a moment: chalk wiggles, creature leans in, chalky scratching. */
    function write(ms = 700) {
      sfx.chalk(ms / 1000);
      ui.play(ui.creatureEl, 'writing', ms);
      ui.play(chalk, 'scribble', ms);
    }

    function ask() {
      if (asked >= cfg.questions) {
        later(() => { chalk.remove(); result('brains', starsFor(right, cfg)); }, 300);
        return;
      }
      asked++;
      fill.style.width = `${100 - ((asked - 1) / cfg.questions) * 100}%`;
      const qn = question();
      const sum = qn.answer;
      const shuffled = [...qn.options].sort(() => Math.random() - 0.5);
      // Dots under additions only up to 10 + 10: more rows than that push the answers off the bottom, and
      // the 9+ players who get bigger numbers don't need to count dots.
      const help = qn.times
        ? `<div class="quiz-help times chalk-in">${grid(qn.a, qn.b)}</div>`
        : Math.max(qn.a, qn.b) > 10 ? ''
        : `<div class="quiz-help chalk-in">${dots(qn.a, 'qa')}<span class="quiz-plus">+</span>${dots(qn.b, 'qb')}</div>`;
      panel.innerHTML = `
        <div class="chalkboard">
          <div class="quiz-sum chalk-in"><span class="qa">${qn.a}</span> ${qn.times ? '×' : '+'} <span class="qb">${qn.b}</span> = <span class="quiz-q">?</span> <span class="chalk-tick waiting">✓</span></div>
          ${help}
          <div class="chalk-tray"></div>
        </div>
        <div class="quiz-answers">${shuffled.map(n => `<button class="quiz-btn${n >= 100 ? ' long' : ''}" data-n="${n}">${n}</button>`).join('')}</div>`;
      write(700);
      reserveAnswer(panel, sum);
      let answered = false;
      panel.querySelectorAll('.quiz-btn').forEach(btn => btn.addEventListener('pointerdown', e => {
        e.preventDefault();
        if (answered) return;
        answered = true;
        const correct = panel.querySelector(`.quiz-btn[data-n="${sum}"]`);
        const q = panel.querySelector('.quiz-q');
        q.textContent = sum;
        q.classList.add('chalk-in');
        write(450);
        if (+btn.dataset.n === sum) {
          right++;
          setScore(`${icon('brains')} ${right}`);
          later(() => { sfx.ding(); showTick(panel); }, 300);
          btn.classList.add('right');
          later(() => ui.play(ui.creatureEl, 'jump', 500), 450);
          later(ask, 1100);
        } else {
          // Gentle: show which one was right, then carry on.
          sfx.no();
          ui.play(btn, 'shake', 400);
          btn.classList.add('wrong');
          correct.classList.add('right');
          later(ask, 1700);
        }
      }));
    }
    ask();
  }

  // ---------- Helpers shared by the extra training variants ----------
  const roll = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
  const shuffle = arr => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  // On a short screen (a Fire tablet on its side, or a phone) the board and the row of answers can be taller
  // than the scene, which pushed the answers out of the bottom. Whenever the panel's contents change, shrink
  // the whole panel just enough to fit (never below 60%). Taps still land correctly on a transformed button.
  function fitPanel(panel) {
    const fit = () => {
      if (!panel.isConnected) return;
      panel.style.transform = '';
      const boxes = [...panel.children].map(k => k.getBoundingClientRect()).filter(r => r.height);
      if (!boxes.length) return;
      const need = Math.max(...boxes.map(r => r.bottom)) - Math.min(...boxes.map(r => r.top)) + 10; // + shadows
      const k = panel.clientHeight / need;
      if (k >= 1) return;
      panel.style.transformOrigin = panel.classList.contains('tall') ? '50% 0' : '50% 50%';
      panel.style.transform = `scale(${Math.max(0.6, k).toFixed(3)})`;
    };
    new MutationObserver(() => requestAnimationFrame(fit)).observe(panel, { childList: true, subtree: true });
    requestAnimationFrame(fit);
  }

  // Keep room for the answer where the "?" is, so writing it in never makes the chalkboard grow.
  function reserveAnswer(panel, answerHtml) {
    const q = panel.querySelector('.quiz-q');
    if (!q) return;
    const ask = q.innerHTML;
    q.innerHTML = answerHtml;
    const w = q.getBoundingClientRect().width;
    q.innerHTML = ask;
    // In ems, so it still fits if the board's text size settles after this (it can on the first question).
    q.style.minWidth = `${(w / parseFloat(getComputedStyle(q).fontSize) + 0.12).toFixed(3)}em`;
  }

  // The ✓ sits hidden on the board from the start, so showing it never makes the chalkboard grow.
  function showTick(panel) {
    const t = panel.querySelector('.chalk-tick.waiting');
    if (t) { t.classList.remove('waiting'); t.classList.add('chalk-in'); }
  }

  // Helper to place the creature in the classroom beside/below the chalkboard (used by all 3 Smart games).
  function classroomSetup() {
    const panel = document.createElement('div');
    panel.className = 'quiz classroom';
    layer.appendChild(panel);
    fitPanel(panel);
    const home = measureHome();
    const L = home.L;
    const tall = L.height > L.width * 1.05;
    panel.classList.toggle('tall', tall);
    const colW = L.width * 0.33;
    const drawn = [0.68, 0.84, 1][cr.stage];
    const scale = Math.min(0.9, (tall
      ? Math.min((L.height * 0.4) / home.h, (L.width * 0.5) / home.w)
      : Math.min((colW * 0.95) / home.w, (L.height * 0.62) / home.h)) / drawn);
    const feet = { x: tall ? L.width * 0.3 : colW * 0.52, y: L.height - 6 };
    moveCreature(feet.x, feet.y, scale, 400);
    const chalk = document.createElement('div');
    chalk.className = 'chalk';
    const body = scale * drawn;
    chalk.style.left = `${feet.x + home.w * body * 0.36}px`;
    chalk.style.top = `${feet.y - home.h * body * 0.5}px`;
    layer.appendChild(chalk);
    const write = (ms = 650) => {
      sfx.chalk(ms / 1000);
      ui.play(ui.creatureEl, 'writing', ms);
      ui.play(chalk, 'scribble', ms);
    };
    return { panel, chalk, write };
  }

  // ---------- Strong Variant 2: Heavy Lifter (compare numbers / sums and lift the heavier weight) ----------
  function heavyGame() {
    const cfg = cfgFor('strength');
    const age = ui.age;
    let asked = 0;
    let right = 0;
    const fill = progressBar();
    setScore(`${icon('strength')} 0`);
    const stage = document.createElement('div');
    stage.className = 'heavy-stage';
    layer.appendChild(stage);

    function makeWeight() {
      let pair;
      if (age === 'toddler') {
        const a = roll(1, 8), b = a + roll(1, Math.min(4, 9 - a));
        pair = [{ text: String(a), val: a, dots: a }, { text: String(b), val: b, dots: b }];
      } else if (age === 'little') {
        const a = roll(2, 16), b = a + roll(1, Math.min(5, 20 - a));
        pair = [
          { text: String(a), val: a, dots: a <= 10 ? a : 0 },
          { text: String(b), val: b, dots: b <= 10 ? b : 0 },
        ];
      } else if (age === 'middle') {
        const x = roll(2, 9), y = roll(2, 9), sum = x + y;
        const d = roll(1, 3);
        const other = (sum - d >= 3 && Math.random() < 0.5) ? sum - d : sum + d;
        pair = [{ text: `${x} + ${y}`, val: sum, dots: 0 }, { text: String(other), val: other, dots: 0 }];
      } else {
        // 9+: compare a multiplication against a strictly different number or sum (never equal).
        const t = [2, 3, 4, 5, 6][roll(0, 4)], m = roll(2, 9), prod = t * m;
        const d = roll(1, 4);
        const other = (prod - d >= 4 && Math.random() < 0.5) ? prod - d : prod + d;
        const otherText = Math.random() < 0.5 ? String(other) : `${Math.floor(other / 2)} + ${Math.ceil(other / 2)}`;
        pair = [{ text: `${t} × ${m}`, val: prod, dots: 0 }, { text: otherText, val: other, dots: 0 }];
      }
      // Safety net: the two weights must always have strictly different values.
      if (pair[0].val === pair[1].val) {
        const v = pair[1].val + 1;
        pair[1] = { text: String(v), val: v, dots: pair[1].dots ? Math.min(10, v) : 0 };
      }
      return shuffle(pair);
    }

    function nextRound() {
      if (asked >= cfg.rounds) {
        later(() => { stage.remove(); result('strength', starsFor(right, cfg)); }, 350);
        return;
      }
      asked++;
      fill.style.width = `${100 - ((asked - 1) / cfg.rounds) * 100}%`;
      const pair = makeWeight();
      const bigger = pair[0].val > pair[1].val ? 0 : 1;
      stage.innerHTML = pair.map((w, idx) => `
        <button class="barbell-btn" data-idx="${idx}">
          <span class="barbell-plate">
            <span class="barbell-num${w.text.length > 3 ? ' expr' : ''}">${w.text}</span>
            ${w.dots ? `<span class="dash-dots" style="grid-template-columns: repeat(${Math.min(w.dots, 5)}, 11px)">${'<i></i>'.repeat(w.dots)}</span>` : ''}
          </span>
        </button>`).join('');
      let answered = false;
      stage.querySelectorAll('.barbell-btn').forEach(btn => btn.addEventListener('pointerdown', e => {
        e.preventDefault();
        if (answered) return;
        answered = true;
        const pick = +btn.dataset.idx;
        const winnerBtn = stage.querySelector(`.barbell-btn[data-idx="${bigger}"]`);
        if (pick === bigger) {
          right++;
          setScore(`${icon('strength')} ${right}`);
          sfx.ding();
          btn.classList.add('right', 'lift');
          ui.play(ui.creatureEl, 'jump', 500);
          later(nextRound, 950);
        } else {
          sfx.no();
          btn.classList.add('wrong');
          ui.play(btn, 'shake', 400);
          winnerBtn.classList.add('right');
          later(nextRound, 1450);
        }
      }));
    }
    nextRound();
  }

  // ---------- Strong Variant 3: Power Match (memory pairs with element weight plates) ----------
  function pairsGame() {
    const cfg = cfgFor('strength');
    const pairs = cfg.pairs || 4;
    const deck = shuffle([...PADS.slice(0, pairs), ...PADS.slice(0, pairs)]);
    let matched = 0;
    let tries = 0;
    let first = null;
    let locked = false;
    const fill = progressBar();
    setScore(`${icon('strength')} 0/${pairs}`);

    const home = measureHome();
    const L = home.L;
    moveCreature(home.x, home.y, 0.58, 250);

    const grid = document.createElement('div');
    grid.className = `pairs-grid cols-${pairs <= 2 ? 2 : pairs === 3 ? 3 : pairs === 4 ? 4 : 5}`;
    grid.innerHTML = deck.map((p, i) => `
      <button class="pair-card" data-i="${i}" style="--pad:${p.colour}; --lit:${p.lit}" aria-label="Card">
        <span class="pair-back">${icon('strength')}</span>
        <span class="pair-front">${icon(p.icon)}</span>
      </button>`).join('');
    layer.appendChild(grid);

    grid.addEventListener('pointerdown', e => {
      const card = e.target.closest('.pair-card');
      if (!card || locked || card.classList.contains('flipped') || card.classList.contains('matched')) return;
      e.preventDefault();
      sfx.tap();
      card.classList.add('flipped');
      if (!first) { first = card; return; }
      tries++;
      const a = deck[+first.dataset.i], b = deck[+card.dataset.i];
      if (a.icon === b.icon) {
        matched++;
        first.classList.add('matched');
        card.classList.add('matched');
        first = null;
        setScore(`${icon('strength')} ${matched}/${pairs}`);
        fill.style.width = `${100 - (matched / pairs) * 100}%`;
        sfx.ding();
        ui.play(ui.creatureEl, 'jump', 450);
        if (matched >= pairs) {
          const stars = tries <= pairs + Math.ceil(pairs * 0.6) ? 3 : tries <= pairs * 2 + 1 ? 2 : 1;
          later(() => { grid.remove(); result('strength', stars); }, 700);
        }
      } else {
        locked = true;
        const prev = first;
        first = null;
        later(() => sfx.no(), 180);
        later(() => {
          prev.classList.remove('flipped');
          card.classList.remove('flipped');
          locked = false;
        }, 720);
      }
    });
  }

  // ---------- Fast Variant 2: Element / Quick Sort (dash to targets that match the category) ----------
  function sortGame() {
    const cfg = cfgFor('speed');
    const age = ui.age;
    const s = cfg.size;
    let hits = 0;
    let running = true;
    let targets = [];
    let hintTimer = null;
    const release = holdStill();
    runDown(progressBar(), cfg.durationMs);
    setScore(`${icon('speed')} 0`);

    // Pick a category appropriate for this age band.
    let rule;
    if (age === 'toddler') {
      const el = PADS[roll(0, 3)];
      rule = {
        label: `Catch ${icon(el.icon)}!`,
        makeGood: () => ({ html: icon(el.icon), good: true }),
        makeBad: () => {
          const others = PADS.filter(p => p.icon !== el.icon);
          return { html: icon(others[roll(0, others.length - 1)].icon), good: false };
        },
      };
    } else if (age === 'little') {
      const wantLetters = Math.random() < 0.5;
      rule = wantLetters ? {
        label: 'Catch A, B, C!',
        makeGood: () => ({ html: letter(roll(0, 15)), good: true }),
        makeBad: () => ({ html: String(roll(1, 9)), good: false }),
      } : {
        label: 'Catch 1, 2, 3!',
        makeGood: () => ({ html: String(roll(1, 9)), good: true }),
        makeBad: () => ({ html: letter(roll(0, 15)), good: false }),
      };
    } else if (age === 'middle') {
      const wantEven = Math.random() < 0.5;
      const vowels = ['A', 'E', 'I', 'O', 'U'];
      const cons = ['B', 'C', 'D', 'F', 'G', 'H', 'K', 'M', 'P', 'R', 'S', 'T'];
      rule = wantEven ? {
        label: 'Catch Even (2, 4, 6…)',
        makeGood: () => ({ html: String(roll(1, 10) * 2), good: true }),
        makeBad: () => ({ html: String(roll(0, 9) * 2 + 1), good: false }),
      } : {
        label: 'Catch Vowels (A E I O U)',
        makeGood: () => ({ html: vowels[roll(0, vowels.length - 1)], good: true }),
        makeBad: () => ({ html: cons[roll(0, cons.length - 1)], good: false }),
      };
    } else {
      const step = Math.random() < 0.5 ? 5 : 3;
      rule = {
        label: `Catch ×${step} (${step}, ${step * 2}, ${step * 3}…)`,
        makeGood: () => ({ html: String(roll(1, 10) * step), good: true }),
        makeBad: () => {
          let n = roll(2, step * 10);
          while (n % step === 0) n++;
          return { html: String(n), good: false };
        },
      };
    }
    layer.querySelector('.train-instruction').innerHTML = `${icon('speed')} ${rule.label}`;

    const home = measureHome();
    const L = home.L;
    const small = Math.min(0.5, (s * 1.9) / home.h);
    const height = home.h * small;
    let at = { x: home.x, y: home.y };
    moveCreature(at.x, at.y, small, 250);
    ui.creatureEl.classList.add('zip');

    function trail(from, to) {
      const t = document.createElement('div');
      t.className = 'zip-trail';
      const dx = to.x - from.x, dy = to.y - from.y;
      t.style.left = `${from.x}px`;
      t.style.top = `${from.y - height * 0.45}px`;
      t.style.width = `${Math.hypot(dx, dy).toFixed(1)}px`;
      t.style.transform = `rotate(${Math.atan2(dy, dx).toFixed(3)}rad)`;
      layer.appendChild(t);
      later(() => t.remove(), 380);
    }

    const hud = layer.querySelector('.train-hud').getBoundingClientRect();
    const hudLeft = hud.left - L.left - 12, hudRight = hud.right - L.left + 12, hudBottom = hud.bottom - L.top + 8;

    function spots(n) {
      const maxX = Math.max(10, L.width - s - 10), maxY = Math.max(10, L.height - s - 10);
      const out = [];
      for (let gap = 1.3; out.length < n && gap > 0.6; gap -= 0.15) {
        for (let tries = 0; out.length < n && tries < 150; tries++) {
          const x = 10 + Math.random() * (maxX - 10), y = 10 + Math.random() * (maxY - 10);
          const onHud = y < hudBottom && ((x + s > hudLeft && x < hudRight) || x < 105);
          const onCr = Math.hypot(x + s / 2 - at.x, y + s / 2 - (at.y - height * 0.45)) < (s + height) * 0.45;
          if (!onHud && !onCr && out.every(o => Math.hypot(o.x - x, o.y - y) > s * gap)) out.push({ x, y });
        }
      }
      if (!out.length) out.push({ x: 10, y: maxY });
      return out;
    }

    function deal() {
      targets.forEach(t => t.remove());
      const n = Math.max(4, cfg.set);
      const goodCount = Math.max(2, Math.floor(n / 2));
      const items = shuffle([
        ...Array.from({ length: goodCount }, () => rule.makeGood()),
        ...Array.from({ length: n - goodCount }, () => rule.makeBad()),
      ]);
      targets = spots(n).map((p, k) => {
        const it = items[k] || rule.makeGood();
        const t = document.createElement('button');
        t.className = 'dash-target pop-in sort-target';
        t.dataset.good = it.good ? '1' : '0';
        t.style.cssText = `left:${p.x.toFixed(1)}px; top:${p.y.toFixed(1)}px; width:${s}px; height:${s}px; animation-delay:${k * 60}ms`;
        t.innerHTML = `<span class="dash-label">${it.html}</span>`;
        t.addEventListener('animationend', () => { t.classList.remove('pop-in'); t.style.animationDelay = ''; }, { once: true });
        layer.appendChild(t);
        return t;
      });
      sfx.pop();
      waitHint();
    }

    function hint() {
      const t = targets.find(x => x.dataset.good === '1');
      if (t) t.classList.add('hint');
    }
    function waitHint() {
      if (hintTimer) { clearTimeout(hintTimer); timers.delete(hintTimer); }
      hintTimer = later(hint, cfg.hintMs);
    }

    layer.addEventListener('pointerdown', onTap);
    function onTap(e) {
      const t = e.target.closest('.dash-target');
      if (!t || !running) return;
      e.preventDefault();
      if (t.dataset.good !== '1') {
        sfx.no();
        ui.play(t, 'shake', 400);
        hint();
        return;
      }
      hits++;
      setScore(`${icon('speed')} ${hits}`);
      sfx.whoosh();
      targets = targets.filter(x => x !== t);
      t.classList.add('gone');
      const box = { x: parseFloat(t.style.left), y: parseFloat(t.style.top) };
      const spot = { x: box.x + s / 2, y: box.y + s * 0.95 };
      trail(at, spot);
      at = spot;
      moveCreature(spot.x, spot.y, small, 170);
      ui.play(ui.creatureEl, 'zip-hop', 400);
      later(() => { t.remove(); sfx.star(hits % 10); }, 150);
      if (targets.some(x => x.dataset.good === '1')) waitHint();
      else later(() => { if (running) deal(); }, 350);
    }

    deal();
    const starCfg = { twoStars: Math.max(3, Math.round(cfg.twoStars * 0.65)), threeStars: Math.max(5, Math.round(cfg.threeStars * 0.65)) };
    later(() => {
      running = false;
      layer.removeEventListener('pointerdown', onTap);
      release();
      targets.forEach(t => t.remove());
      result('speed', starsFor(hits, starCfg));
    }, cfg.durationMs);
  }

  // ---------- Fast Variant 3: Quick Word (phonics & spelling while zipping to letters) ----------
  function wordGame() {
    const cfg = cfgFor('speed');
    const age = ui.age;
    const s = cfg.size;
    const pool = shuffle(WORDS[age] || WORDS.middle);
    const totalWords = age === 'toddler' ? 4 : 3;
    let wordIdx = 0;
    let pos = 0;
    let mistakes = 0;
    let targets = [];
    let hintTimer = null;
    const release = holdStill();
    const fill = progressBar();
    setScore(`${icon('speed')} 0/${totalWords}`);
    const pill = layer.querySelector('.train-instruction');

    const home = measureHome();
    const L = home.L;
    const small = Math.min(0.48, (s * 1.8) / home.h);
    const height = home.h * small;
    let at = { x: home.x, y: home.y };
    moveCreature(at.x, at.y, small, 250);
    ui.creatureEl.classList.add('zip');

    function trail(from, to) {
      const t = document.createElement('div');
      t.className = 'zip-trail';
      const dx = to.x - from.x, dy = to.y - from.y;
      t.style.left = `${from.x}px`;
      t.style.top = `${from.y - height * 0.45}px`;
      t.style.width = `${Math.hypot(dx, dy).toFixed(1)}px`;
      t.style.transform = `rotate(${Math.atan2(dy, dx).toFixed(3)}rad)`;
      layer.appendChild(t);
      later(() => t.remove(), 380);
    }

    const hud = layer.querySelector('.train-hud').getBoundingClientRect();
    const hudLeft = hud.left - L.left - 12, hudRight = hud.right - L.left + 12, hudBottom = hud.bottom - L.top + 14;

    function spots(n) {
      const maxX = Math.max(10, L.width - s - 10), maxY = Math.max(10, L.height - s - 10);
      const out = [];
      for (let gap = 1.3; out.length < n && gap > 0.65; gap -= 0.15) {
        for (let tries = 0; out.length < n && tries < 150; tries++) {
          const x = 10 + Math.random() * (maxX - 10), y = 10 + Math.random() * (maxY - 10);
          const onHud = y < hudBottom && ((x + s > hudLeft && x < hudRight) || x < 105);
          const onCr = Math.hypot(x + s / 2 - at.x, y + s / 2 - (at.y - height * 0.45)) < (s + height) * 0.45;
          if (!onHud && !onCr && out.every(o => Math.hypot(o.x - x, o.y - y) > s * gap)) out.push({ x, y });
        }
      }
      if (!out.length) out.push({ x: 10, y: maxY });
      return out;
    }

    function showWordBanner(emoji, word) {
      if (age === 'toddler') {
        const rest = word.slice(1);
        pill.innerHTML = `<span class="word-emoji">${emoji}</span> <span class="word-slot active">${pos > 0 ? word[0] : '?'}</span><span class="word-rest">${rest}</span>`;
      } else {
        const slots = [...word].map((ch, i) => `<span class="word-slot${i < pos ? ' done' : i === pos ? ' active' : ''}">${i < pos ? ch : '_'}</span>`).join('');
        pill.innerHTML = `<span class="word-emoji">${emoji}</span> ${slots}`;
      }
    }

    function nextWord() {
      targets.forEach(t => t.remove());
      targets = [];
      if (wordIdx >= totalWords) {
        release();
        layer.removeEventListener('pointerdown', onTap);
        const stars = mistakes <= 1 ? 3 : mistakes <= 4 ? 2 : 1;
        result('speed', stars);
        return;
      }
      const [emoji, word] = pool[wordIdx % pool.length];
      pos = 0;
      fill.style.width = `${100 - (wordIdx / totalWords) * 100}%`;
      showWordBanner(emoji, word);
      const decoys = age === 'toddler' ? 2 : age === 'little' ? 0 : age === 'middle' ? 1 : 2;
      const letters = age === 'toddler' ? [word[0]] : [...word];
      const used = new Set(letters);
      const extras = [];
      while (extras.length < decoys) {
        const ch = letter(roll(0, 25));
        if (!used.has(ch)) { used.add(ch); extras.push(ch); }
      }
      const all = shuffle([...letters, ...extras]);
      targets = spots(all.length).map((p, k) => {
        const ch = all[k];
        const t = document.createElement('button');
        t.className = 'dash-target pop-in';
        t.dataset.ch = ch;
        t.style.cssText = `left:${p.x.toFixed(1)}px; top:${p.y.toFixed(1)}px; width:${s}px; height:${s}px; animation-delay:${k * 65}ms`;
        t.innerHTML = `<span class="dash-label">${ch}</span>`;
        t.addEventListener('animationend', () => { t.classList.remove('pop-in'); t.style.animationDelay = ''; }, { once: true });
        layer.appendChild(t);
        return t;
      });
      sfx.pop();
      waitHint(word);
    }

    function hint(word) {
      const want = word[pos];
      const t = targets.find(x => x.dataset.ch === want);
      if (t) t.classList.add('hint');
    }
    function waitHint(word) {
      if (hintTimer) { clearTimeout(hintTimer); timers.delete(hintTimer); }
      hintTimer = later(() => hint(word), cfg.hintMs);
    }

    layer.addEventListener('pointerdown', onTap);
    function onTap(e) {
      const t = e.target.closest('.dash-target');
      if (!t || wordIdx >= totalWords) return;
      e.preventDefault();
      const [emoji, word] = pool[wordIdx % pool.length];
      const want = word[pos];
      if (t.dataset.ch !== want) {
        mistakes++;
        sfx.no();
        ui.play(t, 'shake', 400);
        hint(word);
        return;
      }
      pos++;
      sfx.whoosh();
      targets = targets.filter(x => x !== t);
      t.classList.add('gone');
      const box = { x: parseFloat(t.style.left), y: parseFloat(t.style.top) };
      const spot = { x: box.x + s / 2, y: box.y + s * 0.95 };
      trail(at, spot);
      at = spot;
      moveCreature(spot.x, spot.y, small, 170);
      ui.play(ui.creatureEl, 'zip-hop', 400);
      showWordBanner(emoji, word);
      later(() => { t.remove(); sfx.star(pos); }, 150);
      const doneWord = age === 'toddler' ? pos >= 1 : pos >= word.length;
      if (doneWord) {
        if (hintTimer) { clearTimeout(hintTimer); timers.delete(hintTimer); }
        wordIdx++;
        setScore(`${icon('speed')} ${wordIdx}/${totalWords}`);
        later(() => sfx.ding(), 250);
        later(nextWord, 850);
      } else {
        waitHint(word);
      }
    }
    nextWord();
  }

  // ---------- Smart Variant 2: What Comes Next? (patterns & sequences on the chalkboard) ----------
  function patternGame() {
    const cfg = cfgFor('brains');
    const age = ui.age;
    let asked = 0;
    let right = 0;
    const fill = progressBar();
    setScore(`${icon('brains')} 0`);
    const { panel, chalk, write } = classroomSetup();

    function makePattern() {
      if (age === 'toddler' || (age === 'little' && Math.random() < 0.6)) {
        const picked = shuffle(PADS).slice(0, 3);
        const [a, b, c] = picked;
        const abc = age === 'little' && Math.random() < 0.5;
        const seq = abc ? [a, b, c, a, b] : [a, b, a, b, a];
        const ans = abc ? c : b;
        return {
          isIcon: true,
          shown: seq.map(p => icon(p.icon)),
          answer: ans.icon,
          answerHtml: icon(ans.icon),
          options: shuffle(picked).map(p => ({ key: p.icon, html: icon(p.icon) })),
        };
      }
      if (age === 'little') {
        const start = roll(1, 6);
        const seq = [start, start + 1, start + 2, start + 3];
        const ans = start + 4;
        const opts = shuffle([ans, ans + 1, Math.max(1, ans - 2)]);
        return { isIcon: false, shown: seq.map(String), answer: String(ans), answerHtml: String(ans), options: opts.map(n => ({ key: String(n), html: String(n) })) };
      }
      if (age === 'middle') {
        const step = [2, 3, 5, -2, -1][roll(0, 4)];
        const start = step < 0 ? roll(10, 16) : roll(1, 5) * Math.abs(step);
        const seq = [0, 1, 2, 3].map(k => start + k * step);
        const ans = start + 4 * step;
        const set = new Set([ans]);
        for (const d of shuffle([step, -step, 1, -1, 2, -2])) if (set.size < 3 && ans + d > 0) set.add(ans + d);
        return { isIcon: false, shown: seq.map(String), answer: String(ans), answerHtml: String(ans), options: shuffle([...set]).map(n => ({ key: String(n), html: String(n) })) };
      }
      // 9+: doubling, growing steps, or bigger skip counts
      const kind = roll(0, 2);
      let seq, ans;
      if (kind === 0) {
        const s0 = roll(1, 3);
        seq = [s0, s0 * 2, s0 * 4, s0 * 8];
        ans = s0 * 16;
      } else if (kind === 1) {
        const s0 = roll(1, 4);
        seq = [s0, s0 + 2, s0 + 5, s0 + 9];
        ans = s0 + 14;
      } else {
        const step = [4, 6, 7, -3, -4][roll(0, 4)];
        const s0 = step < 0 ? roll(20, 32) : roll(2, 10);
        seq = [0, 1, 2, 3].map(k => s0 + k * step);
        ans = s0 + 4 * step;
      }
      const set = new Set([ans]);
      for (const d of shuffle([2, -2, 4, -4, 3, -3, 1])) if (set.size < 3 && ans + d > 0) set.add(ans + d);
      return { isIcon: false, shown: seq.map(String), answer: String(ans), answerHtml: String(ans), options: shuffle([...set]).map(n => ({ key: String(n), html: String(n) })) };
    }

    function ask() {
      if (asked >= cfg.questions) {
        later(() => { chalk.remove(); result('brains', starsFor(right, cfg)); }, 300);
        return;
      }
      asked++;
      fill.style.width = `${100 - ((asked - 1) / cfg.questions) * 100}%`;
      const qn = makePattern();
      panel.innerHTML = `
        <div class="chalkboard">
          <div class="quiz-sum pattern-seq chalk-in">${qn.shown.map(x => `<span class="pat-item">${x}</span>`).join('')} <span class="quiz-q">?</span> <span class="chalk-tick waiting">✓</span></div>
          <div class="chalk-tray"></div>
        </div>
        <div class="quiz-answers">${qn.options.map(o => `<button class="quiz-btn${o.key.length > 2 && !qn.isIcon ? ' long' : ''}" data-k="${o.key}">${o.html}</button>`).join('')}</div>`;
      write(650);
      reserveAnswer(panel, qn.answerHtml);
      let answered = false;
      panel.querySelectorAll('.quiz-btn').forEach(btn => btn.addEventListener('pointerdown', e => {
        e.preventDefault();
        if (answered) return;
        answered = true;
        const correct = panel.querySelector(`.quiz-btn[data-k="${qn.answer}"]`);
        const q = panel.querySelector('.quiz-q');
        q.innerHTML = qn.answerHtml;
        q.classList.add('chalk-in');
        write(400);
        if (btn.dataset.k === qn.answer) {
          right++;
          setScore(`${icon('brains')} ${right}`);
          later(() => { sfx.ding(); showTick(panel); }, 280);
          btn.classList.add('right');
          later(() => ui.play(ui.creatureEl, 'jump', 500), 420);
          later(ask, 1050);
        } else {
          sfx.no();
          ui.play(btn, 'shake', 400);
          btn.classList.add('wrong');
          correct.classList.add('right');
          later(ask, 1650);
        }
      }));
    }
    ask();
  }

  // ---------- Smart Variant 3: Missing Number (counting, subtraction & solving for ?) ----------
  function missingGame() {
    const cfg = cfgFor('brains');
    const age = ui.age;
    let asked = 0;
    let right = 0;
    const fill = progressBar();
    setScore(`${icon('brains')} 0`);
    const { panel, chalk, write } = classroomSetup();

    function makeQ() {
      if (age === 'toddler') {
        const ans = roll(1, 6);
        const set = new Set([ans]);
        while (set.size < 3) { const n = roll(1, 7); set.add(n); }
        return {
          prompt: `<span class="count-stars">${'⭐'.repeat(ans)}</span> = <span class="quiz-q">?</span>`,
          help: '',
          ans,
          options: shuffle([...set]),
        };
      }
      if (age === 'little') {
        // Subtraction with crossed-out chalk dots so 5–6 yr olds can see take-away.
        const a = roll(3, 9), b = roll(1, a - 1), ans = a - b;
        const set = new Set([ans]);
        for (const d of [1, -1, 2, -2, 3]) if (set.size < 3 && ans + d >= 1 && ans + d <= 10) set.add(ans + d);
        const dots = Array.from({ length: a }, (_, idx) => `<i class="${idx >= ans ? 'crossed' : ''}"></i>`).join('');
        return {
          prompt: `<span class="qa">${a}</span> − <span class="qb">${b}</span> = <span class="quiz-q">?</span>`,
          help: `<div class="quiz-help times chalk-in"><span class="quiz-dots qa" style="grid-template-columns: repeat(${Math.min(a, 5)}, 18px)">${dots}</span></div>`,
          ans,
          options: shuffle([...set]),
        };
      }
      if (age === 'middle') {
        if (Math.random() < 0.6) {
          const a = roll(2, 8), ans = roll(2, 9), total = a + ans;
          const set = new Set([ans]);
          for (const d of [1, -1, 2, -2, 3]) if (set.size < 3 && ans + d >= 1) set.add(ans + d);
          return {
            prompt: `<span class="qa">${a}</span> + <span class="quiz-q">?</span> = <span class="qb">${total}</span>`,
            help: '',
            ans,
            options: shuffle([...set]),
          };
        }
        const a = roll(7, 15), b = roll(2, a - 2), ans = a - b;
        const set = new Set([ans]);
        for (const d of [1, -1, 2, -2, 3]) if (set.size < 3 && ans + d >= 1) set.add(ans + d);
        return {
          prompt: `<span class="qa">${a}</span> − <span class="qb">${b}</span> = <span class="quiz-q">?</span>`,
          help: '',
          ans,
          options: shuffle([...set]),
        };
      }
      // 9+: missing factor or division
      const t = [2, 3, 4, 5, 10][roll(0, 4)], ans = roll(2, 10), prod = t * ans;
      const set = new Set([ans]);
      for (const d of [1, -1, 2, -2, 3]) if (set.size < 3 && ans + d >= 1) set.add(ans + d);
      const divMode = Math.random() < 0.5;
      return {
        prompt: divMode
          ? `<span class="qa">${prod}</span> ÷ <span class="qb">${t}</span> = <span class="quiz-q">?</span>`
          : `<span class="quiz-q">?</span> × <span class="qb">${t}</span> = <span class="qa">${prod}</span>`,
        help: '',
        ans,
        options: shuffle([...set]),
      };
    }

    function ask() {
      if (asked >= cfg.questions) {
        later(() => { chalk.remove(); result('brains', starsFor(right, cfg)); }, 300);
        return;
      }
      asked++;
      fill.style.width = `${100 - ((asked - 1) / cfg.questions) * 100}%`;
      const qn = makeQ();
      panel.innerHTML = `
        <div class="chalkboard">
          <div class="quiz-sum chalk-in">${qn.prompt} <span class="chalk-tick waiting">✓</span></div>
          ${qn.help}
          <div class="chalk-tray"></div>
        </div>
        <div class="quiz-answers">${qn.options.map(n => `<button class="quiz-btn" data-n="${n}">${n}</button>`).join('')}</div>`;
      write(650);
      reserveAnswer(panel, qn.ans);
      let answered = false;
      panel.querySelectorAll('.quiz-btn').forEach(btn => btn.addEventListener('pointerdown', e => {
        e.preventDefault();
        if (answered) return;
        answered = true;
        const correct = panel.querySelector(`.quiz-btn[data-n="${qn.ans}"]`);
        const q = panel.querySelector('.quiz-q');
        q.textContent = qn.ans;
        q.classList.add('chalk-in');
        write(400);
        if (+btn.dataset.n === qn.ans) {
          right++;
          setScore(`${icon('brains')} ${right}`);
          later(() => { sfx.ding(); showTick(panel); }, 280);
          btn.classList.add('right');
          later(() => ui.play(ui.creatureEl, 'jump', 500), 420);
          later(ask, 1050);
        } else {
          sfx.no();
          ui.play(btn, 'shake', 400);
          btn.classList.add('wrong');
          correct.classList.add('right');
          later(ask, 1650);
        }
      }));
    }
    ask();
  }

  // ---------- Result ----------
  function result(stat, stars) {
    stopTimers();
    if (releaseHold) releaseHold();
    resetCreature();
    const info = STATS.find(s => s.id === stat);
    const gain = Math.max(0, Math.min(stars, TRAIN_CAP[cr.stage] - pointsOf(cr.stats)));
    layer.innerHTML = `
      <div class="train-result">
        <div class="result-stars">${starRow(stars)}</div>
        <div class="result-icon">${info.icon}</div>
        <div class="result-text">${gain > 0 ? `${info.label} +${gain}` : `Max! ${icon('star')}`}</div>
        <button class="big-btn result-ok">OK</button>
      </div>`;
    if (stars === 3) sfx.grow(); else sfx.hatch();
    ui.onFinish({ stat, stars, gain });
    layer.querySelector('.result-ok').addEventListener('click', () => { sfx.tap(); menu(); });
  }

  menu();
  return close;
}
