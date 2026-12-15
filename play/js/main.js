// Brain Beasts: screens and game rules.

import './compat.js'; // first: layout fixes for older Android / Fire WebViews
import {
  SPECIES, ELEMENTS, elementOf, STATS, STAT_IDS, PATTERNS, AVATARS, FOODS, TRAIN_CAP, STAGE_NAMES,
  TUNING as T, TRAINING, BATTLE, BACKGROUNDS, AGES, DEFAULT_AGE, ageOf, checkAchievements,
} from './data.js';
import { openTraining } from './training.js';
import { openDream } from './dream.js';
import { openBattle } from './battleScreen.js';
import { openDressing, decorHTML } from './shop.js';
import { openDoctor } from './doctor.js';
import { celebrateGrowth } from './growUp.js';
import { openHouse, collection, eggableSpecies } from './house.js';
import { openVersus } from './versus.js';
import { openParty } from './party.js';
import { runTutorial } from './tutorial.js';
import { maxHp } from './battle.js';
import { creatureSVG, eggSVG, patternSwatchSVG, colourBand, bestStat } from './creature.js';
import { sfx, unlock, setAway, music } from './sound.js';
import { initBackButton } from './backButton.js';
import { settings, setSetting } from './settings.js';
import * as save from './save.js';
import { inApp, plugin, reviewUrl, versionText, WEB_LITE } from './platform.js';
import { onStartAgain, lastProblem, clearProblem } from './oops.js';
import { icon, COIN, starRow, avatarSVG } from './icons.js';
import { leave } from './transition.js';
import { LITE, liteLocked, liteCard, aboutLiteCard, fullGameCard, liteWelcomeCard, liteSaveTexts } from './lite.js';
import { PAID_UNLOCK } from './edition.js';
import { initUnlock } from './unlock.js';
import { noteGrownUp, afterParentGate, stop as stopReviewAsks } from './review.js';

/** ' Lite' in the game's name, only in the Android Lite app: the iPad app is "Brain Beasts" before and after buying. */
const liteName = () => (LITE && !PAID_UNLOCK ? ' Lite' : '');

const app = document.getElementById('app');
let profile = null;      // the player currently playing
let cleanup = null;      // stops timers when leaving a screen

// Sound can only start (or recover after an iOS interruption) from a touch.
// Safari 16 / iPadOS WKWebView reliably recognises touchstart/touchend/click as Web Audio user gestures.
document.addEventListener('touchstart', unlock, { capture: true, passive: true });
document.addEventListener('pointerdown', unlock, { capture: true });
document.addEventListener('touchend', unlock, { capture: true, passive: true });
document.addEventListener('click', unlock, { capture: true });

// The page is kept still by CSS (touch-action and overscroll-behavior in style.css), not by cancelling
// touchmove here: on the iPad a cancelled touchmove also cancels the tap, so any finger wiggle made
// buttons light up without working (training's OK got stuck).
//
// A safety net, because fast tapping in Strong training still left the page scrolled on the iPad, with no
// way back (touch-action: none also stops dragging it back): anything that does scroll, other than the
// shop's item grid, is put straight back. If Safari zoomed in, setting the viewport again zooms back out.
document.addEventListener('scroll', e => {
  const t = e.target;
  if (t === document || t === document.documentElement || t === document.body) {
    if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
  } else if (t.closest && !t.closest('.dress-grid, .age-list, .credits-scroll, .lite-about') && (t.scrollTop || t.scrollLeft)) {
    t.scrollTop = 0;
    t.scrollLeft = 0;
  }
}, { capture: true, passive: true });
if (window.visualViewport) {
  const viewport = document.querySelector('meta[name=viewport]');
  const initial = viewport.content;
  let zoomTimer = null;
  const unzoom = () => {
    clearTimeout(zoomTimer);
    zoomTimer = setTimeout(() => {
      if (document.activeElement?.tagName === 'INPUT') return; // the keyboard moves the viewport too
      // On a phone, js/fit.js scales the page down on purpose: that scale is the one to go back to.
      const base = window.bbFit ? window.bbFit.content : initial;
      const scale = window.bbFit ? window.bbFit.scale : 1;
      if (window.visualViewport.scale > scale * 1.01 || window.visualViewport.offsetTop || window.visualViewport.offsetLeft) {
        viewport.content = base + ', shrink-to-fit=no';
        requestAnimationFrame(() => { viewport.content = base; window.scrollTo(0, 0); });
      }
    }, 300);
  };
  window.visualViewport.addEventListener('resize', unzoom);
  window.visualViewport.addEventListener('scroll', unzoom);
}

// ---------- Helpers ----------
const $ = sel => app.querySelector(sel);
const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));
/** Set a node's markup only when it changes (the home screen redraws every second; SVG icons are not free). */
const setHTML = (node, html) => { if (node._html !== html) { node.innerHTML = html; node._html = html; } };
const escapeHtml = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

function show(html) {
  if (cleanup) { cleanup(); cleanup = null; }
  leave(app); // the old screen fades away over the new one
  app.innerHTML = html;
}

let toastTimer = null;
function toast(text) {
  const el = document.getElementById('toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1600);
}

/** Restart a CSS animation class on an element. */
function play(el, cls, ms) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  if (ms) setTimeout(() => el.classList.remove(cls), ms);
}

function active() {
  return profile && profile.creatures[profile.active];
}

function persist() {
  save.saveProfile(profile);
}

// Save the PC backup straight away when the app is put away.
function putAway() {
  if (profile) persist();
  save.flushBackups();
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') putAway();
});

// In the app, native lifecycle events say when the app goes to the background or comes back (Home, back on
// the first screens, screen lock). Save and hush on those too, as a second net under visibilitychange above.
const nativeApp = plugin('App');
if (nativeApp) {
  nativeApp.addListener('appStateChange', ({ isActive }) => {
    setAway(!isActive);
    if (!isActive) putAway();
  });
  nativeApp.addListener('pause', () => { setAway(true); putAway(); });
  nativeApp.addListener('resume', () => { setAway(false); });
}
initBackButton();
onStartAgain(putAway); // the error card's "Start again" saves first

// ---------- Screen: who's playing ----------
function profilesScreen() {
  profile = null;
  music('home');
  const cards = save.listProfiles().map(p => `
    <button class="profile-card" data-id="${p.id}">
      <span class="avatar">${avatarSVG(p.avatar)}</span>${escapeHtml(p.name)}
    </button>`).join('');
  // In the app and the web version there is no games menu to go back to; in the app, saves come back from its own files.
  show(`
    <div class="screen profiles">
      ${inApp || WEB_LITE ? '' : `<a class="icon-btn corner" href="../../index.html" aria-label="All games" style="display:flex;align-items:center;justify-content:center;text-decoration:none;color:inherit">⌂</a>`}
      <button class="icon-btn corner-right settings-btn" id="settings" aria-label="Settings">${icon('gear')}</button>
      <img class="brand-logo" src="wordmark.png" alt="Brain Beasts${liteName()}">
      ${liteName() ? '<span class="lite-badge">Lite</span>' : ''}
      <h1 class="title">Who's playing?</h1>
      <div class="profile-grid">
        ${cards}
        <button class="profile-card new" id="new"><span class="avatar">${icon('plus')}</span>New</button>
      </div>
      <div class="link-row">${grownUpButtons()}</div>
    </div>`);
  app.querySelectorAll('.profile-card[data-id]').forEach(btn => {
    btn.addEventListener('click', () => { sfx.tap(); openProfile(btn.dataset.id); });
  });
  $('#new').addEventListener('click', () => { sfx.tap(); newProfileScreen(); });
  $('#settings').addEventListener('click', () => { sfx.tap(); settingsScreen(); });
  wireGrownUpButtons(profilesScreen);
}

// The grown-up buttons (Parents, always, so a backup can be loaded before there are any players; and
// Restore from PC where there's a PC to restore from), shown on the
// "Who's playing?" screen and again in Settings.
function grownUpButtons() {
  return `
    <button class="pill-btn" id="parents">${icon('lock')} Parents</button>
    ${save.canRestoreFromPC ? `<button class="pill-btn" id="restore">${icon('wifi')} Restore from PC</button>` : ''}`;
}
function wireGrownUpButtons(back) {
  $('#parents')?.addEventListener('click', () => {
    sfx.tap();
    parentsExit = back;
    parentGateScreen(() => {
      parentsScreen();
      // Once in a while, the grown-up who just answered is asked for a review (review.js), after a short pause.
      setTimeout(() => { if ($('.parents-screen')) afterParentGate(); }, 500);
    });
  });
  $('#restore')?.addEventListener('click', () => { sfx.tap(); restoreScreen(); });
}

// ---------- Screen: settings ----------
// For this device, not one player: sound on or off, the music, how loud, and calm mode. The choices
// are big picture buttons with a word under each, so they work without reading.
const SETTING_ROWS = [
  { key: 'sound', label: 'Sounds', choices: [[false, 'soundOff', 'Off'], [true, 'sound', 'On']] },
  { key: 'music', label: 'Music', choices: [[false, 'musicOff', 'Off'], [true, 'music', 'On']] },
  { key: 'volume', label: 'Volume', choices: [[1, 'vol1', 'Quiet'], [2, 'vol2', 'Medium'], [3, 'vol3', 'Loud']] },
  { key: 'calm', label: 'Calm mode', hint: 'No white flashes, screen shakes or flashing disco lights.',
    choices: [[false, 'sparkle', 'Lively'], [true, 'leaf', 'Calm']] },
];

function settingsScreen() {
  const now = settings();
  show(`
    <div class="screen settings-screen">
      <button class="icon-btn close-btn corner" id="back" aria-label="Back">✖</button>
      <h1 class="title">${icon('gear')} Settings</h1>
      <div class="settings-card">
        ${SETTING_ROWS.map(r => `
          <div class="set-row" data-key="${r.key}">
            <div class="set-label">${r.label}</div>
            <div class="set-choices">
              ${r.choices.map(([v, ic, word], k) => `
                <button class="set-choice${now[r.key] === v ? ' selected' : ''}" data-k="${k}" aria-label="${r.label}: ${word}">
                  ${icon(ic)}<span>${word}</span>
                </button>`).join('')}
            </div>
            ${r.hint ? `<small class="set-hint">${r.hint}</small>` : ''}
          </div>`).join('')}
      </div>
      <div class="link-row">${grownUpButtons()}</div>
    </div>`);
  app.querySelectorAll('.set-row').forEach(row => {
    const r = SETTING_ROWS.find(x => x.key === row.dataset.key);
    row.querySelectorAll('.set-choice').forEach(btn => btn.addEventListener('click', () => {
      setSetting(r.key, r.choices[+btn.dataset.k][0]);
      row.querySelectorAll('.set-choice').forEach(b => b.classList.toggle('selected', b === btn));
      // Played after the change, so turning sound on (or louder) is heard at the new level.
      if (r.key === 'music' && settings().music) sfx.ding();
      else sfx.tap();
    }));
  });
  $('#back').addEventListener('click', () => { sfx.tap(); profilesScreen(); });
  wireGrownUpButtons(settingsScreen);
}

// ---------- Age bands & Parental controls ----------
// The age sets how hard the training games are (easier sums and fewer taps for little ones).
function ageButtons(selected) {
  return `<div class="age-row">${AGES.map(a =>
    `<button class="age-choice${a.id === selected ? ' selected' : ''}" data-age="${a.id}">${a.label}</button>`).join('')}</div>`;
}

