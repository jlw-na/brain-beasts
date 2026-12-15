// A safety net for anything that goes wrong in the game's own code. Without it, an unexpected error just
// leaves the screen frozen. With it:
//   - the child sees a friendly card: keep playing, or start again (the game is saved first);
//   - the error is kept on this device (never sent anywhere), so a grown-up can copy it from Parental
//     controls into the support email.
// Errors in promises nobody waited on are only kept, not shown: they are usually harmless (a sound that
// couldn't start, a backup that couldn't be written), and a card for those would just get in the way.

const KEY = 'brainbeasts.lastProblem';
let saveGame = () => {};
let cardUp = false;

/** What to call to save the game before starting again (set by main.js). */
export function onStartAgain(fn) { saveGame = fn; }

/** The last problem kept on this device: { message, where, stack, at }, or null. */
export function lastProblem() {
  try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; }
}

/** Forget the kept problem (after a grown-up has copied it). */
export function clearProblem() {
  try { localStorage.removeItem(KEY); } catch (e) { /* storage blocked */ }
}

function keep(message, where, stack) {
  const problem = {
    message: String(message || 'Unknown problem').slice(0, 300),
    where: where || '',
    stack: String(stack || '').slice(0, 1200),
    at: new Date().toISOString(),
  };
  try { localStorage.setItem(KEY, JSON.stringify(problem)); } catch (e) { /* storage full or blocked */ }
}

// Where in our files it happened, shortened to the file name (e.g. "battle.js:120:9").
const shortWhere = (file, line, col) => (file ? `${String(file).split('/').pop()}:${line || 0}:${col || 0}` : '');

// Not worth a card: the browser's own layout warning, and errors from other sites' scripts (there are none,
// but they arrive with no detail at all).
const harmless = msg => /ResizeObserver loop|^Script error\.?$/.test(String(msg || ''));

function showCard() {
  if (cardUp || !document.body) return;
  cardUp = true;
  const overlay = document.createElement('div');
  overlay.className = 'confirm-overlay oops-overlay';
  overlay.innerHTML = `
    <div class="confirm-card">
      <div class="oops-face" aria-hidden="true">🙈</div>
      <h2 class="confirm-title">Oops!</h2>
      <p class="confirm-text">Something went a bit wobbly.</p>
      <div class="confirm-actions">
        <button class="big-btn alt" id="confirm-no">Keep playing</button>
        <button class="big-btn" id="oops-restart">↻ Start again</button>
      </div>
    </div>`;
  const close = () => { overlay.remove(); cardUp = false; };
  overlay.querySelector('#confirm-no').addEventListener('click', close);
  overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
  overlay.querySelector('#oops-restart').addEventListener('click', () => {
    try { saveGame(); } catch (e) { /* the save itself failed: local storage still has the last good copy */ }
    location.reload();
  });
  document.body.appendChild(overlay);
}

window.addEventListener('error', e => {
  if (e.target && e.target !== window) return; // a picture or sound that didn't load, not our code
  if (harmless(e.message)) return;
  keep(e.message, shortWhere(e.filename, e.lineno, e.colno), e.error && e.error.stack);
  showCard();
});

window.addEventListener('unhandledrejection', e => {
  const r = e.reason;
  const message = (r && r.message) || String(r);
  if (harmless(message)) return;
  keep(`(promise) ${message}`, '', r && r.stack);
});
