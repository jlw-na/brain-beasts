// Brain Beasts Lite: a free taster of the game. Each player hatches their two starting eggs and can raise them to
// grown-ups. There are no more eggs (none from battles or bosses), and grown-up beasts can't train or battle.
//
// - Android: Lite is its own app. The full game is a separate app, and brings Lite's players over by itself the
//   first time it opens on the same tablet (see apps/brainbeasts-app/README.md).
// - iPad (App Store): one free app that plays by these rules until a grown-up buys the full game inside it
//   (unlock.js). Then the locks open straight away and every player keeps their beasts.
//
// Store rules for children's apps (the Amazon Appstore, and Apple's Kids Category): nothing a child sees asks
// them to buy anything, shows a price or links out. The child's card only says the rest is in the full game; it
// doesn't tell them to ask a grown-up (Apple's Kids rules frown on nudging children to get a parent to buy). Its
// small Grown-ups button leads to the grown-ups' sum. What the full game adds, how players carry over, and on the iPad the price and the buy and
// restore buttons, sit behind the grown-ups' sum.

import { LITE, PAID_UNLOCK } from './edition.js';
import { unlockPrice, buyUnlock, restoreUnlock, onUnlockChange } from './unlock.js';
import { creatureSVG } from './creature.js';
import { icon, starRow, avatarSVG } from './icons.js';
import { sfx } from './sound.js';
import { inApp, plugin, WEB_LITE, FULL_GAME_LINKS } from './platform.js';

export { LITE };

/** True when Lite keeps this creature from training and battling: it has grown up. */
export const liteLocked = cr => LITE && !!cr && cr.stage >= 2;

const escapeHtml = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

/** A card over the current screen, closed by its OK (#confirm-no, which the back button also finds) or a tap outside. */
export function card(html, cls = '') {
  const overlay = document.createElement('div');
  overlay.className = `confirm-overlay ${cls}`;
  overlay.innerHTML = `<div class="confirm-card">${html}</div>`;
  document.getElementById('app').appendChild(overlay);
  const close = () => { sfx.tap(); overlay.remove(); };
  overlay.querySelector('#confirm-no').addEventListener('click', close);
  overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
  return overlay;
}

/** Pictures of what the full game adds, each with a lock (or without, once it's unlocked). */
const extras = locked => `
  <div class="lite-extras" aria-hidden="true">
    ${['egg', 'train', 'battle', 'crown'].map(n => `
      <span class="lite-extra">${icon(n)}${locked ? `<span class="lite-extra-lock">${icon('lock')}</span>` : ''}</span>`).join('')}
  </div>`;

/**
 * The child's card, shown when a beast grows up (grown: true) and when a locked button is tapped.
 * cr: the beast to show (optional). askGrownUp: main.js's grown-ups' sum, which opens the grown-ups' card.
 */
export function liteCard({ cr = null, grown = false, askGrownUp }) {
  const overlay = card(`
    ${cr ? `<div class="lite-art">${creatureSVG(cr, 'happy')}</div>` : ''}
    <h2 class="confirm-title">${grown ? `${starRow(3, 3)} All grown up!` : 'In the full game!'}</h2>
    ${extras(true)}
    <p class="confirm-text">More eggs, and training and battles for grown-up beasts, are in the full <b>Brain Beasts</b> game.</p>
    <div class="confirm-actions">
      <button class="pill-btn lite-grown-ups" id="lite-grown-ups">${icon('lock')} Grown-ups</button>
      <button class="big-btn" id="confirm-no">OK</button>
    </div>`, 'lite-card');
  if (grown) sfx.chime();
  overlay.querySelector('#lite-grown-ups').addEventListener('click', () => {
    sfx.tap();
    overlay.remove();
    askGrownUp({ title: 'Grown-ups only', text: '', onPass: fullGameCard });
  });
}

/** For grown-ups (behind the sum, or in Parental controls): what Lite is, what the full game adds, how players move. */
export function aboutLiteCard() {
  sfx.tap();
  if (WEB_LITE) { aboutWebLiteCard(); return; }
  card(`
    <h2 class="confirm-title">About Brain Beasts Lite</h2>
    <div class="lite-about">
      <p>Brain Beasts Lite is a free taster. Each player hatches two eggs and can raise them to grown-ups.</p>
      <p>The full <b>Brain Beasts</b> game is a separate app. Look for it in this tablet's app store. It adds:</p>
      <ul>
        <li>all twelve beasts, with eggs won in battles and from bosses</li>
        <li>training and battles for grown-up beasts</li>
        <li>the twelve bosses, the secret egg and the dance party</li>
      </ul>
      <p><b>Players come too.</b> Install the full game on this tablet and it brings every Lite player over the
        first time it opens, so keep Lite installed until then. Moving to another tablet? Use <b>Save backup</b>
        in Parental controls here, then <b>Load backup</b> in the full game.</p>
    </div>
    <div class="confirm-actions"><button class="big-btn" id="confirm-no">OK</button></div>`, 'lite-about-card');
}