function wireAgeButtons(row, onPick) {
  row.querySelectorAll('.age-choice').forEach(btn => btn.addEventListener('click', () => {
    sfx.tap();
    row.querySelectorAll('.age-choice').forEach(b => b.classList.toggle('selected', b === btn));
    onPick(btn.dataset.age);
  }));
}

let parentsExit = profilesScreen; // where the parents gate and controls go back to (Settings, if opened there)

const GATE_SUMS = [
  [12, 6], [12, 7], [12, 8],
  [13, 4], [13, 5], [13, 6],
  [14, 4], [14, 6],
  [15, 4], [15, 6],
  [16, 3], [16, 4],
  [17, 3], [17, 4],
  [18, 3], [18, 4],
  [19, 3], [19, 4],
];

/** Simple multiplication gate so young children don't wander into parental controls. */
function parentGateScreen(onPass) {
  let pair = GATE_SUMS[Math.floor(Math.random() * GATE_SUMS.length)];
  let digits = '';
  let busy = false;
  show(`
    <div class="screen parent-gate">
      <button class="icon-btn close-btn corner" id="back" aria-label="Back">✖</button>
      <h1 class="title">Parents only</h1>
      <p class="subtitle" id="gate-q">What is ${pair[0]} × ${pair[1]}?</p>
      <div class="code-show typing" id="slots"><span></span><span></span></div>
      <div class="num-pad">
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button class="num-key" data-n="${n}">${n}</button>`).join('')}
        <button class="num-key del" id="del" aria-label="Delete">⌫</button>
        <button class="num-key" data-n="0">0</button>
        <span></span>
      </div>
    </div>`);
  const slots = [...app.querySelectorAll('#slots span')];
  const renderSlots = () => slots.forEach((s, i) => { s.textContent = digits[i] || ''; s.classList.toggle('next', i === digits.length); });
  app.querySelectorAll('.num-key[data-n]').forEach(b => b.addEventListener('click', () => {
    if (busy || digits.length >= 2) return;
    sfx.tap();
    digits += b.dataset.n;
    renderSlots();
    if (digits.length < 2) return;
    if (+digits === pair[0] * pair[1]) {
      sfx.ding();
      onPass();
    } else {
      busy = true;
      sfx.no();
      const box = $('#slots');
      box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
      setTimeout(() => {
        pair = GATE_SUMS.filter(x => x !== pair)[Math.floor(Math.random() * (GATE_SUMS.length - 1))];
        $('#gate-q').textContent = `What is ${pair[0]} × ${pair[1]}?`;
        digits = '';
        busy = false;
        renderSlots();
      }, 450);
    }
  }));
  $('#del').addEventListener('click', () => { if (busy) return; sfx.tap(); digits = digits.slice(0, -1); renderSlots(); });
  $('#back').addEventListener('click', () => { sfx.tap(); parentsExit(); });
  renderSlots();
}

/**
 * The same grown-ups' sum as the Parents gate, as a pop-up over the current screen, for big changes a child
 * could make by accident (resetting trained stats). Cancel, or tapping outside the card, backs out.
 */
function askGrownUp({ title, text, onPass }) {
  let pair = GATE_SUMS[Math.floor(Math.random() * GATE_SUMS.length)];
  let digits = '';
  let busy = false;
  const overlay = document.createElement('div');
  overlay.className = 'confirm-overlay grown-up-check';
  overlay.innerHTML = `
    <div class="confirm-card">
      <div class="gate-info">
        <h2 class="confirm-title">${title}</h2>
        ${text ? `<p class="confirm-text">${text}</p>` : ''}
        <p class="confirm-text gate-ask"><b>Grown-ups:</b> <span class="gate-q">What is ${pair[0]} × ${pair[1]}?</span></p>
        <div class="code-show typing"><span></span><span></span></div>
        <div class="confirm-actions"><button class="big-btn alt gate-cancel">Cancel</button></div>
      </div>
      <div class="num-pad">
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button class="num-key" data-n="${n}">${n}</button>`).join('')}
        <button class="num-key del" aria-label="Delete">⌫</button>
        <button class="num-key" data-n="0">0</button>
        <span></span>
      </div>
    </div>`;
  app.appendChild(overlay);
  const box = overlay.querySelector('.code-show');
  const slots = [...box.children];
  const renderSlots = () => slots.forEach((s, i) => { s.textContent = digits[i] || ''; s.classList.toggle('next', i === digits.length); });
  const close = () => overlay.remove();
  overlay.querySelectorAll('.num-key[data-n]').forEach(b => b.addEventListener('click', () => {
    if (busy || digits.length >= 2) return;
    sfx.tap();
    digits += b.dataset.n;
    renderSlots();
    if (digits.length < 2) return;
    if (+digits === pair[0] * pair[1]) {
      close();
      onPass();
      return;
    }
    busy = true;
    sfx.no();
    box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
    setTimeout(() => {
      pair = GATE_SUMS.filter(x => x !== pair)[Math.floor(Math.random() * (GATE_SUMS.length - 1))];
      overlay.querySelector('.gate-q').textContent = `What is ${pair[0]} × ${pair[1]}?`;
      digits = '';
      busy = false;
      renderSlots();
    }, 450);
  }));
  overlay.querySelector('.num-key.del').addEventListener('click', () => { if (busy) return; sfx.tap(); digits = digits.slice(0, -1); renderSlots(); });
  overlay.querySelector('.gate-cancel').addEventListener('click', () => { sfx.tap(); close(); });
  overlay.addEventListener('click', e => { if (e.target === overlay) { sfx.tap(); close(); } });
  renderSlots();
}

/**
 * The game manual on the store site, linked from behind the grown-ups' gate. With "Leave a review" (the app's
 * store page, see reviewUrl), it's one of only two links out of the game, both in Parental controls.
 * In the Android app, Capacitor hands web links to the tablet's own browser, so the app itself needs no
 * internet permission for it.
 */
const MANUAL_URL = 'https://jlw-na.github.io/brain-beasts/manual.html';

/** Who made the game, for About & credits ("Made by …"). While it's empty the line is left out. */
const MADE_BY = 'W8-Bit Studios'; // the registered business name (December 2026)

/** The recorded music (CC BY 4.0, so each track is credited), and where it plays. */
const MUSIC_CREDITS = [
  ['Cheery Monday', 'home'],
  ['Deep Relaxation', 'bedtime'],
  ['The Ice Giants', 'battles'],
  ['Strength of the Titans', 'boss battles'],
  ['Realizer', 'dance party'],
];

/** Parental controls: change each player's age band, or reset their creatures while keeping items and coins. */
function parentsScreen() {
  const players = save.listProfiles();
  show(`
    <div class="screen parents-screen">
      <button class="icon-btn close-btn corner" id="back" aria-label="Back">✖</button>
      <h1 class="title">Parental controls</h1>
      ${players.length ? '' : '<p class="subtitle">No players yet.</p>'}
      <div class="age-list">
        ${players.map(p => `
          <div class="age-player parent-card" data-id="${p.id}">
            <div class="parent-top">
              <span class="age-name"><span class="avatar">${avatarSVG(p.avatar)}</span>${escapeHtml(p.name)}</span>
              <span class="parent-actions">
                <button class="reset-creatures-btn edit-profile-btn" data-edit="${p.id}">${icon('pencil')} Name &amp; picture</button>
                <button class="reset-creatures-btn" data-reset="${p.id}"${p.creatures.length ? '' : ' disabled'}>${icon('reset')} Reset creatures</button>
                <button class="reset-creatures-btn tour-again-btn" data-tour="${p.id}"${p.tutorialDone || p.battleTutorialDone ? '' : ' disabled'}>${icon('tapHand')} Show tour again</button>
                <button class="reset-creatures-btn remove-player-btn" data-remove="${p.id}">${icon('bin')} Remove player</button>
              </span>
            </div>
            ${ageButtons(ageOf(p))}
          </div>`).join('')}
      </div>
      <div class="parent-tools">
        <button class="reset-creatures-btn backup-btn" id="save-backup"${players.length ? '' : ' disabled'}>${icon('saveFile')} Save backup</button>
        <button class="reset-creatures-btn backup-btn" id="load-backup">${icon('loadFile')} Load backup</button>
        <a class="reset-creatures-btn manual-link" href="${MANUAL_URL}" target="_blank" rel="noopener">${icon('book')} Game manual</a>
        <a class="reset-creatures-btn review-link" id="review-link" href="#" hidden>${icon('star')} Leave a review</a>
        <button class="reset-creatures-btn credits-btn" id="credits">${icon('heart')} About &amp; credits</button>
        ${liteName() ? `<button class="reset-creatures-btn" id="about-lite">${icon('star')} About Lite</button>` : ''}
        ${PAID_UNLOCK && LITE ? `<button class="reset-creatures-btn full-game-btn" id="full-game">${icon('star')} Full game</button>` : ''}
        ${!LITE && !PAID_UNLOCK && inApp ? `<button class="reset-creatures-btn backup-btn" id="from-lite" hidden>${icon('loadFile')} Copy from Lite</button>` : ''}
      </div>
      <input type="file" id="backup-file" hidden>
      <div class="about-app">
        <p>Brain Beasts${liteName()} version <span id="app-version">…</span></p>
        ${problemHTML()}
      </div>
    </div>`);
  versionText().then(v => { const el = $('#app-version'); if (el) el.textContent = v; });
  // Shown only in the store apps, once the app's own store page is known (the web copy has no store).
  reviewUrl().then(url => {
    const link = $('#review-link');
    if (!url || !link || !link.isConnected) return;
    link.href = url;
    link.hidden = false;
    link.addEventListener('click', stopReviewAsks); // reviewed already: no need to ask (review.js)
  });
  wireBackups();
  wireProblem();
  $('#credits').addEventListener('click', creditsCard);
  $('#about-lite')?.addEventListener('click', aboutLiteCard);
  $('#full-game')?.addEventListener('click', fullGameCard);
  wireFromLite();
  app.querySelectorAll('.age-player').forEach(row => {
    wireAgeButtons(row, age => {
      const p = save.getProfile(row.dataset.id);
      p.age = age;
      save.saveProfile(p);
    });
  });
  app.querySelectorAll('[data-edit]').forEach(btn => btn.addEventListener('click', () => {
    const p = save.getProfile(btn.dataset.edit);
    if (!p) return;
    sfx.tap();
    newProfileScreen(p);
  }));
  app.querySelectorAll('[data-reset]').forEach(btn => btn.addEventListener('click', () => {
    const p = save.getProfile(btn.dataset.reset);
    if (!p) return;
    sfx.tap();
    confirmResetCreatures(p);
  }));
  app.querySelectorAll('[data-remove]').forEach(btn => btn.addEventListener('click', () => {
    const p = save.getProfile(btn.dataset.remove);
    if (!p) return;
    sfx.tap();
    confirmRemovePlayer(p);
  }));
  // Both tours (home screen and first battle) play again the next time this player opens their creature / fights.
  app.querySelectorAll('[data-tour]').forEach(btn => btn.addEventListener('click', () => {
    const p = save.getProfile(btn.dataset.tour);
    if (!p) return;
    sfx.ding();
    p.tutorialDone = false;
    p.battleTutorialDone = false;
    save.saveProfile(p);
    btn.disabled = true;
    toast(`The tour will show next time ${p.name} plays`);
  }));
  $('#back').addEventListener('click', () => { sfx.tap(); parentsExit(); });
}

