// Asking grown-ups for a store review, at most twice per device, and never while a child is playing.
//
// The moment: a beast grows up. The game only notes it then (noteGrownUp). The ask comes the next time a grown-up
// answers the times-table question to open Parental controls (afterParentGate):
// - Amazon (Fire) builds: a small card with Leave a review (the app's own Appstore page, see reviewUrl) and Not now.
// - iPad and iPhone: Apple's own rating prompt, through the app's Review plugin (ReviewPlugin.swift). Apple's rules
//   (guideline 5.6.1) don't allow a custom "enjoying it?" screen in front of it, and Apple decides whether it shows
//   (at most three times a year).
// - The free web version: there's no store page to rate, so the card points at the full game's store pages
//   instead (FULL_GAME_LINKS), when at least one is known.
// - The PC copy (serve.py): nothing.
//
// A second ask needs another beast to grow up at least a week after the first. Leave a review, or opening a
// store page, ends the asking for good.

import { platformName, plugin, reviewUrl, WEB_LITE } from './platform.js';
import { card, fullGameStoreLinks } from './lite.js';
import { listProfiles } from './save.js';
import { sfx } from './sound.js';
import { icon } from './icons.js';

const KEY = 'brainbeasts.reviewAsk';
const MAX_ASKS = 2;
const GAP = 7 * 24 * 60 * 60 * 1000; // a week between asks

/** { due, asks, last, done }: an ask is waiting, how many there have been, when the last was, and whether to stop. */
function read() {
  try { return { due: false, asks: 0, last: 0, done: false, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
  catch (e) { return { due: false, asks: 0, last: 0, done: false }; }
}

function write(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* storage full or blocked: ask again later */ }
}

const finished = s => s.done || s.asks >= MAX_ASKS;

/** A beast has just grown up: an ask may be due next time a grown-up opens Parental controls. */
export function noteGrownUp() {
  const s = read();
  if (finished(s) || s.due || Date.now() - s.last < GAP) return;
  s.due = true;
  write(s);
}

/**
 * Call when a grown-up has just passed the gate into Parental controls. Shows the ask if one is due. Players who
 * already had a grown-up beast before this came in count for the first ask.
 */
export async function afterParentGate() {
  const s = read();
  if (finished(s)) return;
  const grownBefore = s.asks === 0 && listProfiles().some(p => p.creatures.some(c => c.stage >= 2));
  if (!s.due && !grownBefore) return;

  // Only while Parental controls is still open: a grown-up who has already left may have handed the device back.
  const stillHere = () => !!document.querySelector('.parents-screen');
  let asked = false;
  if (platformName === 'ios') {
    const Review = plugin('Review');
    if (Review && stillHere()) {
      try { await Review.request(); asked = true; } catch (e) { /* no window to show it in: try another time */ }
    }
  } else if (platformName === 'android') {
    const url = await reviewUrl();
    if (url && stillHere()) { reviewCard(url); asked = true; }
  } else if (WEB_LITE) {
    const links = fullGameStoreLinks();
    if (links && stillHere()) { storesCard(links); asked = true; }
  }
  if (!asked) return; // nothing to ask with here: leave it due

  const now = read(); // a tap on the card may already have set done
  write({ ...now, due: false, asks: now.asks + 1, last: Date.now() });
}

/** Stop asking: the grown-up has gone to the store (from the card, or Parental controls' own Leave a review). */
export function stop() {
  write({ ...read(), done: true, due: false });
}

/** Amazon builds: one gentle ask, with the app's own store page. Exported for testing in a browser. */
export function reviewCard(url) {
  sfx.chime();
  const overlay = card(`
    <h2 class="confirm-title">${icon('star')} Enjoying Brain Beasts?</h2>
    <p class="confirm-text">A short review helps other families find a game with no ads.<br>Thank you!</p>
    <div class="confirm-actions">
      <a class="big-btn review-go" id="review-go" href="${url}">${icon('star')} Leave a review</a>
      <button class="pill-btn" id="confirm-no">Not now</button>
    </div>`, 'review-card');
  overlay.querySelector('#review-go').addEventListener('click', () => { sfx.tap(); stop(); overlay.remove(); });
}

/** The web version: where to get the full game. */
function storesCard(links) {
  sfx.chime();
  const overlay = card(`
    <h2 class="confirm-title">${icon('star')} Enjoying Brain Beasts Lite?</h2>
    <p class="confirm-text">The full game has all twelve beasts, training and battles for grown-up beasts, and the
      twelve bosses. No ads, and nothing to sign up for.</p>
    ${links}
    <div class="confirm-actions"><button class="pill-btn" id="confirm-no">Not now</button></div>`, 'review-card');
  overlay.querySelectorAll('.store-link').forEach(a => a.addEventListener('click', () => { sfx.tap(); stop(); }));
}
