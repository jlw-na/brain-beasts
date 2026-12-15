// The full-game unlock in the iPad app: one non-consumable in-app purchase through Apple (StoreKit 2), reached
// through the app's own native Unlock plugin (apps/brainbeasts-ios/ios/App/App/UnlockPlugin.swift). No third-party
// purchase service: the Kids category bans third-party analytics, and StoreKit does everything needed.
//
// Children never reach any of this: the buy and restore buttons are on the grown-ups' card (lite.js), behind the
// grown-ups' sum. Elsewhere (Android, or a browser without ?unlock) PAID_UNLOCK is false and all of this does nothing.
//
// The Unlock plugin:
//   status()  -> { owned }                         from Transaction.currentEntitlements (works offline)
//   product() -> { price }                         the price in the local currency, e.g. "A$7.99"
//   buy()     -> { result: 'owned' | 'pending' | 'cancelled' }   'pending' = waiting for Ask to Buy approval
//   restore() -> { owned }                         after AppStore.sync()
//   Rejections carry a code: NOT_ALLOWED (in-app purchases off in Screen Time), CANCELLED (restore's Apple Account
//   sign-in cancelled), or OFFLINE / FAILED / NOT_FOUND.
//   'change' event -> { owned }                    a late Ask to Buy approval, a refund, or a purchase on
//                                                  another device in the family

import { PAID_UNLOCK, LITE, setUnlocked } from './edition.js';
import { plugin } from './platform.js';

const CACHE_KEY = 'brainbeasts.unlocked';
const listeners = new Set();
let native = null;

const remember = owned => {
  try { localStorage.setItem(CACHE_KEY, owned ? '1' : '0'); } catch (e) { /* private mode: StoreKit still knows */ }
};

/** Apply what the App Store says, and tell anyone listening (lite.js shows the celebration card). */
function apply(owned, how) {
  const was = !LITE;
  remember(owned);
  setUnlocked(owned);
  if (owned !== was) listeners.forEach(fn => fn({ owned, how }));
}

const timeout = (ms, value) => new Promise(resolve => setTimeout(() => resolve(value), ms));

/**
 * Start-up, awaited before the first screen: the last known answer straight away (so a bought game never flashes
 * locked), then StoreKit's own answer, which is on the device and quick. Gives up after a few seconds and keeps
 * the last known answer.
 */
export async function initUnlock() {
  if (!PAID_UNLOCK) return;
  native = plugin('Unlock');
  if (!native && /[?&]unlock(=|&|$)/.test(location.search)) {
    try { native = (await import('./dev-unlock.js')).standIn; } catch (e) { native = null; }
  }
  let cached = false;
  try { cached = localStorage.getItem(CACHE_KEY) === '1'; } catch (e) { /* ignore */ }
  setUnlocked(cached);
  if (!native) return;
  try {
    native.addListener?.('change', r => apply(!!(r && r.owned), 'later'));
  } catch (e) { /* no late updates; status() at the next start still catches them */ }
  // Waits at most a few seconds before the first screen; a slower answer still applies when it comes.
  const answer = native.status().then(r => { if (r) apply(!!r.owned, 'start'); }, () => { /* keep the cached answer */ });
  await Promise.race([answer, timeout(4000)]);
}

/** True when this copy can sell the full game: the iPad app with its Unlock plugin (or the browser stand-in). */
export const canBuy = () => PAID_UNLOCK && !!native;

/** Call fn({ owned, how }) whenever the unlock changes; how is 'buy', 'restore', 'later' or 'start'. */
export function onUnlockChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** The full game's price in the local currency, or null when the App Store can't be reached. */
export async function unlockPrice() {
  if (!native) return null;
  try {
    const r = await Promise.race([native.product(), timeout(10000, null)]);
    return (r && typeof r.price === 'string' && r.price) || null;
  } catch (e) {
    return null;
  }
}

/** Buy the full game: 'owned', 'pending' (Ask to Buy), 'cancelled', 'not-allowed' (Screen Time) or 'failed'. */
export async function buyUnlock() {
  if (!native) return 'failed';
  try {
    const r = await native.buy();
    const result = r && r.result;
    if (result === 'owned') { apply(true, 'buy'); return 'owned'; }
    if (result === 'pending' || result === 'cancelled') return result;
    return 'failed';
  } catch (e) {
    return e && e.code === 'NOT_ALLOWED' ? 'not-allowed' : 'failed';
  }
}

/** Restore a purchase made before (another iPad, a reinstall, or Family Sharing): 'owned', 'none', 'cancelled' or 'failed'. */
export async function restoreUnlock() {
  if (!native) return 'failed';
  try {
    const r = await native.restore();
    if (r && r.owned) { apply(true, 'restore'); return 'owned'; }
    return 'none';
  } catch (e) {
    return e && e.code === 'CANCELLED' ? 'cancelled' : 'failed';
  }
}