/** True on an iPad or iPhone (iPadOS Safari calls itself a Mac, but a Mac has no touch screen). */
const appleDevice = () => /iPad|iPhone|iPod/.test(navigator.userAgent)
  || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/**
 * The web version's store buttons for the full game (FULL_GAME_LINKS), the one for this device first, or '' when no
 * listing is known yet. They open in a new tab, so the game stays where it was.
 */
export function fullGameStoreLinks() {
  const links = [];
  if (FULL_GAME_LINKS.appStore) links.push({ url: FULL_GAME_LINKS.appStore, name: 'App Store', where: 'iPad and iPhone', apple: true });
  if (FULL_GAME_LINKS.amazon) links.push({ url: FULL_GAME_LINKS.amazon, name: 'Amazon Appstore', where: 'Fire tablets', apple: false });
  if (appleDevice()) links.sort((a, b) => b.apple - a.apple); else links.sort((a, b) => a.apple - b.apple);
  if (!links.length) return '';
  return `<div class="store-links">${links.map(l => `
    <a class="store-link" href="${escapeHtml(l.url)}" target="_blank" rel="noopener">
      <b>${l.name}</b><span>${l.where}</span></a>`).join('')}</div>`;
}

/** Where the full game is, in words, for the web version's cards. */
export function fullGameWhere() {
  return FULL_GAME_LINKS.appStore
    ? 'an app for iPad and iPhone (on the App Store) and for Amazon Fire tablets (on the Amazon Appstore)'
    : 'an app for Amazon Fire tablets, in the Amazon Appstore';
}

/**
 * The web version's About Lite card: where its saves live (this browser only, nothing sent anywhere), how to keep
 * them, and where the full game is, with buttons to its store pages once they're known (FULL_GAME_LINKS).
 */
function aboutWebLiteCard() {
  card(`
    <h2 class="confirm-title">About Brain Beasts Lite</h2>
    <div class="lite-about">
      <p>This is a free taster of Brain Beasts that plays in a web browser. Each player hatches two eggs and can raise
        them to grown-ups.</p>
      <p><b>Saves stay in this browser</b>, on this device. Nothing is sent anywhere. Clearing the browser's website
        data removes them, and Safari can clear them if the game isn't opened for a week, so use <b>Save backup</b> in
        Parental controls now and then to keep a copy. (Added to an iPad's Home Screen, the game keeps its own
        separate saves: <b>Load backup</b> there brings players across.)</p>
      <p>The full <b>Brain Beasts</b> game is ${fullGameWhere()}. It adds:</p>
      <ul>
        <li>all twelve beasts, with eggs won in battles and from bosses</li>
        <li>training and battles for grown-up beasts</li>
        <li>the twelve bosses, the secret egg and the dance party</li>
      </ul>
      ${fullGameStoreLinks()}
      <p><b>Players can come too:</b> use <b>Save backup</b> here, put the file on the tablet, then use
        <b>Load backup</b> in the full game's Parental controls.</p>
    </div>
    <div class="confirm-actions"><button class="big-btn" id="confirm-no">OK</button></div>`, 'lite-about-card');
}

/** The grown-ups' card about the full game: on the iPad, where to buy it; on Android, the separate app. */
export function fullGameCard() {
  if (PAID_UNLOCK) unlockCard();
  else aboutLiteCard();
}

/**
 * For grown-ups on the iPad (behind the sum, or in Parental controls): what the full game adds, its price, and
 * the Unlock and Restore purchase buttons. Apple's own sheet confirms the purchase. With Ask to Buy, the purchase
 * waits for a parent's approval, and the game opens up by itself when it arrives (see onUnlockChange below).
 */
