// Storybook meadow icons and drawn player profile avatars: rich two-tone cel shading,
// crisp highlights, and the shared plum ink outline (#3b2d47), drawn in code so they look
// sharp and identical on every device (emoji differ between iPadOS versions and the PC).
//
// Each icon is a 64 x 64 SVG; icon('feed') returns the markup. The .ico class (style.css)
// makes it 1.1em square, so an icon drops in where an emoji was and font-size still sets its size.
// avatarSVG(idOrEmoji) renders one of 10 distinct storybook medallion portraits, mapping legacy
// emoji strings ('🦊', '🐨', '🐸'...) cleanly so existing saved profiles keep their picture.

export const INK = '#3b2d47';
const S = `stroke="${INK}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"`;
const S3 = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const S2 = `stroke="${INK}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"`;
// A folded-corner page with a green arrow pointing down into it, or up and out of it.
function fileArrow(out) {
  const arrow = out ? 'M44 46V31M37 37l7-7 7 7' : 'M44 30v15M37 39l7 7 7-7';
  return `<path d="M10 7h22l12 12v36H10z" fill="#e3efff" ${S}/>
    <path d="M32 7v12h12" fill="#c5dcfb" ${S3}/>
    <path d="M16 28h12M16 36h8M16 44h8" stroke="#9fb6d8" stroke-width="3" stroke-linecap="round"/>
    <circle cx="44" cy="38" r="15" fill="#63c978" ${S}/>
    <path d="${arrow}" fill="none" stroke="#fff" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/>`;
}
const shine = (d, w = 3.4) => `<path d="${d}" stroke="#fff" stroke-width="${w}" fill="none" opacity="0.78" stroke-linecap="round"/>`;

let uid = 0;

/** A five-pointed star centred on cx, cy. */
function starPath(cx, cy, R, r) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r : R;
    d += `${i ? 'L' : 'M'}${(cx + rr * Math.cos(a)).toFixed(1)} ${(cy + rr * Math.sin(a)).toFixed(1)}`;
  }
  return d + 'Z';
}

/** Lines drawn twice: thick ink underneath, colour on top, so a line icon gets an outline too. */
const inkLine = (d, colour, w = 5) =>
  `<path d="${d}" stroke="${INK}" stroke-width="${w + 7}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
  `<path d="${d}" stroke="${colour}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;

function sword(rot) {
  return `<g transform="rotate(${rot} 32 32)">
    <path d="M32 5l5 7v25h-10V12z" fill="#eef3fc" ${S3}/>
    <path d="M32 5l5 7v25h-5z" fill="#c7d3eb"/>
    <path d="M32 5l5 7v25h-10V12z" fill="none" ${S3}/>
    <rect x="20" y="36" width="24" height="6.5" rx="3.2" fill="#ffc83d" ${S3}/>
    <path d="M23 39h18" stroke="#fff4c2" stroke-width="1.8" stroke-linecap="round"/>
    <rect x="29" y="42.5" width="6" height="10.5" fill="#9c623e" ${S3}/>
    <circle cx="32" cy="56" r="4" fill="#ff6b7a" ${S2}/></g>`;
}

/** A speaker with 0–3 sound waves; `off` adds a red cross instead of waves. */
function speaker(waves, off = false) {
  const body = `<path d="M8 25h10l14-12v38L18 39H8z" fill="#ffc938" ${S}/>
    <path d="M26 18l6-5v38l-6-5z" fill="#e59e16" opacity="0.5"/>
    <path d="M8 25h10l14-12v38L18 39H8z" fill="none" ${S}/>
    ${shine('M12 29v5', 2.6)}`;
  if (off) return body + inkLine('M40 24l15 16M55 24L40 40', '#ff5a5a', 4.5);
  const arcs = ['M39 26q5 6 0 12', 'M45 20q10 12 0 24', 'M51 14q15 18 0 36'];
  return body + arcs.slice(0, waves).map(d => inkLine(d, '#7ed3ff', 3.6)).join('');
}

/** Two joined music notes; `off` puts a red line through them. */
function notes(off = false) {
  const n = `<path d="M24 45V17l28-7v28" fill="none" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
    <path d="M24 17l28-7v7l-28 7z" fill="#b59cff" ${S3}/>
    <ellipse cx="18" cy="46" rx="8" ry="6.5" fill="#b59cff" ${S}/>
    <ellipse cx="46" cy="39" rx="8" ry="6.5" fill="#b59cff" ${S}/>
    ${shine('M14 44q2-2 5-2', 2.2)}${shine('M42 37q2-2 5-2', 2.2)}`;
  return off ? n + inkLine('M10 54L54 10', '#ff5a5a', 4.5) : n;
}

function gear() {
  const teeth = Array.from({ length: 8 }, (_, i) =>
    `<rect x="27" y="5" width="10" height="13" rx="2.5" fill="#a7b4cc" ${S3} transform="rotate(${i * 45} 32 32)"/>`).join('');
  return `${teeth}<circle cx="32" cy="32" r="19" fill="#c3cde0" ${S}/>
    <path d="M45 19a19 19 0 0 1-25 26 18 18 0 0 0 25-26z" fill="#8d9ab4" opacity="0.45"/>
    <circle cx="32" cy="32" r="19" fill="none" ${S}/>
    <circle cx="32" cy="32" r="7" fill="#fffdf8" ${S}/>
    ${shine('M20 27q2-5 7-7', 2.6)}`;
}

function snowflake() {
  let d = '';
  for (const a of [0, 60, 120]) {
    const t = (a * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t);
    const p = (x, y) => `${(32 + x * c - y * s).toFixed(1)} ${(32 + x * s + y * c).toFixed(1)}`;
    d += `M${p(0, -21)}L${p(0, 21)}`;
    for (const k of [-1, 1]) d += `M${p(0, k * 13)}L${p(-6, k * 19)}M${p(0, k * 13)}L${p(6, k * 19)}`;
  }
  return inkLine(d, '#8ee0fa', 4.4) + `<circle cx="32" cy="32" r="5.5" fill="#fff" stroke="#3c8db8" stroke-width="2.2"/>`;
}

