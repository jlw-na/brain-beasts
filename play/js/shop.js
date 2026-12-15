// The shop (spend tokens on clothes, backgrounds and paint) and the wardrobe
// ("Dress up": change what your creature wears, free, any time).
// Both are one full screen with the creature on show, in two modes.

import { SLOTS, CLOTHES, BACKGROUNDS, PATTERNS, PAINT_PRICE, ACHIEVEMENTS, elementOf } from './data.js';
import { creatureSVG, clothesIconSVG, patternSwatchSVG, colourBand } from './creature.js';
import { sfx } from './sound.js';
import { icon, INK, COIN } from './icons.js';
import { flowerSVG, propSVG } from './sceneArt.js';

const clothesById = Object.fromEntries(CLOTHES.map(c => [c.id, c]));
const bgById = Object.fromEntries(BACKGROUNDS.map(b => [b.id, b]));
const achById = Object.fromEntries(ACHIEVEMENTS.map(a => [a.id, a]));

const decorArt = d => (d.flower ? flowerSVG(d.flower) : d.prop ? propSVG(d.prop) : d.icon || '');

/** Two hills over the scene's ground. They stretch with the scene; the outlines keep their width (vector-effect). */
const hillsSVG = ([back, front]) => `<svg class="hills" viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true">
  <path d="M-10 120C150 40 330 60 480 110S800 60 1010 90V310H-10z" fill="${back}" stroke="${INK}" stroke-width="3.5" vector-effect="non-scaling-stroke"/>
  <path d="M-10 190C200 130 400 150 560 175S860 140 1010 165V310H-10z" fill="${front}" stroke="${INK}" stroke-width="3.5" vector-effect="non-scaling-stroke"/></svg>`;

const cloudSVG = cls => `<svg class="cloud ${cls}" viewBox="0 0 130 64" aria-hidden="true"><path d="M22 56c-12 0-18-8-15-17 2-7 9-10 16-8 2-12 13-20 26-17 6-10 22-12 31-2 10-3 22 4 22 15 10 1 16 9 13 18-2 7-8 11-15 11z"
  fill="#fff" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/></svg>`;

const rainbowSVG = () => `<svg class="rainbow" viewBox="0 0 400 220" preserveAspectRatio="none" aria-hidden="true">
  <path d="M20 220 A180 180 0 0 1 380 220" fill="none" stroke="#ff8fab" stroke-width="16" opacity="0.65"/>
  <path d="M36 220 A164 164 0 0 1 364 220" fill="none" stroke="#ffd166" stroke-width="16" opacity="0.65"/>
  <path d="M52 220 A148 148 0 0 1 348 220" fill="none" stroke="#80ed99" stroke-width="16" opacity="0.65"/>
  <path d="M68 220 A132 132 0 0 1 332 220" fill="none" stroke="#72c7ff" stroke-width="16" opacity="0.65"/>
  <path d="M84 220 A116 116 0 0 1 316 220" fill="none" stroke="#c39bff" stroke-width="16" opacity="0.65"/>
</svg>`;

/** A background's rainbow, hills, clouds and decor, as markup for the scene's .decor layer. */
export function decorHTML(bg) {
  return (bg.rainbow ? rainbowSVG() : '') + (bg.hills ? hillsSVG(bg.hills) : '') + (bg.clouds ? cloudSVG('c1') + cloudSVG('c2') : '') +
    (bg.decor || []).map(d =>
      `<span style="left:${d.left}%;bottom:${d.bottom}%;font-size:${d.size}px">${decorArt(d)}</span>`).join('');
}

/** A small storybook postcard picture of a background, for the shop and wardrobe cards. */
function bgThumb(bg) {
  const sorted = [...(bg.decor || [])].sort((a, b) => b.size - a.size);
  const main = sorted[0];
  const accent = sorted[1];
  return `<span class="bg-thumb bg-${bg.id}">${bg.rainbow ? rainbowSVG() : ''}${bg.hills ? hillsSVG(bg.hills) : ''}` +
    `<span class="t-sun">${bg.sun}</span>` +
    `${main ? `<span class="t-decor">${decorArt(main)}</span>` : ''}` +
    `${accent ? `<span class="t-decor2">${decorArt(accent)}</span>` : ''}</span>`;
}