function unlockCard() {
  sfx.tap();
  const overlay = card(`
    <h2 class="confirm-title">The full game</h2>
    ${extras(true)}
    <div class="lite-about">
      <p>This free version lets each player hatch two eggs and raise them to grown-ups. One purchase unlocks the full
        <b>Brain Beasts</b> game on this device, for every player:</p>
      <ul>
        <li>all twelve beasts, with eggs won in battles and from bosses</li>
        <li>training and battles for grown-up beasts</li>
        <li>the twelve bosses, the secret egg and the dance party</li>
      </ul>
      <p>It's a one-off purchase, with no subscription and no ads. Everyone's beasts keep everything they've done so
        far. With Family Sharing, your family's other Apple devices get it too.</p>
    </div>
    <p class="unlock-status" id="unlock-status" role="status"></p>
    <div class="confirm-actions">
      <button class="big-btn unlock-buy" id="unlock-buy">Unlock</button>
      <button class="pill-btn" id="unlock-restore">${icon('reset')} Restore purchase</button>
      <button class="pill-btn" id="confirm-no">Not now</button>
    </div>`, 'lite-about-card unlock-card');
  const buy = overlay.querySelector('#unlock-buy');
  const restore = overlay.querySelector('#unlock-restore');
  const status = overlay.querySelector('#unlock-status');
  const say = text => { status.textContent = text; status.hidden = !text; };
  const busy = on => { buy.disabled = on; restore.disabled = on; };
  const OFFLINE = "Couldn't reach the App Store. Check the internet connection and try again.";
  const SCREEN_TIME = 'In-app purchases are turned off on this device. A grown-up can allow them in Settings, under '
    + 'Screen Time, Content & Privacy Restrictions, iTunes & App Store Purchases.';
  say('');
  buy.textContent = 'Unlock …';
  unlockPrice().then(price => {
    if (!overlay.isConnected) return;
    buy.textContent = price ? `Unlock for ${price}` : 'Unlock';
    if (!price) say(OFFLINE);
  });
  const done = () => {
    overlay.remove();
    unlockedCard();
  };
  buy.addEventListener('click', async () => {
    sfx.tap();
    busy(true);
    say('Opening the App Store…');
    const result = await buyUnlock();
    if (result === 'owned') { done(); return; }
    busy(false);
    if (!overlay.isConnected) return;
    say(result === 'pending' ? 'Waiting for approval. Once a parent approves it with Ask to Buy, the full game opens by itself.'
      : result === 'not-allowed' ? SCREEN_TIME
      : result === 'failed' ? OFFLINE : '');
  });
  restore.addEventListener('click', async () => {
    sfx.tap();
    busy(true);
    say('Checking with the App Store…');
    const result = await restoreUnlock();
    if (result === 'owned') { done(); return; }
    busy(false);
    if (!overlay.isConnected) return;
    say(result === 'none' ? 'No purchase of the full game was found for this Apple Account.'
      : result === 'cancelled' ? '' : OFFLINE);
  });
}

/** The full game has just been unlocked: a celebration everyone can see (no price, nothing to tap but OK). */
function unlockedCard() {
  document.querySelectorAll('.unlock-card').forEach(el => el.remove());
  if (document.querySelector('.unlocked-card')) return; // already celebrating (a late approval and the buy at once)
  document.getElementById('full-game')?.remove(); // Parental controls' button, if it's open
  sfx.hatch();
  card(`
    <h2 class="confirm-title">${starRow(3, 3)} The full game!</h2>
    ${extras(false)}
    <p class="confirm-text">More eggs, and training and battles for grown-up beasts, are open now. Have fun!</p>
    <div class="confirm-actions"><button class="big-btn" id="confirm-no">OK</button></div>`, 'lite-card unlocked-card');
}

// A purchase that arrives later (an Ask to Buy approval, or the full game bought on another of the family's
// iPads) gets the celebration too. Buying and restoring from the card show it themselves.
onUnlockChange(({ owned, how }) => {
  if (owned && how === 'later') unlockedCard();
});

/** In the full game: a welcome for the players it just brought over from Lite. */
export function liteWelcomeCard(players) {
  sfx.hatch();
  card(`
    <h2 class="confirm-title">${starRow(3, 3)} Welcome!</h2>
    <div class="backup-players">${players.map(p => `<span class="age-name"><span class="avatar">${avatarSVG(p.avatar)}</span><span>${escapeHtml(p.name)}</span></span>`).join('')}</div>
    ${extras(false)}
    <p class="confirm-text">Your beasts came over from Brain Beasts Lite.<br>Now they can train, battle and find new eggs!</p>
    <div class="confirm-actions"><button class="big-btn" id="confirm-no">OK</button></div>`, 'lite-card');
}

/**
 * In the full Android app: the players saved by Brain Beasts Lite on this tablet, as the text of each save file
 * (read by the app's own LiteSaves plugin from Lite's private folder, which only an app signed with the same key
 * may do). An empty list in Lite itself, in a browser, or when Lite isn't installed.
 */
export async function liteSaveTexts() {
  const LiteSaves = !LITE && inApp ? plugin('LiteSaves') : null;
  if (!LiteSaves) return [];
  try {
    const r = await LiteSaves.list();
    return Array.isArray(r && r.saves) ? r.saves.filter(s => typeof s === 'string') : [];
  } catch (e) {
    return [];
  }
}