/**
 * About & credits: who made the game, that its creatures, pictures, music and sounds are its own, and the
 * open-source software inside the tablet app with its licences. The licence texts ship with the game
 * (licences.txt) so the card works with no internet. Closed by OK, back, or a tap outside it.
 */
function creditsCard() {
  sfx.tap();
  const overlay = document.createElement('div');
  overlay.className = 'confirm-overlay';
  overlay.innerHTML = `
    <div class="confirm-card credits-card">
      <h2 class="confirm-title">About Brain Beasts</h2>
      <div class="credits-scroll">
        ${MADE_BY ? `<p class="credits-by">Made by ${escapeHtml(MADE_BY)}</p>` : ''}
        <p>All the creatures, pictures and sound effects were made for this game.</p>
        <h3>Music</h3>
        <p>By Kevin MacLeod (incompetech.com), shortened for the game. Licensed under Creative Commons:
          By Attribution 4.0 License, https://creativecommons.org/licenses/by/4.0/</p>
        <ul class="credits-music">${MUSIC_CREDITS.map(([song, where]) => `<li>“${song}” (${where})</li>`).join('')}</ul>
        <h3>Open-source software</h3>
        <pre class="licence-text">…</pre>
      </div>
      <div class="confirm-actions"><button class="big-btn" id="confirm-no">OK</button></div>
    </div>`;
  app.appendChild(overlay);
  const close = () => { sfx.tap(); overlay.remove(); };
  overlay.querySelector('#confirm-no').addEventListener('click', close);
  overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
  const pre = overlay.querySelector('.licence-text');
  fetch('licences.txt')
    .then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
    .then(t => { pre.textContent = t; })
    .catch(() => { pre.textContent = 'The licence list could not be opened.'; });
}

/** A card with a message and one OK button (also closed by back, or a tap outside it). */
function infoCard(title, html) {
  const overlay = document.createElement('div');
  overlay.className = 'confirm-overlay';
  overlay.innerHTML = `
    <div class="confirm-card">
      <h2 class="confirm-title">${title}</h2>
      <p class="confirm-text">${html}</p>
      <div class="confirm-actions"><button class="big-btn" id="confirm-no">OK</button></div>
    </div>`;
  app.appendChild(overlay);
  const close = () => { sfx.tap(); overlay.remove(); };
  overlay.querySelector('#confirm-no').addEventListener('click', close);
  overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
}

/**
 * Backup files, for grown-ups: the only copy that survives uninstalling the app, or moves the players to
 * another tablet. "Save" writes every player to one file; "Load" picks a file and adds its players,
 * replacing any already here with the same id (after a yes).
 */
function wireBackups() {
  $('#save-backup').addEventListener('click', async () => {
    sfx.tap();
    try {
      const where = await save.exportFile();
      sfx.ding();
      infoCard('Backup saved', `Every player is in one file:<br><b>${escapeHtml(where)}</b><br>Keep a copy somewhere safe, such as email or cloud storage.`);
    } catch (e) {
      sfx.no();
      infoCard('Couldn\'t save', `The backup file couldn't be written (${escapeHtml(e.message || String(e))}).`);
    }
  });
  const input = $('#backup-file');
  $('#load-backup').addEventListener('click', () => { sfx.tap(); input.value = ''; input.click(); });
  input.addEventListener('change', async () => {
    const file = input.files && input.files[0];
    if (!file) return;
    const players = save.readBackupFile(await file.text());
    if (!players || !players.length) {
      sfx.no();
      infoCard('Not a backup', 'That file isn\'t a Brain Beasts backup, or has no players in it.');
      return;
    }
    confirmLoadBackup(players);
  });
}

function confirmLoadBackup(players, copy = "the backup's copy") {
  const replaced = players.filter(p => save.getProfile(p.id)).length;
  const overlay = document.createElement('div');
  overlay.className = 'confirm-overlay';
  overlay.innerHTML = `
    <div class="confirm-card">
      <h2 class="confirm-title">Load ${players.length} player${players.length === 1 ? '' : 's'}?</h2>
      <div class="backup-players">${players.map(p => `<span class="age-name"><span class="avatar">${avatarSVG(p.avatar)}</span><span>${escapeHtml(p.name)}</span></span>`).join('')}</div>
      <p class="confirm-text">${replaced ? `${replaced} already on this device will be replaced by ${copy}.` : 'They are added to the players on this device.'}</p>
      <div class="confirm-actions">
        <button class="big-btn alt" id="confirm-no">Cancel</button>
        <button class="big-btn" id="confirm-yes">Load</button>
      </div>
    </div>`;
  app.appendChild(overlay);
  const close = () => { sfx.tap(); overlay.remove(); };
  overlay.querySelector('#confirm-no').addEventListener('click', close);
  overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
  overlay.querySelector('#confirm-yes').addEventListener('click', () => {
    save.addFromBackup(players);
    sfx.ding();
    overlay.remove();
    parentsScreen();
    toast(`${players.length} player${players.length === 1 ? '' : 's'} loaded`);
  });
}

/**
 * In the full app: "Copy from Lite" shows when Brain Beasts Lite has players on this tablet. The first time the
 * full app opens it brings them over by itself (importFromLite below); this copies them again, for a player who
 * carried on in Lite afterwards, replacing the copy here after a yes.
 */
function wireFromLite() {
  const btn = $('#from-lite');
  if (!btn) return;
  liteSaveTexts().then(texts => {
    const players = save.readSaveTexts(texts);
    if (!players.length || !btn.isConnected) return;
    btn.hidden = false;
    btn.addEventListener('click', () => { sfx.tap(); confirmLoadBackup(players, "Lite's copy"); });
  });
}

/**
 * In the full app, once before the first screen: players saved by Brain Beasts Lite on this tablet that haven't
 * been brought over yet are added (each player once, so one removed here later doesn't come back). Returns the
 * players added, for the welcome card.
 */
async function importFromLite() {
  const texts = await liteSaveTexts();
  if (!texts.length) return [];
  const players = save.readSaveTexts(texts);
  const done = new Set(settings().liteImported || []);
  const fresh = players.filter(p => !done.has(p.id) && !save.getProfile(p.id));
  if (fresh.length) save.addFromBackup(fresh);
  setSetting('liteImported', [...new Set([...done, ...players.map(p => p.id)])]);
  return fresh;
}

/** The last problem the error safety net kept (oops.js), for the support email, with Copy and Clear. */
function problemHTML() {
  const pr = lastProblem();
  if (!pr) return '';
  const when = new Date(pr.at).toLocaleString();
  return `<div class="last-problem">
      <p>Last problem (${escapeHtml(when)}): <code>${escapeHtml(pr.message)}${pr.where ? ` at ${escapeHtml(pr.where)}` : ''}</code></p>
      <button class="reset-creatures-btn" id="copy-problem">Copy for support email</button>
      <button class="reset-creatures-btn alt" id="clear-problem">Clear</button>
    </div>`;
}

function wireProblem() {
  const pr = lastProblem();
  if (!pr) return;
  $('#copy-problem').addEventListener('click', async () => {
    sfx.tap();
    const text = `Brain Beasts ${$('#app-version').textContent}\n${pr.at}\n${pr.message}${pr.where ? ` at ${pr.where}` : ''}\n${pr.stack || ''}`;
    try {
      await navigator.clipboard.writeText(text);
      toast('Copied');
    } catch (e) {
      infoCard('Problem details', `<code class="problem-text">${escapeHtml(text).replace(/\n/g, '<br>')}</code>`);
    }
  });
  $('#clear-problem').addEventListener('click', () => {
    sfx.tap();
    clearProblem();
    $('.last-problem').remove();
  });
}

/**
 * Removing a player takes three separate yeses, so it can't happen by a stray tap or a child poking around:
 *   1. what will go, with Cancel as the big friendly button;
 *   2. "are you sure?" with what they have, and the buttons swapped round so a double tap can't go through;
 *   3. type the player's name to unlock the final Remove button.
 * Each step's go-ahead button only wakes up after a moment. Cancel, or tapping outside the card, stops at any step.
 */
function confirmRemovePlayer(p) {
  const name = escapeHtml(p.name);
  const overlay = document.createElement('div');
  overlay.className = 'confirm-overlay';
  app.appendChild(overlay);
  const close = () => { sfx.tap(); overlay.remove(); };
  overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
  const kept = save.canRestoreFromPC
    ? 'A backup stays on the PC, so they can be brought back with <b>Restore from PC</b>.'
    : 'To keep a copy, use <b>Save backup</b> in Parental controls first.';
  const pips = n => `<div class="remove-steps" aria-label="Step ${n} of 3">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</div>`;
  const wake = (btn, ms = 1200) => {
    btn.disabled = true;
    setTimeout(() => { if (btn.isConnected) btn.disabled = false; }, ms);
  };

  function step1() {
    overlay.innerHTML = `
      <div class="confirm-card">
        ${pips(1)}
        <h2 class="confirm-title"><span class="avatar">${avatarSVG(p.avatar)}</span> Remove ${name}?</h2>
        <p class="confirm-text">This takes ${name} off this device: all their creatures, clothes, backgrounds and coins.</p>
        <div class="confirm-actions">
          <button class="big-btn alt" id="confirm-no">Cancel</button>
          <button class="big-btn danger" id="confirm-yes">Next</button>
        </div>
      </div>`;
    overlay.querySelector('#confirm-no').addEventListener('click', close);
    const yes = overlay.querySelector('#confirm-yes');
    wake(yes, 800);
    yes.addEventListener('click', () => { sfx.tap(); step2(); });
  }

  function step2() {
    const n = p.creatures.length;
    overlay.innerHTML = `
      <div class="confirm-card">
        ${pips(2)}
        <h2 class="confirm-title">Are you sure?</h2>
        <p class="confirm-text">${name} has <b>${n} creature${n === 1 ? '' : 's'}</b> and <b>${COIN} ${p.tokens || 0}</b>.<br>${kept}</p>
        <div class="confirm-actions">
          <button class="big-btn danger" id="confirm-yes">Yes, remove</button>
          <button class="big-btn alt" id="confirm-no">No, keep ${name}</button>
        </div>
      </div>`;
    overlay.querySelector('#confirm-no').addEventListener('click', close);
    const yes = overlay.querySelector('#confirm-yes');
    wake(yes);
    yes.addEventListener('click', () => { sfx.tap(); step3(); });
  }

  function step3() {
    overlay.innerHTML = `
      <div class="confirm-card">
        ${pips(3)}
        <h2 class="confirm-title">Last step</h2>
        <p class="confirm-text">Type <b>${name}</b> to remove them.</p>
        <input type="text" id="confirm-name" maxlength="12" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Name">
        <div class="confirm-actions">
          <button class="big-btn alt" id="confirm-no">Cancel</button>
          <button class="big-btn danger" id="confirm-yes" disabled>Remove forever</button>
        </div>
      </div>`;
    overlay.querySelector('#confirm-no').addEventListener('click', close);
    const input = overlay.querySelector('#confirm-name');
    const yes = overlay.querySelector('#confirm-yes');
    const matches = () => input.value.trim().toLowerCase() === p.name.trim().toLowerCase();
    input.addEventListener('input', () => { yes.disabled = !matches(); });
    yes.addEventListener('click', () => {
      if (!matches()) return;
      if (profile && profile.id === p.id) profile = null;
      save.removeLocal(p.id);
      sfx.no();
      overlay.remove();
      toast(`${p.name} was removed`);
      parentsScreen();
    });
  }

  step1();
}

