// The Android / Fire tablet back button (on screen or a swipe). In a web browser there isn't one, so this only
// runs inside the app. Without it, Capacitor closes the whole app on back, even mid-battle.
//
// Back does what the game's own red ✖ would do, one layer at a time:
//   1. a question card on top (grown-up check, "are you sure?", pick a creature): Cancel or its ✖;
//   2. otherwise the ✖ that is showing on top (training, shop, house, doctor, a dream, settings...);
//   3. on the home screen or "who's playing", put the app away (it stays as it was, like the Home button);
//   4. anything else with no way out (a battle being fought, hatching, growing up, the tour): nothing.

import { inApp, plugin } from './platform.js';
import { leaving } from './transition.js';

/** True if `el` is on screen and nothing covers its middle, so a finger could tap it. */
function tappable(el) {
  if (el.disabled) return false;
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return false;
  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return !!hit && (hit === el || el.contains(hit));
}

/** Handles one press of back. Returns what it did, for testing in the browser: 'closed', 'away' or 'nothing'. */
export function goBack(app = document.getElementById('app')) {
  // 1. The newest question card wins. Its Cancel, ✖ or "No" button; failing that, a tap on the dim
  // backdrop, which is how those cards close too.
  const cards = [...document.querySelectorAll('.confirm-overlay')].filter(c => !leaving(c));
  const card = cards[cards.length - 1];
  if (card) {
    const way = card.querySelector('.close-btn, .gate-cancel, #confirm-no');
    if (way && !way.disabled) way.click();
    else card.click();
    return 'closed';
  }

  // 2. The topmost ✖ a child could tap right now (later in the page is on top, so look from the end).
  const exits = [...document.querySelectorAll('.close-btn')].reverse();
  const exit = exits.find(tappable);
  if (exit) {
    exit.click();
    return 'closed';
  }

  // 3. The first screens: leave the game, but only if nothing is covering them (the tour, growing up).
  const root = app && app.querySelector(':scope > .home, :scope > .profiles');
  if (root) {
    const middle = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    if (!middle || root.contains(middle)) return 'away';
  }
  return 'nothing';
}

/** Wires the back button up in the app. Safe to call in a browser, where it does nothing. */
export function initBackButton() {
  const App = plugin('App');
  if (!inApp || !App) return;
  // Having a listener at all stops Capacitor's own "close the app" behaviour.
  App.addListener('backButton', () => {
    if (goBack() !== 'away') return;
    // Like pressing Home: the game is saved when it is hidden (main.js) and picks up where it was.
    if (App.minimizeApp) App.minimizeApp().catch(() => App.exitApp());
    else App.exitApp();
  });
}