/**
 * ctx: { app, profile, cr, persist(), toast?(text), mode: 'shop' | 'wardrobe', onExit() }
 * Returns a cleanup function that stops any timers.
 */
export function openDressing(ctx) {
  const { app, profile, cr } = ctx;
  let mode = ctx.mode;
  let tab = 'hat';
  let trying = null;    // shop: { kind: 'clothes' | 'bg' | 'paint', id?, price } shown but not yet bought
  let paint = null;     // shop paint tab: { colour, pattern } being tried
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };

  const owns = id => profile.owned.includes(id) || (bgById[id]?.price === 0 && !bgById[id]?.achievement);
  // The crown is only for creatures that have beaten a boss: it isn't sold or offered to anyone else.
  const allowed = c => !c.bossOnly || cr.bossBeaten;
  if (!allowed(clothesById[cr.outfit.hat] || {})) cr.outfit.hat = null;

  /** Regular buyable items in a tab, used to check whether the tab's Set Mastery item is unlocked. */
  function masteryStatus(forTab) {
    const regulars = forTab === 'bg'
      ? BACKGROUNDS.filter(b => b.price > 0 && !b.mastery && !b.achievement)
      : CLOTHES.filter(c => c.slot === forTab && !c.bossOnly && !c.mastery && !c.achievement);
    const done = regulars.filter(x => owns(x.id)).length;
    return { done, total: regulars.length, unlocked: done >= regulars.length };
  }

  // ---------- Layout ----------
  function frame() {
    const tabs = [...SLOTS, { id: 'bg', icon: icon('picture') }];
    if (mode === 'shop') tabs.push({ id: 'paint', icon: icon('paint') });
    if (!tabs.some(t => t.id === tab)) tab = 'hat';
    app.innerHTML = `
      <div class="dress ${mode}">
        <div class="dress-top">
          <button class="icon-btn close-btn" id="back" aria-label="Back">✖</button>
          <div class="dress-title">${icon(mode === 'shop' ? 'shop' : 'dress')}</div>
          <div class="tokens" id="tokens"></div>
        </div>
        <div class="dress-body">
          <div class="scene dress-preview" id="preview">
            <div class="sun" id="sun"></div>
            <div class="decor" id="decor"></div>
            <div class="dress-creature" id="look"></div>
          </div>
          <div class="dress-panel">
            <div class="dress-tabs">
              ${tabs.map(t => `<button class="dress-tab${t.id === tab ? ' on' : ''}" data-tab="${t.id}">${t.icon}</button>`).join('')}
            </div>
            <div class="dress-grid" id="grid"></div>
          </div>
        </div>
        <div class="buy-bar" id="buy"></div>
      </div>`;
    app.querySelector('#back').addEventListener('click', () => { sfx.tap(); ctx.onExit(); });
    app.querySelectorAll('.dress-tab').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.tab === tab) return;
      sfx.tap();
      tab = b.dataset.tab;
      trying = null;
      paint = null;
      app.querySelectorAll('.dress-tab').forEach(x => x.classList.toggle('on', x === b));
      draw();
    }));
    draw();
  }

  // ---------- What the creature looks like right now (including anything being tried) ----------
  function look() {
    const outfit = { ...cr.outfit };
    let background = profile.background;
    let { colour, pattern } = cr;
    if (trying?.kind === 'clothes') outfit[clothesById[trying.id].slot] = trying.id;
    if (trying?.kind === 'bg') background = trying.id;
    if (paint) ({ colour, pattern } = paint);
    // The whole creature (its training path too, so a smart grown-up looks smart here, not like the default look).
    return { creature: { ...cr, colour, pattern, outfit }, bg: bgById[background] || BACKGROUNDS[0] };
  }

  let shownBg = '';
  function drawPreview() {
    const { creature, bg } = look();
    app.querySelector('#look').innerHTML = creatureSVG(creature, 'happy');
    if (bg.id !== shownBg) {
      const prev = app.querySelector('#preview');
      prev.className = `scene dress-preview bg-${bg.id}`;
      app.querySelector('#sun').innerHTML = bg.sun;
      app.querySelector('#decor').innerHTML = decorHTML(bg);
      shownBg = bg.id;
    }
    app.querySelector('#tokens').innerHTML = `${COIN} ${profile.tokens}`;
  }

  function hop() {
    const el = app.querySelector('#look');
    el.classList.remove('jump');
    void el.offsetWidth;
    el.classList.add('jump');
    later(() => el.classList.remove('jump'), 500);
  }

  // ---------- The grid of things for the current tab ----------
  function draw() {
    shownBg = '';
    drawPreview();
    const grid = app.querySelector('#grid');
    if (tab === 'paint') return drawPaint(grid);
    let cards = '';
    if (tab === 'bg') {
      const list = BACKGROUNDS.filter(b => mode === 'shop' || owns(b.id));
      cards = list.map(b => card(b, bgThumb(b), profile.background === b.id)).join('');
    } else {
      const list = CLOTHES.filter(c => c.slot === tab && allowed(c) && (mode === 'shop' || owns(c.id)));
      if (mode === 'wardrobe') {
        cards += `<button class="item-card none-card${cr.outfit[tab] ? '' : ' worn'}" data-none="1"><span class="item-art big-icon">✖</span></button>`;
      }
      cards += list.map(c => card(c, `<span class="item-art">${clothesIconSVG(c)}</span>`, cr.outfit[tab] === c.id)).join('');
    }
    if (mode === 'wardrobe') {
      cards += `<button class="item-card to-shop" data-shop="1"><span class="item-art big-icon">${icon('shop')}</span><span class="item-price">${icon('plus')}</span></button>`;
    }
    grid.innerHTML = cards;
    grid.scrollTop = 0;
    grid.querySelectorAll('.item-card').forEach(btn => btn.addEventListener('click', () => pick(btn)));
    drawBuyBar();
  }

  function itemLabel(item) {
    if (owns(item.id)) return '✔';
    if (item.achievement) {
      const a = achById[item.achievement];
      return a ? `${a.icon} ${Math.min(a.target, a.count(profile))}/${a.target}` : icon('trophy');
    }
    if (item.mastery) {
      const m = masteryStatus(tab);
      return m.unlocked ? `${COIN} ${item.price}` : `${icon('lock')} ${m.done}/${m.total}`;
    }
    return `${COIN} ${item.price}`;
  }

  function card(item, art, worn) {
    const owned = owns(item.id);
    const m = item.mastery ? masteryStatus(tab) : null;
    const locked = !owned && ((item.mastery && !m.unlocked) || !!item.achievement);
    const badge = item.mastery ? `<span class="item-tag mastery">${icon('sparkle')}</span>`
      : item.achievement ? `<span class="item-tag ach">${icon('trophy')}</span>` : '';
    const cls = [
      'item-card',
      owned ? 'owned' : '',
      worn ? 'worn' : '',
      trying?.id === item.id ? 'trying' : '',
      item.mastery ? (m.unlocked ? 'mastery-ready' : 'mastery-locked') : '',
      item.achievement && !owned ? 'ach-locked' : '',
      locked ? 'locked-item' : '',
    ].filter(Boolean).join(' ');
    return `<button class="${cls}" data-id="${item.id}">${badge}${art}<span class="item-price">${itemLabel(item)}</span></button>`;
  }

  function markCards() {
    const m = masteryStatus(tab);
    app.querySelectorAll('.item-card[data-id]').forEach(b => {
      const id = b.dataset.id;
      const item = clothesById[id] || bgById[id];
      const owned = owns(id);
      const worn = tab === 'bg' ? profile.background === id : cr.outfit[tab] === id;
      b.classList.toggle('worn', worn);
      b.classList.toggle('trying', trying?.id === id);
      b.classList.toggle('owned', owned);
      if (item.mastery) {
        b.classList.toggle('mastery-ready', m.unlocked);
        b.classList.toggle('mastery-locked', !m.unlocked && !owned);
        b.classList.toggle('locked-item', !m.unlocked && !owned);
      }
      b.querySelector('.item-price').innerHTML = itemLabel(item);
    });
    const none = app.querySelector('.none-card');
    if (none) none.classList.toggle('worn', !cr.outfit[tab]);
  }

  /** Put something on (free): owned clothes or backgrounds. Tapping what's worn takes it off. */
  function wear(id) {
    if (tab === 'bg') profile.background = id;
    else cr.outfit[tab] = cr.outfit[tab] === id ? null : id;
    ctx.persist();
  }

  function pick(btn) {
    if (btn.dataset.shop) { sfx.tap(); mode = 'shop'; trying = null; frame(); return; }
    if (btn.dataset.none) { sfx.tap(); cr.outfit[tab] = null; ctx.persist(); drawPreview(); markCards(); return; }
    const id = btn.dataset.id;
    if (owns(id)) {
      sfx.tap();
      trying = null;
      wear(id);
      drawPreview();
      hop();
      markCards();
      drawBuyBar();
      return;
    }
    const item = clothesById[id] || bgById[id];
    const kind = clothesById[id] ? 'clothes' : 'bg';
    // Locked achievement or set-mastery item: preview it on the creature and explain how to unlock it!
    if (item.achievement) {
      const a = achById[item.achievement];
      sfx.tap();
      trying = trying?.id === id ? null : { kind, id, price: 0, locked: true };
      drawPreview();
      if (trying) {
        hop();
        if (ctx.toast && a) ctx.toast(`🏆 ${a.label} (${Math.min(a.target, a.count(profile))}/${a.target})`);
      }
      markCards();
      drawBuyBar();
      return;
    }
    if (item.mastery) {
      const m = masteryStatus(tab);
      if (!m.unlocked) {
        sfx.tap();
        trying = trying?.id === id ? null : { kind, id, price: item.price, locked: true };
        drawPreview();
        if (trying) {
          hop();
          if (ctx.toast) ctx.toast(`✨ Buy all ${m.total} items first! (${m.done}/${m.total})`);
        }
        markCards();
        drawBuyBar();
        return;
      }
    }
    // Shop: try it on and offer to buy.
    sfx.tap();
    trying = trying?.id === id ? null : { kind, id, price: item.price };
    drawPreview();
    if (trying) hop();
    markCards();
    drawBuyBar();
  }

  // ---------- Paint (shop only), and a new name (free) ----------
  function drawPaint(grid) {
    const p = paint || { colour: cr.colour, pattern: cr.pattern };
    grid.innerHTML = `
      <div class="paint-panel">
        <label class="rename"><span class="rename-icon" aria-hidden="true">${icon('pencil')}</span>
          <input type="text" id="rename" maxlength="12" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="Name"></label>
        <div class="swatches">
          ${colourBand(elementOf(cr.species)).map(c => `<button class="swatch${c === p.colour ? ' selected' : ''}" data-c="${c}" style="background:${c}" aria-label="Colour"></button>`).join('')}
        </div>
        <div class="patterns">
          ${PATTERNS.map(pt => `<button class="pattern-btn${pt === p.pattern ? ' selected' : ''}" data-p="${pt}" aria-label="${pt}">${patternSwatchSVG(p.colour, pt)}</button>`).join('')}
        </div>
      </div>`;
    const change = next => {
      sfx.tap();
      paint = next;
      // Back to how it was: nothing to pay for.
      if (paint.colour === cr.colour && paint.pattern === cr.pattern) paint = null;
      trying = paint ? { kind: 'paint', price: PAINT_PRICE } : null;
      drawPaint(grid);
      drawPreview();
      if (paint) hop();
      drawBuyBar();
    };
    // Renaming is free and saved as soon as the keyboard is put away (or Return is pressed).
    const nameBox = grid.querySelector('#rename');
    nameBox.value = cr.name;
    nameBox.addEventListener('keydown', e => { if (e.key === 'Enter') nameBox.blur(); });
    nameBox.addEventListener('change', () => {
      const name = nameBox.value.trim().slice(0, 12);
      if (!name || name === cr.name) { nameBox.value = cr.name; return; }
      cr.name = name;
      nameBox.value = name;
      ctx.persist();
      sfx.ding();
      hop();
    });
    grid.querySelectorAll('.swatch').forEach(s => s.addEventListener('click', () => change({ ...p, colour: s.dataset.c })));
    grid.querySelectorAll('.pattern-btn').forEach(b => b.addEventListener('click', () => change({ ...p, pattern: b.dataset.p })));
    drawBuyBar();
  }

  // ---------- Buy bar: price, then ✔ / ✖, or how many more tokens are needed ----------
  function drawBuyBar() {
    const bar = app.querySelector('#buy');
    if (!trying || trying.locked) { bar.classList.remove('show'); return; }
    const can = profile.tokens >= trying.price;
    const pct = Math.min(100, Math.round((profile.tokens / trying.price) * 100));
    bar.innerHTML = `
      <div class="buy-price">${COIN} ${trying.price}</div>
      ${can
        ? '<button class="buy-yes" aria-label="Buy">✔</button>'
        : `<div class="buy-short" aria-label="Not enough tokens">
             <div class="short-bar"><div class="short-fill" style="width:${pct}%"></div></div>
             <div class="short-text">${COIN} ${profile.tokens} / ${trying.price}</div>
           </div>`}
      <button class="buy-no" aria-label="No thanks">✖</button>`;
    bar.classList.add('show');
    if (!can) { sfx.no(); bar.classList.remove('wobble'); void bar.offsetWidth; bar.classList.add('wobble'); }
    bar.querySelector('.buy-no').addEventListener('click', () => {
      sfx.tap();
      trying = null;
      paint = null;
      if (tab === 'paint') draw(); else { drawPreview(); markCards(); drawBuyBar(); }
    });
    bar.querySelector('.buy-yes')?.addEventListener('click', buy);
  }

  function buy() {
    if (!trying || profile.tokens < trying.price) return;
    profile.tokens -= trying.price;
    if (trying.kind === 'paint') {
      cr.colour = paint.colour;
      cr.pattern = paint.pattern;
      paint = null;
    } else {
      profile.owned.push(trying.id);
      wear(trying.id); // put it straight on
    }
    trying = null;
    ctx.persist();
    sfx.buy();
    celebrate();
    if (tab === 'paint') draw(); else { drawPreview(); markCards(); drawBuyBar(); }
    hop();
  }

  function celebrate() {
    const prev = app.querySelector('#preview');
    for (let i = 0; i < 12; i++) {
      const c = document.createElement('div');
      c.className = 'confetti';
      c.innerHTML = [icon('sparkle'), icon('heart'), icon('star')][i % 3];
      c.style.left = '50%';
      c.style.top = '45%';
      const a = (i / 12) * Math.PI * 2;
      c.style.setProperty('--dx', `${Math.cos(a) * 150}px`);
      c.style.setProperty('--dy', `${Math.sin(a) * 120}px`);
      prev.appendChild(c);
      later(() => c.remove(), 1400);
    }
    const tokens = app.querySelector('#tokens');
    tokens.classList.remove('bump');
    void tokens.offsetWidth;
    tokens.classList.add('bump');
  }

  frame();
  return () => { timers.forEach(clearTimeout); timers.clear(); };
}