function confirmResetCreatures(p) {
  const overlay = document.createElement('div');
  overlay.className = 'confirm-overlay';
  overlay.innerHTML = `
    <div class="confirm-card">
      <h2 class="confirm-title">Reset ${escapeHtml(p.name)}'s creatures?</h2>
      <p class="confirm-text">Starts fresh with 2 new eggs.<br>Keeps all clothes, backgrounds and coins.</p>
      <div class="confirm-actions">
        <button class="big-btn alt" id="confirm-no">Cancel</button>
        <button class="big-btn danger" id="confirm-yes">Yes, reset</button>
      </div>
    </div>`;
  app.appendChild(overlay);
  overlay.querySelector('#confirm-no').addEventListener('click', () => { sfx.tap(); overlay.remove(); });
  overlay.querySelector('#confirm-yes').addEventListener('click', () => {
    sfx.buy();
    p.creatures = [];
    p.active = 0;
    p.eggs = [];
    p.startingEggs = 2;
    p.boss = null;
    p.bossesBeaten = [];
    p.bossWins = 0;
    p.disco = false;
    save.saveProfile(p);
    save.flushBackups();
    overlay.remove();
    toast(`${p.name}'s creatures were reset`);
    parentsScreen();
  });
}

async function openProfile(id) {
  profile = save.getProfile(id);
  const newer = await save.syncFromPC(id);
  if (newer) profile = newer;
  if (!profile.creatures.length) {
    if (!profile.startingEggs) profile.startingEggs = 2;
    pickEggScreen({ starter: true });
  } else if (profile.startingEggs > 0 && profile.creatures.length < 2) {
    pickEggScreen({ starter: true });
  } else {
    homeScreen();
  }
}

// ---------- Screen: new player (or changing a player's name and picture, from parental controls) ----------
function newProfileScreen(existing = null) {
  let avatar = existing && AVATARS.includes(existing.avatar) ? existing.avatar : AVATARS[0];
  show(`
    <div class="screen new-player">
      <button class="icon-btn close-btn corner" id="back" aria-label="Back">✖</button>
      <h1 class="title">${existing ? 'Name and picture' : "Hello! What's your name?"}</h1>
      <input type="text" id="name" maxlength="12" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Name" value="${existing ? escapeHtml(existing.name) : ''}">
      <p class="subtitle">Pick your picture</p>
      <div class="avatar-grid">
        ${AVATARS.map(a => `<button class="avatar-choice${a === avatar ? ' selected' : ''}" data-a="${a}" aria-label="${a}">${avatarSVG(a)}</button>`).join('')}
      </div>
      ${existing ? '' : `<p class="subtitle">How old?</p>${ageButtons(DEFAULT_AGE)}`}
      <button class="big-btn" id="go"${existing ? '' : ' disabled'}>${existing ? 'Save ✔' : 'Next ➜'}</button>
    </div>`);
  const name = $('#name');
  const go = $('#go');
  let age = DEFAULT_AGE;
  if (!existing) wireAgeButtons(app.querySelector('.age-row'), a => { age = a; });
  name.addEventListener('input', () => { go.disabled = !name.value.trim(); });
  app.querySelectorAll('.avatar-choice').forEach(btn => btn.addEventListener('click', () => {
    sfx.tap();
    avatar = btn.dataset.a;
    app.querySelectorAll('.avatar-choice').forEach(b => b.classList.toggle('selected', b === btn));
  }));
  $('#back').addEventListener('click', () => { sfx.tap(); if (existing) parentsScreen(); else profilesScreen(); });
  go.addEventListener('click', () => {
    sfx.tap();
    if (existing) {
      // Same player (same id, so the PC and app backups carry on): only the name and picture change.
      const p = save.getProfile(existing.id);
      if (p) {
        p.name = name.value.trim().slice(0, 12);
        p.avatar = avatar;
        save.saveProfile(p);
        save.flushBackups();
        toast(`Saved ${p.name}`);
      }
      parentsScreen();
      return;
    }
    profile = {
      version: save.PROFILE_VERSION, id: save.newId(), name: name.value.trim().slice(0, 12), avatar, age,
      tokens: 0, creatures: [], active: 0, eggs: [], startingEggs: 2, createdAt: Date.now(),
    };
    persist();
    pickEggScreen({ starter: true });
  });
}

// ---------- Screen: pick an egg ----------
// Six elemental eggs, one per element. Picking an element hatches a random available species of that element.
// reward: true is the egg won from a boss: elements where the player already has both species (or has one
// and an egg waiting for the other) are marked done and cannot be picked; ✖ returns home with the egg kept.
// starter: true is the two-egg start: the second egg must be a different element from the first.
function pickEggScreen({ reward = false, starter = false } = {}) {
  const pool = reward ? eggableSpecies(profile) : Object.keys(SPECIES);
  if (reward && !pool.length) { homeScreen(); return; }
  const takenEls = starter ? new Set(profile.creatures.map(c => elementOf(c.species))) : new Set();
  const pickingSecond = starter && profile.creatures.length === 1;
  const title = starter ? (pickingSecond ? 'Pick your 2nd egg!' : 'Pick your 1st egg!') : 'Pick an egg!';
  const byEl = el => pool.filter(sp => SPECIES[sp].element === el);
  const ownedInEl = el => profile.creatures.filter(c => elementOf(c.species) === el);
  const waitingInEl = el => (profile.eggs || []).filter(e => SPECIES[e]?.element === el);
  // Corner badge: a mini portrait of each creature the player already has of this element (and a mini egg
  // for each one still waiting to hatch), so they can see at a glance which eggs they already own.
  const ownedBadge = el => {
    const minis = [
      ...ownedInEl(el).map(c => `<span class="egg-owned-mini stage${c.stage || 0}">${creatureSVG(c)}</span>`),
      ...waitingInEl(el).map(sp => `<span class="egg-owned-mini egg">${eggSVG(sp)}</span>`),
    ];
    return minis.length ? `<span class="egg-owned" aria-hidden="true">${minis.join('')}</span>` : '';
  };
  const cards = Object.keys(ELEMENTS).map((el, i) => {
    const choices = byEl(el);
    const taken = takenEls.has(el) || (reward && choices.length === 0);
    const owned = ownedInEl(el).length + waitingInEl(el).length;
    const label = `${ELEMENTS[el].label} egg${owned ? `, you have ${owned}` : ''}`;
    return `
      <button class="egg-group egg-choice${taken ? ' taken' : ''}" data-el="${el}" style="--el:${ELEMENTS[el].colour}" aria-label="${label}"${taken ? ' disabled' : ''}>
        <span class="egg-el">${taken ? '✔' : ELEMENTS[el].icon}</span>
        ${ownedBadge(el)}
        <span class="egg-art" style="animation-delay:${((i * 0.37) % 2.4).toFixed(2)}s">${eggSVG(el)}</span>
        <span class="egg-label">${ELEMENTS[el].label}</span>
      </button>`;
  }).join('');
  show(`
    <div class="screen egg-pick-screen">
      <button class="icon-btn close-btn corner" id="back" aria-label="Back">✖</button>
      <h1 class="title">${title}</h1>
      ${pickingSecond ? '<p class="subtitle">Pick a different element!</p>' : ''}
      <div class="egg-groups">${cards}</div>
    </div>`);
  $('#back').addEventListener('click', () => { sfx.tap(); if (reward) homeScreen(); else profilesScreen(); });
  app.querySelectorAll('.egg-choice:not(:disabled)').forEach(btn => btn.addEventListener('click', () => {
    const choices = byEl(btn.dataset.el);
    if (!choices.length) return;
    sfx.tap();
    const sp = choices[Math.floor(Math.random() * choices.length)];
    hatchScreen(sp, reward ? 'pick' : false, starter);
  }));
}

// ---------- Screen: hatching ----------
// egg: which waiting egg in profile.eggs this is ('pick' for a boss egg, or the species of an egg found in a
// battle), used up once it has hatched; false for a new player's starter eggs.
// The last tap makes the egg rattle and glow, then it bursts: the shell splits into two halves that fly
// apart, a shockwave ring and spinning rays in the element's colour, shell shards and drawn sparkles, stars
// and element icons spray out, and the baby springs up and bounces with a name ribbon under it. A tap once
// the baby is out (or a few seconds) moves on to naming it.
function hatchScreen(species, fromEgg = false, starter = false) {
  let taps = 0;
  const elId = elementOf(species);
  const el = ELEMENTS[elId];
  show(`
    <div class="screen hatch-screen" style="--el:${el.colour}">
      <h1 class="title" id="hatch-title">Tap the egg!</h1>
      <div class="hatch-stage" id="stage">
        <div class="hatch-rays"></div>
        <div class="hatch-egg" id="egg">${eggSVG(species, 0, T.hatchTaps)}</div>
      </div>
      <div class="tap-hint" id="hint">${icon('tapHand')}</div>
    </div>`);
  const egg = $('#egg');
  const stage = $('#stage');
  const onTap = e => {
    e.preventDefault();
    if (taps >= T.hatchTaps) return;
    taps++;
    sfx.crack();
    egg.innerHTML = eggSVG(species, taps, T.hatchTaps);
    play(egg, 'shake', 300);
    if (taps >= T.hatchTaps) {
      egg.removeEventListener('pointerdown', onTap);
      $('#hint').style.visibility = 'hidden';
      setTimeout(() => { stage.classList.add('charging'); sfx.hatchCharge(); }, 300);
      setTimeout(() => burst(), 1000);
    }
  };

  function burst() {
    if (!stage.isConnected) return;
    const baby = { species, colour: colourBand(elId)[3], pattern: 'plain', stage: 0, egg: fromEgg, starter };
    sfx.hatchBurst();
    const flash = document.createElement('div');
    flash.className = 'flash';
    document.body.appendChild(flash);
    setTimeout(() => flash.remove(), 900);

    const shell = eggSVG(species, T.hatchTaps, T.hatchTaps);
    egg.innerHTML = `
      <div class="hatch-shell top">${shell}</div>
      <div class="hatch-shell bottom">${shell}</div>
      <div class="hatch-baby">${creatureSVG(baby, 'happy')}</div>`;
    stage.classList.remove('charging');
    stage.classList.add('hatched');
    const ring = document.createElement('div');
    ring.className = 'hatch-ring';
    stage.appendChild(ring);

    // A modest spray (about 22 pieces) so the old iPad keeps up: shell shards plus drawn icons.
    const bits = ['sparkle', 'star', elId, 'sparkle', 'star', 'sparkle'];
    for (let i = 0; i < 22; i++) {
      const p = document.createElement('div');
      const a = (i / 22) * Math.PI * 2 + Math.random() * 0.25;
      const far = 170 + Math.random() * 120;
      if (i % 2) {
        p.className = 'hatch-bit shard';
        p.style.setProperty('--dx', `${Math.cos(a) * far * 0.8}px`);
        p.style.setProperty('--dy', `${Math.sin(a) * far * 0.6 + 120}px`); // shards fall
      } else {
        p.className = 'hatch-bit';
        p.innerHTML = icon(bits[(i / 2) % bits.length]);
        p.style.setProperty('--dx', `${Math.cos(a) * far}px`);
        p.style.setProperty('--dy', `${Math.sin(a) * far}px`);
      }
      p.style.setProperty('--r', `${Math.round((Math.random() - 0.5) * 720)}deg`);
      p.style.animationDelay = `${Math.round(Math.random() * 90)}ms`;
      stage.appendChild(p);
      setTimeout(() => p.remove(), 1600);
    }
    // A few sparkles stay and twinkle around the baby.
    [[8, 18], [86, 12], [92, 64], [4, 70]].forEach(([x, y], i) => {
      const s = document.createElement('div');
      s.className = 'hatch-twinkle';
      s.style.left = `${x}%`;
      s.style.top = `${y}%`;
      s.style.animationDelay = `${600 + i * 180}ms`;
      s.innerHTML = icon(i % 2 ? 'star' : 'sparkle');
      stage.appendChild(s);
    });

    const title = $('#hatch-title');
    title.textContent = 'Hello, baby!';
    play(title, 'title-pop');
    const hint = $('#hint');
    hint.className = 'hatch-ribbon';
    hint.style.visibility = '';
    hint.innerHTML = `${el.icon}<span>${escapeHtml(SPECIES[species].name)}</span>`;

    let done = false;
    const next = () => {
      if (done || !stage.isConnected) return;
      done = true;
      customiseScreen(baby);
    };
    setTimeout(() => app.addEventListener('pointerdown', next, { once: true }), 1100);
    setTimeout(next, 3400);
  }
  egg.addEventListener('pointerdown', onTap);
}

