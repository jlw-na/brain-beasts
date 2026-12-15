// A short first-time tour of the home screen: the screen dims, a glowing ring picks out a meter and the
// button that fills it, and a card says what they do in a few words with big pictures (for kids who can't
// read yet, the pictures and the ring carry it; a grown-up can read the words aloud). Tap anywhere for the
// next step. While it's up it covers the whole screen, so nothing underneath can be pressed by accident.

import { sfx } from './sound.js';

/**
 * steps: [{ targets: [element, ...], pics: html, text: html, onShow?: () => void }].
 * Targets may be functions returning an element.
 * opts: { doneLabel?: string }
 * Returns a function that closes the tour early (when the screen is left).
 */
export function runTutorial(steps, onDone, opts = {}) {
  const doneLabel = opts.doneLabel || "Let's play!";
  const tut = document.createElement('div');
  tut.className = 'tut';
  document.body.appendChild(tut);
  let i = 0;
  let closed = false;

  function close(finished) {
    if (closed) return;
    closed = true;
    window.removeEventListener('resize', draw);
    tut.remove();
    if (finished) onDone();
  }

  function draw() {
    const s = steps[i];
    if (s.onShow) s.onShow();
    const W = window.innerWidth, H = window.innerHeight;
    const rects = (s.targets || [])
      .map(t => (typeof t === 'function' ? t() : t))
      .filter(el => el && el.isConnected)
      .map(el => {
        const r = el.getBoundingClientRect();
        return { x: r.left - 8, y: r.top - 8, w: r.width + 16, h: r.height + 16 };
      });
    const holes = rects.map(r => `<rect x="${r.x.toFixed(0)}" y="${r.y.toFixed(0)}" width="${r.w.toFixed(0)}" height="${r.h.toFixed(0)}" rx="22" fill="#000"/>`).join('');
    const rings = rects.map(r => `<div class="tut-ring" style="left:${r.x.toFixed(0)}px;top:${r.y.toFixed(0)}px;width:${r.w.toFixed(0)}px;height:${r.h.toFixed(0)}px"></div>`).join('');
    const last = i === steps.length - 1;
    tut.innerHTML = `
      <svg class="tut-dim" width="${W}" height="${H}" aria-hidden="true">
        <defs><mask id="tut-mask"><rect width="100%" height="100%" fill="#fff"/>${holes}</mask></defs>
        <rect width="100%" height="100%" fill="rgba(20, 16, 40, 0.62)" mask="url(#tut-mask)"/>
      </svg>
      ${rings}
      <div class="tut-card">
        ${s.pics ? `<div class="tut-pics">${s.pics}</div>` : ''}
        <p class="tut-text">${s.text}</p>
        <div class="tut-row">
          ${last ? '' : '<button class="tut-skip">Skip</button>'}
          <button class="big-btn tut-next">${last ? doneLabel : 'Next ➜'}</button>
        </div>
        <div class="tut-dots">${steps.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
      </div>`;

    // Put the card in the middle of the biggest stretch of screen with no highlighted part in it (the whole
    // screen when nothing is highlighted).
    const card = tut.querySelector('.tut-card');
    const ch = card.offsetHeight;
    const spans = rects.map(r => [r.y, r.y + r.h]).sort((a, b) => a[0] - b[0]);
    let best = { from: 0, to: 0 }, at = 0;
    for (const [top, bottom] of spans) {
      if (top - at > best.to - best.from) best = { from: at, to: top };
      at = Math.max(at, bottom);
    }
    if (H - at > best.to - best.from) best = { from: at, to: H };
    const y = Math.max(8, Math.min(H - ch - 8, (best.from + best.to - ch) / 2));
    card.style.top = `${y.toFixed(0)}px`;

    tut.querySelector('.tut-skip')?.addEventListener('click', e => {
      e.stopPropagation();
      sfx.tap();
      close(true);
    });
  }

  // Any tap moves on (the Next button just makes that obvious); Skip ends it.
  tut.addEventListener('click', () => {
    sfx.tap();
    if (i >= steps.length - 1) close(true);
    else { i++; draw(); }
  });
  window.addEventListener('resize', draw);
  draw();
  return () => close(false);
}
