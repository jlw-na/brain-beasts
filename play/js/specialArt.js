// Special drawings for phase 5: the boss's reward egg (a golden "pick any" egg), the secret disco egg,
// and the disco ball it hatches into. All in the same 200×200 box as the creatures and eggs.

let uid = 0;
const EGG = 'M100 30 C140 30 158 100 158 132 C158 166 132 186 100 186 C68 186 42 166 42 132 C42 100 60 30 100 30Z';
const RAINBOW = ['#ff6b6b', '#ffb52e', '#ffe14d', '#5cc46a', '#54a0ff', '#a77bff'];

function crackLine(cracks, maxCracks) {
  const pts = [[100, 52], [92, 70], [106, 84], [94, 100], [110, 112], [98, 128], [108, 142], [96, 158]];
  const shown = Math.min(pts.length, Math.round((cracks / maxCracks) * pts.length));
  return shown > 1
    ? `<polyline points="${pts.slice(0, shown).map(p => p.join(',')).join(' ')}" fill="none" stroke="#5a4632" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>`
    : '';
}

function sparkle(x, y, r, fill = '#fff') {
  return `<path d="M${x} ${y - r} Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y} Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r} Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y} Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r}Z" fill="${fill}"/>`;
}

/** The boss's reward: a golden egg with rainbow spots, for a creature you pick. */
export function mysteryEggSVG() {
  const id = 'me' + (++uid);
  const spots = [[78, 88, 9], [122, 76, 8], [132, 128, 11], [70, 140, 10], [104, 166, 8], [100, 112, 7]]
    .map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${RAINBOW[i % RAINBOW.length]}"/>`).join('');
  return `
  <svg class="egg-svg" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="100" cy="186" rx="48" ry="8" fill="#000" opacity="0.18"/>
    <defs>
      <clipPath id="${id}"><path d="${EGG}"/></clipPath>
      <linearGradient id="${id}g" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#fff4b8"/><stop offset="1" stop-color="#ffc93c"/></linearGradient>
    </defs>
    <path d="${EGG}" fill="url(#${id}g)" stroke="#c48a12" stroke-width="4"/>
    <g clip-path="url(#${id})">${spots}</g>
    <ellipse cx="80" cy="66" rx="10" ry="18" fill="#fff" opacity="0.7" transform="rotate(20 80 66)"/>
    ${sparkle(148, 52, 12)}${sparkle(42, 96, 9)}
  </svg>`;
}

/** The secret egg: mirror tiles like a disco ball, with rainbow glints. cracks: 0 to maxCracks. */
export function discoEggSVG(cracks = 0, maxCracks = 10) {
  const id = 'de' + (++uid);
  let tiles = '';
  for (let row = 0; row < 12; row++) {
    for (let col = 0; col < 9; col++) {
      const x = 36 + col * 15 + (row % 2) * 7, y = 26 + row * 14;
      const light = (row * 7 + col * 3) % 5;
      const fill = ['#e8ecf5', '#c9d0e0', '#f7f9ff', '#b3bccf', '#dfe5f2'][light];
      tiles += `<rect x="${x}" y="${y}" width="13" height="12" rx="2" fill="${fill}"/>`;
    }
  }
  const glints = [[70, 70, '#ff8fc8'], [128, 96, '#7ad8ff'], [86, 140, '#ffe14d'], [126, 156, '#a77bff'], [60, 118, '#8ef0a8']]
    .map(([x, y, c]) => `<rect x="${x}" y="${y}" width="13" height="12" rx="2" fill="${c}" opacity="0.9"/>`).join('');
  return `
  <svg class="egg-svg" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="100" cy="186" rx="48" ry="8" fill="#000" opacity="0.18"/>
    <defs><clipPath id="${id}"><path d="${EGG}"/></clipPath></defs>
    <path d="${EGG}" fill="#8f98ad"/>
    <g clip-path="url(#${id})">${tiles}${glints}</g>
    <path d="${EGG}" fill="none" stroke="#5d6680" stroke-width="4"/>
    <ellipse cx="80" cy="66" rx="10" ry="18" fill="#fff" opacity="0.8" transform="rotate(20 80 66)"/>
    <g class="twinkle">${sparkle(150, 50, 13)}${sparkle(46, 104, 10)}${sparkle(140, 150, 9)}</g>
    ${crackLine(cracks, maxCracks)}
  </svg>`;
}

/**
 * The disco ball: a mirror-tiled ball on a string. The tile rows slide sideways inside the ball's outline
 * (class "disco-spin" in style.css), which makes it look as if it is turning.
 */
export function discoBallSVG() {
  const id = 'db' + (++uid);
  const cx = 100, cy = 112, r = 70;
  // Two ball-widths of tile columns, so sliding by one width loops seamlessly.
  let tiles = '';
  const w = 14, h = 13;
  for (let row = 0; row < 11; row++) {
    const y = cy - r + row * h;
    for (let col = 0; col < 20; col++) {
      const x = cx - r + col * w;
      const k = (row * 5 + col * 7) % 9;
      const fill = k === 0 ? '#ff8fc8' : k === 4 ? '#7ad8ff' : k === 7 ? '#ffe14d'
        : ['#f4f6fc', '#cdd4e4', '#e3e8f3', '#aeb8cc', '#ffffff', '#c3cbdd'][k % 6];
      tiles += `<rect x="${x}" y="${y}" width="${w - 2}" height="${h - 2}" rx="1.5" fill="${fill}"/>`;
    }
  }
  return `
  <svg class="disco-svg" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <clipPath id="${id}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>
      <radialGradient id="${id}s" cx="0.35" cy="0.3" r="0.8">
        <stop offset="0" stop-color="#fff" stop-opacity="0.55"/><stop offset="0.55" stop-color="#fff" stop-opacity="0"/>
        <stop offset="1" stop-color="#1a1530" stop-opacity="0.45"/>
      </radialGradient>
    </defs>
    <line x1="100" y1="0" x2="100" y2="36" stroke="#cfd3dc" stroke-width="3"/>
    <rect x="90" y="32" width="20" height="12" rx="3" fill="#9aa3b8" stroke="#5d6680" stroke-width="2"/>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="#8f98ad"/>
    <g clip-path="url(#${id})"><g class="disco-spin">${tiles}</g></g>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id}s)" stroke="#5d6680" stroke-width="4"/>
    <g class="twinkle">${sparkle(70, 84, 12)}${sparkle(136, 136, 9)}${sparkle(150, 70, 7)}</g>
  </svg>`;
}