// ---------- Screen: name and colour ----------
// The colour comes from the element: pick a lighter or darker shade of it.
function customiseScreen(baby) {
  const el = ELEMENTS[elementOf(baby.species)];
  show(`
    <div class="screen customise">
      <div class="preview" id="preview"></div>
      <div class="options">
        <h1 class="title" style="font-size:36px">${el.icon} Make it yours!</h1>
        <input type="text" id="name" maxlength="12" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Name">
        <div class="swatches">
          ${colourBand(elementOf(baby.species)).map(c => `<button class="swatch" data-c="${c}" style="background:${c}" aria-label="Colour"></button>`).join('')}
        </div>
        <div class="patterns" id="patterns"></div>
        <button class="big-btn" id="done">Done ✔</button>
      </div>
    </div>`);
  const draw = () => {
    $('#preview').innerHTML = creatureSVG(baby, 'happy');
    app.querySelectorAll('.swatch').forEach(s => s.classList.toggle('selected', s.dataset.c === baby.colour));
    $('#patterns').innerHTML = PATTERNS.map(p => `
      <button class="pattern-btn${p === baby.pattern ? ' selected' : ''}" data-p="${p}" aria-label="${p}">
        ${patternSwatchSVG(baby.colour, p)}
      </button>`).join('');
    app.querySelectorAll('.pattern-btn').forEach(b => b.addEventListener('click', () => {
      sfx.tap(); baby.pattern = b.dataset.p; draw();
    }));
  };
  app.querySelectorAll('.swatch').forEach(s => s.addEventListener('click', () => {
    sfx.tap(); baby.colour = s.dataset.c; draw();
  }));
  draw();
  $('#done').addEventListener('click', () => {
    sfx.hatch();
    const now = Date.now();
    const cr = {
      id: save.newId(), name: $('#name').value.trim().slice(0, 12) || SPECIES[baby.species].name,
      species: baby.species, colour: baby.colour, pattern: baby.pattern,
      stage: 0, xp: 0, food: 70, fun: 70, energy: 80, asleep: false, lastTick: now, bornAt: now,
      stats: { ...SPECIES[baby.species].stats },
      // Stars earned in each kind of training since the last growth stage. The most-trained
      // kind is added to `path` when it grows, and the path shapes how it looks.
      trained: { strength: 0, speed: 0, brains: 0 }, path: [],
      outfit: { hat: null, glasses: null, neck: null },
    };
    cr.hp = maxHp(cr);
    profile.creatures.push(cr);
    profile.active = profile.creatures.length - 1;
    // A waiting egg is used up once it has hatched.
    if (baby.egg) {
      const i = (profile.eggs || []).indexOf(baby.egg);
      if (i >= 0) profile.eggs.splice(i, 1);
    }
    if (baby.starter) {
      profile.startingEggs = Math.max(0, (profile.startingEggs || 1) - 1);
    }
    persist();
    if (baby.starter && profile.startingEggs > 0 && profile.creatures.length < 2) {
      pickEggScreen({ starter: true });
      return;
    }
    homeScreen();
    if (baby.starter && profile.creatures.length === 2) toast('Both creatures are in your house! 🏠');
  });
}

// ---------- Game rules ----------

const sleepMult = cr => (T.sleepMultipliers || [1, 1.3, 2.2, 3.5])[cr.sleepRating || 0] || 1;

/**
 * Bring a creature's meters up to date for the time that has passed.
 * Time only counts while the game is open: a long gap means the iPad was put
 * away or the game was closed, and the creature is frozen in time until it comes back.
 */
function applyTime(cr, now) {
  let secs = Math.max(0, (now - (cr.lastTick || now)) / 1000);
  cr.lastTick = now;
  if (secs > T.maxTickGapSec) secs = 0; // the game was closed: nothing changes
  if (secs <= 0) return;
  const mins = secs / 60;
  const decay = cr.asleep ? 0.5 : 1; // sleeping creatures get hungry more slowly
  cr.food = clamp(cr.food - T.foodPerMin * mins * decay);
  cr.fun = clamp(cr.fun - T.funPerMin * mins * decay);
  if (cr.asleep) {
    const mult = sleepMult(cr);
    cr.energy = clamp(cr.energy + T.sleepEnergyPerSec * mult * secs);
    cr.hp = clamp(cr.hp + BATTLE.sleepHealPerSec * mult * secs, 0, maxHp(cr)); // a nap heals a little
  } else {
    cr.energy = clamp(cr.energy - T.energyPerMin * mins);
  }
}

/**
 * Sleeping creatures waiting in the house still recharge while the player looks after another creature
 * (and freeze when the game is closed, using the same maxTickGapSec guard). Returns true if it just woke up.
 */
function applyBackgroundSleep(c, now) {
  if (!c.asleep) return false;
  let secs = Math.max(0, (now - (c.lastTick || now)) / 1000);
  c.lastTick = now;
  if (secs > T.maxTickGapSec) secs = 0;
  if (secs <= 0) return false;
  const mult = sleepMult(c);
  c.energy = clamp(c.energy + T.sleepEnergyPerSec * mult * secs);
  c.hp = clamp(c.hp + BATTLE.sleepHealPerSec * mult * secs, 0, maxHp(c));
  if (c.energy >= 100) {
    c.asleep = false;
    c.sleepRating = 0;
    c.dreamed = false;
    return true;
  }
  return false;
}

const hurt = cr => cr.hp < maxHp(cr) * BATTLE.minHealthToBattle;

function moodOf(cr) {
  if (cr.asleep) return 'sleeping';
  const low = Math.min(cr.food, cr.fun);
  if (low < 25 || hurt(cr)) return 'sad';
  if (cr.energy < 20) return 'sleepy';
  if (low < 55) return 'ok';
  return 'happy';
}

function wantOf(cr) {
  if (cr.asleep) return '';
  if (hurt(cr)) return icon('doctor');
  if (cr.food < 35) return icon('food');
  if (cr.energy < 20) return icon('sleep');
  if (cr.fun < 35) return icon('play');
  return '';
}

const totalStats = cr => STAT_IDS.reduce((sum, id) => sum + (cr.stats?.[id] || 0), 0);

/**
 * Grow a stage once total trained stats hit the current stage's training cap (TRAIN_CAP[stage]).
 * Growing up adds the most-trained kind of training to its path (strong, fast or smart),
 * which shapes how it looks from then on. With no training it follows its best stat.
 */
function checkGrowth(cr) {
  const next = cr.stage + 1;
  if (next < TRAIN_CAP.length && totalStats(cr) >= TRAIN_CAP[cr.stage]) {
    const t = cr.trained || {};
    const top = Math.max(...STAT_IDS.map(id => t[id] || 0));
    const best = bestStat(cr);
    const pick = top > 0 ? ((t[best] || 0) === top ? best : STAT_IDS.find(id => (t[id] || 0) === top)) : best;
    cr.path = [...(cr.path || []).slice(0, cr.stage), pick];
    cr.trained = { strength: 0, speed: 0, brains: 0 };
    cr.stage = next;
    return true;
  }
  return false;
}

