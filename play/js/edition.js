// Which edition of the game this copy is: the full game, or the Lite rules (the free taster, see lite.js).
//
// - Android: the Lite app replaces this one file with a copy where LITE is always true
//   (apps/brainbeasts-app/android/app/src/lite/assets/public/js/edition.js), so the game itself has no build step.
//   Keep that copy's exports in step with this file's.
// - iPad (App Store): one free app. It plays by the Lite rules until a grown-up buys the full game inside it
//   (PAID_UNLOCK), and then LITE turns false straight away (setUnlocked, called by unlock.js).
// - In a web browser, add ?lite to the address to try the Lite rules, or ?unlock to try the iPad's in-app unlock
//   with a stand-in for the App Store (dev-unlock.js), e.g. games/brainbeasts/?unlock
// - The free web version on the support site (WEB_LITE, see platform.js) always plays by the Lite rules.

import { platformName, WEB_LITE } from './platform.js';

/** True in the iPad app (and with ?unlock in a browser): the full game is an in-app purchase. */
export const PAID_UNLOCK = !WEB_LITE && (platformName === 'ios' || /[?&]unlock(=|&|$)/.test(location.search));

/**
 * True while the Lite rules apply. A live binding: modules that import it see it change when the full game is
 * unlocked, so read it when it's needed rather than copying it at load time.
 */
export let LITE = PAID_UNLOCK || WEB_LITE || /[?&]lite(=|&|$)/.test(location.search);

/** Unlock (or, after a refund, lock again) the full game, where it's an in-app purchase. */
export function setUnlocked(on) {
  if (!PAID_UNLOCK || LITE === !on) return;
  LITE = !on;
  window.dispatchEvent(new CustomEvent('brainbeasts:edition', { detail: { lite: LITE } }));
}
