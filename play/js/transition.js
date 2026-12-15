// Screen changes: a soft crossfade instead of a jump.
//
// Call leave(container) just before replacing a screen's markup. The old screen's nodes are lifted out into a
// "ghost" layer on top, which fades away (and grows a touch) while the new screen is already in place
// underneath. Nothing waits: the new screen is there straight away, so taps, timers and code that looks up
// elements right after a change all behave as before.
//
// Cheap on the iPad: the ghost is one layer animating opacity and transform only, and it's gone in about a
// quarter of a second. Calm mode (Settings) and "reduce motion" get a plain fade with no grow.

const MS = 280;
let ghost = null;
let ghostTimer = null;

function dropGhost() {
  clearTimeout(ghostTimer);
  if (ghost) ghost.remove();
  ghost = null;
}

/** Fade out whatever `container` shows now. Call it right before the container gets its new markup. */
export function leave(container) {
  if (!container || !container.firstChild) return;
  dropGhost(); // a quick second change: the first ghost just goes, so there are never two
  const r = container.getBoundingClientRect();
  if (!r.width || !r.height) { container.replaceChildren(); return; }

  const g = document.createElement('div');
  g.className = 'screen-ghost';
  g.setAttribute('aria-hidden', 'true');
  g.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;animation-duration:${MS}ms`;
  // Moving the nodes (rather than copying them) keeps the old drawing exactly as it was, with nothing redrawn.
  while (container.firstChild) g.appendChild(container.firstChild);
  // An id in the ghost must not be found ahead of the new screen's: the ghost goes last in the page.
  document.body.appendChild(g);
  ghost = g;
  ghostTimer = setTimeout(dropGhost, MS + 60);
}

/** True while `el` is part of a screen that is fading away (so it can't be tapped or chosen any more). */
export function leaving(el) {
  return !!(el && el.closest && el.closest('.screen-ghost'));
}