// ---------- Screen: home ----------
function homeScreen(opts = {}) {
  const cr = active();
  // Fill in anything missing, so a hand-edited or half-saved creature still works.
  if (!cr.stats) cr.stats = { ...(SPECIES[cr.species] || SPECIES.ember).stats };
  if (!cr.trained) cr.trained = { strength: 0, speed: 0, brains: 0 };
  if (!Array.isArray(cr.path)) cr.path = [];
  if (typeof cr.hp !== 'number') cr.hp = maxHp(cr);
  // Saves from before the shop: nothing bought yet, nothing worn, the free meadow.
  if (!Array.isArray(profile.owned)) profile.owned = [];
  if (!profile.progress) profile.progress = {};
  if (!BACKGROUNDS.some(b => b.id === profile.background)) profile.background = BACKGROUNDS[0].id;
  if (!cr.outfit) cr.outfit = { hat: null, glasses: null, neck: null };
  // Phase 5: boss eggs waiting to hatch, and the disco ball.
  if (!Array.isArray(profile.eggs)) profile.eggs = [];
  checkAchievements(profile);
  // The crown is only for creatures that have beaten a boss (it used to be sold to anyone).
  if (cr.outfit.hat === 'crown' && !cr.bossBeaten) cr.outfit.hat = null;
  // If an older save already hit this stage's training cap without growing yet, grow now.
  const grewOnLoad = checkGrowth(cr);
  applyTime(cr, Date.now());
  persist();

  show(`
    <div class="home">
      <div class="topbar">
        <button class="icon-btn avatar-btn" id="back" aria-label="Players">${avatarSVG(profile.avatar)}</button>
        <button class="icon-btn house-btn" id="house" aria-label="House">${icon('house')}</button>
        <div class="name-block">
          <div class="name" id="cname"></div>
          <div class="stars" id="stars"></div>
          <div class="xp-bar"><div class="xp-fill" id="xp"></div></div>
        </div>
        <div class="top-stats">
          ${STATS.map(s => `<div class="top-stat" id="ts-${s.id}" aria-label="${s.label}">${s.icon}<b></b></div>`).join('')}
        </div>
        <div class="tokens" id="tokens"></div>
      </div>
      <div class="meters">
        <div class="meter">${icon('food')}<div class="meter-bar"><div class="meter-fill" id="m-food"></div></div></div>
        <div class="meter">${icon('fun')}<div class="meter-bar"><div class="meter-fill" id="m-fun"></div></div></div>
        <div class="meter">${icon('energy')}<div class="meter-bar"><div class="meter-fill" id="m-energy"></div></div></div>
        <div class="meter">${icon('heart')}<div class="meter-bar"><div class="meter-fill" id="m-hp"></div></div></div>
      </div>
      <div class="scene" id="scene">
        <div class="sun" id="sun"></div>
        <div class="decor" id="decor"></div>
        <button class="icon-btn close-btn tray-close" id="close-tray" aria-label="Close">✖</button>
        <div class="creature-wrap" id="wrap">
          <div id="creature"></div>
        </div>
        <div class="bubble" id="bubble"></div>
      </div>
      <nav class="actions" id="actions">
        ${[['feed', 'Feed'], ['play', 'Play'], ['sleep', 'Sleep'], ['train', 'Train'], ['battle', 'Battle'],
          ['doctor', 'Doctor'], ['dress', 'Dress up'], ['shop', 'Shop']]
          .map(([id, label]) => `<button class="action" id="${id}">${icon(id)}<span>${label}</span></button>`).join('')}
      </nav>
      <div class="tray" id="tray">
        ${FOODS.map(f => `<button class="action" data-food="${f.id}">${f.icon}<span>${f.label}</span></button>`).join('')}
      </div>
    </div>`);

  const homeEl = $('.home');
  const el = {
    creature: $('#creature'), bubble: $('#bubble'), scene: $('#scene'), wrap: $('#wrap'),
    tokens: $('#tokens'), tray: $('#tray'), closeTray: $('#close-tray'), actions: $('#actions'),
  };
  let drawnKey = '';
  let drawnBg = '';
  let playing = null;    // ball game state while playing
  let closeOverlay = null; // set while training or the doctor is open over the scene
  let hush = false;        // no music: growing up (its own hum)
  let training = false;    // a training game is on: the battle music, softly, under its sounds
  let closeDream = null;   // set while asleep: the single bedtime dream
  let lastTickle = 0;
  let busy = false;      // true during short animations (eating), to avoid double taps
  let left = false;      // true once this screen is being left for another

  function meterColour(v) { return v < 25 ? 'var(--bad)' : v < 55 ? 'var(--warn)' : 'var(--good)'; }

  function render() {
    // Leaving the screen closes any training or doctor overlay, whose onClose asks for a redraw; by then the
    // profile has gone, so there is nothing to draw (drawing anyway crashed and froze the old screen).
    if (left) return;
    music(hush ? null : training ? 'training' : cr.asleep ? 'lullaby' : 'home');
    const mood = moodOf(cr);
    const o = cr.outfit;
    const key = `${cr.stage}|${cr.path.join()}|${mood}|${cr.colour}|${cr.pattern}|${o.hat}|${o.glasses}|${o.neck}`;
    if (key !== drawnKey) {
      el.creature.innerHTML = creatureSVG(cr, mood);
      drawnKey = key;
    }
    const bg = BACKGROUNDS.find(b => b.id === profile.background) || BACKGROUNDS[0];
    if (bg.id !== drawnBg) {
      if (drawnBg) el.scene.classList.remove(`bg-${drawnBg}`);
      el.scene.classList.add(`bg-${bg.id}`);
      $('#decor').innerHTML = decorHTML(bg);
      drawnBg = bg.id;
    }
    el.creature.classList.toggle('sleeping', !!cr.asleep);
    setHTML($('#cname'), `${ELEMENTS[elementOf(cr.species)].icon} ${escapeHtml(cr.name)}`);
    setHTML($('#stars'), `${starRow(cr.stage + 1)} ${STAGE_NAMES[cr.stage]}`);
    const baseStats = (SPECIES[cr.species] || SPECIES.ember).stats;
    const baseTotal = STAT_IDS.reduce((sum, id) => sum + (baseStats[id] || 0), 0);
    const pts = totalStats(cr);
    const prevCap = cr.stage > 0 ? TRAIN_CAP[cr.stage - 1] : baseTotal;
    const lo = pts < prevCap ? baseTotal : prevCap;
    const hi = TRAIN_CAP[cr.stage] || TRAIN_CAP[TRAIN_CAP.length - 1];
    $('#xp').style.width = `${clamp(((pts - lo) / Math.max(1, hi - lo)) * 100)}%`;
    setHTML(el.tokens, `${COIN} ${profile.tokens}`);
    // The house button bounces while there is an egg to hatch there.
    $('#house').classList.toggle('waiting', houseWaiting());
    for (const s of STATS) {
      const b = $(`#ts-${s.id} b`);
      const v = String(cr.stats[s.id]);
      if (b.textContent !== v) b.textContent = v;
    }
    for (const k of ['food', 'fun', 'energy']) {
      const m = $('#m-' + k);
      m.style.width = `${cr[k]}%`;
      m.style.backgroundColor = meterColour(cr[k]);
    }
    const hpPct = clamp((cr.hp / maxHp(cr)) * 100);
    $('#m-hp').style.width = `${hpPct}%`;
    $('#m-hp').style.backgroundColor = meterColour(hpPct);
    const want = (playing || closeOverlay) ? '' : wantOf(cr);
    setHTML(el.bubble, want);
    el.bubble.classList.toggle('show', !!want);
    el.scene.classList.toggle('night', !!cr.asleep);
    setHTML($('#sun'), cr.asleep ? icon('moon') : bg.sun);
    const sleepBtn = $('#sleep');
    setHTML(sleepBtn, cr.asleep ? `${icon('sun')}<span>Wake</span>` : `${icon('sleep')}<span>Sleep</span>`);
    $('#feed').disabled = !!cr.asleep;
    $('#play').disabled = !!cr.asleep;
    $('#train').disabled = !!cr.asleep;
    $('#battle').disabled = !!cr.asleep;
    $('#train').classList.toggle('locked', liteLocked(cr));
    $('#battle').classList.toggle('locked', liteLocked(cr));
    $('#doctor').disabled = !!cr.asleep;
    $('#dress').disabled = !!cr.asleep;
    $('#shop').disabled = !!cr.asleep;
    let zzz = $('.zzz');
    if (cr.asleep && !zzz) {
      zzz = document.createElement('div');
      zzz.className = 'zzz';
      zzz.textContent = 'Z z z';
      el.wrap.appendChild(zzz);
    } else if (!cr.asleep && zzz) zzz.remove();
    // Bedtime dream: runs once when put to sleep to set the sleep rating, then prompts switching creatures.
    if (cr.asleep && !cr.dreamed && !closeDream && !closeOverlay) {
      homeEl.classList.add('focus'); // before the dream measures the scene (see the toggle below)
      closeDream = openDream({
        scene: el.scene,
        hasOtherCreatures: profile.creatures.length > 1,
        multipliers: T.sleepMultipliers,
        onRated(rating) {
          cr.sleepRating = rating;
          cr.dreamed = true;
          persist();
          render();
        },
        onSwitchHouse() {
          if (closeDream) { closeDream(); closeDream = null; }
          persist();
          houseScreen();
        },
        onDone() {
          if (closeDream) { closeDream(); closeDream = null; }
          render();
        },
      });
    } else if (!cr.asleep && closeDream) {
      closeDream();
      closeDream = null;
    }
    // Training, the doctor or a dream is open: on a short screen (a phone on its side) style.css hides the top bar,
    // meters and buttons so it gets the whole screen.
    homeEl.classList.toggle('focus', !!(closeOverlay || closeDream));
    // Once the bedtime dream is done, show the sleep rating and a handy button to switch creatures.
    let badge = el.scene.querySelector('.sleep-badge');
    if (cr.asleep && cr.dreamed && !closeDream && !closeOverlay) {
      if (!badge) {
        badge = document.createElement('div');
        badge.className = 'sleep-badge';
        el.scene.appendChild(badge);
      }
      const mult = sleepMult(cr);
      const multStr = `${Number.isInteger(mult) ? mult : mult.toFixed(1)}×`;
      const starsHtml = cr.sleepRating > 0 ? `<span class="sleep-stars">${starRow(cr.sleepRating)}</span>` : '';
      const switchHtml = profile.creatures.length > 1 ? `<button class="sleep-switch-btn" id="sleep-switch">${icon('house')} Switch</button>` : '';
      const html = `${starsHtml}<span class="sleep-speed">${icon('moon')} ${multStr} ${icon('energy')}</span>${switchHtml}`;
      if (badge._html !== html) {
        badge.innerHTML = html;
        badge._html = html;
        badge.querySelector('#sleep-switch')?.addEventListener('click', () => {
          sfx.tap();
          persist();
          houseScreen();
        });
      }
    } else if (badge) {
      badge.remove();
    }
  }

  /** Floating "+3 coins" style text above the creature. Markup, so it can hold an icon. */
  function floatText(html, colour = '#3b2d47', x = null) {
    const f = document.createElement('div');
    f.className = 'float';
    f.innerHTML = html;
    f.style.left = x == null ? `${45 + Math.random() * 10}%` : `${x.toFixed(0)}px`;
    f.style.top = '30%';
    f.style.color = colour;
    el.scene.appendChild(f);
    setTimeout(() => f.remove(), 1300);
  }

  function reward(tokens) {
    if (tokens) {
      profile.tokens += tokens;
      sfx.coin();
      floatText(`+${tokens} ${COIN}`);
      play(el.tokens, 'bump', 400);
    }
  }

  function unlockAchievements() {
    const newly = checkAchievements(profile);
    if (newly.length) {
      sfx.chime();
      toast(`🏆 Unlocked! ${newly[0].label}`);
    }
  }

  // Growing up: the full-screen celebration in growUp.js. It heals fully (growing up also raises max
  // health) and gives some tokens; the home screen is redrawn behind it with the new look.
  let closeGrowth = null;
  function growUp() {
    if (left || closeGrowth) return;
    if (closeOverlay) { closeOverlay(); closeOverlay = null; training = false; el.actions.style.visibility = ''; }
    cr.hp = maxHp(cr);
    profile.tokens += T.tokensGrow;
    if (cr.stage >= 2) {
      profile.progress.adultsGrown = Math.max(profile.progress.adultsGrown || 0, profile.creatures.filter(c => c.stage >= 2).length);
      unlockAchievements();
      noteGrownUp(); // a grown-ups' review ask may be due next time Parental controls opens (review.js)
    }
    persist();
    drawnKey = '';
    hush = true;
    render();
    closeGrowth = celebrateGrowth({
      host: $('.home'), cr, tokens: T.tokensGrow,
      onDone() {
        closeGrowth = null;
        hush = false;
        render();
        play(el.tokens, 'bump', 400);
        play(el.creature, 'jump', 500);
        // The last species grown up: the secret egg is ready on the house's roof.
        if (!profile.disco && collection(profile).ready) toast('🏠 A secret egg! 🪩');
        // Lite: a grown-up can't train or battle, so say where the rest of the game is.
        if (liteLocked(cr)) setTimeout(() => { if (!left) liteCard({ cr, grown: true, askGrownUp }); }, 700);
      },
    });
  }

  // ----- Feed -----
  function setFeeding(open) {
    el.tray.classList.toggle('open', open);
    el.closeTray.classList.toggle('open', open);
  }
  $('#feed').addEventListener('click', () => { sfx.tap(); setFeeding(true); });
  el.closeTray.addEventListener('click', () => { sfx.tap(); setFeeding(false); });
  app.querySelectorAll('[data-food]').forEach(btn => btn.addEventListener('click', () => {
    if (busy) return;
    const food = FOODS.find(f => f.id === btn.dataset.food);
    if (cr.food >= 95) {
      sfx.no();
      play(el.creature, 'no', 700);
      toast('Too full!');
      return;
    }
    busy = true;
    // Fly the food from the button to the creature's mouth.
    const from = btn.getBoundingClientRect();
    const home = app.querySelector('.home').getBoundingClientRect();
    const to = el.wrap.getBoundingClientRect();
    const fly = document.createElement('div');
    fly.className = 'flying';
    fly.innerHTML = food.icon;
    fly.style.left = `${from.left - home.left + from.width / 2 - 32}px`;
    fly.style.top = `${from.top - home.top}px`;
    app.querySelector('.home').appendChild(fly);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      fly.style.left = `${to.left - home.left + to.width / 2 - 32}px`;
      fly.style.top = `${to.top - home.top + to.height * 0.55}px`;
      fly.style.transform = 'scale(0.5)';
    }));
    setTimeout(() => {
      fly.remove();
      sfx.munch();
      play(el.creature, 'munch', 900);
      const wasHungry = cr.food < 80;
      cr.food = clamp(cr.food + food.food);
      cr.fun = clamp(cr.fun + food.fun);
      cr.energy = clamp(cr.energy + food.energy);
      if (wasHungry) reward(T.tokensFeed);
      persist();
      render();
      busy = false;
    }, 520);
  }));

  // ----- Tickle (tap the creature) -----
  el.creature.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (playing || closeOverlay) return;
    if (cr.asleep) { sfx.snore(); return; }
    const now = Date.now();
    if (now - lastTickle < T.tickleCooldownMs) return;
    lastTickle = now;
    sfx.giggle();
    play(el.creature, 'giggle', 500);
    cr.fun = clamp(cr.fun + 2);
    floatText(icon('heart'));
    render();
  });

  // ----- Play: catch the ball -----
  $('#play').addEventListener('click', () => {
    sfx.tap();
    if (cr.energy < 15) {
      sfx.no();
      play(el.creature, 'no', 700);
      toast('Too tired! 😴');
      return;
    }
    startPlay();
  });

  // Fetch! The ball sits in the meadow. Tap anywhere to throw it there (or tap the ball to throw it far
  // away); it flies in an arc and bounces, and the creature runs after it and jumps to catch it. A few
  // catches and it's had a lovely play. Moves use transforms only, so the A9 stays smooth.
  function startPlay() {
    setFeeding(false);
    el.actions.style.visibility = 'hidden';
    const scene = el.scene, wrap = el.wrap;
    const B = 86;                       // ball size
    const W = scene.clientWidth, H = scene.clientHeight;
    const ground = H * 0.94;            // where the creature's feet are (its wrap sits 6% up)
    const restY = ground - B + 6;       // the ball's top when it's lying on the grass
    const wrapW = wrap.offsetWidth;
    // How far from the ball the creature stops: half its drawn body (babies and kids are drawn smaller inside
    // the same box) plus half the ball, so it ends up nose to ball rather than standing on it.
    const reach = Math.min(wrapW * [0.68, 0.84, 1][cr.stage] * 0.42 + B * 0.45, W * 0.25);
    let beastX = W / 2;                 // the creature's centre
    const timers = [];
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    playing = { catches: 0, timers, ready: false, thrown: false };

    const counter = document.createElement('div');
    counter.className = 'catches';
    const stop = document.createElement('button');
    stop.className = 'icon-btn close-btn stop-play';
    stop.textContent = '✖';
    const shadow = document.createElement('div');
    shadow.className = 'ball-shadow';
    const ball = document.createElement('button');
    ball.className = 'ball';
    ball.setAttribute('aria-label', 'Ball');
    ball.innerHTML = `<span class="ball-poke"><span class="ball-spin">${icon('ball')}</span></span>`;
    const spin = ball.querySelector('.ball-spin');
    const hint = document.createElement('div');
    hint.className = 'tap-hint play-hint';
    hint.innerHTML = icon('tapHand');
    scene.append(shadow, ball, counter, stop);
    playing.parts = [counter, stop, ball, shadow, hint];

    const ballAt = (x, y) => `translate3d(${(x - B / 2).toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    const shadowAt = (x, lift) => `translate3d(${(x - B / 2).toFixed(1)}px, ${(ground - 12).toFixed(1)}px, 0) scale(${Math.max(0.45, 1 - lift / 260).toFixed(2)})`;
    let ballX = Math.min(W - B, beastX + reach + B * 0.6); // start beside the creature
    let turn = 0;
    const place = () => {
      ball.style.transform = ballAt(ballX, restY);
      shadow.style.transform = shadowAt(ballX, 0);
      spin.style.transform = `rotate(${turn}deg)`;
    };
    place();

    const showCount = () => {
      counter.innerHTML = icon('ball').repeat(playing.catches) + '<i class="catch-gap"></i>'.repeat(T.playCatches - playing.catches);
    };
    const ready = () => {
      if (!playing) return;
      playing.ready = true;
      ball.classList.add('ready');
    };

    /** The creature runs (leaning, hopping) to centre x over ms. */
    function runTo(x, ms) {
      wrap.classList.remove('lean-l', 'lean-r');
      if (Math.abs(x - beastX) > 8) wrap.classList.add('running', x < beastX ? 'lean-l' : 'lean-r');
      wrap.style.transition = `transform ${ms}ms ease-in-out`;
      wrap.style.transform = `translateX(-50%) translateX(${(x - W / 2).toFixed(1)}px)`;
      beastX = x;
      later(() => wrap.classList.remove('running', 'lean-l', 'lean-r'), ms);
    }

    /** Throw the ball so it lands with its centre at x. */
    function throwTo(x) {
      if (!playing || !playing.ready) return;
      playing.ready = false;
      ball.classList.remove('ready');
      if (!playing.thrown) { playing.thrown = true; hint.remove(); }
      x = Math.max(B / 2 + 12, Math.min(W - B / 2 - 12, x));
      const x0 = ballX, dist = Math.abs(x - x0);
      const peak = Math.min(H * 0.5, 110 + dist * 0.35);
      const ms = Math.min(1300, 650 + dist * 0.6);
      const turnTo = turn + ((x - x0) / (Math.PI * B)) * 360 * 1.6;
      // A high arc that lands four fifths of the way, then a little bounce the rest.
      const ballFrames = [], shadowFrames = [];
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        let bx, lift;
        if (t <= 0.72) { const u = t / 0.72; bx = x0 + (x - x0) * 0.82 * u; lift = peak * 4 * u * (1 - u); }
        else { const u = (t - 0.72) / 0.28; bx = x0 + (x - x0) * (0.82 + 0.18 * u); lift = peak * 0.22 * 4 * u * (1 - u); }
        ballFrames.push({ transform: ballAt(bx, restY - lift), offset: t });
        shadowFrames.push({ transform: shadowAt(bx, lift), offset: t });
      }
      sfx.whoosh();
      ball.animate(ballFrames, { duration: ms, easing: 'linear' });
      shadow.animate(shadowFrames, { duration: ms, easing: 'linear' });
      spin.animate([{ transform: `rotate(${turn}deg)` }, { transform: `rotate(${turnTo}deg)` }], { duration: ms, easing: 'ease-out' });
      ballX = x; turn = turnTo % 360;
      place(); // where it ends up, shown once the flight is over
      later(() => sfx.pop(), ms * 0.72);

      // The creature dashes over and stops just short of where the ball will land.
      const side = x >= beastX ? 1 : -1;
      const target = Math.max(reach, Math.min(W - reach, x - side * reach));
      const runMs = Math.max(400, Math.abs(target - beastX) / 0.6);
      later(() => runTo(target, runMs), 120);
      later(caught, Math.max(ms, 120 + runMs) + 60);
    }

    function caught() {
      if (!playing) return;
      playing.catches++;
      sfx.boing();
      play(el.creature, 'jump', 500);
      // A happy header: the ball pops up and drops back on the grass.
      ball.animate([
        { transform: ballAt(ballX, restY) },
        { transform: ballAt(ballX, restY - 95), offset: 0.45 },
        { transform: ballAt(ballX, restY) },
      ], { duration: 520, easing: 'ease-in-out' });
      shadow.animate([
        { transform: shadowAt(ballX, 0) }, { transform: shadowAt(ballX, 95), offset: 0.45 }, { transform: shadowAt(ballX, 0) },
      ], { duration: 520, easing: 'ease-in-out' });
      floatText(icon('heart'), '#3b2d47', beastX);
      showCount();
      if (playing.catches >= T.playCatches) later(() => endPlay(true), 750);
      else later(ready, 520);
    }

    // Tap the grass or sky to throw it there; tap the ball itself to throw it far away from the creature.
    const onTap = e => {
      if (!playing || e.target.closest('.stop-play')) return;
      e.preventDefault();
      const r = scene.getBoundingClientRect();
      let x = e.clientX - r.left;
      if (e.target.closest('.ball') || Math.abs(x - ballX) < B * 0.4) {
        x = beastX < W / 2 ? W * (0.62 + Math.random() * 0.3) : W * (0.08 + Math.random() * 0.3);
      }
      throwTo(x);
    };
    scene.addEventListener('pointerdown', onTap);
    playing.stopListening = () => scene.removeEventListener('pointerdown', onTap);

    stop.addEventListener('click', () => endPlay(false));
    // Show a tapping hand over the ball if nobody has thrown it yet.
    later(() => {
      if (!playing || playing.thrown) return;
      hint.style.left = `${ballX - 40}px`;
      hint.style.top = `${restY - 70}px`;
      scene.appendChild(hint);
    }, 2200);
    showCount();
    ready();
    render();
  }

  function endPlay(finished) {
    if (!playing) return;
    playing.timers.forEach(clearTimeout);
    playing.stopListening();
    playing.parts.forEach(p => p.remove());
    playing = null;
    // Trot back to the middle.
    const wrap = el.wrap;
    wrap.classList.remove('running', 'lean-l', 'lean-r');
    wrap.style.transition = 'transform 400ms ease-in-out';
    wrap.style.transform = '';
    setTimeout(() => { if (!playing) wrap.style.transition = ''; }, 420);
    el.actions.style.visibility = '';
    if (finished) {
      cr.fun = clamp(cr.fun + 25);
      cr.energy = clamp(cr.energy - 12);
      sfx.giggle();
      reward(T.tokensPlay);
      persist();
    }
    render();
  }

  // ----- Sleep -----
  $('#sleep').addEventListener('click', () => {
    sfx.tap();
    if (playing) endPlay(false);
    applyTime(cr, Date.now());
    cr.asleep = !cr.asleep;
    cr.sleepRating = 0;
    cr.dreamed = false;
    setFeeding(false);
    persist();
    render();
  });

  // ----- Train -----
  $('#train').addEventListener('click', () => {
    if (closeOverlay || playing) return; // never stack a second overlay on one that's open
    sfx.tap();
    if (liteLocked(cr)) { setFeeding(false); liteCard({ cr, askGrownUp }); return; }
    setFeeding(false);
    el.actions.style.visibility = 'hidden';
    closeOverlay = openTraining({
      scene: el.scene, wrap: el.wrap, creatureEl: el.creature, cr, age: ageOf(profile),
      play, toast, floatText,
      getTokens: () => profile.tokens,
      askGrownUp,
      onGame(on) { if (training !== on) { training = on; render(); } },
      onResetStats() {
        profile.tokens = Math.max(0, profile.tokens - TRAINING.resetPrice);
        cr.stats = { ...(SPECIES[cr.species] || SPECIES.ember).stats };
        cr.trained = { strength: 0, speed: 0, brains: 0 };
        persist();
        render();
        play(el.tokens, 'bump', 400);
        STATS.forEach(s => play($(`#ts-${s.id}`), 'bump', 400));
      },
      onFinish({ stat, stars, gain }) {
        cr.stats[stat] += gain;
        cr.trained[stat] = (cr.trained[stat] || 0) + stars;
        cr.energy = clamp(cr.energy - TRAINING.energyCost);
        cr.food = clamp(cr.food - TRAINING.foodCost);
        const key = stat === 'strength' ? 'trainStrong' : stat === 'speed' ? 'trainFast' : 'trainSmart';
        profile.progress[key] = (profile.progress[key] || 0) + 1;
        reward(TRAINING.tokens);
        const grew = checkGrowth(cr);
        unlockAchievements();
        persist();
        render();
        if (gain > 0) play($(`#ts-${stat}`), 'bump', 400);
        if (grew) setTimeout(growUp, 500);
      },
      onClose() {
        closeOverlay = null;
        training = false;
        el.actions.style.visibility = '';
        render();
      },
    });
    render();
  });

  // ----- Doctor -----
  function doctor() {
    if (closeOverlay || playing) return;
    setFeeding(false);
    el.actions.style.visibility = 'hidden';
    closeOverlay = openDoctor({
      scene: el.scene, wrap: el.wrap, cr, maxHp: maxHp(cr), toast,
      onHealed() {
        cr.hp = maxHp(cr);
        persist();
        drawnKey = '';
        render();
        play(el.creature, 'jump', 500);
      },
      onClose() {
        closeOverlay = null;
        el.actions.style.visibility = '';
        render();
      },
    });
    render();
  }
  $('#doctor').addEventListener('click', () => { sfx.tap(); doctor(); });

  // ----- Battle -----
  $('#battle').addEventListener('click', () => {
    sfx.tap();
    if (liteLocked(cr)) { setFeeding(false); liteCard({ cr, askGrownUp }); return; }
    if (hurt(cr)) {
      sfx.no();
      toast('Visit the doctor first! 🏥');
      play($('#doctor'), 'pulse', 2400);
      return;
    }
    if (cr.energy < BATTLE.energyCost + 5) {
      sfx.no();
      play(el.creature, 'no', 700);
      toast('Too tired! 😴');
      return;
    }
    persist();
    show(''); // runs this screen's cleanup
    cleanup = openBattle({
      app, profile, cr, persist, toast,
      onCheckAchievements: unlockAchievements,
      onVersus: () => versusScreen(),
      onLite: () => liteCard({ askGrownUp }),
      onExit: result => (result.hatch ? hatchEgg(result.hatch) : homeScreen(result)),
    });
  });

  // ----- Shop and wardrobe (full screen, like battles) -----
  function dressing(mode) {
    sfx.tap();
    if (playing) endPlay(false);
    persist();
    show(''); // runs this screen's cleanup
    cleanup = openDressing({ app, profile, cr, persist, toast, mode, onExit: () => homeScreen() });
  }
  $('#dress').addEventListener('click', () => dressing('wardrobe'));
  $('#shop').addEventListener('click', () => dressing('shop'));

  // ----- Coming soon (kept for future locked buttons) -----
  app.querySelectorAll('[data-soon]').forEach(b => b.addEventListener('click', () => {
    sfx.no();
    toast('Coming soon!');
  }));

  $('#back').addEventListener('click', () => {
    sfx.tap();
    persist();
    save.flushBackups();
    profilesScreen();
  });

  // ----- House: see every creature and pick which one to look after -----
  $('#house').addEventListener('click', () => {
    sfx.tap();
    if (playing) endPlay(false);
    persist();
    houseScreen();
  });

  // ----- Clock: update meters once a second -----
  let saveCounter = 0;
  const clock = setInterval(() => {
    const now = Date.now();
    applyTime(cr, now);
    // Sleeping creatures waiting in the house recover energy and health while you look after another creature.
    for (const other of profile.creatures) {
      if (other !== cr && other.asleep && applyBackgroundSleep(other, now)) {
        toast(`☀️ ${other.name} woke up!`);
        persist();
      }
    }
    // Wake up when fully rested (wait if the bedtime dream or its result card is still on screen).
    if (cr.asleep && cr.energy >= 100 && !closeDream) {
      cr.asleep = false;
      cr.sleepRating = 0;
      cr.dreamed = false;
      reward(T.tokensSleep);
      toast('Good morning! ☀️');
    }
    render();
    if (++saveCounter >= 10) { saveCounter = 0; persist(); }
  }, 1000);

  window.addEventListener('brainbeasts:edition', render);

  cleanup = () => {
    left = true;
    clearInterval(clock);
    window.removeEventListener('brainbeasts:edition', render);
    if (playing) { playing.timers.forEach(clearTimeout); playing = null; }
    if (closeOverlay) closeOverlay();
    if (closeDream) closeDream();
    if (closeGrowth) closeGrowth();
    if (closeTour) closeTour();
  };

  render();

  // Coming back from a battle: celebrate growing up, or go straight to the doctor.
  if (opts.grew || grewOnLoad) setTimeout(growUp, 400);
  else if (opts.toDoctor) setTimeout(doctor, 300);
  else if (!profile.tutorialDone && !cr.asleep) setTimeout(tour, 700);

  // ----- First-time tour: each meter and the button that fills it, then the other buttons -----
  let closeTour = null;
  function tour() {
    if (left || playing || closeOverlay || closeDream || profile.tutorialDone) return;
    const meter = id => $(`#m-${id}`).closest('.meter');
    const arrow = '<span class="tut-arrow">➜</span>';
    const escapeHtml = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    // Picture: the button, an arrow, then the meter it fills, drawn full.
    const pair = (meterIcon, button) => `${icon(button)}${arrow}${icon(meterIcon)}<span class="tut-bar"></span>`;
    closeTour = runTutorial([
      { pics: creatureSVG(cr, 'happy'), text: `Hi! I'm <b>${escapeHtml(cr.name)}</b>.<br>Let me show you how to look after me!` },
      { targets: [meter('food'), $('#feed')], pics: pair('food', 'feed'),
        text: 'My <b>tummy</b> gets empty over time.<br>Tap <b>Feed</b> to fill it up.' },
      { targets: [meter('fun'), $('#play')], pics: pair('fun', 'play'),
        text: 'I get <b>bored</b> slowly.<br><b>Play</b> ball with me (and pat me!) to cheer me up.' },
      { targets: [meter('energy'), $('#sleep')], pics: pair('energy', 'sleep'),
        text: 'Playing and training use up my <b>energy</b>.<br>Put me to <b>Sleep</b> to fill it again.' },
      { targets: [meter('hp'), $('#doctor')], pics: pair('heart', 'doctor'),
        text: 'Battles hurt my <b>health</b>.<br>The <b>Doctor</b> makes me better.' },
      { targets: [$('#train'), $('.top-stats')], pics: icon('train'),
        text: '<b>Train</b> me to get Strong, Fast or Smart.<br>That helps me grow up!' },
      { targets: [$('#battle'), el.tokens], pics: icon('battle'),
        text: '<b>Battle</b> other beasts to win coins.' },
      { targets: [$('#dress'), $('#shop')], pics: `${icon('shop')}${arrow}${icon('dress')}`,
        text: 'Buy clothes in the <b>Shop</b>, then <b>Dress</b> me up!' },
      { targets: [$('#house')], pics: icon('house'),
        text: 'All your beasts live in the <b>house</b>.' },
      { pics: creatureSVG(cr, 'happy'), text: 'Have fun! 💛' },
    ], () => {
      closeTour = null;
      profile.tutorialDone = true;
      persist();
    });
  }
}