const ICONS = {
  // ---- Home actions ----
  feed: `<path d="M32 20c-6-5-21-4-21 11 0 13 9 23 15 23 2 0 4-1 6-1s4 1 6 1c6 0 15-10 15-23 0-15-15-16-21-11z" fill="#ff5a5a" ${S}/>
    <path d="M47 21c4 3 6 7 6 12 0 12-9 21-15 21-2 0-4-1-6-1-1 0-3 .4-4 .7 7-3 15-12 16-24 0-3 1-6 3-8.7z" fill="#db3843" opacity="0.65"/>
    <path d="M32 20c-6-5-21-4-21 11 0 13 9 23 15 23 2 0 4-1 6-1s4 1 6 1c6 0 15-10 15-23 0-15-15-16-21-11z" fill="none" ${S}/>
    <path d="M32 20c0-5 1-8 4-11" fill="none" ${S}/>
    <path d="M36 15c3-6 11-8 16-5-2 6-10 9-16 5z" fill="#6ec94b" ${S3}/>
    <path d="M38 14c4-2 8-3 11-2" stroke="#b6f28a" stroke-width="2" fill="none" stroke-linecap="round"/>
    ${shine('M18 32c0-4 2-7 5-8.5')}<circle cx="26" cy="22" r="1.8" fill="#fff" opacity="0.8"/>`,

  // A striped beach ball: curved panels meeting at the top and bottom, red, yellow, white and blue.
  play: `<circle cx="32" cy="33" r="21" fill="#ff6b5c"/>
    <path d="M32 12Q6 33 32 54Q58 33 32 12z" fill="#ffd35c" ${S2}/>
    <path d="M32 12Q17 33 32 54Q47 33 32 12z" fill="#fffdf8" ${S2}/>
    <path d="M32 12Q26 33 32 54Q38 33 32 12z" fill="#469cff" ${S2}/>
    <path d="M48 19a21 21 0 0 1-29 29 19 19 0 0 0 29-29z" fill="#3b2d47" opacity="0.12"/>
    <circle cx="32" cy="13.5" r="3.2" fill="#fffdf8" ${S2}/>
    <circle cx="32" cy="33" r="21" fill="none" ${S}/>
    ${shine('M19 21c2-3 5-5 8-6')}`,

  sleep: `<path d="M30 11a22 22 0 1 0 23 29a17.5 17.5 0 0 1-23-29z" fill="#ffd65c" ${S}/>
    <path d="M23 48c7 5 18 4 25-3-7 3-17 2-23-4-4-4-7-10-7-17-3 8-1 18 5 24z" fill="#ebad28" opacity="0.65"/>
    <path d="M30 11a22 22 0 1 0 23 29a17.5 17.5 0 0 1-23-29z" fill="none" ${S}/>
    ${shine('M18 24c1-4 3-7 6-9', 3)}
    <path d="M41 9h11l-11 11h11" fill="none" stroke="#856eff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M41 9h11l-11 11h11" fill="none" ${S3}/>
    <circle cx="24" cy="40" r="2.2" fill="#e09a1e"/><circle cx="31" cy="47" r="1.8" fill="#e09a1e"/>`,

  train: `<rect x="18" y="28.5" width="28" height="7" rx="2.5" fill="#d3cde0" ${S}/>
    <path d="M21 31h22" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity="0.75"/>
    <rect x="6" y="22" width="7.5" height="20" rx="3.5" fill="#f0724c" ${S}/>
    <rect x="12" y="16" width="9" height="32" rx="3.8" fill="#ff8f6b" ${S}/>
    <rect x="50.5" y="22" width="7.5" height="20" rx="3.5" fill="#f0724c" ${S}/>
    <rect x="43" y="16" width="9" height="32" rx="3.8" fill="#ff8f6b" ${S}/>
    ${shine('M16 21v9', 2.8)}${shine('M47 21v9', 2.8)}`,

  battle: sword(-40) + sword(40),

  doctor: `<path d="M23 20v-5a4.5 4.5 0 0 1 4.5-4.5h9A4.5 4.5 0 0 1 41 15v5" fill="none" ${S}/>
    <rect x="9" y="20" width="46" height="33" rx="9" fill="#fffdf8" ${S}/>
    <path d="M11 45h42v1a7 7 0 0 1-7 7H18a7 7 0 0 1-7-7z" fill="#e2ebf5"/>
    <rect x="9" y="20" width="46" height="33" rx="9" fill="none" ${S}/>
    <path d="M28 26h8v6.5h6.5v8H36V47h-8v-6.5h-6.5v-8H28z" fill="#ff5a5a" ${S3}/>
    ${shine('M15 26h8', 2.6)}`,

  dress: `<path d="M22 11l-13 8 5 11 7-3v26h22V27l7 3 5-11-13-8c-1 4.5-5 7.5-10 7.5s-9-3-10-7.5z" fill="#52c9b4" ${S}/>
    <path d="M36 18v35h7V27l7 3 5-11-13-8c-1 3.5-3 6-6 7z" fill="#3aa894" opacity="0.5"/>
    <path d="M22 11l-13 8 5 11 7-3v26h22V27l7 3 5-11-13-8c-1 4.5-5 7.5-10 7.5s-9-3-10-7.5z" fill="none" ${S}/>
    <path d="${starPath(32, 35, 8.5, 4)}" fill="#ffd859" ${S2}/>`,

  shop: `<path d="M23 25v-7a9 9 0 0 1 18 0v7" fill="none" ${S}/>
    <path d="M13 22h38l-3 32H16z" fill="#ff8ab5" ${S}/>
    <path d="M43 22h8l-3 32h-8z" fill="#e56696" opacity="0.55"/>
    <path d="M13 22h38l-3 32H16z" fill="none" ${S}/>
    <path d="M32 47c-6.5-4-9-7.2-9-10.5a4.5 4.5 0 0 1 9-1.2 4.5 4.5 0 0 1 9 1.2c0 3.3-2.5 6.5-9 10.5z" fill="#fffdf8" ${S2}/>
    ${shine('M18 27l1 8', 2.8)}`,

  // ---- Top bar ----
  house: `<rect x="40" y="13" width="8" height="14" rx="2" fill="#d97054" ${S3}/>
    <rect x="14" y="29" width="36" height="25" rx="3" fill="#fff2d2" ${S}/>
    <rect x="14" y="29" width="36" height="6" fill="#ebd5a7"/>
    <rect x="14" y="29" width="36" height="25" rx="3" fill="none" ${S}/>
    <path d="M7 32L32 10l25 22z" fill="#ff8460" ${S}/>
    <path d="M32 10l25 22H42L32 18z" fill="#e26240" opacity="0.5"/>
    <path d="M7 32L32 10l25 22z" fill="none" ${S}/>
    <path d="M26 54V41a6 6 0 0 1 12 0v13z" fill="#b57947" ${S3}/>
    <circle cx="34.5" cy="46.5" r="1.8" fill="#ffd859"/>
    <circle cx="32" cy="24" r="4" fill="#bfe8ff" ${S2}/>`,

  coin: `<circle cx="32" cy="32" r="22" fill="#ffc938" ${S}/>
    <path d="M47 17a22 22 0 0 1-30 30 20 20 0 0 0 30-30z" fill="#e59d14" opacity="0.55"/>
    <circle cx="32" cy="32" r="22" fill="none" ${S}/>
    <circle cx="32" cy="32" r="15" fill="#ffd95e" stroke="#de9610" stroke-width="2.6"/>
    <path d="${starPath(32, 32.5, 9, 4.2)}" fill="#fff8d1" stroke="#cf870c" stroke-width="1.8" stroke-linejoin="round"/>
    ${shine('M19 20c3-3 6-4.5 10-5', 2.8)}`,

  star: `<path d="${starPath(32, 34, 25, 11.5)}" fill="#ffd042" ${S}/>
    <path d="M32 9l6.8 14.8 16.2 2-12 11.2 3.2 16-14.2-8z" fill="#eba01a" opacity="0.38"/>
    <path d="${starPath(32, 34, 25, 11.5)}" fill="none" ${S}/>
    ${shine('M23 27l3.5-7', 3)}`,

  starEmpty: `<path d="${starPath(32, 34, 25, 11.5)}" fill="#efe3cf" ${S}/>`,

  strength: `<path d="M8 41C14 27 28 23 36 31V24c-4-2-5-8-2-12 3-5 12-6 17-2 4 3 5 8 4 12l-1 22c0 7-4 12-12 12H8z" fill="#ff9e6b" ${S}/>
    <path d="M10 47h32c6 0 11-4 11-11l1-15c1 8-2 21-12 21H10z" fill="#e37244" opacity="0.55"/>
    <path d="M8 41C14 27 28 23 36 31V24c-4-2-5-8-2-12 3-5 12-6 17-2 4 3 5 8 4 12l-1 22c0 7-4 12-12 12H8z" fill="none" ${S}/>
    <path d="M36 24c4 1 8 0 10-3M20 47c5-3 11-3 16 0" fill="none" ${S3}/>
    ${shine('M15 37c3-4 7-6 11-6', 3)}
    <path d="M12 15l4 4M21 10l1 5" stroke="#ffc83d" stroke-width="3.5" stroke-linecap="round"/>`,

  // Winged lightning sneaker!
  speed: `<path d="M13 28C3 21 5 9 19 13c-3 4-1 7 4 8-5 3-4 6 1 8z" fill="#ffe15c" ${S3}/>
    <path d="M12 43c0-7 2-15 4-21h12c2 6 9 9 17 11 8 2 13 5 13 10z" fill="#469cff" ${S}/>
    <path d="M27 32c8 2 22 4 31 11H12c8-2 11-6 15-11z" fill="#2c75d6" opacity="0.45"/>
    <path d="M12 43c0-7 2-15 4-21h12c2 6 9 9 17 11 8 2 13 5 13 10z" fill="none" ${S}/>
    <path d="M11 43h47v5a3.5 3.5 0 0 1-3.5 3.5h-40A3.5 3.5 0 0 1 11 48z" fill="#fffdf8" ${S}/>
    <path d="M28 27l-4 4M34 30l-4 4" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M18 37h26" stroke="#85c8ff" stroke-width="2.5" stroke-linecap="round"/>`,

  brains: `<path d="M21 49c-6 0-10-5-9-10-4-3-3-10 2-12 0-6 6-10 11-8 3-4 11-4 14 0 5-2 11 2 11 8 5 2 6 9 2 12 1 5-3 10-9 10z" fill="#ff9cc2" ${S}/>
    <path d="M32 19c4-3 10-2 13 1 4-1 9 2 9 7 4 2 5 8 1 11 1 5-3 9-8 9H32z" fill="#e874a3" opacity="0.4"/>
    <path d="M21 49c-6 0-10-5-9-10-4-3-3-10 2-12 0-6 6-10 11-8 3-4 11-4 14 0 5-2 11 2 11 8 5 2 6 9 2 12 1 5-3 10-9 10z" fill="none" ${S}/>
    <path d="M32 19v29M20 29c3 0 5 2 5 5M44 29c-3 0-5 2-5 5M22 41c2-2 5-2 6 0M42 41c-2-2-5-2-6 0" fill="none" ${S3}/>
    ${shine('M19 24c2-2 4-2.5 6-2', 2.8)}
    <path d="M51 9q0 5 5 5q-5 0-5 5q0-5-5-5q5 0 5-5z" fill="#ffd84d" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`,

  // ---- Meters ----
  food: '', // alias filled below
  fun: `<circle cx="32" cy="32" r="22" fill="#ffd859" ${S}/>
    <path d="M47 17a22 22 0 0 1-30 30 20 20 0 0 0 30-30z" fill="#ebb028" opacity="0.5"/>
    <circle cx="32" cy="32" r="22" fill="none" ${S}/>
    <circle cx="24" cy="28" r="3.6" fill="${INK}"/><circle cx="40" cy="28" r="3.6" fill="${INK}"/>
    <circle cx="23" cy="26.8" r="1.2" fill="#fff"/><circle cx="39" cy="26.8" r="1.2" fill="#fff"/>
    <path d="M21 37c5 8 17 8 22 0" fill="none" ${S}/>
    <circle cx="17" cy="36" r="3.8" fill="#ff8566" opacity="0.55"/><circle cx="47" cy="36" r="3.8" fill="#ff8566" opacity="0.55"/>
    ${shine('M19 20c3-3 6-4.5 9-5', 2.8)}`,

  energy: `<rect x="8" y="18" width="42" height="28" rx="6.5" fill="#fffdf8" ${S}/>
    <rect x="50" y="25" width="7" height="14" rx="2.5" fill="${INK}"/>
    <rect x="14" y="24" width="8.5" height="16" rx="2.2" fill="#63c74d"/>
    <rect x="25" y="24" width="8.5" height="16" rx="2.2" fill="#63c74d"/>
    <rect x="36" y="24" width="8.5" height="16" rx="2.2" fill="#63c74d"/>
    <path d="M16 27h26" stroke="#b9f59d" stroke-width="2.6" stroke-linecap="round"/>`,

  heart: `<path d="M32 54C18 43 9 35 9 25c0-7 5-12 11.5-12 5 0 8.5 3 11.5 7 3-4 6.5-7 11.5-7 6.5 0 11.5 5 11.5 12 0 10-9 18-23 29z" fill="#ff6184" ${S}/>
    <path d="M50 16c3 2.5 5 6 5 10 0 9-9 17-23 28-2-1.5-4-3-5.5-4.5C39 40 48 31 50 16z" fill="#db3d62" opacity="0.55"/>
    <path d="M32 54C18 43 9 35 9 25c0-7 5-12 11.5-12 5 0 8.5 3 11.5 7 3-4 6.5-7 11.5-7 6.5 0 11.5 5 11.5 12 0 10-9 18-23 29z" fill="none" ${S}/>
    ${shine('M17 24c0-3 2-5.5 4.5-6')}`,

  // ---- Elements ----
  fire: `<path d="M32 57c-10.5 0-17.5-7-17.5-16.5 0-9 7-14 9-23 4.2 4 6.2 8 6.2 12 3-3 4.2-8 3-15.5 9.3 6 16.8 16.5 16.8 26.5 0 9.5-7 16.5-17.5 16.5z" fill="#ff7333" ${S}/>
    <path d="M32 53c-6 0-9.5-3.8-9.5-9.5 0-4.8 3.5-8 5.8-12.5 1.5 3.2 3.2 4.8 4.2 7 2-2.2 3.2-4.5 3.2-7 3.5 3.5 5.8 8 5.8 12.5 0 5.7-3.5 9.5-9.5 9.5z" fill="#ffd64d"/>
    <path d="M32 50c-3 0-4.8-2-4.8-5 0-2.5 1.8-4.2 3-6.5 1 2 2 3 2.6 4.2 1.2-1.5 1.8-2.8 1.8-4 1.5 2 2.2 4 2.2 6.3 0 3-1.8 5-4.8 5z" fill="#fff7c7"/>`,

  water: `<path d="M32 7c8.5 12 18.5 22 18.5 33a18.5 18.5 0 0 1-37 0c0-11 10-21 18.5-33z" fill="#469cff" ${S}/>
    <path d="M44 25c4 5 6.5 10 6.5 15a18.5 18.5 0 0 1-29 15c10 1 22-8 22.5-30z" fill="#2a74d6" opacity="0.55"/>
    <path d="M32 7c8.5 12 18.5 22 18.5 33a18.5 18.5 0 0 1-37 0c0-11 10-21 18.5-33z" fill="none" ${S}/>
    ${shine('M22 40c0-4.5 2-8.5 4.5-11')}<circle cx="23" cy="46" r="2" fill="#fff" opacity="0.75"/>`,

  grass: `<path d="M12 52C10 30 25 12 53 10c0 28-14 43-41 42z" fill="#63c748" ${S}/>
    <path d="M53 10C40 24 27 38 12 52c27 1 41-14 41-42z" fill="#439e32" opacity="0.5"/>
    <path d="M12 52C10 30 25 12 53 10c0 28-14 43-41 42z" fill="none" ${S}/>
    <path d="M13 51L42 22M27 37h11M21 43v-10" fill="none" ${S3}/>
    ${shine('M21 29c4-5 10-9 17-11', 2.6)}`,

  electric: `<path d="M38 5L12 36h16l-6 23 30-33H35z" fill="#ffd842" ${S}/>
    <path d="M35 26h17L22 59l4-16 14-14z" fill="#ebb01a" opacity="0.45"/>
    <path d="M38 5L12 36h16l-6 23 30-33H35z" fill="none" ${S}/>
    ${shine('M31 18l-10 12', 2.8)}`,

  ice: snowflake(),

  rock: `<path d="M20 11h24l11 16-23 28L9 27z" fill="#b48cff" ${S}/>
    <path d="M44 11l11 16-23 28V27z" fill="#8b5fe0" opacity="0.55"/>
    <path d="M20 11h24l11 16-23 28L9 27z" fill="none" ${S}/>
    <path d="M9 27h46M25 11l-4 16 11 28 11-28-4-16" fill="none" ${S2}/>
    ${shine('M16 25l5-8', 2.8)}`,

  // ---- Food tray ----
  fish: `<path d="M9 32c8-12.5 26-14.5 37-2l10-8.5v21L46 34c-11 12.5-29 10.5-37-2z" fill="#78c6f8" ${S}/>
    <path d="M14 36c9 6 24 6 32-2l10 8.5v-6L45 31c-9 7-23 7-31 5z" fill="#4ea1e0" opacity="0.55"/>
    <path d="M9 32c8-12.5 26-14.5 37-2l10-8.5v21L46 34c-11 12.5-29 10.5-37-2z" fill="none" ${S}/>
    <circle cx="19" cy="30" r="3.4" fill="${INK}"/><circle cx="18" cy="29" r="1.2" fill="#fff"/>
    <path d="M30 24c3 4 3 10 0 14" fill="none" ${S3}/>${shine('M23 23c4-1.5 9-1.5 13 0', 2.6)}`,

  cake: `<path d="M10 34h44v19H10z" fill="#ffe2ab" ${S}/>
    <path d="M10 43h44" stroke="#ff99c2" stroke-width="5"/>
    <path d="M10 34c0-8.5 10-14 22-14s22 5.5 22 14c-4 2-7 0-11 2s-7 0-11 2-7 0-11 2-7 0-11-2z" fill="#ff96c0" ${S3}/>
    <circle cx="32" cy="15" r="5.5" fill="#ff5a5a" ${S3}/>
    ${shine('M30 13.5l1.5-1', 2)}`,

  lock: `<path d="M21 28v-7a11 11 0 0 1 22 0v7" fill="none" ${S} stroke-width="5.2"/>
    <rect x="13" y="27" width="38" height="28" rx="8" fill="#ffc938" ${S}/>
    <path d="M44 27h2a5 5 0 0 1 5 5v18a5 5 0 0 1-5 5H24c14-2 20-12 20-28z" fill="#e59e16" opacity="0.5"/>
    <rect x="13" y="27" width="38" height="28" rx="8" fill="none" ${S}/>
    <circle cx="32" cy="39" r="4.2" fill="${INK}"/><path d="M32 41v7" ${S}/>
    ${shine('M19 33v7', 2.8)}`,

  // ---- Sky ----
  sun: `${Array.from({ length: 10 }, (_, i) => `<path d="M32 2l4.8 9.5h-9.6z" fill="#ffb647" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round" transform="rotate(${i * 36} 32 32)"/>`).join('')}
    <circle cx="32" cy="32" r="19" fill="#ffd859" ${S}/>
    <path d="M44 19a19 19 0 0 1-24 26 18 18 0 0 0 24-26z" fill="#f0b229" opacity="0.45"/>
    <circle cx="32" cy="32" r="19" fill="none" ${S}/>
    <path d="M24 30q3-4 6 0M34 30q3-4 6 0M26 37q6 6 12 0" fill="none" ${S3}/>
    <circle cx="20.5" cy="36" r="3.2" fill="#ff8a66" opacity="0.55"/><circle cx="43.5" cy="36" r="3.2" fill="#ff8a66" opacity="0.55"/>`,

  moon: `<path d="M30 8a24 24 0 1 0 26 30a19 19 0 0 1-26-30z" fill="#fff2b3" ${S}/>
    <path d="M22 49c8 5 20 4 28-4-9 4-19 2-26-5z" fill="#ebd278" opacity="0.55"/>
    <path d="M30 8a24 24 0 1 0 26 30a19 19 0 0 1-26-30z" fill="none" ${S}/>
    <path d="M20 42q3 3 6 0" fill="none" ${S3}/><circle cx="17" cy="47" r="3" fill="#ffb3c1" opacity="0.65"/>`,

  // ---- Rewards ----
  crown: `<path d="M8 22l12 10 12-19 12 19 12-10-5 29H13z" fill="#ffcf40" ${S}/>
    <path d="M32 13l12 19 12-10-5 29H32z" fill="#eba01a" opacity="0.38"/>
    <path d="M8 22l12 10 12-19 12 19 12-10-5 29H13z" fill="none" ${S}/>
    <path d="M13 44h38" ${S3}/>
    <circle cx="32" cy="36" r="4" fill="#ff6184" ${S2}/>
    <circle cx="20" cy="38" r="2.8" fill="#52b8ff" ${S2}/><circle cx="44" cy="38" r="2.8" fill="#63d68a" ${S2}/>`,

  trophy: `<path d="M18 14h-7.5a7.5 7.5 0 0 0 7.5 13M46 14h7.5a7.5 7.5 0 0 1-7.5 13" fill="none" ${S}/>
    <path d="M18 10h28v14a14 14 0 0 1-28 0z" fill="#ffcf40" ${S}/>
    <path d="M32 10h14v14a14 14 0 0 1-14 14z" fill="#eba01a" opacity="0.4"/>
    <path d="M18 10h28v14a14 14 0 0 1-28 0z" fill="none" ${S}/>
    <path d="M28 37h8v8h-8z" fill="#ffcf40" ${S}/><rect x="18" y="45" width="28" height="9" rx="3" fill="#b57947" ${S}/>
    ${shine('M23 16v9', 2.8)}`,

  // ---- Shop and wardrobe tabs ----
  hat: `<path d="M20 12h24v30H20z" fill="#66527d" ${S}/>
    <path d="M34 12h10v30H34z" fill="#4c3b61" opacity="0.55"/>
    <path d="M20 12h24v30H20z" fill="none" ${S}/>
    <path d="M20 34h24v6.5H20z" fill="#ff6b8a" ${S2}/>
    <rect x="8" y="42" width="48" height="8.5" rx="4.2" fill="#66527d" ${S}/>
    ${shine('M25 18v9', 2.6)}`,

  glasses: `<circle cx="18" cy="34" r="11.5" fill="#d6f0ff" ${S}/><circle cx="46" cy="34" r="11.5" fill="#d6f0ff" ${S}/>
    ${shine('M12 31l4-4', 2.4)}${shine('M40 31l4-4', 2.4)}
    <path d="M29.5 33q2.5-3 5 0M6.5 31l-3.5-5M57.5 31l3.5-5" fill="none" ${S}/>`,

  neck: `<path d="M8 20q24 12 48 0l2 10q-26 14-52 0z" fill="#ff7373" ${S}/>
    <path d="M36 30l4 24h-10.5l-2-22" fill="#ff7373" ${S}/>
    <path d="M20 26l-2 7M30 29v7M44 26l2 7" stroke="#fff" stroke-width="2.8" stroke-linecap="round" opacity="0.75"/>`,

  picture: `<rect x="7" y="12" width="50" height="40" rx="6" fill="#d0ecfa" ${S}/>
    <path d="M9 44l14-14 10 10 8-7 14 12v3a4 4 0 0 1-4 4H13a4 4 0 0 1-4-4z" fill="#9bd67a" ${S}/>
    <circle cx="44" cy="23" r="5.5" fill="#ffd859" ${S2}/>`,

  paint: `<path d="M32 8C16 8 6 19 6 32s10 24 22 24c5 0 6-3 5-6-1-4 1-7 6-7h7c8 0 12-5 12-12C58 18 47 8 32 8z" fill="#ffe1a6" ${S}/>
    <circle cx="20" cy="26" r="5" fill="#ff5a5a" ${S2}/><circle cx="33" cy="19" r="5" fill="#ffd84d" ${S2}/>
    <circle cx="46" cy="26" r="5" fill="#469cff" ${S2}/><circle cx="18" cy="40" r="5" fill="#63c748" ${S2}/>`,

  // ---- New Storybook UI Icons (replacing remaining raw UI emoji) ----
  easy: `<circle cx="32" cy="32" r="22" fill="#7be07b" ${S}/>
    <path d="M47 17a22 22 0 0 1-30 30 20 20 0 0 0 30-30z" fill="#52b859" opacity="0.5"/>
    <circle cx="32" cy="32" r="22" fill="none" ${S}/>
    <circle cx="24" cy="28" r="3.4" fill="${INK}"/><circle cx="40" cy="28" r="3.4" fill="${INK}"/>
    <path d="M22 38q10 8 20 0" fill="none" ${S3}/>`,

  medium: `<circle cx="32" cy="32" r="22" fill="#ffd452" ${S}/>
    <path d="M47 17a22 22 0 0 1-30 30 20 20 0 0 0 30-30z" fill="#e6a61e" opacity="0.5"/>
    <circle cx="32" cy="32" r="22" fill="none" ${S}/>
    <circle cx="24" cy="29" r="3.4" fill="${INK}"/><circle cx="40" cy="29" r="3.4" fill="${INK}"/>
    <path d="M20 22l7 2M44 22l-7 2M24 41h16" fill="none" ${S3}/>`,

  hard: `<path d="M16 18L11 7l12 6M48 18l5-11-12 6" fill="#ff8f6b" ${S3}/>
    <circle cx="32" cy="34" r="21" fill="#ff6b6b" ${S}/>
    <path d="M47 20a21 21 0 0 1-29 29 19 19 0 0 0 29-29z" fill="#db4444" opacity="0.5"/>
    <circle cx="32" cy="34" r="21" fill="none" ${S}/>
    <circle cx="24" cy="32" r="3.4" fill="${INK}"/><circle cx="40" cy="32" r="3.4" fill="${INK}"/>
    <path d="M19 25l9 4M45 25l-9 4M23 44q9-5 18 0" fill="none" ${S3}/>`,

  edgeGood: `<circle cx="32" cy="32" r="23" fill="#5cc96a" ${S}/>
    <path d="M32 15l15 16h-9v16H26V31h-9z" fill="#fffdf8" ${S3}/>`,

  edgeBad: `<circle cx="32" cy="32" r="23" fill="#ff7a6b" ${S}/>
    <path d="M32 49L17 33h9V17h12v16h9z" fill="#fffdf8" ${S3}/>`,

  dice: `<rect x="11" y="11" width="42" height="42" rx="10" fill="#fffdf8" ${S}/>
    <path d="M45 11h0a8 8 0 0 1 8 8v26a8 8 0 0 1-8 8H19c16-2 26-14 26-42z" fill="#e8decb" opacity="0.7"/>
    <rect x="11" y="11" width="42" height="42" rx="10" fill="none" ${S}/>
    <circle cx="22" cy="22" r="3.8" fill="${INK}"/><circle cx="42" cy="22" r="3.8" fill="${INK}"/>
    <circle cx="32" cy="32" r="3.8" fill="#ff6b6b"/><circle cx="22" cy="42" r="3.8" fill="${INK}"/><circle cx="42" cy="42" r="3.8" fill="${INK}"/>`,

  friends: `<circle cx="23" cy="24" r="10" fill="#ff9e6b" ${S3}/>
    <path d="M9 51c0-10 6-15 14-15s14 5 14 15z" fill="#ff8460" ${S3}/>
    <circle cx="42" cy="22" r="10" fill="#ffd859" ${S3}/>
    <path d="M27 51c0-10 6-15 15-15s14 5 14 15z" fill="#5ca8ff" ${S3}/>
    <circle cx="20" cy="23" r="1.8" fill="${INK}"/><circle cx="26" cy="23" r="1.8" fill="${INK}"/>
    <circle cx="39" cy="21" r="1.8" fill="${INK}"/><circle cx="45" cy="21" r="1.8" fill="${INK}"/>`,

  shield: `<path d="M32 7l20 7v16c0 13-9 22-20 27-11-5-20-14-20-27V14z" fill="#5ca8ff" ${S}/>
    <path d="M32 7l20 7v16c0 13-9 22-20 27z" fill="#3a80d9" opacity="0.5"/>
    <path d="M32 7l20 7v16c0 13-9 22-20 27-11-5-20-14-20-27V14z" fill="none" ${S}/>
    <path d="${starPath(32, 31, 10, 4.6)}" fill="#ffd859" ${S2}/>`,

  whoosh: `<path d="M10 24h28c6 0 10-4 10-9s-4-8-8-8-7 3-7 7" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round"/>
    <path d="M10 24h28c6 0 10-4 10-9s-4-8-8-8-7 3-7 7" fill="none" stroke="#7fe3ff" stroke-width="3.8" stroke-linecap="round"/>
    <path d="M16 36h32c5 0 8 3 8 7s-3 7-7 7-6-2-6-5" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round"/>
    <path d="M16 36h32c5 0 8 3 8 7s-3 7-7 7-6-2-6-5" fill="none" stroke="#c4f4ff" stroke-width="3.8" stroke-linecap="round"/>`,

  // Battle fast-forward: two chunky rounded arrows with wind streaks behind them.
  fastForward: `<path d="M4 24h7M2 32h9M4 40h7" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
    <path d="M4 24h7M2 32h9M4 40h7" stroke="#bdf0ff" stroke-width="3" stroke-linecap="round"/>
    <path d="M15 15.5c0-3 3-4.6 5.5-3l19 14.4c2.4 1.8 2.4 4.4 0 6.2l-19 14.4c-2.5 1.6-5.5 0-5.5-3z" fill="#ffb13d" ${S}/>
    <path d="M15 33l25-1.1c-.3.5-.6.9-1.1 1.2l-19 14.4c-2.5 1.6-4.9 0-4.9-3z" fill="#f08a1c" opacity="0.6"/>
    <path d="M15 15.5c0-3 3-4.6 5.5-3l19 14.4c2.4 1.8 2.4 4.4 0 6.2l-19 14.4c-2.5 1.6-5.5 0-5.5-3z" fill="none" ${S}/>
    <path d="M32 15.5c0-3 3-4.6 5.5-3l19 14.4c2.4 1.8 2.4 4.4 0 6.2l-19 14.4c-2.5 1.6-5.5 0-5.5-3z" fill="#ffd842" ${S}/>
    <path d="M32 33l25-1.1c-.3.5-.6.9-1.1 1.2l-19 14.4c-2.5 1.6-4.9 0-4.9-3z" fill="#f2b51d" opacity="0.6"/>
    <path d="M32 15.5c0-3 3-4.6 5.5-3l19 14.4c2.4 1.8 2.4 4.4 0 6.2l-19 14.4c-2.5 1.6-5.5 0-5.5-3z" fill="none" ${S}/>
    ${shine('M36.5 19.5l8 6', 3)}${shine('M19.5 19.5l7 5.2', 3)}`,

  sparkle: `<path d="M32 6q0 22 22 22q-22 0-22 22q0-22-22-22q22 0 22-22z" fill="#ffd84d" ${S}/>
    <path d="M32 14q0 14 14 14q-14 0-14 14q0-14-14-14q14 0 14-14z" fill="#fff7c7"/>
    <circle cx="51" cy="14" r="3.5" fill="#ff85c0" ${S2}/><circle cx="14" cy="48" r="3" fill="#6bc6ff" ${S2}/>`,

  pencil: `<g transform="rotate(40 32 32)">
    <rect x="24" y="10" width="16" height="34" rx="2" fill="#ffd44d" ${S3}/>
    <rect x="32" y="10" width="8" height="34" fill="#ebb01e" opacity="0.5"/>
    <rect x="24" y="10" width="16" height="34" rx="2" fill="none" ${S3}/>
    <rect x="24" y="6" width="16" height="8" rx="3" fill="#ff8ab5" ${S3}/>
    <path d="M24 44l8 13 8-13z" fill="#ffe6c4" ${S3}/>
    <path d="M29 52l3 5 3-5z" fill="${INK}"/></g>`,

  reset: `<path d="M49 26A18 18 0 1 0 50 38" fill="none" stroke="${INK}" stroke-width="11" stroke-linecap="round"/>
    <path d="M49 26A18 18 0 1 0 50 38" fill="none" stroke="#52c9b4" stroke-width="5.2" stroke-linecap="round"/>
    <path d="M40 24l14 4-3-14z" fill="#52c9b4" ${S3}/>`,

  // A backup file with an arrow going in (save a backup) or coming out (load one), for Parental controls.
  saveFile: fileArrow(false),
  loadFile: fileArrow(true),

  // An open storybook, for the game manual link in Parental controls.
  book: `<path d="M32 18C25 13 15 12 7 14v34c8-2 18-1 25 4z" fill="#ffffff" ${S}/>
    <path d="M32 18c7-5 17-6 25-4v34c-8-2-18-1-25 4z" fill="#ffe6c4" ${S}/>
    <path d="M12 22c5-1 10 0 15 2M12 30c5-1 10 0 15 2M12 38c5-1 10 0 15 2" fill="none" stroke="#b9a4c9" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M37 24c5-2 10-3 15-2M37 32c5-2 10-3 15-2M37 40c5-2 10-3 15-2" fill="none" stroke="#e0b98a" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M32 18v34" fill="none" ${S3}/>`,

  bin: `<path d="M25 13v-2.5A3.5 3.5 0 0 1 28.5 7h7a3.5 3.5 0 0 1 3.5 3.5V13" fill="none" ${S}/>
    <path d="M15 21h34l-3.2 31a4 4 0 0 1-4 3.6H22.2a4 4 0 0 1-4-3.6z" fill="#ff8a7a" ${S}/>
    <path d="M38 21h11l-3.2 31a4 4 0 0 1-4 3.6H36z" fill="#e2604f" opacity="0.5"/>
    <path d="M15 21h34l-3.2 31a4 4 0 0 1-4 3.6H22.2a4 4 0 0 1-4-3.6z" fill="none" ${S}/>
    <rect x="10" y="13" width="44" height="8" rx="4" fill="#ffb3a7" ${S}/>
    <path d="M26 28v20M38 28v20" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
    ${shine('M21 27l1.5 20', 3)}`,

  plus: `<path d="M26 12h12v14h14v12H38v14H26V38H12V26h14z" fill="#63c978" ${S}/>
    ${shine('M30 17v8', 2.6)}`,

  wifi: `<path d="M10 26c12-11 32-11 44 0M18 36c8-7 20-7 28 0M25 45c4-3.5 10-3.5 14 0" fill="none" stroke="${INK}" stroke-width="8.5" stroke-linecap="round"/>
    <path d="M10 26c12-11 32-11 44 0M18 36c8-7 20-7 28 0M25 45c4-3.5 10-3.5 14 0" fill="none" stroke="#52b8ff" stroke-width="4" stroke-linecap="round"/>
    <circle cx="32" cy="52" r="4.5" fill="#ffd84d" ${S2}/>`,

  keypad: `<rect x="11" y="9" width="42" height="46" rx="9" fill="#d8ecff" ${S}/>
    <rect x="18" y="16" width="8" height="8" rx="2.5" fill="#fffdf8" ${S2}/><rect x="28" y="16" width="8" height="8" rx="2.5" fill="#fffdf8" ${S2}/><rect x="38" y="16" width="8" height="8" rx="2.5" fill="#fffdf8" ${S2}/>
    <rect x="18" y="28" width="8" height="8" rx="2.5" fill="#fffdf8" ${S2}/><rect x="28" y="28" width="8" height="8" rx="2.5" fill="#ffd859" ${S2}/><rect x="38" y="28" width="8" height="8" rx="2.5" fill="#fffdf8" ${S2}/>
    <rect x="18" y="40" width="8" height="8" rx="2.5" fill="#fffdf8" ${S2}/><rect x="28" y="40" width="8" height="8" rx="2.5" fill="#fffdf8" ${S2}/><rect x="38" y="40" width="8" height="8" rx="2.5" fill="#7be07b" ${S2}/>`,

  handshake: `<circle cx="32" cy="32" r="22" fill="#ffe07a" ${S}/>
    <path d="M32 45C22 38 16 32 16 25c0-5 4-9 8.5-9 3.5 0 6 2 7.5 4.8C33.5 18 36 16 39.5 16 44 16 48 20 48 25c0 7-6 13-16 20z" fill="#ff7396" ${S3}/>
    ${shine('M21 24c0-2 1.5-3.5 3-4', 2.4)}`,

  egg: `<path d="M32 9c12 0 18 19 18 30 0 10-8 17-18 17s-18-7-18-17c0-11 6-30 18-30z" fill="#fff3c9" ${S}/>
    <circle cx="24" cy="34" r="4.5" fill="#ff9666" opacity="0.85"/><circle cx="38" cy="27" r="3.5" fill="#6bc6ff" opacity="0.85"/><circle cx="37" cy="43" r="5" fill="#a8e063" opacity="0.85"/>
    <path d="M32 9c12 0 18 19 18 30 0 10-8 17-18 17s-18-7-18-17c0-11 6-30 18-30z" fill="none" ${S}/>
    ${shine('M22 25c1-5 3-9 6-11', 2.8)}`,

  plaster: `<g transform="rotate(-35 32 32)">
    <rect x="8" y="21" width="48" height="22" rx="11" fill="#ffd9ad" ${S}/>
    <rect x="22" y="21" width="20" height="22" fill="#fff5e6" ${S3}/>
    <circle cx="15" cy="28" r="1.6" fill="#c98e59"/><circle cx="15" cy="36" r="1.6" fill="#c98e59"/>
    <circle cx="49" cy="28" r="1.6" fill="#c98e59"/><circle cx="49" cy="36" r="1.6" fill="#c98e59"/></g>`,

  injured: `<circle cx="32" cy="34" r="21" fill="#ffd859" ${S}/>
    <path d="M47 20a21 21 0 0 1-29 29 19 19 0 0 0 29-29z" fill="#e6a81e" opacity="0.45"/>
    <circle cx="32" cy="34" r="21" fill="none" ${S}/>
    <g transform="rotate(14 32 23)">
      <rect x="13" y="17" width="38" height="10" rx="5" fill="#fff5e6" ${S3}/>
      <rect x="26" y="17" width="12" height="10" fill="#ffe1bd" ${S2}/>
    </g>
    <circle cx="24" cy="36" r="2.8" fill="${INK}"/><circle cx="40" cy="36" r="2.8" fill="${INK}"/>
    <path d="M25 46q7-5 14 0" fill="none" ${S3}/>`,

  // ---- Interactive prompts & play pieces ----
  tapHand: `<path d="M18 14a14 14 0 0 1 20 0M13 9a21 21 0 0 1 30 0" fill="none" stroke="#ff8f6b" stroke-width="3.2" stroke-linecap="round" opacity="0.85"/>
    <path d="M24 34V18a4.5 4.5 0 0 1 9 0v13h2a4.2 4.2 0 0 1 4.2 4.2V36h2a4 4 0 0 1 4 4v2h1a3.8 3.8 0 0 1 3.8 3.8V48c0 6.5-5 11-12 11H28c-6.5 0-11-4-13.5-9.5l-4-8.5a4.2 4.2 0 0 1 7.2-4.2L24 41z" fill="#fffdf8" ${S}/>
    <path d="M46 43c2.4 0 4 1.8 4 4v1c0 6.5-5 11-12 11H28c-3 0-6-1-8.5-2.8C32 56 44 52 46 43z" fill="#e6dccf" opacity="0.7"/>
    <path d="M24 34V18a4.5 4.5 0 0 1 9 0v13h2a4.2 4.2 0 0 1 4.2 4.2V36h2a4 4 0 0 1 4 4v2h1a3.8 3.8 0 0 1 3.8 3.8V48c0 6.5-5 11-12 11H28c-6.5 0-11-4-13.5-9.5l-4-8.5a4.2 4.2 0 0 1 7.2-4.2L24 41z" fill="none" ${S}/>
    <path d="M33 32v9M39 36v7M45 41v5" fill="none" ${S2}/>`,

  eyes: `<ellipse cx="20" cy="34" rx="12" ry="15" fill="#fffdf8" ${S}/>
    <ellipse cx="44" cy="34" rx="12" ry="15" fill="#fffdf8" ${S}/>
    <circle cx="23" cy="35" r="6" fill="${INK}"/><circle cx="47" cy="35" r="6" fill="${INK}"/>
    <circle cx="21" cy="32" r="2.2" fill="#fff"/><circle cx="45" cy="32" r="2.2" fill="#fff"/>`,

  pow: `<path d="M32 6l6 14 15-8-6 15 13 6-14 6 7 15-15-7-6 13-6-13-15 7 7-15-14-6 13-6-6-15 15 8z" fill="#ff8224" ${S}/>
    <path d="M32 16l4 9 10-5-4 10 9 4-9 4 4 10-10-4-4 9-4-9-10 4 4-10-9-4 9-4-4-10 10 5z" fill="#ffe14d"/>`,

  glove: `<path d="M16 32c0-11 7-18 18-18 10 0 17 7 17 17 0 6-3 11-7 14v8H22v-8c-4-3-6-7-6-13z" fill="#ff5a5a" ${S}/>
    <path d="M16 32c-4 0-7-3-7-7s3-7 7-7h4v14z" fill="#ff5a5a" ${S}/>
    <rect x="20" y="47" width="26" height="9" rx="3" fill="#fffdf8" ${S3}/>
    ${shine('M25 22c3-3 7-4 11-3.5', 3)}`,

  zzz: `<path d="M11 38h14l-14 14h14" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M11 38h14l-14 14h14" fill="none" stroke="#b59cff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M27 21h15l-15 15h15" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M27 21h15l-15 15h15" fill="none" stroke="#ffd859" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M43 9h11l-11 11h11" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M43 9h11l-11 11h11" fill="none" stroke="#fff3b8" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,

  // ---- Settings ----
  gear: gear(),
  sound: speaker(2),
  soundOff: speaker(0, true),
  vol1: speaker(1),
  vol2: speaker(2),
  vol3: speaker(3),
  music: notes(),
  musicOff: notes(true),
  leaf: `<path d="M12 52C10 30 25 12 53 10c0 28-14 43-41 42z" fill="#7ad6a0" ${S}/>
    <path d="M53 10c0 28-14 43-41 42 18-6 32-20 41-42z" fill="#45ad73" opacity="0.5"/>
    <path d="M12 52C10 30 25 12 53 10c0 28-14 43-41 42z" fill="none" ${S}/>
    <path d="M14 50C24 38 34 28 46 18" fill="none" ${S3}/>
    ${shine('M18 38q2-12 14-20', 2.8)}`,
};
ICONS.food = ICONS.feed;
ICONS.apple = ICONS.feed;
ICONS.ball = ICONS.play;

export const ICON_NAMES = Object.keys(ICONS);
export const hasIcon = name => name in ICONS;

/** An icon as inline SVG. With the default class it is 1.1em square, so font-size sets its size, like an emoji. */
export function icon(name, cls = 'ico') {
  return `<svg class="${cls}" viewBox="0 0 64 64" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

/** A coin, for prices and rewards: `${COIN} 12`. */
export const COIN = icon('coin');

/** A row of stars, filled up to n, out of 3. */
export const starRow = (n, of = 3) => Array.from({ length: of }, (_, i) => icon(i < n ? 'star' : 'starEmpty')).join('');

// =====================================================================
//  DISTINCT DRAWN STORYBOOK PROFILE AVATARS (10 characters)
//  Each portrait has a unique vivid pastel medallion backdrop, bold
//  storybook animal silhouette, cel shading, and plum ink outline.
// =====================================================================
const AVATAR_BG = {
  fox:     { bg: '#b7ebc3', ring: '#7fd496' },
  panda:   { bg: '#b8e3ff', ring: '#7bc3f5' },
  frog:    { bg: '#ffe785', ring: '#f2c849' },
  lion:    { bg: '#c8d3ff', ring: '#95a8f5' },
  tiger:   { bg: '#a8f0e4', ring: '#6ad6c5' },
  koala:   { bg: '#ffd0e2', ring: '#f29bc0' },
  monkey:  { bg: '#ffd8a8', ring: '#f2b16b' },
  unicorn: { bg: '#e3c7ff', ring: '#bd92f5' },
  bunny:   { bg: '#fff0b8', ring: '#ebd070' },
  dino:    { bg: '#ffc5b0', ring: '#f29374' },
};

const AVATAR_ART = {
  // 1. Red Fox (mint backdrop) — tall pointed flame-orange ears, cream cheeks, sly smile
  fox: `
    <path d="M13 30L10 9l15 11z" fill="#ff7a38" ${S3}/><path d="M14 25l-1-10 9 7z" fill="#fff5e4"/>
    <path d="M51 30l3-21-15 11z" fill="#ff7a38" ${S3}/><path d="M50 25l1-10-9 7z" fill="#fff5e4"/>
    <path d="M12 36c0-13 9-19 20-19s20 6 20 19l4 5-6 3c-3 8-10 12-18 12s-15-4-18-12l-6-3z" fill="#ff7a38" ${S3}/>
    <path d="M13 40c5-4 12-1 19 3 7-4 14-7 19-3-3 10-10 16-19 16s-16-6-19-16z" fill="#fff7eb"/>
    <path d="M12 36c0-13 9-19 20-19s20 6 20 19l4 5-6 3c-3 8-10 12-18 12s-15-4-18-12l-6-3z" fill="none" ${S3}/>
    <circle cx="23" cy="35" r="3.4" fill="${INK}"/><circle cx="41" cy="35" r="3.4" fill="${INK}"/>
    <circle cx="22" cy="33.8" r="1.2" fill="#fff"/><circle cx="40" cy="33.8" r="1.2" fill="#fff"/>
    <ellipse cx="17" cy="41" rx="3.4" ry="2.2" fill="#ff8f8f" opacity="0.6"/><ellipse cx="47" cy="41" rx="3.4" ry="2.2" fill="#ff8f8f" opacity="0.6"/>
    <path d="M28.5 41h7l-3.5 4z" fill="${INK}"/><path d="M27 47q2.5 3 5 0q2.5 3 5 0" fill="none" ${S2}/>`,

  // 2. Bamboo Panda (sky backdrop) — round dark ears, tilted iconic patches, chubby white cheeks
  panda: `
    <circle cx="15" cy="18" r="8.5" fill="${INK}"/><circle cx="49" cy="18" r="8.5" fill="${INK}"/>
    <ellipse cx="32" cy="37" rx="22" ry="19" fill="#fffdf8" ${S3}/>
    <path d="M49 25a22 19 0 0 1-31 28 21 18 0 0 0 31-28z" fill="#e6e2eb" opacity="0.65"/>
    <ellipse cx="32" cy="37" rx="22" ry="19" fill="none" ${S3}/>
    <ellipse cx="22" cy="35" rx="6.5" ry="7.8" fill="${INK}" transform="rotate(-18 22 35)"/>
    <ellipse cx="42" cy="35" rx="6.5" ry="7.8" fill="${INK}" transform="rotate(18 42 35)"/>
    <circle cx="23" cy="33.5" r="2.2" fill="#fff"/><circle cx="41" cy="33.5" r="2.2" fill="#fff"/>
    <ellipse cx="16" cy="43" rx="3.6" ry="2.2" fill="#ff9eb8" opacity="0.65"/><ellipse cx="48" cy="43" rx="3.6" ry="2.2" fill="#ff9eb8" opacity="0.65"/>
    <ellipse cx="32" cy="42" rx="4.2" ry="3" fill="${INK}"/><path d="M27.5 47q2.2 2.8 4.5 0q2.3 2.8 4.5 0" fill="none" ${S2}/>`,

  // 3. Meadow Frog (sunny yellow backdrop) — tall popped eyes on top of head, huge joyful smile
  frog: `
    <circle cx="20" cy="21" r="10" fill="#6bd154" ${S3}/><circle cx="44" cy="21" r="10" fill="#6bd154" ${S3}/>
    <ellipse cx="32" cy="40" rx="23" ry="16.5" fill="#6bd154" ${S3}/>
    <ellipse cx="32" cy="46" rx="17" ry="9" fill="#d9f7a8"/>
    <ellipse cx="32" cy="40" rx="23" ry="16.5" fill="none" ${S3}/>
    <circle cx="20" cy="21" r="6" fill="#fff"/><circle cx="44" cy="21" r="6" fill="#fff"/>
    <circle cx="20.5" cy="21.5" r="3.4" fill="${INK}"/><circle cx="43.5" cy="21.5" r="3.4" fill="${INK}"/>
    <circle cx="19.5" cy="20" r="1.4" fill="#fff"/><circle cx="42.5" cy="20" r="1.4" fill="#fff"/>
    <ellipse cx="15" cy="40" rx="3.8" ry="2.4" fill="#ff8fa3" opacity="0.65"/><ellipse cx="49" cy="40" rx="3.8" ry="2.4" fill="#ff8fa3" opacity="0.65"/>
    <path d="M20 40q12 11 24 0" fill="none" ${S3}/>`,

  // 4. Sunny Lion (periwinkle backdrop) — fluffy scalloped cinnamon mane, golden face
  lion: `
    <path d="M32 7c4 0 6 3 9 2 4-1 7 2 7 6 4 1 6 5 4 9 3 3 3 7 0 10 2 4 0 8-4 9 0 4-3 7-7 6-3 3-7 4-9 2-2 2-6 1-9-2-4 1-7-2-7-6-4-1-6-5-4-9-3-3-3-7 0-10-2-4 0-8 4-9 0-4 3-7 7-6 3 1 5-2 9-2z" fill="#e67e35" ${S3}/>
    <circle cx="18" cy="21" r="5.5" fill="#ffca57" ${S2}/><circle cx="46" cy="21" r="5.5" fill="#ffca57" ${S2}/>
    <circle cx="32" cy="35" r="15.5" fill="#ffd25e" ${S3}/>
    <ellipse cx="32" cy="41.5" rx="8.5" ry="6" fill="#fff3cf"/>
    <circle cx="25.5" cy="32.5" r="3" fill="${INK}"/><circle cx="38.5" cy="32.5" r="3" fill="${INK}"/>
    <circle cx="24.5" cy="31.5" r="1.1" fill="#fff"/><circle cx="37.5" cy="31.5" r="1.1" fill="#fff"/>
    <path d="M28.5 38h7l-3.5 4z" fill="#a84e24" ${S2}/>
    <path d="M27 44q2.5 3 5 0q2.5 3 5 0" fill="none" ${S2}/>`,

  // 5. Striped Tiger (aqua teal backdrop) — bright amber face, bold forehead stripes & playful grin
  tiger: `
    <circle cx="15" cy="19" r="7.5" fill="#ff9a38" ${S3}/><circle cx="15" cy="19" r="3.5" fill="#fff0d4"/>
    <circle cx="49" cy="19" r="7.5" fill="#ff9a38" ${S3}/><circle cx="49" cy="19" r="3.5" fill="#fff0d4"/>
    <ellipse cx="32" cy="36" rx="21.5" ry="18.5" fill="#ff9a38" ${S3}/>
    <path d="M13 38c4-3 10-1 19 3 9-4 15-6 19-3-3 10-10 16-19 16s-16-6-19-16z" fill="#fff6e6"/>
    <path d="M28 19l4 7 4-7M12 31l7 2M12 37l6 1M52 31l-7 2M52 37l-6 1" stroke="${INK}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <ellipse cx="32" cy="36" rx="21.5" ry="18.5" fill="none" ${S3}/>
    <circle cx="23.5" cy="34" r="3.3" fill="${INK}"/><circle cx="40.5" cy="34" r="3.3" fill="${INK}"/>
    <circle cx="22.5" cy="33" r="1.2" fill="#fff"/><circle cx="39.5" cy="33" r="1.2" fill="#fff"/>
    <path d="M28.5 40h7l-3.5 3.8z" fill="#ff6b7a" ${S2}/>
    <path d="M26.5 46q2.8 3 5.5 0q2.7 3 5.5 0" fill="none" ${S2}/>`,

  // 6. Aussie Koala (blush pink backdrop) — giant fluffy round ears & iconic big oval charcoal nose
  koala: `
    <circle cx="13" cy="27" r="11" fill="#9ea8b8" ${S3}/><circle cx="13" cy="28" r="6" fill="#fff3e6"/>
    <circle cx="51" cy="27" r="11" fill="#9ea8b8" ${S3}/><circle cx="51" cy="28" r="6" fill="#fff3e6"/>
    <ellipse cx="32" cy="36" rx="18.5" ry="17.5" fill="#b4bfcf" ${S3}/>
    <path d="M46 25a18 17 0 0 1-24 26 17 16 0 0 0 24-26z" fill="#8f9bad" opacity="0.5"/>
    <ellipse cx="32" cy="36" rx="18.5" ry="17.5" fill="none" ${S3}/>
    <circle cx="22" cy="34" r="3.2" fill="${INK}"/><circle cx="42" cy="34" r="3.2" fill="${INK}"/>
    <circle cx="21" cy="32.8" r="1.2" fill="#fff"/><circle cx="41" cy="32.8" r="1.2" fill="#fff"/>
    <ellipse cx="18" cy="41" rx="3.4" ry="2.2" fill="#ff94b3" opacity="0.6"/><ellipse cx="46" cy="41" rx="3.4" ry="2.2" fill="#ff94b3" opacity="0.6"/>
    <ellipse cx="32" cy="39" rx="5.5" ry="8" fill="#493d54" ${S2}/><ellipse cx="30.5" cy="36" rx="1.6" ry="2.5" fill="#fff" opacity="0.45"/>
    <path d="M28 49q4 3 8 0" fill="none" ${S2}/>`,

  // 7. Cheeky Monkey (warm peach backdrop) — big side ears, curly top tuft, heart tan face & wide grin
  monkey: `
    <circle cx="11" cy="34" r="8" fill="#a8683e" ${S3}/><circle cx="11.5" cy="34" r="4.2" fill="#ffd9b3"/>
    <circle cx="53" cy="34" r="8" fill="#a8683e" ${S3}/><circle cx="52.5" cy="34" r="4.2" fill="#ffd9b3"/>
    <path d="M29 17c-2-5 3-9 7-6-2 2-2 4 0 6" fill="none" ${S3}/>
    <circle cx="32" cy="35" r="19" fill="#a8683e" ${S3}/>
    <path d="M32 25c-4-4-13-2-13 6 0 4 1 6 1 8-2 2-2 11 12 12 14-1 14-10 12-12 0-2 1-4 1-8 0-8-9-10-13-6z" fill="#ffe0bd"/>
    <circle cx="25" cy="33" r="3.2" fill="${INK}"/><circle cx="39" cy="33" r="3.2" fill="${INK}"/>
    <circle cx="24" cy="31.8" r="1.2" fill="#fff"/><circle cx="38" cy="31.8" r="1.2" fill="#fff"/>
    <circle cx="29.5" cy="38.5" r="1.2" fill="${INK}"/><circle cx="34.5" cy="38.5" r="1.2" fill="${INK}"/>
    <path d="M23 43q9 7 18 0" fill="none" ${S3}/>`,

  // 8. Star Unicorn (lavender backdrop) — spiralled gold horn, pastel pink & aqua flowing mane
  unicorn: `
    <path d="M18 27L14 11l12 9z" fill="#fffdf8" ${S3}/><path d="M18 23l-2-8 7 5z" fill="#ff9ec8"/>
    <path d="M46 27l4-16-12 9z" fill="#fffdf8" ${S3}/><path d="M46 23l2-8-7 5z" fill="#ff9ec8"/>
    <path d="M27 21L32 4l5 17z" fill="#ffd84d" ${S3}/>
    <path d="M29 15h6M30 11h4" stroke="#d99414" stroke-width="2" stroke-linecap="round"/>
    <ellipse cx="32" cy="39" rx="19" ry="16.5" fill="#fffdf8" ${S3}/>
    <ellipse cx="32" cy="46" rx="14" ry="8" fill="#ffe3ef"/>
    <ellipse cx="32" cy="39" rx="19" ry="16.5" fill="none" ${S3}/>
    <path d="M17 26c4-7 13-8 17-3 4-4 11-2 13 4-5-2-9 2-14 0-5 2-11-2-16-1z" fill="#ff85c0" ${S2}/>
    <path d="M35 23c6-2 12 2 14 9-5-2-9-3-14-3z" fill="#6bd4ff" ${S2}/>
    <circle cx="24" cy="37" r="3.4" fill="${INK}"/><circle cx="40" cy="37" r="3.4" fill="${INK}"/>
    <circle cx="23" cy="35.6" r="1.4" fill="#fff"/><circle cx="39" cy="35.6" r="1.4" fill="#fff"/>
    <circle cx="29" cy="44" r="1.3" fill="${INK}"/><circle cx="35" cy="44" r="1.3" fill="${INK}"/>
    <path d="M27 49q5 3.5 10 0" fill="none" ${S2}/>`,

  // 9. Floppy Bunny (buttercream backdrop) — tall pink-lined ears (one playfully bent!)
  bunny: `
    <ellipse cx="22" cy="18" rx="6.5" ry="14" fill="#fffdf8" ${S3} transform="rotate(-12 22 18)"/>
    <ellipse cx="22" cy="18" rx="3" ry="9" fill="#ffabc8" transform="rotate(-12 22 18)"/>
    <path d="M40 24c0-11 4-17 9-15 6 2 8 9 3 16-3 4-7 2-12-1z" fill="#fffdf8" ${S3}/>
    <path d="M44 21c1-6 4-8 6-7 2 1 3 5 0 8z" fill="#ffabc8"/>
    <ellipse cx="32" cy="40" rx="19.5" ry="16" fill="#fffdf8" ${S3}/>
    <path d="M47 30a19 16 0 0 1-27 24 18 15 0 0 0 27-24z" fill="#ece5da" opacity="0.7"/>
    <ellipse cx="32" cy="40" rx="19.5" ry="16" fill="none" ${S3}/>
    <circle cx="24" cy="38" r="3.2" fill="${INK}"/><circle cx="40" cy="38" r="3.2" fill="${INK}"/>
    <circle cx="23" cy="36.8" r="1.2" fill="#fff"/><circle cx="39" cy="36.8" r="1.2" fill="#fff"/>
    <ellipse cx="17" cy="43" rx="3.4" ry="2.2" fill="#ff94b3" opacity="0.65"/><ellipse cx="47" cy="43" rx="3.4" ry="2.2" fill="#ff94b3" opacity="0.65"/>
    <path d="M29 42h6l-3 3.5z" fill="#ff7aa8" ${S2}/>
    <path d="M27.5 48q2.2 2.5 4.5 0q2.3 2.5 4.5 0" fill="none" ${S2}/>`,

  // 10. Happy Dino (apricot coral backdrop) — emerald dino with sunny yellow crest spikes & toothy grin!
  dino: `
    <polygon points="20,18 16,8 26,14" fill="#ffd84d" ${S2}/>
    <polygon points="28,15 32,5 36,15" fill="#ffd84d" ${S2}/>
    <polygon points="38,14 48,8 44,18" fill="#ffd84d" ${S2}/>
    <path d="M13 38c0-14 8-22 19-22s19 8 19 22c0 11-8 18-19 18s-19-7-19-18z" fill="#4ec269" ${S3}/>
    <ellipse cx="32" cy="47" rx="15" ry="9" fill="#d4f7a3"/>
    <path d="M13 38c0-14 8-22 19-22s19 8 19 22c0 11-8 18-19 18s-19-7-19-18z" fill="none" ${S3}/>
    <circle cx="22.5" cy="33" r="4.5" fill="#fff" ${S2}/><circle cx="41.5" cy="33" r="4.5" fill="#fff" ${S2}/>
    <circle cx="23.2" cy="33.5" r="2.4" fill="${INK}"/><circle cx="40.8" cy="33.5" r="2.4" fill="${INK}"/>
    <circle cx="22" cy="32.2" r="1" fill="#fff"/><circle cx="39.8" cy="32.2" r="1" fill="#fff"/>
    <circle cx="29" cy="39" r="1.2" fill="${INK}"/><circle cx="35" cy="39" r="1.2" fill="${INK}"/>
    <path d="M21 44q11 8 22 0" fill="none" ${S3}/>
    <polygon points="26,46 30,46.5 28,50" fill="#fff" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>
    <polygon points="34,46.5 38,46 36,50" fill="#fff" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>`,
};

export const AVATAR_IDS = Object.keys(AVATAR_ART);

// Backwards-compatible mapping from old saved emoji avatars to our new drawn storybook portraits.
const LEGACY_AVATARS = {
  '🦊': 'fox', '🐼': 'panda', '🐸': 'frog', '🦁': 'lion',
  '🐯': 'tiger', '🐨': 'koala', '🐵': 'monkey', '🦄': 'unicorn',
};

/** Resolve either a new avatar ID ('fox') or a legacy saved emoji ('🦊') to a valid avatar ID. */
export function normalizeAvatar(val) {
  if (val && AVATAR_ART[val]) return val;
  if (val && LEGACY_AVATARS[val]) return LEGACY_AVATARS[val];
  return AVATAR_IDS[0];
}

/**
 * A distinct drawn storybook profile portrait medallion as inline SVG.
 * Safe against untrusted input: always resolves through normalizeAvatar() to hardcoded art.
 */
export function avatarSVG(idOrEmoji, cls = 'avatar-svg') {
  const id = normalizeAvatar(idOrEmoji);
  const { bg, ring } = AVATAR_BG[id];
  const cid = 'av' + (++uid);
  return `<svg class="${cls}" viewBox="0 0 64 64" aria-hidden="true">
    <defs><clipPath id="${cid}"><circle cx="32" cy="32" r="29"/></clipPath></defs>
    <circle cx="32" cy="32" r="29" fill="${bg}"/>
    <g clip-path="url(#${cid})">
      <circle cx="32" cy="54" r="26" fill="${ring}" opacity="0.4"/>
      ${AVATAR_ART[id]}
    </g>
    <circle cx="32" cy="32" r="29" fill="none" stroke="${INK}" stroke-width="3.5"/>
  </svg>`;
}
