// Where the game is running: in Safari (opened from serve.py on the PC) or inside the iPad app.
// The app wraps these same files with Capacitor, which adds window.Capacitor before the game starts.

const cap = window.Capacitor;

/** True inside the App Store / TestFlight app, false in a web browser. */
export const inApp = !!(cap && cap.isNativePlatform && cap.isNativePlatform());

/** 'android', 'ios' or 'web'. */
export const platformName = (inApp && cap.getPlatform && cap.getPlatform()) || 'web';

/**
 * True in the free web version of Lite on the support site (docs/play/, copied from this folder by
 * store/sync_play.py, which marks its page with data-edition="web-lite"), or with ?weblite in the address for
 * testing. It plays by the Lite rules, keeps saves in the browser only (there's no serve.py to back up to) and has
 * no link to the games menu. It lives here rather than in edition.js, which the Android Lite app replaces.
 */
export const WEB_LITE = !inApp
  && (document.documentElement.dataset.edition === 'web-lite' || /[?&]weblite(=|&|$)/.test(location.search));

/** A native plugin by name (e.g. 'Filesystem'), or null in the browser. */
export function plugin(name) {
  return (inApp && cap.Plugins && cap.Plugins[name]) || null;
}

/** The web copy's version. The app's version comes from the app itself (Android's versionName and versionCode). */
export const WEB_VERSION = '1.4';

/**
 * The store this build is sold through, for the "Leave a review" link in Parental controls: 'amazon' for the
 * Fire tablet builds. A Google Play build would set 'google'.
 */
export const STORE = 'amazon';

/**
 * The full game's public store pages, for the web version's "get the full game" buttons (behind the grown-ups'
 * question). Leave one null until its listing is live: its button is then left out, and with both null the web
 * version doesn't point anywhere. Fill in the App Store one when the iPad app is listed (a pre-order page counts).
 */
export const FULL_GAME_LINKS = {
  appStore: null, // e.g. 'https://apps.apple.com/app/id1234567890'
  // The full game on the Amazon Appstore (December 2026): Amazon Australia for players there, the US store for
  // everyone else. Same ASIN on both.
  amazon: inAustralia() ? 'https://www.amazon.com.au/dp/B0H2427DYB' : 'https://www.amazon.com/dp/B0H2427DYB',
};

/** True when this device's time zone is an Australian one. Worked out on the device: nothing is looked up or sent. */
function inAustralia() {
  try { return /^Australia\//.test(Intl.DateTimeFormat().resolvedOptions().timeZone || ''); } catch (e) { return false; }
}

/**
 * The store page where a grown-up can rate this app (the full game or Lite, from the app's own id), or null where
 * there's no store to send them to: a web browser, or iOS until the game has an App Store id. Capacitor hands the
 * link to the store app, so the game itself needs no internet permission for it.
 */
export async function reviewUrl() {
  const App = plugin('App');
  if (platformName !== 'android' || !App || !App.getInfo) return null;
  try {
    const { id } = await App.getInfo();
    if (!id) return null;
    const p = encodeURIComponent(id);
    return STORE === 'google' ? `market://details?id=${p}` : `amzn://apps/android?p=${p}`;
  } catch (e) {
    return null;
  }
}

/** The version to show grown-ups, e.g. "1.4": the app's versionName in the store apps, WEB_VERSION in Safari. */
export async function versionText() {
  const App = plugin('App');
  if (App && App.getInfo) {
    try {
      const info = await App.getInfo();
      return info.version;
    } catch (e) { /* fall through */ }
  }
  return WEB_VERSION;
}