// ---------- Screen: the house ----------
/** An egg is waiting in the house: one won from the boss, or the secret egg. */
function houseWaiting() {
  return profile.eggs.length > 0 || (!profile.disco && collection(profile).ready);
}

/** Hatch a waiting egg: a boss egg ('pick') lets the player choose the species; a found egg is that species. */
function hatchEgg(egg) {
  if (egg === 'pick') pickEggScreen({ reward: true });
  else if (SPECIES[egg]) hatchScreen(egg, egg);
  else homeScreen();
}

// ---------- Screen: friend battles (two iPads, through the PC) ----------
function versusScreen() {
  show('');
  cleanup = openVersus({
    app, profile, persist, toast,
    onExit: () => homeScreen(),
  });
}

function houseScreen() {
  music('home');
  const now = Date.now();
  for (const c of profile.creatures) {
    if (c.asleep) applyBackgroundSleep(c, now);
  }
  show('');
  cleanup = openHouse({
    app, profile, moodOf, toast, persist,
    onPick(i) {
      profile.active = i;
      // Awake creatures waiting in the house are frozen in time: start this one's clock from now.
      // Sleeping creatures keep their lastTick so their recharge continues smoothly.
      if (!profile.creatures[i].asleep) profile.creatures[i].lastTick = Date.now();
      persist();
      homeScreen();
    },
    onHatchEgg: egg => hatchEgg(egg),
    onDisco: () => partyScreen(true),
    onParty: () => partyScreen(false),
    onExit: () => homeScreen(),
  });
}

// ---------- Screen: the secret egg and the dance party ----------
function partyScreen(hatch) {
  music(null);
  show('');
  cleanup = openParty({
    app, profile, hatch,
    onHatched() { profile.disco = true; persist(); },
    onExit: () => houseScreen(),
  });
}

// ---------- Screen: restore from the PC ----------
async function restoreScreen() {
  show(`<div class="screen"><h1 class="title">Looking on the PC…</h1></div>`);
  const found = await save.restorableProfiles();
  show(`
    <div class="screen">
      <button class="icon-btn close-btn corner" id="back" aria-label="Back">✖</button>
      <h1 class="title">Restore from PC</h1>
      <p class="subtitle">${found.length ? 'Tap a player to bring them back to this iPad.' : 'No other players are saved on the PC.'}</p>
      <div class="profile-grid">
        ${found.map(p => `<button class="profile-card" data-id="${p.id}"><span class="avatar">${avatarSVG(p.avatar)}</span>${escapeHtml(p.name)}</button>`).join('')}
      </div>
    </div>`);
  $('#back').addEventListener('click', profilesScreen);
  app.querySelectorAll('.profile-card').forEach(btn => btn.addEventListener('click', () => {
    const p = found.find(x => x.id === btn.dataset.id);
    save.addRestored(p);
    sfx.hatch();
    toast(`${p.name} is back!`);
    profilesScreen();
  }));
}

// ---------- Start ----------
// A promise chain rather than top-level await: older Android/Fire WebViews (before Chrome 89) reject top-level await.
// On the iPad, whether the full game has been bought is known before the first screen (unlock.js).
Promise.all([
  save.init().catch(() => { /* start with what local storage holds */ }),
  initUnlock().catch(() => { /* stays locked until the next start */ }),
])
  .then(() => importFromLite().catch(() => []))
  .then(fromLite => {
    profilesScreen();
    if (fromLite.length) liteWelcomeCard(fromLite);
  });
