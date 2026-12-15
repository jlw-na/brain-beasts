// Draws creatures, clothes and eggs as SVG, so colour, pattern, growth stage, training
// and clothes can all change without any image files.
//
// Storybook illustration style: each of the 12 species has its own bespoke posture and
// organic silhouette (no stacked-circle snowmen), harmonised plum-tinted ink outlines,
// clean 3-tone cel shading, expressive layered faces, and unmistakable training evolutions:
//   g: growth stage (0 baby, 1 kid, 2 adult)
//   s, i, a: growth stages shaped by Strong (s), Smart (i) and Fast (a) training.
//   - Strong: broad heroic frame, species armour/power crests, confident brows, ground power flare
//   - Fast:   sleek aero posture, swept-back fins/wings/ears/tails, kinetic wind swooshes
//   - Smart:  mystic species crowns/orbs/multi-tails, luminous forehead gem, arcane halo & stars

import { SPECIES, CLOTHES, ELEMENTS, STAT_IDS } from './data.js';

let uid = 0;
const r1 = n => Math.round(n * 10) / 10;
const rad = d => (d * Math.PI) / 180;
const pt = p => `${r1(p[0])} ${r1(p[1])}`;
const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
const INK = '#3b2d47';

// ---------- Colour helpers ----------
function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}
/** Mix a colour towards white (amount > 0) or black (amount < 0). */
export function shade(hex, amount) {
  const [r, g, b] = hexToRgb(hex);
  const t = amount > 0 ? 255 : 0;
  const a = Math.abs(amount);
  return rgbToHex(r + (t - r) * a, g + (t - g) * a, b + (t - b) * a);
}
function mix(hex, other, t) {
  const a = hexToRgb(hex), b = hexToRgb(other);
  return rgbToHex(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
}
function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
/** The hue of a colour in degrees, or null for a greyish colour with no real hue. */
export function hueOf(hex) {
  const [h, sat] = rgbToHsl(...hexToRgb(hex));
  return sat < 0.15 ? null : h;
}
function hslToHex(h, s, l) {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
}

/**
 * The body colours a creature of this element can have: seven shades in a band around
 * the element's colour, darkest first. The middle one (index 3) is the element's colour.
 */
export function colourBand(element) {
  const base = (ELEMENTS[element] || ELEMENTS.fire).colour;
  const [h, s, l] = rgbToHsl(...hexToRgb(base));
  const band = [];
  for (let k = -3; k <= 3; k++) {
    band.push(k === 0 ? base : hslToHex(h + k * 3, s, Math.max(0.24, Math.min(0.9, l + k * 0.065))));
  }
  return band;
}

/** A rich storybook shadow tone: slightly warmer/shifted hue and deeper value so yellows never go muddy. */
function shadowOf(hex, amt = 0.13) {
  const [h, sat, l] = rgbToHsl(...hexToRgb(hex));
  return hslToHex(h - 11, Math.min(1, sat * 1.08), Math.max(0.11, l - amt));
}

function palette(hex) {
  const shadow = shadowOf(hex, 0.13);
  return {
    body: hex,
    dark: mix(hex, '#2c1e3b', 0.72),          // warm plum-harmonised outline matching theme INK
    deep: shadowOf(hex, 0.22),                // shadowed back limbs, flippers, recessed parts
    light: mix(shade(hex, 0.36), '#fff9ec', 0.25), // warm storybook upper highlight
    belly: mix(shade(hex, 0.68), '#fff8e6', 0.4),  // creamy warm belly/muzzle tone
    bellySh: mix(shade(hex, 0.48), '#e8d8c0', 0.35),
    shadow,                                   // cel-shaded band along lower-right contour
  };
}

// Fixed accent palettes for each element's special features (flames, fins, leaves, sparks, crystals).
const ACCENT = {
  fire:     { a: '#ffd84d', b: '#ff8224', core: '#fff9d6', line: '#9e3310', hot: '#78e6ff', hotB: '#2da5f5', gem: '#5fe1ff', wind: '#ffe07d' },
  water:    { a: '#d4f4ff', b: '#6ac4f7', core: '#ffffff', line: '#265c99', frill: '#ff8cb8', frillHi: '#ffc2da', frillLine: '#a63e6c', gem: '#ff85d5', wind: '#c4f0ff' },
  grass:    { a: '#a8e667', b: '#4aa339', core: '#e9fbd0', line: '#255c24', bark: '#8f5d3b', barkHi: '#b57f56', flower: '#ff8ec6', flowerHi: '#ffc8e3', flowerLine: '#a83c78', gem: '#ffe14a', wind: '#c8f58a' },
  electric: { a: '#f0f8ff', b: '#82bfff', core: '#ffffff', line: '#3154b8', stripe: '#433557', gold: '#ffcf33', gem: '#b07dff', wind: '#fff39e' },
  ice:      { a: '#f4feff', b: '#aee4f7', core: '#ffffff', line: '#3c7fa8', beak: '#ffb94a', beakLine: '#9e6218', gem: '#c58fff', wind: '#dff8ff' },
  rock:     { a: '#dec2ff', b: '#9f6ef0', core: '#f9f2ff', line: '#52348f', moss: '#7ac75e', mossHi: '#a9e68a', mossLine: '#34692c', claw: '#e8e4f0', gem: '#4ee6c0', wind: '#e6d4ff' },
};

// ---------- Shape & organic drawing helpers ----------
const ell = (cx, cy, rx, ry, extra = '') => `<ellipse cx="${r1(cx)}" cy="${r1(cy)}" rx="${r1(rx)}" ry="${r1(ry)}" ${extra}/>`;
const circ = (cx, cy, r, extra = '') => `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r)}" ${extra}/>`;
const fillLine = (fill, line, w = 3.5) => `fill="${fill}" stroke="${line}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;

/** Smooth continuous pear/teardrop/bean silhouette from topY to botY with sculpted head, cheek & belly widths. */
function pearD(cx, topY, botY, topW, midW, botW, midFrac = 0.56) {
  const h = botY - topY;
  const y1 = topY + h * 0.24, y2 = topY + h * midFrac, y3 = topY + h * 0.84;
  return `M${pt([cx, topY])}` +
    ` C${pt([cx + topW * 0.92, topY])} ${pt([cx + topW, y1 - h * 0.05])} ${pt([cx + midW, y2])}` +
    ` C${pt([cx + botW * 1.08, y3])} ${pt([cx + botW * 0.72, botY])} ${pt([cx, botY])}` +
    ` C${pt([cx - botW * 0.72, botY])} ${pt([cx - botW * 1.08, y3])} ${pt([cx - midW, y2])}` +
    ` C${pt([cx - topW, y1 - h * 0.05])} ${pt([cx - topW * 0.92, topY])} ${pt([cx, topY])}Z`;
}

/** A shape that follows a quadratic curve (p0, p1, p2) with varying width w0..w1 (or w0(t)). */
function taperD(p0, p1, p2, w0, w1 = w0, n = 12) {
  const wf = typeof w0 === 'function' ? w0 : t => w0 + (w1 - w0) * t;
  const L = [], R = [];
  for (let j = 0; j <= n; j++) {
    const t = j / n, u = 1 - t;
    const x = u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0];
    const y = u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1];
    const dx = 2 * u * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]);
    const dy = 2 * u * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]);
    const len = Math.hypot(dx, dy) || 1;
    const w = wf(t) / 2;
    L.push(pt([x - (dy / len) * w, y + (dx / len) * w]));
    R.push(pt([x + (dy / len) * w, y - (dx / len) * w]));
  }
  return `M${L.join(' L')} L${R.reverse().join(' L')}Z`;
}

/** Sculpted tapered organic paw/limb (wider at shoulder/base, gently rounded tip — never a flat sausage tube). */
function limb(p1, p2, w1, w2, fill, line, ctrl, sh) {
  const c = ctrl || lerp(p1, p2, 0.5);
  const d = taperD(p1, c, p2, t => w1 + (w2 - w1) * t + Math.sin(Math.PI * t) * 1.8, undefined, 10);
  const hi = sh ? `<path d="M${pt(lerp(p1, c, 0.35))} Q${pt(c)} ${pt(lerp(c, p2, 0.65))}" stroke="${sh}" stroke-width="${r1(Math.max(2, w2 * 0.25))}" fill="none" opacity="0.45" stroke-linecap="round"/>` : '';
  return `<path d="${d}" ${fillLine(fill, line, 3.2)}/>${hi}`;
}

/** A scalloped/fluffy or spiky-tufted oval contour. */
function fuzzD(cx, cy, rx, ry, n, amp, sharp = false) {
  let d = '';
  for (let j = 0; j < n; j++) {
    const t0 = (j / n) * Math.PI * 2, tm = ((j + 0.5) / n) * Math.PI * 2, t1 = ((j + 1) / n) * Math.PI * 2;
    const p0 = [cx + Math.cos(t0) * rx, cy + Math.sin(t0) * ry];
    const pm = [cx + Math.cos(tm) * (rx + amp), cy + Math.sin(tm) * (ry + amp)];
    const p1 = [cx + Math.cos(t1) * rx, cy + Math.sin(t1) * ry];
    if (j === 0) d += `M${pt(p0)}`;
    d += sharp ? ` L${pt(pm)} L${pt(p1)}` : ` Q${pt(pm)} ${pt(p1)}`;
  }
  return d + 'Z';
}

// Sculpted angular boulder polygon with crisp chamfered corners.
const ROCK_J = [1.02, 0.91, 1.07, 0.94, 1.04, 0.89, 1.08, 0.95];
function rockD(cx, cy, rx, ry, rot = 0, angular = 0.22) {
  const n = 8, pts = [];
  for (let j = 0; j < n; j++) {
    const t = rad(rot) + (j / n) * Math.PI * 2;
    pts.push([cx + Math.cos(t) * rx * ROCK_J[j], cy + Math.sin(t) * ry * ROCK_J[j]]);
  }
  let d = `M${pt(lerp(pts[0], pts[n - 1], angular))}`;
  for (let j = 0; j < n; j++) {
    const p = pts[j], prev = pts[(j + n - 1) % n], next = pts[(j + 1) % n];
    d += ` L${pt(lerp(p, prev, angular))} Q${pt(p)} ${pt(lerp(p, next, angular))}`;
  }
  return d + 'Z';
}

// ---------- Element accent parts ----------
function flameD(h) {
  const w = h * 0.56;
  return `M0 0 C${r1(w)} 0 ${r1(w * 0.96)} ${r1(-h * 0.44)} ${r1(w * 0.16)} ${r1(-h)}` +
    ` C${r1(w * 0.22)} ${r1(-h * 0.62)} ${r1(-w * 0.1)} ${r1(-h * 0.56)} ${r1(-w * 0.36)} ${r1(-h * 0.78)}` +
    ` C${r1(-w * 0.96)} ${r1(-h * 0.42)} ${r1(-w)} 0 0 0Z`;
}
/** A 3-layer storybook flame standing on (x, y), h tall. `hot` gives a mystic cyan-blue core. */
function flame(x, y, h, rot, e, hot = false) {
  return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(rot)})">
    <path d="${flameD(h)}" ${fillLine(hot ? e.hotB : e.b, hot ? '#1e5b9c' : e.line, 2.8)}/>
    <path d="${flameD(h * 0.68)}" fill="${hot ? e.hot : e.a}"/>
    <path d="${flameD(h * 0.36)}" fill="${e.core}"/></g>`;
}

function leafD(len, wr = 0.42) {
  const w = len * wr;
  return `M0 0 C${r1(w)} ${r1(-len * 0.24)} ${r1(w * 0.85)} ${r1(-len * 0.74)} 0 ${r1(-len)} C${r1(-w * 0.85)} ${r1(-len * 0.74)} ${r1(-w)} ${r1(-len * 0.24)} 0 0Z`;
}
/** A two-tone veined leaf growing from (x, y), pointing up when rot = 0. */
function leaf(x, y, len, rot, fill, line, wr = 0.42) {
  const sh = shadowOf(fill, 0.1);
  return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(rot)})">
    <path d="${leafD(len, wr)}" ${fillLine(fill, line, 2.6)}/>
    <path d="M0 0 C${r1(len * wr)} ${r1(-len * 0.24)} ${r1(len * wr * 0.85)} ${r1(-len * 0.74)} 0 ${r1(-len)}Z" fill="${sh}" opacity="0.45"/>
    <path d="M0 ${r1(-len * 0.1)} L0 ${r1(-len * 0.82)}" stroke="${line}" stroke-width="1.8" opacity="0.55" stroke-linecap="round"/></g>`;
}

/** A faceted two-tone crystal shard standing on (x, y), h tall. */
function crystal(x, y, h, rot, fill, line) {
  const w = h * 0.31;
  const pts = [[0, 0], [w, -h * 0.12], [w * 0.94, -h * 0.74], [0, -h], [-w * 0.94, -h * 0.74], [-w, -h * 0.12]];
  const rightFacet = [[0, 0], [w, -h * 0.12], [w * 0.94, -h * 0.74], [0, -h]];
  return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(rot)})">
    <polygon points="${pts.map(p => `${r1(p[0])},${r1(p[1])}`).join(' ')}" ${fillLine(fill, line, 2.6)}/>
    <polygon points="${rightFacet.map(p => `${r1(p[0])},${r1(p[1])}`).join(' ')}" fill="${shadowOf(fill, 0.14)}" opacity="0.55"/>
    <path d="M0 ${r1(-h)} L0 ${r1(-h * 0.08)}" stroke="${line}" stroke-width="1.6" opacity="0.45"/>
    <path d="M${r1(-w * 0.48)} ${r1(-h * 0.22)} L${r1(-w * 0.48)} ${r1(-h * 0.66)}" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity="0.82"/></g>`;
}

const BOLT = [[0.18, -1], [-0.42, 0.08], [-0.04, 0.08], [-0.22, 1], [0.46, -0.18], [0.06, -0.18], [0.34, -1]];
/** A crisp lightning bolt centred on (x, y), `size` tall. */
function bolt(x, y, size, rot, fill, line) {
  const h = size / 2;
  return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(rot)})">
    <polygon points="${BOLT.map(p => `${r1(p[0] * h)},${r1(p[1] * h)}`).join(' ')}" ${fillLine(fill, line, 2.4)}/></g>`;
}

/** Faceted glowing forehead crystal for Smart-trained creatures. */
function gem(x, y, size, colour) {
  const s = size;
  const rim = mix(colour, INK, 0.55);
  return `<g transform="translate(${r1(x)} ${r1(y)})">
    <circle r="${r1(s * 1.45)}" fill="${colour}" opacity="0.26"/>
    <polygon points="0,${r1(-s)} ${r1(s * 0.78)},0 0,${r1(s)} ${r1(-s * 0.78)},0" ${fillLine(colour, rim, 2.2)}/>
    <polygon points="0,${r1(-s)} ${r1(s * 0.78)},0 0,${r1(s)}" fill="${shadowOf(colour, 0.16)}" opacity="0.45"/>
    <polygon points="0,${r1(-s * 0.82)} ${r1(s * 0.34)},-1 0,${r1(s * 0.3)} ${r1(-s * 0.36)},-1" fill="#fff" opacity="0.72"/></g>`;
}

function sparkle(x, y, r, fill = '#fff8c4', stroke = '#d99a00') {
  return `<path d="M${r1(x)} ${r1(y - r)} Q${r1(x)} ${r1(y)} ${r1(x + r)} ${r1(y)} Q${r1(x)} ${r1(y)} ${r1(x)} ${r1(y + r)} Q${r1(x)} ${r1(y)} ${r1(x - r)} ${r1(y)} Q${r1(x)} ${r1(y)} ${r1(x)} ${r1(y - r)}Z" fill="${fill}" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round"/>`;
}

/** Floating mystic orb for Smart evolution. */
function mysticOrb(x, y, r, colour, line) {
  return `<g transform="translate(${r1(x)} ${r1(y)})">
    <circle r="${r1(r * 1.55)}" fill="${colour}" opacity="0.24"/>
    <circle r="${r1(r)}" ${fillLine(colour, line, 2)}/>
    <circle cx="${r1(-r * 0.32)}" cy="${r1(-r * 0.32)}" r="${r1(r * 0.34)}" fill="#fff" opacity="0.85"/></g>`;
}

/** Dynamic curved kinetic wind ribbons for Fast-trained creatures (replaces flat grey dashes). */
function windRibbons(f, e, a) {
  if (a < 1) return '';
  const y = f.midY ?? (f.hy + f.hh * 0.45);
  const span = (f.spanX ?? f.hw) + 12;
  const col = e.wind || '#e8f8ff';
  const ln = e.line || INK;
  let out = '';
  for (const sd of [-1, 1]) {
    const x0 = 100 + sd * (span - 4);
    const x1 = 100 + sd * Math.min(92, span + 18 + 8 * a);
    out += `<path d="M${r1(x0)} ${r1(y - 12)} Q${r1(x1)} ${r1(y - 24)} ${r1(x1 - sd * 6)} ${r1(y - 36)}" stroke="${ln}" stroke-width="7.5" fill="none" stroke-linecap="round" opacity="0.22"/>`;
    out += `<path d="M${r1(x0)} ${r1(y - 12)} Q${r1(x1)} ${r1(y - 24)} ${r1(x1 - sd * 6)} ${r1(y - 36)}" stroke="${col}" stroke-width="4.2" fill="none" stroke-linecap="round" opacity="0.9"/>`;
    if (a >= 2) {
      out += `<path d="M${r1(x0 - sd * 2)} ${r1(y + 12)} Q${r1(x1 + sd * 3)} ${r1(y + 4)} ${r1(x1 - sd * 2)} ${r1(y - 10)}" stroke="${ln}" stroke-width="6.5" fill="none" stroke-linecap="round" opacity="0.2"/>`;
      out += `<path d="M${r1(x0 - sd * 2)} ${r1(y + 12)} Q${r1(x1 + sd * 3)} ${r1(y + 4)} ${r1(x1 - sd * 2)} ${r1(y - 10)}" stroke="#fff" stroke-width="3.6" fill="none" stroke-linecap="round" opacity="0.92"/>`;
      out += `<path d="M${r1(x0 - sd * 6)} ${r1(y + 30)} Q${r1(x1 - sd * 4)} ${r1(y + 26)} ${r1(x1 - sd * 10)} ${r1(y + 16)}" stroke="${col}" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.8"/>`;
    }
  }
  return out;
}

/** Subtle heroic power ground-ring & glow beneath Strong Adults (s >= 2). */
function powerAura(f, e, s) {
  if (s < 2) return '';
  const rx = Math.min(76, (f.spanX ?? f.hw) + 12);
  return `<ellipse cx="100" cy="184" rx="${r1(rx)}" ry="11" fill="${e.a}" opacity="0.34"/>` +
    `<ellipse cx="100" cy="184" rx="${r1(rx)}" ry="11" fill="none" stroke="${e.line}" stroke-width="2.4" stroke-dasharray="11 6" opacity="0.72"/>` +
    `<ellipse cx="100" cy="184" rx="${r1(rx * 0.68)}" ry="6.5" fill="none" stroke="${e.a}" stroke-width="2.5" opacity="0.85"/>`;
}

/** Radiant arcane halo behind Smart Adults (i >= 2), plus gentle floating sparkles. */
function smartHalo(f, e, i) {
  if (i < 2) return '';
  const cx = f.hx, cy = f.hy - f.hh * 0.06, R = Math.min(72, f.hw * 1.24);
  return `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(R)}" fill="${e.gem}" opacity="0.14"/>` +
    `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(R * 0.88)}" fill="none" stroke="${e.gem}" stroke-width="2.6" stroke-dasharray="8 6" opacity="0.75"/>` +
    `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(R * 0.74)}" fill="#fff" opacity="0.22"/>`;
}

/** Keeps tall crown features inside the 200x200 frame. */
const fit = (y, h, top = 8) => Math.max(8, Math.min(h, y - top));

/** Helper for hat anchor coordinates. */
const hatOn = (f, dy = 0.16, sMul = 1) => ({ x: f.hx, y: f.top + f.hh * dy, s: (f.hw / 48) * sMul });

// =====================================================================
//  THE 12 REDESIGNED SPECIES
//  Every species has a bespoke organic silhouette, distinct posture,
//  and dramatic Strong / Fast / Smart evolution traits.
// =====================================================================
const ART = {
  // -------------------------------------------------------------------
  // 1. EMBER (Fire — Sunburst Frilled-Neck Lizard)
  // Low crouched four-legged Australian frilled-neck lizard with an alert
  // raised head, blazing pleated sunburst neck frill, splayed clawed feet,
  // and a curled banded desert tail (no wings, no horns, no tail flame).
  // -------------------------------------------------------------------
  ember(k, c, e) {
    const { g, s, i, a } = k;
    const baby = g === 0;
    const W = 1 + 0.13 * s - 0.08 * a - 0.04 * i;
    const hw = (baby ? 46 : [46, 43, 45][g]) * (1 + 0.04 * s + 0.04 * i - 0.04 * a);
    const hh = (baby ? 38 : [38, 35, 36][g]) * (1 + 0.03 * i);
    const botY = baby ? 176 : 172 - 5 * a + 2 * s;
    const topY = baby ? 88 : [88, 60, 48][g] - 3 * a - 3 * i + 3 * s;
    const hy = topY + hh;
    const torsoTop = hy + hh * (baby ? 0.32 : 0.44);
    const tw = (baby ? 43 : [43, 41, 47][g]) * W;
    const f = { hx: 100, hy, hw, hh, top: topY, spanX: Math.min(86, hw + (baby ? 18 : 30 + 6 * g)), midY: (hy + botY) * 0.52 };

    // Friendly slightly wide lizard head (rounded brow, full cheeks, soft snout/chin).
    const headD = `M${pt([100, topY])}` +
      ` C${pt([100 + hw * 0.68, topY])} ${pt([100 + hw * 1.04, hy - hh * 0.28])} ${pt([100 + hw, hy + hh * 0.14])}` +
      ` C${pt([100 + hw * 0.96, hy + hh * 0.68])} ${pt([100 + hw * 0.56, hy + hh * 1.02])} ${pt([100, hy + hh * 0.98])}` +
      ` C${pt([100 - hw * 0.56, hy + hh * 1.02])} ${pt([100 - hw * 0.96, hy + hh * 0.68])} ${pt([100 - hw, hy + hh * 0.14])}` +
      ` C${pt([100 - hw * 1.04, hy - hh * 0.28])} ${pt([100 - hw * 0.68, topY])} ${pt([100, topY])}Z`;

    // Low crouched lizard torso (broad chest & low belly supported on four splayed legs).
    const torsoD = pearD(100, torsoTop, botY, tw * 0.72, tw * 0.98, tw * 1.02, 0.58);
    const shapes = [`<path d="${torsoD}"/>`, `<path d="${headD}"/>`];
    let back = '', inner = '', front = '';

    // ---- Signature Blazing Pleated Sunburst Neck Frill! ----
    // Fans out symmetrically from behind the cheeks/neck in pleated scalloped lobes,
    // leaving the top crown clean for hats. Strong: bolder serrated armour-pleats;
    // Fast: swept-back aerodynamic dart-fins; Smart: celestial blue-fire solar mandala.
    const fy = hy + hh * 0.26;
    const nPleats = baby ? 4 : (5 + g);
    const degTop = baby ? -46 : (-52 - 8 * a - 3 * s - 3 * i);
    const degBot = baby ? 36 : (44 + 4 * s - 9 * a + 4 * i);
    const frillRx = Math.min(86, hw + (baby ? 18 : 25 + 5.5 * g + 5 * s + 6 * a + 4.5 * i));
    const frillRy = Math.min(fy - 20, frillRx * (0.88 + 0.05 * a));
    const hotFrill = i >= 1 && !baby;
    const frOuter = hotFrill ? e.hotB : e.b;
    const frMid = hotFrill ? e.hot : e.a;
    const frLine = hotFrill ? '#1e5b9c' : e.line;

    const buildFrillFan = (sd, rScale, lobeBoost = 1) => {
      const innerRx = hw * 0.52 * rScale;
      const innerRy = hh * 0.58 * rScale;
      const pts = [];
      for (let j = 0; j <= nPleats; j++) {
        const t = j / nPleats;
        const deg = degTop + (degBot - degTop) * t;
        // Fast stretches the upper sweep sharply backward/upward like flame fins.
        const sweep = a >= 1 && !baby ? (1 + (1 - t) * (0.12 * a) - t * (0.1 * a)) : 1;
        // Natural umbrella taper softer at top & bottom corners so silhouettes stay balanced.
        const env = 0.86 + 0.14 * Math.sin(Math.PI * t);
        const rx = Math.min(87, frillRx * rScale * sweep * env);
        const ry = Math.min(fy - 18, frillRy * rScale * sweep * env);
        pts.push([100 + sd * Math.cos(rad(deg)) * rx, fy + Math.sin(rad(deg)) * ry, deg, rx, ry]);
      }
      const pStart = [100 + sd * Math.cos(rad(degTop)) * innerRx, fy + Math.sin(rad(degTop)) * innerRy];
      const pEnd = [100 + sd * Math.cos(rad(degBot)) * innerRx, fy + Math.sin(rad(degBot)) * innerRy];
      let d = `M${pt(pStart)} L${pt(pts[0])}`;
      for (let j = 0; j < nPleats; j++) {
        const p0 = pts[j], p1 = pts[j + 1];
        const midDeg = (p0[2] + p1[2]) * 0.5;
        const peakMul = (1.1 + 0.03 * s + 0.025 * a) * lobeBoost;
        const mx = Math.max(10, Math.min(190, 100 + sd * Math.cos(rad(midDeg)) * ((p0[3] + p1[3]) * 0.5) * peakMul));
        const my = Math.max(16, Math.min(180, fy + Math.sin(rad(midDeg)) * ((p0[4] + p1[4]) * 0.5) * peakMul));
        if (s >= 1 && !baby) {
          // Strong: bold sculpted crest peaks on every pleat!
          const c0 = lerp(p0, [mx, my], 0.52);
          const c1 = lerp(p1, [mx, my], 0.52);
          d += ` Q${pt(c0)} ${pt([mx, my])} Q${pt(c1)} ${pt(p1)}`;
        } else {
          d += ` Q${pt([mx, my])} ${pt(p1)}`;
        }
      }
      d += ` L${pt(pEnd)}Z`;
      return { d, pts };
    };

    for (const sd of [-1, 1]) {
      const outer = buildFrillFan(sd, 1, 1);
      const mid = buildFrillFan(sd, 0.77, 0.99);
      const core = buildFrillFan(sd, 0.54, 0.96);
      back += `<path d="${outer.d}" ${fillLine(frOuter, c.dark, 3.3)}/>`;
      back += `<path d="${mid.d}" fill="${frMid}" opacity="0.94"/>`;
      back += `<path d="${core.d}" fill="${e.core}" opacity="0.72"/>`;

      // Crisp accordion pleat ribs radiating out from behind the neck
      for (let j = 1; j < nPleats; j++) {
        const p = outer.pts[j];
        const ribStart = [100 + sd * Math.cos(rad(p[2])) * (hw * 0.62), fy + Math.sin(rad(p[2])) * (hh * 0.62)];
        const ribEnd = lerp(ribStart, [p[0], p[1]], 0.94);
        back += `<path d="M${pt(ribStart)} L${pt(ribEnd)}" stroke="${frLine}" stroke-width="${s >= 1 && !baby ? 2.5 : 2}" stroke-linecap="round" opacity="0.56"/>`;
        // Strong: golden ridge spine studs along each pleat rib
        if (s >= 1 && !baby) {
          const stud = lerp(ribStart, ribEnd, 0.7);
          back += circ(stud[0], stud[1], 2.7 + s * 0.45, `fill="${e.core}" stroke="${frLine}" stroke-width="1.4"`);
        }
      }
      // Smart: radiant solar star-dots nestled inside the frill pleats
      if (hotFrill) {
        for (let j = 0; j < nPleats; j++) {
          const midDeg = (outer.pts[j][2] + outer.pts[j + 1][2]) * 0.5;
          const rx = (outer.pts[j][3] + outer.pts[j + 1][3]) * 0.42;
          const ry = (outer.pts[j][4] + outer.pts[j + 1][4]) * 0.42;
          back += circ(100 + sd * Math.cos(rad(midDeg)) * rx, fy + Math.sin(rad(midDeg)) * ry, 2.5 + i * 0.45, `fill="${e.core}" opacity="0.92"`);
        }
      }
    }

    // Smart: floating twin spirit-ember orbs orbiting cleanly in the open air above the head/frill gap
    if (hotFrill) {
      const ox = hw * 0.86;
      const oy = Math.max(15, topY - 12);
      front += mysticOrb(100 - ox, oy, 5 + i * 0.8, e.hot, '#1e5b9c');
      front += mysticOrb(100 + ox, oy, 5 + i * 0.8, e.hot, '#1e5b9c');
    }

    // ---- Curled Banded Desert Lizard Tail (NO flame tip!) ----
    // Sweeps out low from the right hip and curls gracefully below the sunburst frill.
    const tb = [100 + tw * 0.56, botY - 14];
    const tReach = Math.min(baby ? 36 : 48 + 8 * g + 10 * a, 186 - tb[0]);
    const tTip = [Math.min(188, tb[0] + tReach), Math.max(116, tb[1] - (baby ? 16 : 22 + 6 * g + 9 * a))];
    const tCtrl = [Math.min(190, tb[0] + tReach * 0.94), tb[1] + 12];
    const tBaseW = (baby ? 15 : 20 + 3 * s - 1.5 * a);
    back += `<path d="${taperD(tb, tCtrl, tTip, t => tBaseW * (1 - t * 0.84))}" ${fillLine(c.body, c.dark, 3.3)}/>`;
    // Soft creamy underside along tail curve
    back += `<path d="${taperD([tb[0] + 3, tb[1] + 3], [tCtrl[0] - 2, tCtrl[1] + 2], lerp(tCtrl, tTip, 0.58), t => (tBaseW * 0.44) * (1 - t * 0.85))}" fill="${c.belly}" opacity="0.72"/>`;
    // Crisp desert-lizard tail bands (or glowing cyan rune bands on Smart)
    const bandCol = hotFrill ? e.hot : c.dark;
    for (const u of baby ? [0.4, 0.66] : [0.3, 0.52, 0.72]) {
      const m = 1 - u;
      const bx = m * m * tb[0] + 2 * m * u * tCtrl[0] + u * u * tTip[0];
      const by = m * m * tb[1] + 2 * m * u * tCtrl[1] + u * u * tTip[1];
      const dx = 2 * m * (tCtrl[0] - tb[0]) + 2 * u * (tTip[0] - tCtrl[0]);
      const dy = 2 * m * (tCtrl[1] - tb[1]) + 2 * u * (tTip[1] - tCtrl[1]);
      const len = Math.hypot(dx, dy) || 1;
      const bw = tBaseW * (1 - u * 0.82) * 0.42;
      const nx = (-dy / len) * bw, ny = (dx / len) * bw;
      back += `<path d="M${r1(bx - nx)} ${r1(by - ny)} L${r1(bx + nx)} ${r1(by + ny)}" stroke="${bandCol}" stroke-width="${hotFrill ? 3.2 : 3.8}" stroke-linecap="round" opacity="${hotFrill ? 0.88 : 0.48}"/>`;
    }

    // ---- Four Planted Splayed Lizard Legs! ----
    // 1. Back / Hind Legs (plush rounded crouched haunches + sturdy curved shins, never insect-thin)
    for (const sd of [-1, 1]) {
      const haunchX = 100 + sd * (tw * (baby ? 0.88 : 0.92) + 3 * s + 2 * a);
      const haunchY = botY - (baby ? 10 : 14 + 2 * a);
      const hFootX = Math.max(18, Math.min(182, 100 + sd * (tw * (baby ? 0.96 : 1.06) + 5 * s + 4 * a)));
      if (!baby) {
        // Organic crouched lizard thigh & curved lower leg
        back += ell(haunchX, haunchY, 15 + 3 * s - a, 16 + 2 * s - a, `${fillLine(c.deep, c.dark, 3.2)} transform="rotate(${-sd * 18} ${r1(haunchX)} ${r1(haunchY)})"`);
        back += limb([haunchX + sd * 5, haunchY + 6], [hFootX, 180], 11 + 2.5 * s - a, 9.5 + 1.5 * s - 0.5 * a, c.deep, c.dark, [hFootX + sd * 3, (haunchY + 186) * 0.5]);
      } else {
        back += ell(hFootX - sd * 4, 177, 13, 9.5, fillLine(c.deep, c.dark, 3));
      }
      // Splayed lizard hind foot with 3 rounded fanned toes
      const fw = baby ? 10.5 : 12.5 + 2 * s - 0.5 * a;
      back += ell(hFootX + sd * 3, 182, fw, 6.2 + s * 0.5, fillLine(c.deep, c.dark, 2.8));
      for (const tx of [-0.52, 0.05, 0.58]) {
        const px = hFootX + sd * (4 + tx * fw);
        back += ell(px, 186, 3, 2.4, fillLine(c.deep, c.dark, 1.8));
      }
    }

    // ---- Inner lizard cheek-jaw, segmented belly scales & Strong chest armour ----
    const bellyTop = hy + hh * 0.64;
    const bellyH = botY - bellyTop - 3;
    if (bellyH > 8) {
      const bw = tw * 0.64;
      const by = bellyTop + bellyH * 0.52;
      inner += ell(100, by, bw, bellyH * 0.54, `fill="${c.belly}"`);
      let scales = '';
      for (const t of baby ? [-0.1, 0.35] : [-0.42, -0.02, 0.36]) {
        const pw = bw * Math.sqrt(Math.max(0.1, 1 - t * t)) * 0.88;
        scales += `M${r1(100 - pw)} ${r1(by + bellyH * 0.48 * t)} Q100 ${r1(by + bellyH * 0.48 * t + 6)} ${r1(100 + pw)} ${r1(by + bellyH * 0.48 * t)} `;
      }
      inner += `<path d="${scales}" stroke="${c.bellySh}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
      // Strong: bold volcanic gold armoured chest-plate crest
      if (s >= 1 && !baby) {
        const py = bellyTop + 10;
        inner += `<path d="M${r1(100 - bw * 0.92)} ${r1(py)} Q100 ${r1(py + 15 + 4 * s)} ${r1(100 + bw * 0.92)} ${r1(py)} L${r1(100 + bw * 0.72)} ${r1(py - 11)} Q100 ${r1(py - 3)} ${r1(100 - bw * 0.72)} ${r1(py - 11)}Z" ${fillLine(e.a, e.line, 2.4)}/>`;
      }
    }
    const eyeY = hy - hh * 0.08;
    const muzY = hy + hh * 0.38;
    // Soft warm cream lower jaw / lizard muzzle patch
    inner += ell(100, muzY + 3, hw * 0.5, hh * 0.28, `fill="${c.belly}"`);
    // Subtle desert lizard scale dots on the upper temples
    for (const sd of [-1, 1]) {
      inner += circ(100 + sd * hw * 0.62, topY + hh * 0.34, 3.2, `fill="${c.light}" opacity="0.55"`);
      inner += circ(100 + sd * hw * 0.72, topY + hh * 0.5, 2.2, `fill="${c.light}" opacity="0.45"`);
    }

    // 2. Front / Forelegs (sturdy braced lizard elbows angled outward, planted front feet)
    for (const sd of [-1, 1]) {
      const sh = [100 + sd * (tw * (baby ? 0.54 : 0.58)), baby ? hy + hh * 0.72 : torsoTop + 20];
      const fFoot = [100 + sd * (baby ? 23 : 27 + 6 * s + 3 * a), 182];
      const elbow = [sh[0] + sd * (baby ? 10 : 15 + 4 * s + 3 * a), (sh[1] + fFoot[1]) * 0.52];
      const wTop = baby ? 10.5 : Math.max(10.5, 13 + 3.2 * s - 1 * a);
      const wBot = baby ? 9 : Math.max(9, 10.5 + 2.4 * s - 0.8 * a);
      front += limb(sh, fFoot, wTop, wBot, c.body, c.dark, elbow, c.light);
      // Strong: blazing ember-armour wrist bracer above each front foot
      if (s >= 1 && !baby) {
        const wr = lerp(elbow, fFoot, 0.58);
        front += ell(wr[0], wr[1], 8.8 + 2 * s, 6.5 + s, fillLine(e.b, e.line, 2.4));
        front += ell(wr[0] - sd * 1.5, wr[1] - 1.5, 4 + s, 2.6, `fill="${e.a}" opacity="0.88"`);
      }
      // Planted lizard forefoot with 3 cute rounded splayed lizard toes
      const fw = baby ? 11.5 : 13.5 + 2.5 * s - 0.8 * a;
      front += ell(fFoot[0] + sd * 3, 183, fw, 6.6 + s * 0.6, fillLine(c.body, c.dark, 3));
      for (const dx of [-0.52, 0.04, 0.56]) {
        const cx = fFoot[0] + sd * 3 + dx * fw;
        front += ell(cx, 187.2, 3.2, 2.7, fillLine('#fff4dc', c.dark, 1.8));
      }
    }

    return {
      f, shapes, back, inner, front, neck: baby ? hy + hh * 0.66 : hy + hh * 0.88,
      face: { x: 100, y: eyeY, gap: hw * 0.42, r: [13, 12.5, 12][g], style: 'iris', iris: '#ffb020', cheek: '#ff8a6b', nose: 'nostrils', ny: muzY - 4, mouth: 'smile', my: muzY + 7, mw: 1.15 },
      hat: hatOn(f, 0.14, 0.96), gem: { x: 100, y: topY + hh * 0.36 },
    };
  },

  // -------------------------------------------------------------------
  // 2. FLICK (Fire — Ember Fox / Mystic Kitsune)
  // Completely redesigned seated storybook fox: fluffy layered cheek
  // ruffs, neat cream front paws (no sausage sticks!), curled haunches,
  // big flame-tipped ears, and huge S-curve tail(s)!
  // -------------------------------------------------------------------
  flick(k, c, e) {
    const { g, s, i, a } = k;
    const baby = g === 0;
    const W = 1 + 0.14 * s - 0.06 * a - 0.04 * i;
    const hw = (baby ? 49 : [49, 44, 44][g]) * (1 + 0.04 * s + 0.04 * i);
    const hh = baby ? 41 : [41, 36, 36][g];
    const topY = baby ? 94 : [94, 56, 46][g] - 3 * i + 2 * s;
    const hy = topY + hh;
    const tx = 100, ty = baby ? 164 : 154 - 3 * a, tw = (baby ? 42 : [42, 36, 40][g]) * W, th = baby ? 22 : [22, 30, 34][g];
    const f = { hx: 100, hy, hw, hh, top: topY, spanX: Math.max(hw + 12, tw + 16), midY: (hy + ty) * 0.52 };

    // Sculpted fox head with lush triple-tuft cheeks
    const tuft = 10 + 3 * g + 4 * s;
    const headD = `M${pt([100 - hw, hy - hh * 0.05])}` +
      ` C${pt([100 - hw, hy - hh * 1.25])} ${pt([100 + hw, hy - hh * 1.25])} ${pt([100 + hw, hy - hh * 0.05])}` +
      ` L${pt([100 + hw + tuft, hy + hh * 0.25])} L${pt([100 + hw * 0.86, hy + hh * 0.44])} L${pt([100 + hw * 0.94 + tuft * 0.45, hy + hh * 0.68])}` +
      ` Q${pt([100 + hw * 0.45, hy + hh * 1.04])} ${pt([100, hy + hh * 1.02])}` +
      ` Q${pt([100 - hw * 0.45, hy + hh * 1.04])} ${pt([100 - hw * 0.94 - tuft * 0.45, hy + hh * 0.68])}` +
      ` L${pt([100 - hw * 0.86, hy + hh * 0.44])} L${pt([100 - hw - tuft, hy + hh * 0.25])}Z`;
    const bodyD = baby ? '' : pearD(tx, hy + hh * 0.52, 184, tw * 0.68, tw * 0.88, tw * 1.02, 0.52);
    const shapes = baby ? [`<path d="${headD}"/>`] : [`<path d="${bodyD}"/>`, `<path d="${headD}"/>`];
    let back = '', inner = '', front = '';

    // ---- Sweeping Plume Tail(s)! Smart grows 2 tails (Kid) / 3 radiant Kitsune tails (Adult)! ----
    const drawFoxTail = (side, angleOff, lenMul, hotTip) => {
      const tb = [100 + side * (baby ? hw * 0.42 : tw * 0.5), baby ? 164 : 168];
      const len = (44 + 10 * g + 10 * a) * lenMul;
      const tipX = Math.max(28, Math.min(172, tb[0] + side * (len * 0.56 + 6 * a)));
      const tipY = Math.max(30, tb[1] - len * (0.86 - 0.14 * a) + angleOff);
      const ctrl = [Math.max(18, Math.min(182, tb[0] + side * len * 0.82)), tb[1] + 5];
      const baseW = 15 + 3.5 * g + 4 * s;
      const td = taperD(tb, ctrl, [tipX, tipY], t => baseW * (0.55 + 1.15 * Math.sin(Math.PI * Math.min(1, t * 0.92))));
      back += `<path d="${td}" ${fillLine(c.body, c.dark, 3.4)}/>`;
      // Creamy flame-styled tail tip
      const pMid = lerp(ctrl, [tipX, tipY], 0.48);
      back += `<path d="${taperD(pMid, lerp(pMid, [tipX, tipY], 0.5), [tipX, tipY], t => baseW * 1.1 * (1 - t * 0.85))}" fill="${c.belly}"/>`;
      back += flame(tipX, tipY + 13, 22 + 5 * g + 5 * a + 3 * s, side * (10 + 14 * a), e, hotTip);
    };
    drawFoxTail(1, 0, 1, i > 0);
    if (i >= 1 && !baby) drawFoxTail(-1, 6, 0.94, true);
    if (i >= 2 && !baby) drawFoxTail(1, -24, 0.86, true);
    if (a >= 2 && !baby) {
      // Twin blazing speed-ribbon trail tail
      drawFoxTail(1, 18, 0.78, false);
    }

    // ---- Large expressive fox ears (sleek swept back on Fast, flame-tipped on Kid/Adult) ----
    for (const sd of [-1, 1]) {
      const lean = rad(14 + 13 * a - 5 * i);
      const bi = [100 + sd * hw * 0.18, topY + hh * 0.1];
      const bo = [100 + sd * hw * 0.86, topY + hh * 0.52];
      const mid = lerp(bi, bo, 0.5);
      const earH = Math.min((baby ? 32 : 28 + 6 * g) + 8 * a + 5 * i - 2 * s, (mid[1] - (baby ? 12 : 24)) / Math.cos(lean));
      const tp = [Math.max(18, Math.min(182, mid[0] + sd * Math.sin(lean) * earH)), Math.max(20, mid[1] - Math.cos(lean) * earH)];
      const outerC = [bo[0] + sd * 5, (bo[1] + tp[1]) * 0.5];
      back += `<path d="M${pt(bi)} Q${pt(lerp(bi, tp, 0.5))} ${pt(tp)} Q${pt(outerC)} ${pt(bo)}Z" ${fillLine(c.body, c.dark, 3.4)}/>`;
      back += `<path d="M${pt(lerp(bi, bo, 0.25))} L${pt(lerp(tp, mid, 0.22))} L${pt(lerp(bo, bi, 0.28))}Z" fill="${c.belly}"/>`;
      if (!baby) {
        back += flame(tp[0], tp[1] + 9, 14 + 3.5 * g + 3 * a, sd * (12 + 12 * a), e, i >= 2);
      }
    }

    // ---- Strong: sculpted regal blazing Dire-Fox Lion Mane around neck & shoulders! ----
    if (s >= 1 && !baby) {
      const my = hy + hh * 0.92;
      const mw = tw * (1.16 + 0.1 * s);
      const mh = 18 + 5 * s;
      back += `<path d="${fuzzD(100, my, mw, mh, 12, 7 + 3 * s, false)}" ${fillLine(e.b, e.line, 3.2)}/>`;
      front += `<path d="${fuzzD(100, my + 5, mw * 0.68, mh * 0.58, 10, 5 + 2 * s, false)}" ${fillLine(e.a, e.line, 2.4)}/>`;
    }

    // ---- Smart: floating spirit-fire wisps ----
    if (i >= 1 && !baby) {
      front += mysticOrb(100 - hw - 16, hy - 14, 6 + i, e.hot, '#1e5b9c');
      if (i >= 2) front += mysticOrb(100 + hw + 16, hy - 20, 6.5, e.hot, '#1e5b9c');
    }

    // ---- Fluffy cream chest ruff & fox cheek mask ----
    const eyeY = hy - hh * 0.04, noseY = hy + hh * 0.34;
    // Lower white fox cheeks curving gracefully below eyes
    inner += `<path d="M${pt([100 - hw * 1.05, hy + hh * 0.26])} Q${pt([100 - hw * 0.45, hy + hh * 0.12])} ${pt([100, noseY - 6])} Q${pt([100 + hw * 0.45, hy + hh * 0.12])} ${pt([100 + hw * 1.05, hy + hh * 0.26])} L${pt([100 + hw * 1.1, hy + hh * 1.15])} L${pt([100 - hw * 1.1, hy + hh * 1.15])}Z" fill="${c.belly}"/>`;
    if (!baby) {
      // Soft chest fur bib on torso
      const rw = tw * 0.68, ryTop = hy + hh * 0.78, ryBot = ty + th * 0.35;
      inner += `<path d="M${pt([100 - rw, ryTop])} L${pt([100 + rw, ryTop])} Q${pt([100 + rw * 0.7, ryBot])} ${pt([100, ryBot + 10])} Q${pt([100 - rw * 0.7, ryBot])} ${pt([100 - rw, ryTop])}Z" fill="${c.belly}"/>`;
    }

    // ---- Seated haunches + neat tucked cream paws (NO awkward straight sticks!) ----
    if (baby) {
      for (const sd of [-1, 1]) {
        front += ell(100 + sd * 19, 179, 14, 8.5, fillLine(c.belly, c.dark, 3));
        front += `<path d="M${r1(100 + sd * 16)} 180 v5 M${r1(100 + sd * 22)} 180 v5" stroke="${c.dark}" stroke-width="2" opacity="0.45" stroke-linecap="round"/>`;
      }
    } else {
      for (const sd of [-1, 1]) {
        // Seated rounded haunches peeking at the sides
        back += ell(100 + sd * (tw * 0.88), 166, 18 + 3 * s, 20, fillLine(c.deep, c.dark, 3.2));
        back += ell(100 + sd * (tw * 1.04), 182, 13 + 2 * s, 7, fillLine(c.belly, c.dark, 3));
        // Graceful curved forelegs tapering into neat white-sock paws
        const topP = [100 + sd * (15 + 3 * s), ty - th * 0.42];
        const pawP = [100 + sd * (13 + 4 * s + 3 * a), 179];
        front += limb(topP, pawP, 12 + 3 * s - a, 10 + 2 * s - a, c.body, c.dark, [topP[0] + sd * 4, (topP[1] + pawP[1]) * 0.5], c.light);
        front += ell(pawP[0] + sd * 2, 182, 11 + 2.5 * s - a, 7 + s * 0.6, fillLine(c.belly, c.dark, 3));
        front += `<path d="M${r1(pawP[0] + sd * 1)} 181 v5 M${r1(pawP[0] + sd * 5)} 181 v5" stroke="${c.dark}" stroke-width="1.8" opacity="0.45" stroke-linecap="round"/>`;
      }
    }

    return {
      f, shapes, back, inner, front, neck: baby ? hy + hh * 0.72 : hy + hh * 0.94,
      face: { x: 100, y: eyeY, gap: hw * 0.41, r: [13, 12.5, 12][g], style: 'almond', iris: '#ffbe3d', cheek: '#ff7a5c', nose: 'tri', ny: noseY, mouth: 'cat', my: noseY + 8 },
      hat: hatOn(f, 0.14, 0.94), gem: { x: 100, y: topY + hh * 0.42 },
    };
  },

  // -------------------------------------------------------------------
  // 3. GILLY (Water — Reef Axolotl)
  // Wide joyful amphibian head, plush coral-fern gill plumes, smooth
  // salamander belly, translucent ribbon fin-tail, webbed toes!
  // -------------------------------------------------------------------
  gilly(k, c, e) {
    const { g, s, i, a } = k;
    const baby = g === 0;
    const W = 1 + 0.14 * s - 0.06 * a - 0.04 * i;
    const hw = (baby ? 58 : [58, 53, 54][g]) * (1 + 0.04 * s + 0.04 * i - 0.04 * a);
    const hh = baby ? 42 : [42, 36, 36][g];
    const topY = baby ? 94 : [94, 58, 46][g] - 4 * a - 3 * i + 4 * s;
    const hy = topY + hh;
    const botY = baby ? 178 : 170 - 5 * a + 2 * s;
    const tw = (baby ? 48 : [48, 38, 42][g]) * W;
    const f = { hx: 100, hy, hw, hh, top: topY, spanX: hw + 18, midY: (hy + botY) * 0.54 };

    const headD = ell(100, hy, hw, hh);
    const torsoD = baby ? '' : pearD(100, hy + hh * 0.35, botY, tw * 0.85, tw * 0.94, tw * 1.05, 0.56);
    const shapes = baby ? [headD] : [`<path d="${torsoD}"/>`, headD];
    let back = '', inner = '', front = '';

    // ---- Translucent Sweeping Fin-Tail ----
    const tb = [100 + tw * 0.45, botY - 14];
    const tl = 38 + 10 * g + 18 * a;
    const tTip = [Math.min(188, tb[0] + tl), tb[1] - tl * (0.42 + 0.2 * a)];
    const finW = t => (18 + 6 * s + 4 * a) * (1 - t * 0.52) + (12 + 4 * a) * Math.sin(Math.PI * t);
    back += `<path d="${taperD(tb, [tb[0] + tl * 0.72, tb[1] + 14], tTip, finW)}" ${fillLine(e.a, e.line, 2.8)}/>`;
    back += `<path d="${taperD(tb, [tb[0] + tl * 0.72, tb[1] + 14], tTip, t => (10 + 3 * s) * (1 - t * 0.8))}" fill="${c.body}"/>`;
    // Fast: crescent hydro tail tip!
    if (a >= 1 && !baby) {
      back += leaf(tTip[0], tTip[1] + 4, 22 + 8 * a, 25 + 15 * a, e.b, e.line, 0.38);
    }

    // ---- Lush Coral-Fern Gill Plumes (3 per side) ----
    const gl = (baby ? 18 : 20 + 6 * g) + 8 * i + 4 * a - 2 * s;
    for (const sd of [-1, 1]) {
      [-48, -18, 12].forEach((pos, j) => {
        const b = [100 + sd * hw * Math.cos(rad(pos)) * 0.86, hy + hh * Math.sin(rad(pos)) * 0.86];
        const dir = rad(([-44, -14, 16][j]) - 16 * a);
        const len = gl * (j === 1 ? 1.14 : 0.92);
        const tp = [Math.max(8, Math.min(192, b[0] + sd * Math.cos(dir) * len)), b[1] + Math.sin(dir) * len];
        const ctrl = [b[0] + sd * Math.cos(dir) * len * 0.5, b[1] + Math.sin(dir) * len * 0.5 - 5];
        back += `<path d="${taperD(b, ctrl, tp, 9 + 2 * s, 4.5)}" ${fillLine(e.frill, e.frillLine, 2.6)}/>`;
        for (const t of [0.42, 0.72, 0.96]) {
          const p = [b[0] + (tp[0] - b[0]) * t, b[1] + (tp[1] - b[1]) * t - 3];
          back += circ(p[0], p[1], 4.8 + 0.7 * g + 0.6 * i, fillLine(e.frillHi, e.frillLine, 2));
        }
        // Smart: glowing bioluminescent pearl tips!
        if (i >= 1) back += circ(tp[0], tp[1] - 2, 3.6 + i * 0.8, `fill="${e.core}" stroke="${e.frillLine}" stroke-width="1.4"`);
      });
    }

    // ---- Strong: Armoured Coral Dorsal Crest & Reef Shoulder Plates! ----
    if (s >= 1 && !baby) {
      const ch = 18 + 9 * s;
      back += `<path d="M${pt([100 - 22, topY + 6])} Q${pt([100 - 10, topY - ch])} ${pt([100, topY - ch * 0.86])} Q${pt([100 + 10, topY - ch])} ${pt([100 + 22, topY + 6])}Z" ${fillLine(e.b, e.line, 2.8)}/>`;
      back += `<path d="M100 ${r1(topY + 4)} L100 ${r1(topY - ch * 0.78)} M90 ${r1(topY + 5)} L88 ${r1(topY - ch * 0.56)} M110 ${r1(topY + 5)} L112 ${r1(topY - ch * 0.56)}" stroke="${e.line}" stroke-width="2" opacity="0.55"/>`;
      for (const sd of [-1, 1]) back += `<path d="${rockD(100 + sd * (tw * 0.94), hy + hh * 0.94, 14 + 3 * s, 12 + 2 * s, sd * 18, 0.24)}" ${fillLine(e.b, e.line, 2.6)}/>`;
    }

    // ---- Smart: Translucent Sea-Cloak Collar & Floating Pearls ----
    if (i >= 1 && !baby) {
      const cy = hy + hh * 0.86;
      back += `<path d="M${r1(100 - tw * 1.4)} ${r1(cy + 14)} Q100 ${r1(cy - 8)} ${r1(100 + tw * 1.4)} ${r1(cy + 14)} Q100 ${r1(cy + 34)} ${r1(100 - tw * 1.4)} ${r1(cy + 14)}Z" ${fillLine(e.a, e.line, 2.4)} opacity="0.88"/>`;
      front += mysticOrb(100 - hw * 0.9, topY - 4, 5 + i, e.a, e.line);
      if (i >= 2) front += mysticOrb(100 + hw * 0.9, topY - 4, 5.5, e.frillHi, e.frillLine);
    }

    // ---- Webbed amphibian feet ----
    for (const sd of [-1, 1]) {
      const fx = 100 + sd * (baby ? 22 : 21 + 4 * s + 3 * a);
      if (!baby) back += limb([fx - sd * 3, botY - 12], [fx, 179], 13 + 3 * s - a, 11 + 2 * s - a, c.body, c.dark, null, c.light);
      front += `<path d="M${r1(fx - 12)} 182 Q${r1(fx)} 174 ${r1(fx + 14 * sd + (sd < 0 ? 12 : 0))} 182 Q${r1(fx + sd * 6)} 189 ${r1(fx - 12)} 182Z" ${fillLine(c.deep, c.dark, 2.8)}/>`;
      front += ell(fx + sd * 2, 182, 14 + 2 * s - a, 6.5, fillLine(c.deep, c.dark, 2.8));
    }

    // ---- Belly & cute aqua freckles ----
    inner += baby
      ? ell(100, hy + hh * 0.72, hw * 0.44, hh * 0.28, `fill="${c.belly}"`)
      : ell(100, (hy + hh + botY) * 0.5, tw * 0.64, (botY - hy - hh * 0.4) * 0.48, `fill="${c.belly}"`);
    for (const [dx, dy] of [[-0.44, -0.58], [-0.2, -0.74], [0.22, -0.72], [0.46, -0.54], [-0.62, -0.2], [0.64, -0.18]]) {
      inner += circ(100 + dx * hw, hy + dy * hh, 3.2, `fill="${c.light}" opacity="0.8"`);
    }

    // ---- Arms (Fast: flowing hydro ribbon-fins; Strong: armoured reef forearms) ----
    for (const sd of [-1, 1]) {
      const sh = [100 + sd * (baby ? hw * 0.78 : tw * 0.85), baby ? hy + hh * 0.46 : hy + hh * 0.94];
      if (baby) {
        front += ell(sh[0], sh[1], 9, 13, `${fillLine(c.body, c.dark, 3)} transform="rotate(${-sd * 30} ${r1(sh[0])} ${r1(sh[1])})"`);
      } else if (a >= 1) {
        // Wing-like flowing hydro pectoral fins!
        front += leaf(sh[0], sh[1] + 4, 24 + 10 * a, sd * (112 + 12 * a), e.b, e.line, 0.42);
        front += limb(sh, [sh[0] + sd * 14, sh[1] + 18], 10, 8, c.body, c.dark);
      } else if (s >= 1) {
        const hand = [sh[0] + sd * (18 + 6 * s), sh[1] + 12 - 5 * s];
        front += limb(sh, hand, 13 + 3 * s, 14 + 3 * s, c.body, c.dark, [sh[0] + sd * 12, sh[1] + 16], c.light);
        front += ell(hand[0], hand[1], 11 + 2.5 * s, 9 + 2 * s, fillLine(e.b, e.line, 2.8));
      } else {
        front += limb(sh, [sh[0] + sd * 13, sh[1] + 20], 10, 8.5, c.body, c.dark, [sh[0] + sd * 7, sh[1] + 10], c.light);
      }
    }

    return {
      f, shapes, back, inner, front, neck: baby ? hy + hh * 0.65 : hy + hh * 0.92,
      face: { x: 100, y: hy - hh * 0.04, gap: hw * 0.46, r: [11.5, 11, 10.5][g], style: 'bead', cheek: '#ff8fb8', mouth: 'wide', my: hy + hh * 0.36 },
      hat: hatOn(f, 0.16, 0.82), gem: { x: 100, y: topY + hh * 0.4 },
    };
  },

  // -------------------------------------------------------------------
  // 4. SPLOSH (Water — Harbour Seal / Wave Sea-Lion)
  // Graceful curved teardrop seal silhouette with side-swept crescent
  // tail fluke, expressive whiskered snout, paddle flippers, and a
  // sculpted rolling sea-foam wave crest!
  // -------------------------------------------------------------------
  splosh(k, c, e) {
    const { g, s, i, a } = k;
    const baby = g === 0;
    const W = 1 + 0.14 * s - 0.08 * a - 0.04 * i;
    const hw = (baby ? 49 : [49, 43, 44][g]) * (1 + 0.05 * s + 0.04 * i - 0.04 * a);
    const hh = baby ? 45 : [45, 39, 40][g];
    const topY = baby ? 90 : [90, 56, 44][g] - 4 * a - 3 * i + 4 * s;
    const hy = topY + hh * 0.94;
    const botY = 182;
    const midW = (baby ? 50 : [50, 46, 52][g]) * W;
    const botW = (baby ? 54 : [54, 54, 60][g]) * W;
    const f = { hx: 100, hy, hw, hh, top: topY, spanX: Math.max(hw, botW), midY: (hy + botY) * 0.5 };

    // Continuous sleek sea-lion teardrop body!
    const bodyD = pearD(100, topY, botY, hw * 0.96, midW, botW, 0.52);
    const shapes = [`<path d="${bodyD}"/>`];
    let back = '', inner = '', front = '';

    // ---- Sweeping side-curled crescent seal tail fluke! ----
    const tBase = [100 + botW * 0.62, 174];
    const tSpan = 26 + 8 * g + 10 * a;
    back += `<path d="M${pt(tBase)} Q${pt([tBase[0] + tSpan, 178])} ${pt([Math.min(190, tBase[0] + tSpan + 6), 152 - 8 * a])} Q${pt([tBase[0] + tSpan * 0.6, 162])} ${pt([tBase[0] + 4, 158])}Z" ${fillLine(c.deep, c.dark, 3.2)}/>`;
    back += `<path d="M${pt([tBase[0] + 6, 174])} Q${pt([tBase[0] + tSpan * 0.9, 186])} ${pt([Math.min(188, tBase[0] + tSpan + 10), 178])} Q${pt([tBase[0] + tSpan * 0.6, 172])} ${pt(tBase)}Z" ${fillLine(c.deep, c.dark, 3.2)}/>`;

    // ---- Sculpted Sea-Foam Wave Crest on head ----
    const wh = (baby ? 12 : 15 + 5 * g) + 8 * s + 5 * a;
    const wave = `M${r1(-wh * 0.9)} 2 C${r1(-wh * 0.95)} ${r1(-wh * 1.15)} ${r1(wh * 0.55)} ${r1(-wh * 1.5)} ${r1(wh * 1.0)} ${r1(-wh * 0.72)} C${r1(wh * 0.52)} ${r1(-wh * 0.92)} ${r1(wh * 0.08)} ${r1(-wh * 0.68)} ${r1(wh * 0.32)} ${r1(-wh * 0.34)} C${r1(wh * 0.55)} ${r1(-wh * 0.1)} ${r1(wh * 0.85)} 2 ${r1(wh * 0.85)} 2Z`;
    back += `<g transform="translate(${r1(104 + 6 * a)} ${r1(topY + 8)}) rotate(${-8 + 30 * a})"><path d="${wave}" ${fillLine(e.b, e.line, 3)}/><path d="M${r1(-wh * 0.5)} ${r1(-wh * 0.25)} Q${r1(-wh * 0.15)} ${r1(-wh * 0.96)} ${r1(wh * 0.56)} ${r1(-wh * 0.98)}" stroke="#fff" stroke-width="3.2" fill="none" opacity="0.82" stroke-linecap="round"/></g>`;

    // ---- Smart: Floating Crystal Bubble Halo & Aqua Pearl Collar ----
    if (i >= 1 && !baby) {
      const bR = 10 + 3 * i;
      back += mysticOrb(100 - hw * 0.65, topY - 4, bR, e.a, e.line);
      if (i >= 2) back += mysticOrb(100 + hw * 0.78, topY + 2, bR * 0.78, e.a, e.line);
      const cy = hy + hh * 0.86;
      inner += `<path d="M${r1(100 - midW)} ${r1(cy)} Q${r1(100 - midW * 0.5)} ${r1(cy + 18)} 100 ${r1(cy + 8)} Q${r1(100 + midW * 0.5)} ${r1(cy + 18)} ${r1(100 + midW)} ${r1(cy)} L${r1(100 + midW)} ${r1(cy - 10)} L${r1(100 - midW)} ${r1(cy - 10)}Z" fill="${e.a}" stroke="${e.line}" stroke-width="2.2"/>`;
    }
    // Floating little bubbles
    if (!baby) {
      back += circ(100 - hw - 14, hy - 8, 5 + g * 0.8, `fill="${e.a}" fill-opacity="0.7" stroke="${e.line}" stroke-width="2"`);
      back += circ(100 + hw + 14, hy + 6, 4 + g * 0.6, `fill="${e.a}" fill-opacity="0.7" stroke="${e.line}" stroke-width="2"`);
    }

    // ---- Creamy Belly, Muzzle & Whisker Puffs ----
    const bellyTop = hy + hh * 0.52;
    inner += ell(100, (bellyTop + botY) * 0.52, botW * 0.64, (botY - bellyTop) * 0.48, `fill="${c.belly}"`);
    const noseY = hy + hh * 0.28;
    for (const sd of [-1, 1]) {
      inner += ell(100 + sd * 11, noseY + 9, 14, 10, `fill="${c.belly}"`);
      for (const [dx, dy] of [[7, 4], [13, 8], [9, 12]]) inner += circ(100 + sd * dx, noseY + dy + 1, 1.5, `fill="${c.dark}" opacity="0.55"`);
    }
    // Strong: cute ivory walrus tusks + foamy wave shoulder collar!
    if (s >= 1 && !baby) {
      for (const sd of [-1, 1]) {
        front += `<path d="M${r1(100 + sd * 9)} ${r1(noseY + 12)} L${r1(100 + sd * (12 + 2 * s))} ${r1(noseY + 23 + 4 * s)} L${r1(100 + sd * 5)} ${r1(noseY + 14)}Z" ${fillLine('#fff7e6', c.dark, 2.2)}/>`;
      }
    }

    // ---- Broad Sculpted Sea-Lion Paddle Flippers ----
    for (const sd of [-1, 1]) {
      const sh = [100 + sd * (midW * 0.84), baby ? hy + hh * 0.42 : hy + hh * 0.88];
      if (baby) {
        front += ell(sh[0], sh[1] + 4, 11, 18, `${fillLine(c.deep, c.dark, 3.2)} transform="rotate(${-sd * 38} ${r1(sh[0])} ${r1(sh[1] + 4)})"`);
      } else {
        const len = 34 + 7 * g + 8 * a + 5 * s;
        const ang = rad(34 + 26 * a - 6 * s);
        const p2 = [Math.max(10, Math.min(190, sh[0] + sd * Math.sin(ang) * len)), Math.min(184, sh[1] + Math.cos(ang) * len)];
        const ctrl = [lerp(sh, p2, 0.5)[0] + sd * (8 + 4 * a), lerp(sh, p2, 0.5)[1] - 4 * a];
        front += `<path d="${taperD(sh, ctrl, p2, t => (13 + 5 * s - 2 * a) * (0.7 + 0.58 * Math.sin(Math.PI * Math.min(1, t * 1.05))))}" ${fillLine(c.deep, c.dark, 3.2)}/>`;
        // Flipper light streak & surf bracer on Strong
        front += `<path d="M${pt(lerp(sh, p2, 0.28))} Q${pt(ctrl)} ${pt(lerp(sh, p2, 0.78))}" stroke="${c.light}" stroke-width="3" fill="none" opacity="0.4" stroke-linecap="round"/>`;
        if (s >= 1) front += ell(lerp(sh, p2, 0.36)[0], lerp(sh, p2, 0.36)[1], 8 + 2 * s, 6 + s, fillLine(e.a, e.line, 2.2));
      }
      // Whiskers
      front += `<path d="M${r1(100 + sd * 21)} ${r1(noseY + 6)} l${r1(sd * 17)} -4 M${r1(100 + sd * 21)} ${r1(noseY + 11)} l${r1(sd * 18)} 2" stroke="${c.dark}" stroke-width="2" opacity="0.55" stroke-linecap="round"/>`;
    }

    return {
      f, shapes, back, inner, front, neck: baby ? hy + hh * 0.58 : hy + hh * 0.9,
      face: { x: 100, y: hy - hh * 0.08, gap: hw * 0.39, r: [13.5, 13, 12][g], style: 'dark', nose: 'dot', ny: noseY, mouth: 'cat', my: noseY + 9 },
      hat: hatOn(f, 0.16, 0.96), gem: { x: 100, y: topY + hh * 0.38 },
    };
  },

  // -------------------------------------------------------------------
  // 5. SPRIG (Grass — Forest Dryad / Blossom Bulb-Sprite)
  // Botanical teardrop head, lush layered petal-skirt tunic (completely
  // distinct fairy-sprite silhouette!), root-boots, oak canopy (Strong),
  // maple glider wings (Fast), full lotus crown (Smart)!
  // -------------------------------------------------------------------
  sprig(k, c, e) {
    const { g, s, i, a } = k;
    const baby = g === 0;
    const W = 1 + 0.14 * s - 0.07 * a - 0.05 * i;
    const hw = (baby ? 48 : [48, 43, 44][g]) * (1 + 0.04 * s + 0.04 * i);
    const hh = baby ? 45 : [45, 40, 40][g];
    const topY = baby ? 90 : [90, 56, 46][g] - 3 * a - 2 * i + 4 * s;
    const hy = topY + hh * 1.1;
    const botY = baby ? 178 : 168 - 5 * a + 3 * s;
    const tw = (baby ? 42 : [42, 34, 38][g]) * W;
    const f = { hx: 100, hy, hw, hh, top: topY, spanX: Math.max(hw, tw + 12), midY: (hy + botY) * 0.52 };

    // Teardrop bulb head
    const tipY = topY;
    const bulbD = `M${pt([100, tipY])}` +
      ` C${pt([100 + hw * 0.36, tipY + hh * 0.25])} ${pt([100 + hw, hy - hh * 0.56])} ${pt([100 + hw, hy + hh * 0.04])}` +
      ` C${pt([100 + hw, hy + hh * 0.72])} ${pt([100 + hw * 0.54, hy + hh * 0.96])} ${pt([100, hy + hh * 0.96])}` +
      ` C${pt([100 - hw * 0.54, hy + hh * 0.96])} ${pt([100 - hw, hy + hh * 0.72])} ${pt([100 - hw, hy + hh * 0.04])}` +
      ` C${pt([100 - hw, hy - hh * 0.56])} ${pt([100 - hw * 0.36, tipY + hh * 0.25])} ${pt([100, tipY])}Z`;
    const bodyD = baby ? '' : pearD(100, hy + hh * 0.45, botY, tw * 0.76, tw * 0.92, tw * 1.15, 0.55);
    const shapes = baby ? [`<path d="${bulbD}"/>`] : [`<path d="${bodyD}"/>`, `<path d="${bulbD}"/>`];
    let back = '', inner = '', front = '';

    // ---- Crown leaves / Maple Glider Wings / Oak Canopy / Blooming Lotus ----
    const lf = e.a, ll = e.line;
    const crownPt = [100, tipY + 6];
    if (baby) {
      back += leaf(crownPt[0], crownPt[1], 24, -36, lf, ll) + leaf(crownPt[0], crownPt[1], 24, 36, lf, ll);
    } else {
      if (a >= 1) {
        // Swept-back twin maple-seed glider wings on head & back!
        for (const [rot, len] of [[52, 1.05], [76, 1.2], [96, 0.92]]) back += leaf(crownPt[0], crownPt[1], (30 + 10 * a) * len, rot + 5 * a, lf, ll, 0.3);
        back += leaf(crownPt[0], crownPt[1], 24 + 4 * a, -42, lf, ll, 0.3);
        for (const sd of [-1, 1]) back += leaf(100 + sd * tw * 0.6, hy + hh * 0.95, 34 + 12 * a, sd * (72 + 12 * a), e.b, ll, 0.34);
      }
      if (s >= 1) {
        // Dense royal Oak Canopy crown + sturdy bark shoulders!
        for (const rot of [-74, -38, 0, 38, 74]) back += leaf(crownPt[0], crownPt[1] + 2, 28 + 8 * s - Math.abs(rot) * 0.05, rot, rot % 74 ? e.b : lf, ll, 0.5);
        for (const sd of [-1, 1]) {
          back += `<path d="${rockD(100 + sd * (tw * 0.96), hy + hh * 0.95, 16 + 4 * s, 14 + 3 * s, sd * 15, 0.25)}" ${fillLine(e.bark, c.dark, 3)}/>`;
        }
      }
      if (!a && !s) {
        for (const rot of [-44, 0, 44]) back += leaf(crownPt[0], crownPt[1], 26 + 5 * g, rot, rot ? lf : e.b, ll, 0.42);
      }
      if (i >= 1) {
        // Full multi-layered blooming lotus crown!
        const fr = 9 + 3.5 * i, fy = Math.max(18, tipY - 3 - 4 * i);
        for (let j = 0; j < 6; j++) {
          const t = rad(-90 + j * 60);
          back += circ(100 + Math.cos(t) * fr, fy + Math.sin(t) * fr, fr * 0.72, fillLine(j % 2 ? e.flowerHi : e.flower, e.flowerLine, 2.2));
        }
        back += circ(100, fy, fr * 0.56, fillLine('#ffd93f', '#b88600', 2));
        if (i >= 2) {
          front += mysticOrb(100 - hw - 10, hy - 14, 5, '#ffe875', '#b88600');
          front += mysticOrb(100 + hw + 10, hy - 14, 5, e.flowerHi, e.flowerLine);
        }
      }
    }

    // ---- Root feet ----
    for (const sd of [-1, 1]) {
      const fx = 100 + sd * (baby ? 20 : 18 + 4 * s + 2 * a);
      if (!baby) back += limb([fx - sd * 2, botY - 10], [fx, 179], 12 + 3 * s - a, 10 + 2 * s - a, s >= 1 ? e.bark : c.body, c.dark);
      front += ell(fx + sd * 2, 182, 13 + 2 * s - a, 6.5, fillLine(s >= 1 ? e.bark : c.deep, c.dark, 2.8));
      front += `<path d="M${r1(fx + sd * 12)} 184 q${r1(sd * 7)} 1 ${r1(sd * 9)} 6" stroke="${c.dark}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`;
    }

    // ---- Botanical bulb ribs & belly ----
    inner += `<path d="M${pt([100 - hw * 0.48, hy - hh * 0.62])} Q${pt([100 - hw * 0.62, hy + hh * 0.1])} ${pt([100 - hw * 0.34, hy + hh * 0.85])} M${pt([100 + hw * 0.48, hy - hh * 0.62])} Q${pt([100 + hw * 0.62, hy + hh * 0.1])} ${pt([100 + hw * 0.34, hy + hh * 0.85])}" stroke="${c.dark}" stroke-width="2.6" fill="none" opacity="0.16"/>`;
    inner += ell(100, baby ? hy + hh * 0.72 : (hy + hh + botY) * 0.5, tw * 0.62, baby ? hh * 0.24 : (botY - hy - hh * 0.5) * 0.48, `fill="${c.belly}"`);

    // ---- Layered Leafy Petal-Skirt / Tunic Collar (signature silhouette!) ----
    if (!baby) {
      const collarY = hy + hh * 0.86;
      const petalCol = i >= 1 ? e.flowerHi : lf;
      const petalLn = i >= 1 ? e.flowerLine : ll;
      for (const [dx, rot, len] of [[-tw * 0.72, 148, 22], [-tw * 0.28, 168, 26], [tw * 0.28, -168, 26], [tw * 0.72, -148, 22]]) {
        front += leaf(100 + dx, collarY, len + 3 * g, rot, petalCol, petalLn, 0.48);
      }
    }

    // ---- Arms (Strong: vine-wrapped oak branches; Fast/Smart: slender leafy arms) ----
    for (const sd of [-1, 1]) {
      const sh = [100 + sd * (baby ? hw * 0.84 : tw * 0.86), baby ? hy + hh * 0.44 : hy + hh * 0.95];
      if (baby) {
        front += ell(sh[0], sh[1], 8.5, 13, `${fillLine(c.body, c.dark, 3)} transform="rotate(${-sd * 30} ${r1(sh[0])} ${r1(sh[1])})"`);
      } else if (s >= 1) {
        const hand = [sh[0] + sd * (20 + 5 * s), sh[1] + 10 - 5 * s];
        front += limb(sh, hand, 13 + 3 * s, 14 + 3 * s, e.bark, c.dark, [sh[0] + sd * 12, sh[1] + 14], e.barkHi);
        front += circ(hand[0], hand[1], 10 + 2.5 * s, fillLine(e.bark, c.dark, 3));
        front += leaf(hand[0], hand[1] - 4, 14 + 3 * s, sd * 35, lf, ll, 0.42);
      } else {
        const hand = [sh[0] + sd * (14 + 6 * a), sh[1] + 20 - 3 * a];
        front += limb(sh, hand, 9.5, 7.5, c.body, c.dark, [sh[0] + sd * 7, sh[1] + 10], c.light);
      }
    }

    return {
      f, shapes, back, inner, front, neck: baby ? hy + hh * 0.54 : hy + hh * 0.88,
      face: { x: 100, y: hy + hh * 0.04, gap: hw * 0.4, r: [13.5, 13, 12.5][g], style: 'iris', iris: '#8f5928', cheek: '#ff94bd', mouth: 'smile', my: hy + hh * 0.45 },
      hat: { x: 100, y: topY + hh * 0.36, s: hw / 49 }, gem: { x: 100, y: hy - hh * 0.44 },
    };
  },

  // -------------------------------------------------------------------
  // 6. THISTLE (Grass — Woodland Bramble Hedgehog)
  // Plump cozy low-slung hedgehog silhouette nestled in a rich two-tier
  // leafy quill mantle, sweet cream heart-face & shiny button nose!
  // -------------------------------------------------------------------
  thistle(k, c, e) {
    const { g, s, i, a } = k;
    const baby = g === 0;
    const W = 1 + 0.14 * s - 0.06 * a - 0.04 * i;
    const hw = (baby ? 49 : [49, 46, 48][g]) * W;
    const hh = baby ? 45 : [45, 42, 44][g];
    const botY = baby ? 180 : 176 - 6 * a;
    const topY = botY - hh * (baby ? 1.94 : 2.35 - 0.1 * a);
    const hy = topY + hh * 1.02;
    const f = { hx: 100, hy, hw, hh, top: topY, spanX: hw + 22, midY: (topY + botY) * 0.54 };

    // Cozy rounded hedgehog dome body (one continuous plump cushion!)
    const bodyD = pearD(100, topY + 6, botY, hw * 0.96, hw * 1.04, hw * 1.08, 0.58);
    const shapes = [`<path d="${bodyD}"/>`];
    let back = '', inner = '', front = '';

    // ---- Two-tier Lush Leafy Quill Mantle wrapping back & sides! ----
    const n = 9 + 2 * g + 2 * s;
    const L = (baby ? 20 : 23 + 5 * g) + 6 * s + 8 * a;
    const cx = 100, cy = (topY + botY) * 0.52;
    const rx = hw * 0.9, ry = (botY - topY) * 0.44;
    const spDark = '#26692d', spMid = '#41913c', spTip = '#78c456';
    for (let j = 0; j < n; j++) {
      const th = -195 + (210 * j) / (n - 1);
      const side = th < -90 ? -1 : 1;
      const b = [cx + Math.cos(rad(th)) * rx, cy + Math.sin(rad(th)) * ry];
      // Fast sweeps quills dramatically back/outward; Strong widens into dense pinecone shield!
      const rot = th + 90 + side * (22 * a);
      const len = L * (j % 2 ? 0.86 : 1.04);
      const wr = 0.34 + 0.1 * s - 0.08 * a;
      back += leaf(b[0], b[1], len, rot, j % 2 ? spMid : spDark, e.line, wr);
      // Smart: blooming pink flowers & golden berries nestled on the quills!
      if (i >= 1 && j % 2 === 1) {
        const tp = [b[0] + Math.sin(rad(rot)) * len * 0.82, b[1] - Math.cos(rad(rot)) * len * 0.82];
        back += circ(tp[0], tp[1], 4.5 + i * 1.2, fillLine(j % 4 === 1 ? e.flower : '#ffd84d', j % 4 === 1 ? e.flowerLine : '#b88600', 2));
        back += circ(tp[0] - 1.2, tp[1] - 1.2, 1.6, 'fill="#fff" opacity="0.8"');
      }
    }
    // Inner crown ruffle of lighter leaf-quills along top edge
    if (!baby) {
      for (const rot of [-56, -28, 0, 28, 56]) {
        const t = rad(rot - 90);
        back += leaf(cx + Math.cos(t) * rx * 0.78, topY + 18 + Math.abs(rot) * 0.2, 18 + 4 * s + 4 * a, rot * (1 + 0.2 * a), spTip, e.line, 0.38);
      }
    }

    // ---- Stubby cute hedgehog paws (or agile runner legs on Fast!) ----
    for (const sd of [-1, 1]) {
      const fx = 100 + sd * (baby ? 22 : 24 + 4 * s + 4 * a);
      if (a >= 1 && !baby) back += limb([fx - sd * 3, botY - 12], [fx, 180], 11, 9, c.deep, c.dark);
      front += ell(fx + sd * 3, 182, 14 + 2 * s - a, 7.5, fillLine(c.deep, c.dark, 3));
      front += `<path d="M${r1(fx + sd * 2)} 181 v5 M${r1(fx + sd * 7)} 181 v5" stroke="${c.dark}" stroke-width="1.8" opacity="0.45" stroke-linecap="round"/>`;
    }

    // ---- Cozy Cream Heart-Shaped Hedgehog Face Mask & Tummy ----
    const mx = 100, my = hy + hh * 0.14, mw = hw * 0.8, mh = hh * 0.88;
    inner += `<path d="M${pt([mx, my - mh * 0.56])} C${pt([mx - mw * 0.38, my - mh * 0.96])} ${pt([mx - mw * 1.06, my - mh * 0.58])} ${pt([mx - mw * 0.92, my + mh * 0.04])} C${pt([mx - mw * 0.82, my + mh * 0.6])} ${pt([mx - mw * 0.45, botY - 6])} ${pt([mx, botY - 4])} C${pt([mx + mw * 0.45, botY - 6])} ${pt([mx + mw * 0.82, my + mh * 0.6])} ${pt([mx + mw * 0.92, my + mh * 0.04])} C${pt([mx + mw * 1.06, my - mh * 0.58])} ${pt([mx + mw * 0.38, my - mh * 0.96])} ${pt([mx, my - mh * 0.56])}Z" fill="${c.belly}"/>`;

    // ---- Little tucked hedgehog paws peeking out on its belly (Strong: bramble guard-fists!) ----
    for (const sd of [-1, 1]) {
      const py = hy + hh * 0.82;
      if (s >= 1 && !baby) {
        const px = 100 + sd * (hw * 0.88 + 6 * s);
        front += ell(px, py - 4, 15 + 3 * s, 13 + 2 * s, fillLine(spMid, e.line, 3));
        front += ell(px - sd * 4, py + 2, 10 + 2 * s, 9 + s, fillLine(c.body, c.dark, 2.8));
      } else {
        const px = 100 + sd * (hw * 0.54);
        front += ell(px, py, 12, 9, `${fillLine(c.body, c.dark, 3)} transform="rotate(${sd * 22} ${r1(px)} ${r1(py)})"`);
      }
    }

    return {
      f, shapes, back, inner, front, neck: baby ? hy + hh * 0.68 : hy + hh * 0.88,
      face: { x: 100, y: hy + hh * 0.02, gap: hw * 0.34, r: [11.5, 11, 10.5][g], style: 'dark', nose: 'dot', ny: hy + hh * 0.32, mouth: 'smile', my: hy + hh * 0.48, mw: 0.72 },
      hat: hatOn(f, 0.18, 0.95), gem: { x: 100, y: topY + hh * 0.38 },
    };
  },

  // -------------------------------------------------------------------
  // 7. BUZZLE (Electric — Hovering Spark Bumblebee / Storm Hornet)
  // HOVERS in midair above its shadow! Plush honey-gold bumblebee body
  // with curved dark velvet stripes, translucent iridescent wings, cute
  // tucked bee legs, spark antennae, and glowing electric stinger!
  // -------------------------------------------------------------------
  buzzle(k, c, e) {
    const { g, s, i, a } = k;
    const baby = g === 0;
    const W = 1 + 0.14 * s - 0.1 * a - 0.04 * i;
    const rx = (baby ? 48 : [48, 45, 48][g]) * W;
    const ry = (baby ? 45 : [45, 50, 54][g]) * (1 + 0.04 * a);
    const hover = baby ? 12 : 14 + 3 * a + 2 * i;
    const cy = 168 - ry - hover * 0.35;
    const topY = cy - ry;
    const hy = baby ? cy - 2 : cy - ry * 0.24;
    const hw = rx * 0.94, hh = ry * 0.62;
    const f = { hx: 100, hy, hw, hh, top: topY, spanX: rx + 26, midY: cy };

    // Plump buzzing bee oval (more streamlined & tapered when Fast!)
    const bodyD = a >= 1 && !baby
      ? pearD(100, topY, cy + ry * 1.04, rx * 0.95, rx * 0.92, rx * 0.68, 0.44)
      : fuzzD(100, cy, rx, ry, 24, 3.2);
    const shapes = [`<path d="${bodyD}"/>`];
    let back = '', inner = '', front = '';

    // ---- Translucent Faceted Wings! (Sleek swept jet-wings on Fast; stained-glass butterfly-bee wings on Smart!) ----
    const wl = (baby ? 28 : 34 + 8 * g) + 10 * a + 6 * i - 4 * s;
    const wy = cy - ry * 0.16;
    const wx = rx * 0.72;
    for (const sd of [-1, 1]) {
      const upperRot = sd * (-28 - 10 * a + 5 * s);
      const lowerRot = sd * (10 - 8 * a);
      const uLen = wl, lLen = wl * (i >= 1 ? 0.76 : 0.62);
      const drawWing = (L, dy, rot, tint) => {
        const cxW = 100 + sd * (wx + L * 0.48), cyW = wy + dy;
        const wingRy = L * (i >= 1 ? 0.38 : a >= 1 ? 0.24 : 0.3);
        let w = `<g transform="rotate(${r1(rot)} ${r1(100 + sd * wx)} ${r1(wy + dy)})">`;
        w += ell(cxW, cyW, L * 0.54, wingRy, `fill="${tint}" fill-opacity="0.86" stroke="${e.line}" stroke-width="2.8"`);
        w += `<path d="M${r1(100 + sd * wx)} ${r1(cyW + 2)} Q${r1(cxW)} ${r1(cyW - wingRy * 0.4)} ${r1(cxW + sd * L * 0.4)} ${r1(cyW - 2)}" stroke="${e.line}" stroke-width="1.8" fill="none" opacity="0.5"/>`;
        w += `<path d="M${r1(cxW - sd * L * 0.25)} ${r1(cyW - wingRy * 0.42)} Q${r1(cxW)} ${r1(cyW - wingRy * 0.75)} ${r1(cxW + sd * L * 0.22)} ${r1(cyW - wingRy * 0.42)}" stroke="#fff" stroke-width="2.5" fill="none" opacity="0.8" stroke-linecap="round"/>`;
        if (i >= 1) w += circ(cxW + sd * L * 0.12, cyW, wingRy * 0.36, `fill="${e.gem}" opacity="0.55" stroke="${e.line}" stroke-width="1.4"`);
        return w + '</g>';
      };
      back += drawWing(uLen, -6, upperRot, i >= 1 ? '#e4f0ff' : '#d8f1ff');
      back += drawWing(lLen, 14, lowerRot, '#edf7ff');
    }

    // ---- Cute tucked spark stinger at bottom ----
    back += `<path d="M93 ${r1(cy + ry - 4)} L100 ${r1(cy + ry + 12 + 6 * a)} L107 ${r1(cy + ry - 4)}Z" ${fillLine(a >= 1 ? e.gold : e.stripe, c.dark, 2.8)}/>`;

    // ---- Spark-tipped curved antennae ----
    for (const sd of [-1, 1]) {
      const b = [100 + sd * rx * 0.3, topY + 8];
      const tp = [100 + sd * (rx * 0.58 + 10 * a), Math.max(10, topY - 14 - 5 * g - 7 * i)];
      back += `<path d="M${pt(b)} Q${pt([b[0] + sd * 4, tp[1] + 2])} ${pt(tp)}" stroke="${e.stripe}" stroke-width="4.2" fill="none" stroke-linecap="round"/>`;
      if (baby) back += circ(tp[0], tp[1], 6, fillLine(e.a, e.line, 2.4));
      else if (i >= 1) back += mysticOrb(tp[0], tp[1], 6.5 + i, e.gold, e.line);
      else back += bolt(tp[0], tp[1] - 2, 16 + 4 * s, sd * (12 + 12 * a), e.a, e.line);
    }

    // ---- Curved velvet bee stripes + plush honey neck ruff ----
    const sw = 10 + 2 * g;
    const band = (y, w) => `<path d="M${r1(100 - w)} ${r1(y + 5)} Q100 ${r1(y - 6)} ${r1(100 + w)} ${r1(y + 5)}" stroke="${e.stripe}" stroke-width="${sw}" fill="none"/>`;
    if (baby) {
      inner += band(cy + ry * 0.42, rx * 1.1) + band(cy + ry * 0.78, rx);
    } else {
      inner += `<path d="${fuzzD(100, cy + ry * 0.16, rx * 0.72, ry * 0.24, 14, 4)}" fill="${c.belly}"/>`;
      inner += band(cy + ry * 0.44, rx * 1.1) + band(cy + ry * 0.76, rx);
      // Strong: armoured golden-bronze hornet shoulder plates!
      if (s >= 1) {
        inner += `<path d="M${r1(100 - rx * 0.95)} ${r1(cy + 6)} Q100 ${r1(cy + 22 + 4 * s)} ${r1(100 + rx * 0.95)} ${r1(cy + 6)} L${r1(100 + rx * 0.9)} ${r1(cy - 6)} Q100 ${r1(cy + 6)} ${r1(100 - rx * 0.9)} ${r1(cy - 6)}Z" ${fillLine(e.gold, e.stripe, 2.5)}/>`;
      }
    }

    // ---- Cute hovering tucked bee feet + expressive bee forepaws ----
    for (const sd of [-1, 1]) {
      // Dangling cute tucked bee feet
      const fx = 100 + sd * (rx * 0.36);
      const fy = cy + ry * 0.88;
      back += `<path d="M${r1(fx)} ${r1(fy - 4)} Q${r1(fx + sd * 6)} ${r1(fy + 10)} ${r1(fx + sd * 2)} ${r1(fy + 14)}" stroke="${e.stripe}" stroke-width="6.5" fill="none" stroke-linecap="round"/>`;
      // Forearms (Strong: big power-gauntlet bee fists!)
      const sh = [100 + sd * (rx * 0.86), cy + ry * 0.22];
      if (s >= 1 && !baby) {
        const fist = [sh[0] + sd * (16 + 5 * s), sh[1] - 4];
        front += limb(sh, fist, 11 + 3 * s, 12 + 3 * s, e.stripe, c.dark);
        front += circ(fist[0], fist[1], 10 + 3 * s, fillLine(e.gold, e.stripe, 3));
        front += bolt(fist[0], fist[1], 11, sd * 14, e.a, e.line);
      } else {
        front += ell(sh[0], sh[1] + 6, 8, 12, `${fillLine(e.stripe, c.dark, 2.6)} transform="rotate(${-sd * 26} ${r1(sh[0])} ${r1(sh[1] + 6)})"`);
      }
    }
    if (!baby) {
      front += bolt(100 - rx - 14, cy + 12, 15, -18, e.a, e.line);
      front += bolt(100 + rx + 14, cy - 10, 14, 16, e.a, e.line);
    }

    return {
      f, shapes, back, inner, front, neck: baby ? hy + hh * 0.56 : cy + ry * 0.2,
      face: { x: 100, y: hy - hh * 0.02, gap: hw * 0.4, r: [13.5, 13, 12.5][g], style: 'tall', cheek: '#ff9642', mouth: 'smile', my: hy + hh * 0.48 },
      hat: hatOn(f, 0.14, 0.96), gem: { x: 100, y: topY + ry * 0.26 },
    };
  },

  // -------------------------------------------------------------------
  // 8. NIMBO (Electric — Floating Living Storm Cloud!)
  // Completely redesigned: NO human torso or stick legs! Nimbo is a
  // sculptural, hovering cumulus cloud spirit with a crackling zigzag
  // lightning tail, floating puff mittens, thunderhead shoulders (Strong),
  // cyclone vortex tail (Fast), and rainbow aurora arc (Smart)!
  // -------------------------------------------------------------------
  nimbo(k, c, e) {
    const { g, s, i, a } = k;
    const baby = g === 0;
    const W = 1 + 0.12 * s - 0.06 * a;
    const hw = (baby ? 52 : [52, 50, 54][g]) * W;
    const hh = (baby ? 40 : [40, 42, 46][g]) * (1 - 0.08 * a + 0.05 * s);
    const cy = baby ? 128 : 112 - 6 * i - 4 * a;
    const topY = cy - hh * 1.06;
    const f = { hx: 100, hy: cy, hw, hh, top: topY, spanX: hw + 18, midY: cy + 8 };

    // Sculptural layered cloud puffs (more towering anvil when Strong, sleeker horizontal sweep when Fast)
    const puffs = s >= 1 && !baby
      ? [[-0.56, -0.22, 0.58], [0, -0.44, 0.72], [0.56, -0.22, 0.58], [-0.94, 0.22, 0.46], [0.94, 0.22, 0.46]]
      : [[-0.48, -0.14, 0.54], [0.02, -0.38, 0.68], [0.52, -0.12, 0.52], [-0.88, 0.26, 0.42], [0.88, 0.26, 0.42]];
    const shapes = [
      ell(100, cy + hh * 0.28, hw * 0.9, hh * 0.52),
      ...puffs.map(([x, y, r]) => circ(100 + x * hw, cy + y * hh, r * hh)),
    ];
    let back = '', inner = '', front = '';

    // ---- Smart: Pastel Rainbow Arch & Orbiting Star-Constellation! ----
    if (i >= 1 && !baby) {
      const rR = hw * 0.94;
      const rCols = ['#ff85b3', '#ffd859', '#6ce09a', '#6bc6ff'];
      rCols.forEach((rc, idx) => {
        const rr = rR + (3 - idx) * 4.5;
        back += `<path d="M${r1(100 - rr)} ${r1(cy + 4)} A${r1(rr)} ${r1(rr)} 0 0 1 ${r1(100 + rr)} ${r1(cy + 4)}" fill="none" stroke="${rc}" stroke-width="5" stroke-linecap="round" opacity="0.88"/>`;
      });
      back += `<path d="M${r1(100 - rR - 15)} ${r1(cy + 4)} A${r1(rR + 15)} ${r1(rR + 15)} 0 0 1 ${r1(100 + rR + 15)} ${r1(cy + 4)}" fill="none" stroke="${c.dark}" stroke-width="2.2" opacity="0.45"/>`;
      if (i >= 2) {
        front += mysticOrb(100 - hw * 0.85, topY + 2, 6, e.a, e.line);
        front += mysticOrb(100 + hw * 0.85, topY + 2, 6, e.a, e.line);
      }
    }

    // ---- Lower Tail: Crackling Lightning Bolt / Fast Cyclone Vortex / Strong Thunder Bolts ----
    const botCloudY = cy + hh * 0.72;
    if (a >= 1 && !baby) {
      // Swirling wind-vortex cyclone tail tapering to a spark!
      back += `<path d="M${r1(100 - 22)} ${r1(botCloudY)} Q100 ${r1(botCloudY + 18)} ${r1(100 + 22)} ${r1(botCloudY)} Q${r1(100 + 8)} ${r1(botCloudY + 34)} ${r1(100 - 10)} ${r1(botCloudY + 46)} Q${r1(100 + 4)} ${r1(botCloudY + 30)} ${r1(100 - 22)} ${r1(botCloudY)}Z" ${fillLine(e.a, e.line, 2.8)}/>`;
      back += `<path d="M84 ${r1(botCloudY + 12)} Q100 ${r1(botCloudY + 20)} 116 ${r1(botCloudY + 10)} M90 ${r1(botCloudY + 26)} Q100 ${r1(botCloudY + 32)} 108 ${r1(botCloudY + 24)}" stroke="${e.line}" stroke-width="2.4" fill="none" stroke-linecap="round" opacity="0.7"/>`;
      // Side swept wind-wing wisps
      for (const sd of [-1, 1]) {
        const b = [100 + sd * hw * 0.9, cy + hh * 0.16];
        back += `<path d="${taperD(b, [b[0] + sd * 18, b[1] - 6], [Math.max(8, Math.min(192, b[0] + sd * (28 + 10 * a))), b[1] - 18], 16, 2.5)}" ${fillLine(c.light, c.dark, 2.8)}/>`;
      }
    } else {
      // Iconic dangling lightning bolt tail!
      back += bolt(100 + (baby ? 4 : 0), Math.min(166, botCloudY + 18 + 4 * g), 32 + 8 * g + 6 * s, 8, e.a, e.line);
      if (s >= 1 && !baby) {
        back += bolt(78, botCloudY + 14, 22 + 5 * s, -22, e.a, e.line);
        back += bolt(122, botCloudY + 14, 22 + 5 * s, 22, e.a, e.line);
      }
    }

    // ---- Moody storm-lavender cloud underbelly + fluffy sunlit puff highlights ----
    inner += ell(100, cy + hh * 0.84, hw * 1.15, hh * 0.36, `fill="#6774b5" opacity="0.45"`);
    let shine = '';
    for (const [x, y, r] of puffs.slice(0, 3)) {
      const cxP = 100 + x * hw, cyP = cy + y * hh, R = r * hh * 0.72;
      shine += `M${r1(cxP - R * 0.78)} ${r1(cyP - R * 0.18)} Q${r1(cxP - R * 0.56)} ${r1(cyP - R * 0.84)} ${r1(cxP + R * 0.14)} ${r1(cyP - R * 0.88)} `;
    }
    inner += `<path d="${shine}" stroke="#fff" stroke-width="4.2" fill="none" opacity="0.72" stroke-linecap="round"/>`;

    // ---- Floating Puff-Cloud Mittens (Strong: giant booming thunder-fists!) ----
    for (const sd of [-1, 1]) {
      const mx = Math.max(24, Math.min(176, 100 + sd * (hw * 0.94 + (s >= 1 ? 10 + 4 * s : 6))));
      const my = cy + hh * (s >= 1 ? 0.36 : 0.44);
      const R = (baby ? 10 : 12 + 1.5 * g) + 3.5 * s;
      front += circ(mx - sd * R * 0.32, my - R * 0.15, R * 0.76, fillLine(c.body, c.dark, 3));
      front += circ(mx + sd * R * 0.18, my + R * 0.16, R, fillLine(s >= 1 ? e.gold : c.body, c.dark, 3));
      if (s >= 1 && !baby) front += bolt(mx + sd * 2, my + 2, 13 + 3 * s, sd * 14, e.a, e.line);
    }

    return {
      f, shapes, back, inner, front, neck: cy + hh * 0.74,
      face: { x: 100, y: cy + hh * 0.08, gap: hw * 0.34, r: [13.5, 13.5, 13][g], style: 'iris', iris: '#7f62ff', cheek: '#ffaa5e', mouth: 'tiny', my: cy + hh * 0.48 },
      hat: { x: 100, y: topY + hh * 0.24, s: hw / 54 }, gem: { x: 100, y: cy - hh * 0.48 },
    };
  },

  // -------------------------------------------------------------------
  // 9. SNOWL (Ice — Snowy Owl / Arctic Frost-Falcon / Winter Sage)
  // Regal perched storybook owl: continuous feathered owl silhouette,
  // heart-shaped snow-white facial disc, layered scalloped breast feathers,
  // expressive ear plumes, tucked or swooping frost-tipped wings!
  // -------------------------------------------------------------------
  snowl(k, c, e) {
    const { g, s, i, a } = k;
    const baby = g === 0;
    const W = 1 + 0.14 * s - 0.1 * a - 0.04 * i;
    const hw = (baby ? 49 : [49, 44, 46][g]) * W;
    const hh = baby ? 45 : [45, 40, 42][g];
    const botY = baby ? 176 : 172 - 4 * a;
    const topY = baby ? 88 : [88, 56, 44][g] - 4 * i - 2 * a + 4 * s;
    const hy = topY + hh * 0.92;
    const midW = (baby ? 50 : [50, 46, 52][g]) * W;
    const botW = (baby ? 46 : [46, 44, 50][g]) * W;
    const f = { hx: 100, hy, hw, hh, top: topY, spanX: Math.max(hw, midW + 14), midY: (topY + botY) * 0.54 };

    // Sculpted owl silhouette with integrated feathered ear-plumes!
    const tH = baby ? 10 : fit(topY, 12 + 6 * g + 10 * i + 6 * s, 8);
    const tOut = 4 + 12 * a + 6 * s;
    const owlD = `M${pt([100 - hw * 0.98, hy])}` +
      ` C${pt([100 - hw, hy - hh * 0.58])} ${pt([100 - hw * 0.92, topY + 12])} ${pt([100 - hw * 0.72 - tOut, topY - tH])}` +
      ` L${pt([100 - hw * 0.32, topY + 4])} Q${pt([100, topY - 4])} ${pt([100 + hw * 0.32, topY + 4])}` +
      ` L${pt([100 + hw * 0.72 + tOut, topY - tH])}` +
      ` C${pt([100 + hw * 0.92, topY + 12])} ${pt([100 + hw, hy - hh * 0.58])} ${pt([100 + hw * 0.98, hy])}` +
      ` C${pt([100 + midW * 1.06, (hy + botY) * 0.52])} ${pt([100 + botW * 0.85, botY])} ${pt([100, botY])}` +
      ` C${pt([100 - botW * 0.85, botY])} ${pt([100 - midW * 1.06, (hy + botY) * 0.52])} ${pt([100 - hw * 0.98, hy])}Z`;
    const shapes = [`<path d="${owlD}"/>`];
    let back = '', inner = '', front = '';

    // ---- Smart: Floating Crystalline Snowflake Mandala Halo behind head! ----
    if (i >= 1 && !baby) {
      const mR = hw * (1.12 + 0.16 * i);
      let d = '';
      for (let ang = 0; ang < 180; ang += 30) {
        const t = rad(ang);
        d += `M${r1(100 - Math.cos(t) * mR)} ${r1(hy - Math.sin(t) * mR)} L${r1(100 + Math.cos(t) * mR)} ${r1(hy + Math.sin(t) * mR)} `;
      }
      back += `<path d="${d}" stroke="${e.line}" stroke-width="4.5" stroke-linecap="round" opacity="0.32"/>`;
      back += `<path d="${d}" stroke="${e.a}" stroke-width="2.4" stroke-linecap="round" opacity="0.9"/>`;
      back += circ(100, hy, mR * 0.76, `fill="none" stroke="${e.a}" stroke-width="2.6" opacity="0.85"`);
    }

    // ---- Fanned frosted tail feathers (forked falcon tail when Fast!) ----
    for (const dx of a >= 1 ? [-14, 14] : [-12, 0, 12]) {
      back += `<g transform="translate(${100 + dx} ${r1(botY - 8)}) rotate(${180 - dx * (1.5 + 0.6 * a)})"><path d="${leafD(18 + 5 * g + 10 * a, 0.3)}" ${fillLine(c.deep, c.dark, 2.8)}/></g>`;
    }

    // ---- Cute golden owl talon feet ----
    for (const sd of [-1, 1]) {
      const fx = 100 + sd * (baby ? 18 : 19 + 3 * s);
      back += `<path d="M${r1(fx)} ${r1(botY - 6)} L${r1(fx)} 181" stroke="${e.beakLine}" stroke-width="10" stroke-linecap="round"/><path d="M${r1(fx)} ${r1(botY - 6)} L${r1(fx)} 181" stroke="${e.beak}" stroke-width="5.5" stroke-linecap="round"/>`;
      for (const dx of [-8, 0, 8]) {
        front += `<path d="M${r1(fx)} 181 L${r1(fx + dx)} 186" stroke="${e.beakLine}" stroke-width="7" stroke-linecap="round"/><path d="M${r1(fx)} 181 L${r1(fx + dx)} 186" stroke="${e.beak}" stroke-width="3.8" stroke-linecap="round"/>`;
      }
    }

    // ---- Heart-shaped Snowy Face Disc + Scalloped Winter Breast Plumage ----
    const gap = hw * 0.39, eyeY = hy - hh * 0.04, r = [13.5, 13, 12.5][g];
    for (const sd of [-1, 1]) inner += circ(100 + sd * gap, eyeY, r * 1.56, `fill="${c.belly}"`);
    inner += ell(100, eyeY + r * 0.6, gap * 0.8, r * 0.9, `fill="${c.belly}"`);
    const chestTop = hy + hh * 0.56;
    const chestH = botY - chestTop - 4;
    if (chestH > 12) {
      const cw = botW * 0.68, cy = chestTop + chestH * 0.5;
      inner += ell(100, cy, cw, chestH * 0.54, `fill="${e.a}"`);
      let sc = '';
      for (let row = 0; row < (baby ? 2 : 3); row++) {
        const y = cy - chestH * 0.24 + row * chestH * 0.24;
        for (let x = -cw * 0.58 + (row % 2) * 7; x <= cw * 0.58; x += 14) {
          sc += `M${r1(100 + x - 5.5)} ${r1(y)} Q${r1(100 + x)} ${r1(y + 6.5)} ${r1(100 + x + 5.5)} ${r1(y)} `;
        }
      }
      inner += `<path d="${sc}" stroke="${e.line}" stroke-width="2.2" fill="none" opacity="0.58" stroke-linecap="round"/>`;
      // Strong: Crystalline Frost-Plate Breast Armour!
      if (s >= 1 && !baby) {
        const ay = chestTop + 8;
        inner += `<path d="M${r1(100 - cw * 0.95)} ${r1(ay)} L100 ${r1(ay + 18 + 5 * s)} L${r1(100 + cw * 0.95)} ${r1(ay)} L${r1(100 + cw * 0.72)} ${r1(ay - 12)} L100 ${r1(ay - 2)} L${r1(100 - cw * 0.72)} ${r1(ay - 12)}Z" ${fillLine(e.b, e.line, 2.4)}/>`;
      }
    }

    // ---- Feathered Owl Wings (Swooping spread frost-blades when Fast; broad armoured wings when Strong!) ----
    for (const sd of [-1, 1]) {
      const sh = [100 + sd * (midW * 0.88), baby ? hy + hh * 0.36 : hy + hh * 0.68];
      if (baby) {
        front += ell(sh[0], sh[1] + 6, 11, 19, `${fillLine(c.deep, c.dark, 3.2)} transform="rotate(${-sd * 22} ${r1(sh[0])} ${r1(sh[1] + 6)})"`);
      } else if (a >= 1) {
        // Dramatic spread diving-falcon wings with icicle primaries!
        const tip = [Math.max(8, Math.min(192, sh[0] + sd * (34 + 14 * a))), sh[1] - 10 - 10 * a];
        const low = [sh[0] + sd * 14, sh[1] + 32];
        back += `<path d="M${pt(sh)} Q${pt([sh[0] + sd * 24, sh[1] - 20])} ${pt(tip)} Q${pt([tip[0] - sd * 8, sh[1] + 22])} ${pt(low)} L${pt([sh[0] - sd * 6, sh[1] + 24])}Z" ${fillLine(c.deep, c.dark, 3.2)}/>`;
        back += `<path d="M${pt([sh[0] + sd * 6, sh[1] + 2])} Q${pt([tip[0] - sd * 10, tip[1] + 12])} ${pt([tip[0] - sd * 4, tip[1] + 6])}" stroke="${e.a}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
        for (const t of [0.55, 0.78, 0.96]) {
          const p = lerp(low, tip, t);
          back += crystal(p[0], p[1], 12 + 4 * a, sd * (115 - 15 * t), e.a, e.line);
        }
      } else {
        const wl = 36 + 8 * g + 6 * s;
        const p2 = [100 + sd * (midW + 6 + 6 * s), Math.min(176, sh[1] + wl)];
        const ctrl = [100 + sd * (midW + 18 + 6 * s), sh[1] + wl * 0.44];
        front += `<path d="${taperD(sh, ctrl, p2, t => (16 + 5 * s) * (0.58 + 0.72 * Math.sin(Math.PI * Math.min(1, t * 1.04))))}" ${fillLine(c.deep, c.dark, 3.2)}/>`;
        front += `<path d="M${pt(lerp(sh, p2, 0.36))} q${r1(sd * 6)} 6 ${r1(sd * 4)} 14 M${pt(lerp(sh, p2, 0.56))} q${r1(sd * 6)} 6 ${r1(sd * 3)} 13" stroke="${c.dark}" stroke-width="2" fill="none" opacity="0.4"/>`;
        for (const [dx, h] of [[-4, 10], [2, 14], [7, 10]]) front += crystal(p2[0] + sd * dx * 0.5, p2[1] - 4, h + 2 * i + 2 * s, 180 + sd * dx, e.a, e.line);
      }
    }

    return {
      f, shapes, back, inner, front, neck: baby ? hy + hh * 0.56 : hy + hh * 0.82,
      face: { x: 100, y: eyeY, gap, r, style: 'owl', mouth: 'beak', beak: e.beak, beakLine: e.beakLine, skin: c.belly },
      hat: { x: 100, y: topY + hh * 0.24, s: hw / 48 }, gem: { x: 100, y: topY + hh * 0.34 },
    };
  },

  // -------------------------------------------------------------------
  // 10. FLURRY (Ice — Woolly Himalayan Yeti / Snow-Bear Cub)
  // Completely distinct huggable snow-bear/yeti silhouette with fluffy
  // rounded ears, shaggy shoulder wool, glacier-crystal pauldrons (Strong),
  // alpine ice-blade skates (Fast), and aurora frost-shaman mane (Smart)!
  // -------------------------------------------------------------------
  flurry(k, c, e) {
    const { g, s, i, a } = k;
    const baby = g === 0;
    const W = 1 + 0.16 * s - 0.08 * a - 0.04 * i;
    const hw = (baby ? 50 : [50, 48, 52][g]) * W;
    const hh = baby ? 44 : [44, 42, 46][g];
    const botY = baby ? 178 : 172 - 5 * a + 2 * s;
    const topY = baby ? 90 : [90, 58, 44][g] - 3 * a - 4 * i + 4 * s;
    const hy = topY + hh * 0.96;
    const bodyRx = (baby ? 52 : [52, 50, 56][g]) * W;
    const bodyCy = (topY + botY) * 0.52;
    const bodyRy = (botY - topY) * 0.5;
    const f = { hx: 100, hy, hw, hh, top: topY, spanX: bodyRx + 16, midY: bodyCy };

    // Continuous shaggy snow-bear/yeti silhouette (broad woolly mound, not two circles!)
    const shapes = [`<path d="${fuzzD(100, bodyCy, bodyRx, bodyRy, 20, baby ? 5 : 6.5, a >= 1)}"/>`];
    let back = '', inner = '', front = '';

    // ---- Cute round fuzzy bear/yeti ears ----
    for (const sd of [-1, 1]) {
      const ex = 100 + sd * (hw * 0.74);
      const ey = topY + hh * 0.34;
      back += circ(ex, ey, 13 + 2 * g, fillLine(c.body, c.dark, 3.2));
      back += circ(ex, ey + 1, 7 + g, `fill="${mix(c.body, '#3d5a85', 0.45)}"`);
    }

    // ---- Ice Crystal Horns / Aurora Crown / Glacier Pauldrons ----
    const cf = '#f4feff', cl = '#2f6f9f';
    if (!baby) {
      if (i >= 1) {
        // Floating Crown of Faceted Aurora Ice-Crystals!
        for (const [rot, h] of [[-46, 15], [-22, 20], [0, 26], [22, 20], [46, 15]]) {
          const t = rad(rot);
          back += crystal(100 + Math.sin(t) * hw * 0.76, topY + 12 - Math.cos(t) * 6, h + 6 * i, rot, rot ? cf : '#c7eaff', cl);
        }
      } else {
        // Curved glacier horns
        for (const sd of [-1, 1]) back += crystal(100 + sd * hw * 0.44, topY + 10, 18 + 6 * g + 6 * s, sd * (24 + 26 * a), cf, cl);
      }
      if (s >= 1) {
        // Massive glacier shoulder pauldrons!
        for (const sd of [-1, 1]) {
          const sx = 100 + sd * (bodyRx * 0.94), sy = hy + hh * 0.56;
          back += crystal(sx, sy, 22 + 8 * s, sd * 28, cf, cl);
          back += crystal(sx + sd * 8, sy + 10, 16 + 5 * s, sd * 56, '#c7eaff', cl);
        }
      }
    }

    // ---- Big Snow-Shoe Yeti Feet (with gleaming ice-skate blades on Fast!) ----
    for (const sd of [-1, 1]) {
      const fx = 100 + sd * (baby ? 22 : 24 + 5 * s + 3 * a);
      const fw = 17 + 3 * s - 2 * a;
      if (a >= 1 && !baby) {
        // Alpine ice-skate blades!
        back += `<path d="M${r1(fx - fw)} 188 L${r1(fx + fw + sd * 8)} 188 Q${r1(fx + fw + sd * 14)} 187 ${r1(fx + fw + sd * 12)} 180" fill="none" stroke="${cl}" stroke-width="5" stroke-linecap="round"/>`;
        back += `<path d="M${r1(fx - fw)} 188 L${r1(fx + fw + sd * 8)} 188" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`;
      }
      front += `<rect x="${r1(fx - fw)}" y="173" width="${r1(fw * 2)}" height="14" rx="7" ${fillLine(c.deep, c.dark, 3)}/>`;
      front += `<path d="M${r1(fx - fw * 0.35)} 179 v6 M${r1(fx + fw * 0.35)} 179 v6" stroke="${c.dark}" stroke-width="2" opacity="0.5"/>`;
    }

    // ---- Slate-Blue Frost Face Mask, Woolly Beard/Belly & Fur Tufts ----
    const patch = mix(c.body, '#3d5a85', 0.52);
    inner += ell(100, hy + hh * 0.14, hw * 0.62, hh * 0.54, `fill="${patch}"`);
    inner += ell(100, botY - bodyRy * 0.44, bodyRx * 0.62, bodyRy * 0.42, `fill="${c.belly}"`);
    if (i >= 1 && !baby) {
      // Cozy frosted shaman collar ruff!
      inner += `<path d="${fuzzD(100, hy + hh * 0.86, bodyRx * 0.84, 15 + 3 * i, 12, 5)}" fill="${cf}" stroke="${cl}" stroke-width="2"/>`;
    }
    let fur = '';
    for (const [x, y] of [[-0.64, -0.22], [0.64, -0.2], [-0.58, 0.36], [0.58, 0.36]]) {
      fur += `M${r1(100 + x * bodyRx - 4)} ${r1(bodyCy + y * bodyRy + 3)} l4 -7 l4 7 `;
    }
    inner += `<path d="${fur}" stroke="${c.deep}" stroke-width="2.5" fill="none" opacity="0.5" stroke-linejoin="round"/>`;

    // ---- Big Fuzzy Yeti Arms (Strong: giant glacier fists; Fast: crystal ice-blade gauntlets!) ----
    for (const sd of [-1, 1]) {
      const sh = [100 + sd * (bodyRx * 0.88), hy + hh * 0.54];
      if (baby) {
        front += ell(sh[0], sh[1] + 6, 11, 15, `${fillLine(c.body, c.dark, 3.2)} transform="rotate(${-sd * 28} ${r1(sh[0])} ${r1(sh[1] + 6)})"`);
      } else if (s >= 1) {
        const fist = [sh[0] + sd * (18 + 6 * s), sh[1] + 18 - 6 * s];
        front += limb(sh, fist, 17 + 4 * s, 19 + 4 * s, c.body, c.dark, [sh[0] + sd * 14, sh[1] + 14], c.light);
        front += `<path d="${fuzzD(fist[0], fist[1], 14 + 3 * s, 13 + 3 * s, 10, 3)}" ${fillLine(cf, cl, 2.8)}/>`;
      } else if (a >= 1) {
        const hand = [sh[0] + sd * (18 + 8 * a), sh[1] + 22 - 4 * a];
        front += limb(sh, hand, 12, 10, c.body, c.dark);
        front += crystal(hand[0], hand[1], 18 + 6 * a, sd * 130, cf, cl);
      } else {
        const hand = [sh[0] + sd * 14, sh[1] + 26];
        front += limb(sh, hand, 14, 13, c.body, c.dark, [sh[0] + sd * 8, sh[1] + 14], c.light);
      }
    }

    return {
      f, shapes, back, inner, front, neck: hy + hh * 0.78,
      face: { x: 100, y: hy + hh * 0.04, gap: hw * 0.31, r: [12.5, 12, 11.5][g], style: 'iris', iris: '#45b4e6', cheek: '#c9a8ff', nose: 'dot', ny: hy + hh * 0.3, mouth: 'fang', my: hy + hh * 0.45, skin: patch },
      hat: hatOn(f, 0.16, 0.94), gem: { x: 100, y: topY + hh * 0.32 },
    };
  },

  // -------------------------------------------------------------------
  // 11. PEBBIT (Rock — Faceted Moss-Golem / Amethyst Guardian)
  // Completely redesigned sculpted geometric faceted boulder body
  // catching warm top-left light and cool stone shadows, lush velvet
  // moss mantle, cathedral amethyst spires, & orbiting levitating rune
  // stones on Smart!
  // -------------------------------------------------------------------
  pebbit(k, c, e) {
    const { g, s, i, a } = k;
    const baby = g === 0;
    const W = 1 + 0.16 * s - 0.08 * a - 0.04 * i;
    const rx = (baby ? 54 : [54, 52, 58][g]) * W;
    const ry = (baby ? 46 : [46, 48, 54][g]) * (1 + 0.05 * a);
    const botY = baby ? 176 : 168 - 6 * a + 2 * s;
    const cy = botY - ry * 0.96;
    const topY = cy - ry;
    const hy = baby ? cy - 2 : cy - ry * 0.16;
    const hw = rx * 0.92, hh = ry * 0.72;
    const f = { hx: 100, hy, hw, hh, top: topY, spanX: rx + 20, midY: cy };

    // Sculpted faceted stone boulder silhouette (sharper meteor-arrowhead when Fast!)
    const angular = a >= 1 ? 0.1 : 0.2;
    const shapes = [`<path d="${rockD(100, cy, rx, ry, a >= 1 ? 45 : 0, angular)}"/>`];
    let back = '', inner = '', front = '';

    // ---- Amethyst Crystal Outcrops! ----
    const cf = e.b, ca = e.a, cl = e.line;
    if (baby) {
      back += crystal(100 + rx * 0.36, topY + 12, 18, 24, cf, cl);
    } else {
      if (i >= 1) {
        // Cathedral amethyst crown!
        back += crystal(100, topY + 10, 32 + 10 * i, 0, ca, cl);
        back += crystal(100 - 18, topY + 14, 22 + 5 * i, -26, cf, cl);
        back += crystal(100 + 18, topY + 14, 22 + 5 * i, 26, cf, cl);
      } else {
        back += crystal(100 + rx * 0.34, topY + 12, 22 + 5 * g, 22, cf, cl);
        back += crystal(100 + rx * 0.56, topY + 22, 15 + 3 * g, 48, ca, cl);
      }
      if (s >= 1) {
        // Massive Fortress Shoulder Boulders + towering back crystal spires!
        for (const sd of [-1, 1]) {
          const sx = 100 + sd * (rx * 0.88), sy = cy - ry * 0.24;
          back += crystal(sx + sd * 4, sy - 6, 24 + 8 * s, sd * 28, cf, cl);
          back += `<path d="${rockD(sx, sy + 12, 18 + 5 * s, 16 + 4 * s, sd * 20, 0.16)}" ${fillLine(c.deep, c.dark, 3.2)}/>`;
        }
      }
      if (a >= 1) {
        // Swept aerodynamic crystal wing-fins!
        for (const sd of [-1, 1]) {
          back += crystal(100 + sd * rx * 0.9, cy - 8, 24 + 10 * a, sd * (72 + 10 * a), ca, cl);
          back += crystal(100 + sd * rx * 0.85, cy + 12, 18 + 7 * a, sd * (98 + 8 * a), cf, cl);
        }
      }
    }

    // ---- Sturdy Carved Block-Stone Feet ----
    for (const sd of [-1, 1]) {
      const fx = 100 + sd * (baby ? 22 : 24 + 5 * s + 3 * a);
      const fw = 16 + 3 * s - 2 * a;
      if (!baby) back += `<rect x="${r1(fx - fw * 0.65)}" y="${r1(botY - 14)}" width="${r1(fw * 1.3)}" height="${r1(184 - botY + 10)}" rx="5" ${fillLine(c.deep, c.dark, 3)}/>`;
      front += `<rect x="${r1(fx - fw)}" y="173" width="${r1(fw * 2)}" height="14" rx="5" ${fillLine(c.deep, c.dark, 3)}/>`;
      front += `<path d="M${r1(fx - fw + 5)} 177 h${r1(fw * 2 - 10)}" stroke="${c.light}" stroke-width="2" opacity="0.45" stroke-linecap="round"/>`;
    }

    // ---- Crisp Geometric Stone Facets + Moss Mantle + Carved Runes (Smart!) ----
    // Upper-left bright chamfer facet
    inner += `<polygon points="${r1(100 - rx * 0.85)},${r1(cy - ry * 0.3)} ${r1(100 - rx * 0.15)},${r1(cy - ry * 0.98)} ${r1(100 + rx * 0.4)},${r1(cy - ry * 0.68)} ${r1(100 - rx * 0.25)},${r1(cy - ry * 0.15)}" fill="${c.light}" opacity="0.45"/>`;
    // Lower-right deep bevel facet
    inner += `<polygon points="${r1(100 + rx * 0.92)},${r1(cy + ry * 0.05)} ${r1(100 + rx * 0.25)},${r1(cy + ry * 0.28)} ${r1(100 - rx * 0.1)},${r1(cy + ry * 0.98)} ${r1(100 + rx * 0.72)},${r1(cy + ry * 0.75)}" fill="${c.deep}" opacity="0.32"/>`;
    // Stone brow ledge & weathered fissure
    const eyeY = hy + hh * 0.06, r = [12, 11.5, 11][g];
    inner += `<path d="M${r1(100 - hw * 0.62)} ${r1(eyeY - r - 5)} Q100 ${r1(eyeY - r - 12)} ${r1(100 + hw * 0.62)} ${r1(eyeY - r - 5)} L${r1(100 + hw * 0.56)} ${r1(eyeY - r + 2)} Q100 ${r1(eyeY - r - 3)} ${r1(100 - hw * 0.56)} ${r1(eyeY - r + 2)}Z" fill="${c.deep}" opacity="0.72"/>`;
    inner += `<path d="M${r1(100 + rx * 0.44)} ${r1(cy + ry * 0.18)} l-7 10 l6 7 l-5 9" stroke="${c.dark}" stroke-width="2.4" fill="none" opacity="0.45" stroke-linejoin="round"/>`;
    // Lush velvet green moss patch draped over top-left shoulder!
    if (!baby) {
      inner += `<path d="${fuzzD(100 - rx * 0.34, topY + 12, rx * 0.42, 13, 10, 4.5)}" ${fillLine(e.moss, e.mossLine, 2.2)}/>`;
      inner += `<path d="${fuzzD(100 - rx * 0.36, topY + 9, rx * 0.26, 7, 8, 2.5)}" fill="${e.mossHi}" opacity="0.65"/>`;
    }
    // Smart: glowing carved ancient runes etched on its stone belly!
    if (i >= 1 && !baby) {
      const ry0 = cy + ry * 0.5;
      inner += `<path d="M100 ${r1(ry0 - 9)} L109 ${r1(ry0)} L100 ${r1(ry0 + 9)} L91 ${r1(ry0)}Z M80 ${r1(ry0)} h-8 M120 ${r1(ry0)} h8" fill="none" stroke="${e.gem}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
    }

    // ---- Heavy Boulder Hammer-Fists (or hovering levitating rune-stones on Smart!) ----
    for (const sd of [-1, 1]) {
      const sh = [100 + sd * (rx * 0.88), cy + ry * 0.16];
      if (baby) {
        front += `<path d="${rockD(sh[0] + sd * 4, sh[1] + 6, 12, 13, sd * 12)}" ${fillLine(c.body, c.dark, 3)}/>`;
      } else if (s >= 1) {
        // Giant faceted granite hammer-gauntlets!
        const fist = [Math.max(24, Math.min(176, sh[0] + sd * (16 + 5 * s))), sh[1] + 12 - 4 * s];
        front += limb(sh, fist, 14 + 3 * s, 13 + 3 * s, c.deep, c.dark);
        front += `<path d="${rockD(fist[0], fist[1], 15 + 3.5 * s, 14 + 3 * s, sd * 18, 0.14)}" ${fillLine(c.body, c.dark, 3.2)}/>`;
        front += crystal(fist[0] + sd * 4, fist[1] - 6, 12 + 3 * s, sd * 22, ca, cl);
      } else {
        const fist = [sh[0] + sd * (14 + 4 * a), sh[1] + 22];
        front += limb(sh, fist, 11, 10, c.body, c.dark);
        front += `<path d="${rockD(fist[0], fist[1], 11, 10, sd * 10)}" ${fillLine(c.body, c.dark, 3)}/>`;
      }
    }
    // Smart: Levitating Orbiting Crystal Stones!
    if (i >= 1 && !baby) {
      const stones = i >= 2 ? [[-1.18, -0.52], [1.22, -0.34], [-1.14, 0.42], [1.14, 0.46]] : [[-1.16, -0.44], [1.18, -0.26]];
      for (const [dx, dy] of stones) {
        const sx = Math.max(10, Math.min(190, 100 + dx * rx)), sy = cy + dy * ry;
        front += `<path d="${rockD(sx, sy, 8.5, 7.5, dx * 25, 0.16)}" ${fillLine(c.body, c.dark, 2.4)}/>`;
        front += circ(sx, sy, 2.6, `fill="${e.gem}"`);
      }
    }

    return {
      f, shapes, back, inner, front, neck: cy + ry * 0.54,
      face: { x: 100, y: eyeY, gap: hw * 0.34, r, style: 'dark', mouth: 'tongue', my: hy + hh * 0.5 },
      hat: hatOn(f, 0.18, 0.94), gem: { x: 100, y: topY + hh * 0.32 },
    };
  },

  // -------------------------------------------------------------------
  // 12. DIGBY (Rock — Gem-Finder Star-Mole / Burrow Miner)
  // Completely redesigned cozy mound-shaped mole body wider at base,
  // velvety snout with rosy nose & happy buck-teeth, cute tucked ears,
  // signature curved giant digging shovel-claws, & miner headlamp gem!
  // -------------------------------------------------------------------
  digby(k, c, e) {
    const { g, s, i, a } = k;
    const baby = g === 0;
    const W = 1 + 0.14 * s - 0.08 * a - 0.04 * i;
    const hw = (baby ? 46 : [46, 44, 46][g]) * (1 + 0.04 * s + 0.04 * i - 0.04 * a);
    const hh = baby ? 44 : [44, 40, 42][g];
    const botY = 180;
    const topY = baby ? 90 : [90, 58, 46][g] - 4 * a - 3 * i + 4 * s;
    const hy = topY + hh * 0.94;
    const botW = (baby ? 54 : [54, 54, 60][g]) * W;
    const midW = (baby ? 50 : [50, 48, 54][g]) * W;
    const f = { hx: 100, hy, hw, hh, top: topY, spanX: Math.max(hw, botW) + 18, midY: (topY + botY) * 0.56 };

    // Sturdy cozy mound-shaped burrower body!
    const bodyD = pearD(100, topY, botY, hw * 0.92, midW, botW, 0.56);
    const shapes = [`<path d="${bodyD}"/>`];
    let back = '', inner = '', front = '';

    // ---- Cute little rounded mole ears (swept back tuft-ears when Fast!) ----
    for (const sd of [-1, 1]) {
      const ex = 100 + sd * (hw * 0.8);
      const ey = topY + hh * 0.58;
      if (a >= 1 && !baby) {
        back += `<path d="M${pt([ex, ey - 6])} L${pt([ex + sd * (14 + 5 * a), ey - 14 - 4 * a])} L${pt([ex + sd * 4, ey + 8])}Z" ${fillLine(c.body, c.dark, 3)}/>`;
      } else {
        back += circ(ex, ey, 9.5 + g, fillLine(c.body, c.dark, 3));
        back += circ(ex, ey, 4.5, 'fill="#ff9fb2" opacity="0.75"');
      }
    }

    // ---- Miner Crystal Headlamp / Helmet Ridge (Strong) / Glowing Lantern Beam (Smart!) ----
    const cf = e.b, ca = e.a, cl = e.line;
    if (i >= 1 && !baby) {
      // Soft glowing headlamp light cone & giant prism crystal!
      back += `<path d="M100 ${r1(topY + 4)} L${r1(100 - 34 - 8 * i)} ${r1(topY - 34)} L${r1(100 + 34 + 8 * i)} ${r1(topY - 34)}Z" fill="#fff6b8" opacity="0.32"/>`;
      back += crystal(100, topY + 10, 24 + 8 * i, 0, '#ffe875', '#b88600');
      back += crystal(100 - 15, topY + 14, 15 + 3 * i, -28, ca, cl);
      back += crystal(100 + 15, topY + 14, 15 + 3 * i, 28, ca, cl);
    } else if (s >= 1 && !baby) {
      // Rugged stone miner-helmet crest + heavy crystal horn!
      back += `<path d="M${r1(100 - hw * 0.65)} ${r1(topY + 24)} Q100 ${r1(topY - 12 - 4 * s)} ${r1(100 + hw * 0.65)} ${r1(topY + 24)}Z" ${fillLine(c.deep, c.dark, 3.2)}/>`;
      back += crystal(100, topY + 8, 22 + 6 * s, 0, cf, cl);
    } else {
      back += crystal(100, topY + 10, baby ? 16 : 20 + 5 * g, 0, cf, cl);
    }

    // ---- Little wagging mole tail ----
    const tb = [100 + botW * 0.68, 170];
    back += `<path d="${taperD(tb, [tb[0] + 16, tb[1] + 4], [tb[0] + 22 + 8 * a, tb[1] - 10], 9, 3)}" ${fillLine('#ff9fb2', c.dark, 2.8)}/>`;

    // ---- Rosy mole feet ----
    for (const sd of [-1, 1]) {
      const fx = 100 + sd * (baby ? 22 : 25 + 4 * s + 3 * a);
      front += ell(fx + sd * 3, 182, 16 + 2 * s - a, 7.5, fillLine('#ff9fb2', c.dark, 3));
      for (const dx of [-5, 0, 5]) front += `<path d="M${r1(fx + sd * 3 + dx - 1.5)} 185 L${r1(fx + sd * 3 + dx)} 190 L${r1(fx + sd * 3 + dx + 1.5)} 185Z" ${fillLine('#fff7e6', c.dark, 1.5)}/>`;
    }

    // ---- Velvety snout, pale tummy & soft fur strokes ----
    const noseY = hy + hh * 0.24;
    inner += ell(100, noseY + 8, hw * 0.42, hh * 0.26, `fill="${c.belly}"`);
    inner += ell(100, (hy + hh * 0.8 + botY) * 0.5, botW * 0.6, (botY - hy - hh * 0.6) * 0.48, `fill="${c.belly}"`);
    if (i >= 1 && !baby) {
      // Crystal prism collar around neck
      for (const dx of [-18, 0, 18]) inner += crystal(100 + dx, hy + hh * 0.92, 11 + 2 * i, 180 + dx * 0.8, ca, cl);
    }
    inner += `<path d="M${pt([100 - hw * 0.58, hy - hh * 0.28])} l5 -5 M${pt([100 + hw * 0.58, hy - hh * 0.34])} l-5 -5" stroke="${c.dark}" stroke-width="2.4" opacity="0.35" stroke-linecap="round"/>`;

    // ---- Signature Giant Curved Digging Shovel-Claws! ----
    for (const sd of [-1, 1]) {
      const px = Math.max(26, Math.min(174, 100 + sd * (midW * 0.78 + (s >= 1 ? 5 + 3 * s : 2))));
      const py = hy + hh * (baby ? 0.58 : 0.84);
      const pawRx = (baby ? 12 : 13.5 + 1.8 * g) + 4 * s - a;
      const pawRy = (baby ? 10 : 11.5 + g) + 2.5 * s;
      const clawLen = (baby ? 9 : 12 + 3 * g) + 6 * s + 9 * a;
      const clawCol = s >= 1 ? e.a : a >= 1 ? '#e2f0ff' : '#fff6e8';
      const clawLine = s >= 1 ? cl : c.dark;
      // 3 dramatic curved digging blades!
      for (let j = -1; j <= 1; j++) {
        const ang = rad(sd * (22 + j * 24 + 14 * a));
        const bx = px + sd * (pawRx * 0.45) + j * 4 * sd;
        const by = py + pawRy * 0.45;
        const tipX = Math.max(8, Math.min(192, bx + Math.sin(ang) * clawLen));
        const tipY = Math.min(186, by + Math.cos(ang) * clawLen);
        front += `<path d="${taperD([bx, by], [bx + sd * 4, (by + tipY) * 0.55], [tipX, tipY], 7.5 + 2 * s - a, 1.5)}" ${fillLine(clawCol, clawLine, 2.4)}/>`;
      }
      front += ell(px, py, pawRx, pawRy, fillLine('#ff9fb2', c.dark, 3));
      // Strong: crystalline drill-armour knuckle plate!
      if (s >= 1 && !baby) front += ell(px, py - 2, pawRx * 0.62, pawRy * 0.5, fillLine(e.b, cl, 2.2));
    }

    return {
      f, shapes, back, inner, front, neck: baby ? hy + hh * 0.56 : hy + hh * 0.88,
      face: { x: 100, y: hy - hh * 0.08, gap: hw * 0.34, r: [10, 9.5, 9.5][g], style: 'bead', nose: 'pink', ny: noseY, mouth: 'teeth', my: noseY + 12 },
      hat: hatOn(f, 0.16, 0.94), gem: { x: 100, y: topY + hh * 0.4 },
    };
  },
};

// ---------- Expressive Storybook Faces ----------
// Upgraded multi-layered storybook eyes with upper lash weight, 2-tone luminous iris,
// dual catchlights (and starry sparkle when Smart!), plus all 6 moods.
function eyeMarkup(F, ex, ey, r, sd, mood, k) {
  const skin = F.skin || F.body;
  let e = `<g transform="translate(${r1(ex)} ${r1(ey)})">`;
  if (F.style === 'iris') {
    const irisHi = shade(F.iris, 0.42);
    const irisDk = shadowOf(F.iris, 0.16);
    e += circ(0, 0, r, `fill="#fff" stroke="${INK}" stroke-width="2.6"`) +
         circ(sd * 0.8, 0.8, r * 0.72, `fill="${irisDk}"`) +
         ell(sd * 0.8, r * 0.28, r * 0.46, r * 0.28, `fill="${irisHi}" opacity="0.88"`) +
         circ(sd * 0.8, 0.4, r * 0.38, `fill="${INK}"`) +
         circ(-r * 0.26, -r * 0.28, r * 0.26, 'fill="#fff"') +
         circ(r * 0.3, r * 0.3, r * 0.13, 'fill="#fff" opacity="0.9"') +
         `<path d="M${r1(-r * 0.88)} ${r1(-r * 0.34)} Q0 ${r1(-r * 1.15)} ${r1(r * 0.88)} ${r1(-r * 0.34)}" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>`;
  } else if (F.style === 'almond') {
    const id = 'al' + (++uid);
    const d = `M${r1(-sd * r * 1.04)} ${r1(r * 0.32)} Q${r1(-sd * r * 0.12)} ${r1(-r * 1.48)} ${r1(sd * r * 1.12)} ${r1(-r * 0.38)} Q${r1(sd * r * 0.56)} ${r1(r * 1.38)} ${r1(-sd * r * 1.04)} ${r1(r * 0.32)}Z`;
    const irisHi = shade(F.iris, 0.42);
    e += `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="#fff"/>` +
         `<g clip-path="url(#${id})">${circ(sd * 1.2, 0.5, r * 0.7, `fill="${F.iris}"`)}${ell(sd * 1.2, r * 0.32, r * 0.44, r * 0.25, `fill="${irisHi}"`)}${circ(sd * 1.2, 0.5, r * 0.36, `fill="${INK}"`)}${circ(sd * 1.2 - r * 0.26, -r * 0.26, r * 0.22, 'fill="#fff"')}</g>` +
         `<path d="${d}" fill="none" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>` +
         `<path d="M${r1(sd * r * 1.02)} ${r1(-r * 0.36)} l${r1(sd * 6)} -4.5" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>`;
  } else if (F.style === 'bead') {
    e += ell(0, 0, r * 0.62, r * 0.72, `fill="${INK}"`) +
         circ(-r * 0.18, -r * 0.26, r * 0.24, 'fill="#fff"') +
         circ(r * 0.2, r * 0.26, r * 0.11, 'fill="#fff" opacity="0.82"');
  } else if (F.style === 'dark') {
    e += circ(0, 0, r * 0.94, `fill="${INK}"`) +
         ell(r * 0.08, r * 0.38, r * 0.5, r * 0.26, 'fill="#6d5c8a" opacity="0.45"') +
         circ(-r * 0.28, -r * 0.3, r * 0.34, 'fill="#fff"') +
         circ(r * 0.3, r * 0.32, r * 0.15, 'fill="#fff" opacity="0.9"');
  } else if (F.style === 'tall') {
    e += ell(0, 0, r * 0.82, r * 1.06, `fill="${INK}"`) +
         ell(0, r * 0.42, r * 0.46, r * 0.28, 'fill="#766396" opacity="0.45"') +
         ell(-r * 0.24, -r * 0.4, r * 0.3, r * 0.36, 'fill="#fff"') +
         circ(r * 0.26, r * 0.4, r * 0.15, 'fill="#fff" opacity="0.9"');
  } else if (F.style === 'owl') {
    const iris = F.iris || '#ffbe38';
    e += circ(0, 0, r, `fill="#fff" stroke="${INK}" stroke-width="2.6"`) +
         circ(0, 0, r * 0.78, `fill="${iris}"`) +
         ell(0, r * 0.32, r * 0.48, r * 0.26, `fill="${shade(iris, 0.45)}"`) +
         circ(sd * 0.6, 0.6, r * 0.42, `fill="${INK}"`) +
         circ(-r * 0.26, -r * 0.3, r * 0.23, 'fill="#fff"') +
         circ(r * 0.28, r * 0.28, r * 0.12, 'fill="#fff" opacity="0.85"');
  } else {
    e += circ(0, 0, r, `fill="#fff" stroke="${INK}" stroke-width="2.6"`) + circ(sd * 1.2, 1.2, r * 0.58, `fill="${INK}"`) + circ(sd * 1.2 - r * 0.24, -r * 0.22, r * 0.24, 'fill="#fff"');
  }
  // Smart: extra starry twinkle in the eyes!
  if (k.i >= 1 && F.style !== 'bead') e += sparkle(r * 0.28, -r * 0.22, r * 0.22, '#fff', '#fff');
  // Fast: sleek aero eye-wing accent!
  if (k.a >= 1 && F.style !== 'almond') e += `<path d="M${r1(sd * r * 0.78)} ${r1(-r * 0.46)} L${r1(sd * (r + 6 + 2 * k.a))} ${r1(-r * 0.92)}" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>`;
  if (mood === 'sleepy') e += `<path d="M${r1(-r - 2)} 1 A${r1(r + 2)} ${r1(r + 2)} 0 0 1 ${r1(r + 2)} 1Z" fill="${skin}" stroke="${INK}" stroke-width="3"/>`;
  return e + '</g>';
}

function faceMarkup(F, mood, k) {
  const { x, y, gap } = F;
  const r = F.r * (1 + 0.07 * k.i - 0.03 * k.s);
  let out = '';
  if (mood === 'sleeping') {
    out += [-1, 1].map(sd => `<path d="M${r1(x + sd * gap - r * 0.72)} ${r1(y)} Q${r1(x + sd * gap)} ${r1(y + r * 0.62)} ${r1(x + sd * gap + r * 0.72)} ${r1(y)}" stroke="${INK}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`).join('');
  } else {
    out += '<g class="eyes">' + [-1, 1].map(sd => eyeMarkup(F, x + sd * gap, y, r, sd, mood, k)).join('') + '</g>';
  }
  // Brows: worried when sad/injured, warm confident heroic brows when strong.
  const isSad = mood === 'sad' || mood === 'injured';
  if (isSad) {
    out += [-1, 1].map(sd => `<path d="M${r1(x + sd * (gap + r * 0.78))} ${r1(y - r - 5)} Q${r1(x + sd * (gap + r * 0.1))} ${r1(y - r - 7)} ${r1(x + sd * (gap - r * 0.52))} ${r1(y - r - 12)}" stroke="${INK}" stroke-width="3.8" fill="none" stroke-linecap="round"/>`).join('');
  } else if (k.s >= 1) {
    out += [-1, 1].map(sd => `<path d="M${r1(x + sd * (gap + r * 0.82))} ${r1(y - r - 9)} Q${r1(x + sd * (gap + r * 0.1))} ${r1(y - r - 8)} ${r1(x + sd * (gap - r * 0.5))} ${r1(y - r - 4)}" stroke="${INK}" stroke-width="${3.8 + k.s * 0.8}" fill="none" stroke-linecap="round"/>`).join('');
  }
  // Soft storybook rosy cheeks
  if (F.cheeks !== false && F.style !== 'owl') {
    out += [-1, 1].map(sd => ell(x + sd * (gap + r * 0.56 + 4), y + r + 5.5, 8.5, 5, `fill="${F.cheek || '#ff8fa3'}" opacity="0.52"`)).join('');
  }
  // Nose
  const ny = F.ny;
  if (F.nose === 'nostrils') out += ell(x - 5, ny, 2.2, 1.6, `fill="${INK}" opacity="0.72"`) + ell(x + 5, ny, 2.2, 1.6, `fill="${INK}" opacity="0.72"`);
  else if (F.nose === 'dot') out += ell(x, ny, 6, 4.4, `fill="${INK}"`) + circ(x - 2, ny - 1.4, 1.6, 'fill="#fff" opacity="0.82"');
  else if (F.nose === 'tri') out += `<path d="M${r1(x - 5.5)} ${r1(ny - 3)} Q${r1(x)} ${r1(ny - 4.5)} ${r1(x + 5.5)} ${r1(ny - 3)} L${r1(x)} ${r1(ny + 4)}Z" fill="${INK}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`;
  else if (F.nose === 'pink') out += ell(x, ny, 12, 8.5, fillLine('#ff98ad', '#b85a70', 2.5)) + ell(x - 3.8, ny - 2.8, 3.6, 2, 'fill="#fff" opacity="0.75"');
  // Mouth
  const my = F.my ?? y + r * 1.9, w = F.mw || 1;
  const happy = mood === 'happy', sad = isSad, asleep = mood === 'sleeping';
  const stroke = `stroke="${INK}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"`;
  if (F.mouth === 'beak') {
    out += `<path d="M${r1(x - 8.5)} ${r1(y + r * 0.64)} Q${r1(x)} ${r1(y + r * 0.48)} ${r1(x + 8.5)} ${r1(y + r * 0.64)} L${r1(x)} ${r1(y + r * 0.64 + 14.5)}Z" ${fillLine(F.beak, F.beakLine, 2.6)}/>`;
    if (happy) out += `<path d="M${r1(x - 5)} ${r1(y + r * 0.64 + 5)} Q${r1(x)} ${r1(y + r * 0.64 + 7.5)} ${r1(x + 5)} ${r1(y + r * 0.64 + 5)}" stroke="${F.beakLine}" stroke-width="1.8" fill="none"/>`;
  } else if (asleep) {
    out += ell(x, my, 4, 5, `fill="${INK}"`);
  } else if (F.mouth === 'cat') {
    out += sad ? `<path d="M${r1(x - 8)} ${r1(my + 4)} Q${r1(x)} ${r1(my - 4)} ${r1(x + 8)} ${r1(my + 4)}" ${stroke} fill="none"/>`
      : `<path d="M${r1(x - 11 * w)} ${r1(my - 3)} Q${r1(x - 5.5 * w)} ${r1(my + 5)} ${r1(x)} ${r1(my - 2)} Q${r1(x + 5.5 * w)} ${r1(my + 5)} ${r1(x + 11 * w)} ${r1(my - 3)}" ${stroke} fill="none"/>` +
        (happy ? `<path d="M${r1(x - 4.2)} ${r1(my + 2)} Q${r1(x)} ${r1(my + 11)} ${r1(x + 4.2)} ${r1(my + 2)}Z" fill="#ff6f91"/>` : '');
  } else if (F.mouth === 'tiny') {
    out += happy ? ell(x, my + 1, 5.5, 6.5, `fill="#c2405f" ${stroke}`) + ell(x, my + 4, 3.5, 2.5, 'fill="#ff8fa3"')
      : sad ? `<path d="M${r1(x - 6)} ${r1(my + 3)} Q${r1(x)} ${r1(my - 3)} ${r1(x + 6)} ${r1(my + 3)}" ${stroke} fill="none"/>`
      : ell(x, my, 3.5, 3.5, `fill="none" ${stroke}`);
  } else if (F.mouth === 'tongue' && happy) {
    const id = 'mo' + (++uid);
    const d = `M${r1(x - 13 * w)} ${r1(my - 4)} Q${r1(x)} ${r1(my + 14)} ${r1(x + 13 * w)} ${r1(my - 4)}Z`;
    out += `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="#b83b5a"/>` +
           `<g clip-path="url(#${id})">${ell(x + 2, my + 7, 8 * w, 6, 'fill="#ff8fa3"')}</g><path d="${d}" fill="none" ${stroke}/>`;
  } else if (F.mouth === 'wide') {
    out += happy ? `<path d="M${r1(x - 21)} ${r1(my - 5)} Q${r1(x)} ${r1(my + 15)} ${r1(x + 21)} ${r1(my - 5)}Z" fill="#ff6f91" ${stroke}/>`
      : sad ? `<path d="M${r1(x - 15)} ${r1(my + 5)} Q${r1(x)} ${r1(my - 6)} ${r1(x + 15)} ${r1(my + 5)}" ${stroke} fill="none"/>`
      : `<path d="M${r1(x - 19)} ${r1(my - 2)} Q${r1(x)} ${r1(my + 8)} ${r1(x + 19)} ${r1(my - 2)}" ${stroke} fill="none"/>`;
  } else {
    out += happy ? `<path d="M${r1(x - 12 * w)} ${r1(my - 4)} Q${r1(x)} ${r1(my + 10)} ${r1(x + 12 * w)} ${r1(my - 4)}Z" fill="#ff6f91" ${stroke}/>`
      : sad ? `<path d="M${r1(x - 10 * w)} ${r1(my + 4)} Q${r1(x)} ${r1(my - 6)} ${r1(x + 10 * w)} ${r1(my + 4)}" ${stroke} fill="none"/>`
      : `<path d="M${r1(x - 8 * w)} ${r1(my)} Q${r1(x)} ${r1(my + 2.5)} ${r1(x + 8 * w)} ${r1(my)}" ${stroke} fill="none"/>`;
    if (F.mouth === 'fang' && !sad) out += `<path d="M${r1(x + 3)} ${r1(my - 3)} L${r1(x + 9)} ${r1(my - 3)} L${r1(x + 6)} ${r1(my + 4)}Z" fill="#fff" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>`;
    if (F.mouth === 'teeth') out += `<rect x="${r1(x - 5)}" y="${r1(my - 3)}" width="10" height="7" rx="1.5" fill="#fff" stroke="${INK}" stroke-width="1.8"/><path d="M${r1(x)} ${r1(my - 3)} l0 7" stroke="${INK}" stroke-width="1.5"/>`;
  }
  // Injured (defeated bosses in the Boss House): crossed plaster on forehead + cheek bandage.
  if (mood === 'injured') {
    const px = x + gap * 0.55, py = y - r * 1.45;
    out += `<g transform="translate(${r1(px)} ${r1(py)}) rotate(18)">
      <rect x="-13" y="-4.5" width="26" height="9" rx="4" fill="#ffe6c7" stroke="${INK}" stroke-width="2"/>
      <rect x="-4.5" y="-4.5" width="9" height="9" fill="#fff6ea" stroke="${INK}" stroke-width="1.2"/>
    </g>
    <g transform="translate(${r1(px)} ${r1(py)}) rotate(-38)">
      <rect x="-13" y="-4.5" width="26" height="9" rx="4" fill="#ffe6c7" stroke="${INK}" stroke-width="2"/>
      <rect x="-4.5" y="-4.5" width="9" height="9" fill="#fff6ea" stroke="${INK}" stroke-width="1.2"/>
    </g>
    <g transform="translate(${r1(x - gap * 0.9)} ${r1(y + r * 1.15)}) rotate(-16)">
      <rect x="-10" y="-3.5" width="20" height="7" rx="3.5" fill="#ffe6c7" stroke="${INK}" stroke-width="1.8"/>
      <rect x="-3.5" y="-3.5" width="7" height="7" fill="#fff6ea" stroke="${INK}" stroke-width="1"/>
    </g>`;
  }
  return out;
}

// ---- Patterns, clipped to the body ----
function patternMarkup(pattern, c) {
  if (pattern === 'spots') {
    return [[68, 148, 10], [130, 156, 12], [142, 110, 8], [58, 112, 7.5], [104, 170, 7.5], [88, 86, 6.5], [120, 68, 6], [74, 62, 5.5]]
      .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c.dark}" opacity="0.28"/>`).join('');
  }
  if (pattern === 'stripes') {
    let s = '';
    for (let y = 50; y < 190; y += 26) {
      s += `<path d="M20 ${y} Q100 ${y - 14} 180 ${y}" stroke="${c.dark}" stroke-width="8" fill="none" opacity="0.24"/>`;
    }
    return s;
  }
  return '';
}

// ---------- Traits ----------
/**
 * How training shaped each growth stage, as counts: { s: strength, i: brains, a: speed }.
 * Uses creature.path (one stat id per stage grown); anything missing falls back to its best stat.
 */
export function traitsOf(cr) {
  const t = { s: 0, i: 0, a: 0 };
  const key = { strength: 's', brains: 'i', speed: 'a' };
  const stage = cr.stage || 0;
  const path = (cr.path || []).slice(0, stage);
  for (const p of path) if (key[p]) t[key[p]]++;
  for (let n = path.length; n < stage; n++) t[key[bestStat(cr)]]++;
  return t;
}

/** The creature's highest stat (ties go to its species' favourite). */
export function bestStat(cr) {
  const stats = cr.stats || (SPECIES[cr.species] || SPECIES.ember).stats;
  const lean = SPECIES[cr.species]?.stats || {};
  return STAT_IDS.reduce((best, id) => {
    const v = stats[id] || 0, bv = stats[best] || 0;
    return v > bv || (v === bv && (lean[id] || 0) > (lean[best] || 0)) ? id : best;
  }, STAT_IDS[0]);
}

// ---------- Clothes ----------
// Drawn in the creature's own 200 x 200 space, so they grow with it.
// Hats are drawn around the middle of the brim at (0, 0), pointing up.
const outline = c => mix(c, INK, 0.72);

function starPoints(cx, cy, r, inner = 0.5) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * inner : r;
    pts.push(`${(cx + Math.cos(a) * rr).toFixed(1)},${(cy + Math.sin(a) * rr).toFixed(1)}`);
  }
  return pts.join(' ');
}

const HATS = {
  party: c => `
    <g transform="rotate(-8)">
      <path d="M-24 0 L0 -64 L24 0Z" fill="${c}" stroke="${outline(c)}" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="-9" cy="-14" r="4.5" fill="#fff" opacity="0.85"/>
      <circle cx="8" cy="-27" r="4" fill="#fff" opacity="0.85"/>
      <circle cx="-3" cy="-42" r="3.5" fill="#fff" opacity="0.85"/>
      <path d="M-24 0 Q0 7 24 0" fill="none" stroke="${outline(c)}" stroke-width="3" stroke-linecap="round"/>
      <circle cy="-66" r="8" fill="#ffe066" stroke="${outline('#ffe066')}" stroke-width="2"/>
    </g>`,
  cap: c => `
    <path d="M8 -3 C30 -8 52 -6 60 3 C46 9 22 8 8 3Z" fill="${shade(c, -0.15)}" stroke="${outline(c)}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M-34 2 C-34 -36 34 -36 34 2Z" fill="${c}" stroke="${outline(c)}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M0 -26 L0 0 M-17 -20 Q-12 -10 -14 1 M17 -20 Q12 -10 14 1" fill="none" stroke="${outline(c)}" stroke-width="2" opacity="0.45"/>
    <circle cy="-27" r="4" fill="${shade(c, -0.2)}" stroke="${outline(c)}" stroke-width="2"/>`,
  flower: c => `
    <g transform="translate(26 -2)">
      <ellipse cx="-12" cy="8" rx="9" ry="4.5" fill="#5cc46a" stroke="#3b8a45" stroke-width="2" transform="rotate(-25 -12 8)"/>
      ${[0, 72, 144, 216, 288].map(a => `<circle cx="${(Math.cos((a - 90) * Math.PI / 180) * 10).toFixed(1)}" cy="${(Math.sin((a - 90) * Math.PI / 180) * 10).toFixed(1)}" r="8.5" fill="${c}" stroke="${outline(c)}" stroke-width="2"/>`).join('')}
      <circle r="7" fill="#ffd23f" stroke="#d9a400" stroke-width="2"/>
    </g>`,
  wizard: c => `
    <ellipse cx="0" cy="0" rx="46" ry="9" fill="${c}" stroke="${outline(c)}" stroke-width="3"/>
    <path d="M-27 -1 L-7 -76 Q2 -92 24 -86 Q9 -80 5 -68 L27 -1Z" fill="${c}" stroke="${outline(c)}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M-24.5 -11 L24.5 -11" stroke="#ffd23f" stroke-width="7"/>
    <polygon points="${starPoints(-5, -36, 7)}" fill="#ffd23f"/>
    <polygon points="${starPoints(9, -57, 5)}" fill="#ffd23f"/>`,
  crown: c => `
    <path d="M-28 0 L-31 -30 L-15 -15 L0 -36 L15 -15 L31 -30 L28 0Z" fill="${c}" stroke="${outline(c)}" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="-31" cy="-31" r="4.5" fill="${c}" stroke="${outline(c)}" stroke-width="2"/>
    <circle cx="0" cy="-37" r="4.5" fill="${c}" stroke="${outline(c)}" stroke-width="2"/>
    <circle cx="31" cy="-31" r="4.5" fill="${c}" stroke="${outline(c)}" stroke-width="2"/>
    <circle cx="0" cy="-10" r="5.5" fill="#ff4d6d" stroke="#fff" stroke-width="1.5"/>
    <circle cx="-17" cy="-7" r="4" fill="#54a0ff" stroke="#fff" stroke-width="1.5"/>
    <circle cx="17" cy="-7" r="4" fill="#2ec4b6" stroke="#fff" stroke-width="1.5"/>`,
  beanie: c => `
    <path d="M-34 0 C-34 -40 34 -40 34 0Z" fill="${c}" stroke="${outline(c)}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M-20 -30 Q-14 -14 -16 0 M0 -34 L0 0 M20 -30 Q14 -14 16 0" stroke="${outline(c)}" stroke-width="2.2" fill="none" opacity="0.45"/>
    <rect x="-38" y="-9" width="76" height="14" rx="7" fill="${shade(c, 0.2)}" stroke="${outline(c)}" stroke-width="3"/>
    <circle cx="0" cy="-39" r="10" fill="#fff5df" stroke="${outline(c)}" stroke-width="2.8"/>`,
  beret: c => `
    <g transform="rotate(-10)">
      <path d="M-36 0 C-44 -28 24 -38 42 -12 C46 -2 30 4 -36 0Z" fill="${c}" stroke="${outline(c)}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M-2 -27 L4 -39" stroke="${outline(c)}" stroke-width="4" stroke-linecap="round"/>
      <path d="M-24 -12 Q2 -24 24 -12" stroke="#fff" stroke-width="3" fill="none" opacity="0.35" stroke-linecap="round"/>
    </g>`,
  cowboy: c => `
    <path d="M-52 -6 Q-26 8 0 4 Q26 8 52 -6 Q38 14 0 11 Q-38 14 -52 -6Z" fill="${shade(c, -0.1)}" stroke="${outline(c)}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M-28 2 L-22 -34 Q-10 -26 0 -30 Q10 -26 22 -34 L28 2Z" fill="${c}" stroke="${outline(c)}" stroke-width="3" stroke-linejoin="round"/>
    <rect x="-27" y="-10" width="54" height="8" rx="3" fill="#ffd23f" stroke="${outline(c)}" stroke-width="2"/>
    <polygon points="${starPoints(0, -6, 6)}" fill="#ff6b3d" stroke="${outline(c)}" stroke-width="1.2"/>`,
  viking: c => `
    <path d="M-26 -14 C-46 -18 -52 -36 -42 -48 C-40 -36 -32 -28 -22 -24Z" fill="#fff5df" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M26 -14 C46 -18 52 -36 42 -48 C40 -36 32 -28 22 -24Z" fill="#fff5df" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M-34 2 C-34 -34 34 -34 34 2Z" fill="${c}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <rect x="-36" y="-6" width="72" height="10" rx="4" fill="#ffc93c" stroke="${INK}" stroke-width="2.5"/>
    <circle cx="-18" cy="-1" r="2.2" fill="${INK}"/><circle cx="0" cy="-1" r="2.2" fill="${INK}"/><circle cx="18" cy="-1" r="2.2" fill="${INK}"/>`,
  dino: c => `
    <path d="M-35 2 C-35 -36 35 -36 35 2Z" fill="${c}" stroke="${outline(c)}" stroke-width="3" stroke-linejoin="round"/>
    <polygon points="-24,-24 -32,-42 -12,-30" fill="#ffd23f" stroke="${outline(c)}" stroke-width="2.5" stroke-linejoin="round"/>
    <polygon points="-8,-32 0,-52 8,-32" fill="#ffd23f" stroke="${outline(c)}" stroke-width="2.5" stroke-linejoin="round"/>
    <polygon points="12,-30 32,-42 24,-24" fill="#ffd23f" stroke="${outline(c)}" stroke-width="2.5" stroke-linejoin="round"/>
    <circle cx="-16" cy="-10" r="4" fill="${shade(c, 0.35)}"/><circle cx="15" cy="-14" r="3.5" fill="${shade(c, 0.35)}"/>`,
  pirate: c => `
    <path d="M-46 0 C-36 -38 -12 -46 0 -46 C12 -46 36 -38 46 0 Q0 -8 -46 0Z" fill="${c}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M-44 -2 Q0 -12 44 -2" fill="none" stroke="#ffd23f" stroke-width="5" stroke-linecap="round"/>
    <circle cx="0" cy="-24" r="8" fill="#fff" stroke="${INK}" stroke-width="2"/>
    <circle cx="-3" cy="-25" r="1.8" fill="${INK}"/><circle cx="3" cy="-25" r="1.8" fill="${INK}"/>
    <path d="M-12 -14 L12 -20 M-12 -20 L12 -14" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`,
  galaxyCrown: () => {
    const gid = 'gal' + (++uid);
    return `
    <defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ff85d0"/><stop offset="50%" stop-color="#8b6bff"/><stop offset="100%" stop-color="#4be1ff"/></linearGradient></defs>
    <ellipse cx="0" cy="-42" rx="40" ry="11" fill="none" stroke="#ffe14a" stroke-width="6" opacity="0.55"/>
    <ellipse cx="0" cy="-42" rx="40" ry="11" fill="none" stroke="#fff" stroke-width="2.5"/>
    <path d="M-32 0 L-36 -28 L-16 -14 L0 -40 L16 -14 L36 -28 L32 0Z" fill="url(#${gid})" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <polygon points="${starPoints(0, -14, 11)}" fill="#ffe14a" stroke="${INK}" stroke-width="1.8"/>
    <polygon points="${starPoints(-38, -42, 7)}" fill="#fff8c4" stroke="#d9a400" stroke-width="1.5"/>
    <polygon points="${starPoints(38, -42, 7)}" fill="#fff8c4" stroke="#d9a400" stroke-width="1.5"/>`;
  },
  gradCap: c => `
    <path d="M-24 2 L-24 -14 L24 -14 L24 2 Q0 10 -24 2Z" fill="${c}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <polygon points="0,-38 46,-20 0,-4 -46,-20" fill="${shade(c, 0.12)}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M0 -20 L34 -14 L34 6" fill="none" stroke="#ffd23f" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="34" cy="9" r="5" fill="#ffd23f" stroke="${INK}" stroke-width="2"/>`,
  champHelm: c => `
    <path d="M-28 -12 C-48 -24 -52 -46 -32 -44 C-38 -32 -32 -22 -24 -20Z" fill="#fff" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
    <path d="M28 -12 C48 -24 52 -46 32 -44 C38 -32 32 -22 24 -20Z" fill="#fff" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
    <path d="M-32 2 C-32 -36 32 -36 32 2Z" fill="${c}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M-6 -34 Q0 -52 6 -34 L4 -12 L-4 -12Z" fill="#ff5a3d" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M-32 0 L0 -8 L32 0 L30 6 L0 -2 L-30 6Z" fill="#ffe680" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`,
};

/** Glasses around the eyes. f: face centre, g: half the distance between the eyes, r: eye radius. */
const GLASSES = {
  round: (c, f, g, r) => {
    const R = r + 3;
    return `
      <circle cx="${r1(f.x - g)}" cy="${r1(f.y)}" r="${r1(R)}" fill="#bfe6ff" fill-opacity="0.25" stroke="${c}" stroke-width="3.5"/>
      <circle cx="${r1(f.x + g)}" cy="${r1(f.y)}" r="${r1(R)}" fill="#bfe6ff" fill-opacity="0.25" stroke="${c}" stroke-width="3.5"/>
      <path d="M${r1(f.x - g + R)} ${r1(f.y - 3)} Q${r1(f.x)} ${r1(f.y - 8)} ${r1(f.x + g - R)} ${r1(f.y - 3)}" fill="none" stroke="${c}" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M${r1(f.x - g - R)} ${r1(f.y - 2)} l-9 -4 M${r1(f.x + g + R)} ${r1(f.y - 2)} l9 -4" stroke="${c}" stroke-width="3.5" stroke-linecap="round"/>`;
  },
  star: (c, f, g, r) => [-1, 1].map(s => `
      <polygon points="${starPoints(f.x + s * g, f.y + 1, r + 10, 0.58)}" fill="${c}" fill-opacity="0.18" stroke="${c}" stroke-width="3.5" stroke-linejoin="round"/>`).join('') + `
      <path d="M${r1(f.x - g + r * 0.6)} ${r1(f.y - 4)} L${r1(f.x + g - r * 0.6)} ${r1(f.y - 4)}" stroke="${c}" stroke-width="3.5" stroke-linecap="round"/>`,
  sunnies: (c, f, g, r) => [-1, 1].map(s => `
      <path d="M${r1(f.x + s * g - r - 6)} ${r1(f.y - r + 2)} L${r1(f.x + s * g + r + 6)} ${r1(f.y - r + 2)} Q${r1(f.x + s * g + r + 4)} ${r1(f.y + r + 4)} ${r1(f.x + s * g)} ${r1(f.y + r + 4)} Q${r1(f.x + s * g - r - 4)} ${r1(f.y + r + 4)} ${r1(f.x + s * g - r - 6)} ${r1(f.y - r + 2)}Z"
            fill="${c}" fill-opacity="0.9" stroke="#111" stroke-width="3" stroke-linejoin="round"/>
      <path d="M${r1(f.x + s * g - r * 0.6)} ${r1(f.y - r * 0.3)} L${r1(f.x + s * g - r * 0.1)} ${r1(f.y - r * 0.7)}" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity="0.7"/>`).join('') + `
      <path d="M${r1(f.x - g + r + 4)} ${r1(f.y - r + 3)} L${r1(f.x + g - r - 4)} ${r1(f.y - r + 3)}" stroke="#111" stroke-width="4" stroke-linecap="round"/>`,
  heart: (c, f, g, r) => {
    const s = r + 5;
    return [-1, 1].map(sd => {
      const cx = f.x + sd * g, cy = f.y;
      return `<path d="M${r1(cx)} ${r1(cy + s * 0.85)} C${r1(cx - s * 1.2)} ${r1(cy + s * 0.1)} ${r1(cx - s * 1.1)} ${r1(cy - s * 0.95)} ${r1(cx)} ${r1(cy - s * 0.35)} C${r1(cx + s * 1.1)} ${r1(cy - s * 0.95)} ${r1(cx + s * 1.2)} ${r1(cy + s * 0.1)} ${r1(cx)} ${r1(cy + s * 0.85)}Z" fill="${c}" fill-opacity="0.25" stroke="${c}" stroke-width="3.5" stroke-linejoin="round"/>`;
    }).join('') + `<path d="M${r1(f.x - g + r * 0.7)} ${r1(f.y - 3)} L${r1(f.x + g - r * 0.7)} ${r1(f.y - 3)}" stroke="${c}" stroke-width="3.5" stroke-linecap="round"/>`;
  },
  catEye: (c, f, g, r) => [-1, 1].map(sd => {
    const cx = f.x + sd * g, cy = f.y;
    return `<path d="M${r1(cx - sd * (r + 2))} ${r1(cy - r * 0.4)} L${r1(cx + sd * (r + 10))} ${r1(cy - r * 1.05)} Q${r1(cx + sd * (r + 4))} ${r1(cy + r + 2)} ${r1(cx)} ${r1(cy + r + 1)} Q${r1(cx - sd * (r + 3))} ${r1(cy + r)} ${r1(cx - sd * (r + 2))} ${r1(cy - r * 0.4)}Z" fill="${c}" fill-opacity="0.22" stroke="${c}" stroke-width="3.8" stroke-linejoin="round"/>`;
  }).join('') + `<path d="M${r1(f.x - g + r)} ${r1(f.y - 3)} L${r1(f.x + g - r)} ${r1(f.y - 3)}" stroke="${c}" stroke-width="3.5" stroke-linecap="round"/>`,
  goggles: (c, f, g, r) => {
    const R = r + 5;
    return `<path d="M${r1(f.x - g - R - 8)} ${r1(f.y)} L${r1(f.x + g + R + 8)} ${r1(f.y)}" stroke="#5e4330" stroke-width="7" stroke-linecap="round"/>` +
      [-1, 1].map(sd => `<circle cx="${r1(f.x + sd * g)}" cy="${r1(f.y)}" r="${r1(R)}" fill="#8fd8f0" fill-opacity="0.4" stroke="${c}" stroke-width="6"/>
        <circle cx="${r1(f.x + sd * g)}" cy="${r1(f.y)}" r="${r1(R)}" fill="none" stroke="${INK}" stroke-width="2"/>`).join('');
  },
  monocle: (c, f, g, r) => {
    const R = r + 4, cx = f.x + g, cy = f.y;
    return `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(R)}" fill="#fff8d6" fill-opacity="0.3" stroke="${c}" stroke-width="4"/>
      <path d="M${r1(cx + R)} ${r1(cy + 2)} Q${r1(cx + R + 8)} ${r1(cy + 20)} ${r1(cx + R - 2)} ${r1(cy + 36)}" fill="none" stroke="${c}" stroke-width="2.5" stroke-dasharray="3 2.5" stroke-linecap="round"/>`;
  },
  visor: (c, f, g, r) => {
    const w = g + r + 8;
    return `<rect x="${r1(f.x - w)}" y="${r1(f.y - r * 0.9)}" width="${r1(w * 2)}" height="${r1(r * 1.8)}" rx="${r1(r * 0.85)}" fill="${c}" fill-opacity="0.65" stroke="${INK}" stroke-width="3.5"/>
      <path d="M${r1(f.x - w + 10)} ${r1(f.y - r * 0.35)} L${r1(f.x + w - 10)} ${r1(f.y - r * 0.35)}" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.75"/>`;
  },
  rainbowShades: (c, f, g, r) => {
    const gid = 'rb' + (++uid);
    return `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ff5fa8"/><stop offset="35%" stop-color="#ffd35c"/><stop offset="70%" stop-color="#4be1ff"/><stop offset="100%" stop-color="#a77bff"/></linearGradient></defs>` +
      [-1, 1].map(sd => {
        const cx = f.x + sd * g, cy = f.y;
        return `<polygon points="${r1(cx - sd * (r + 3))},${r1(cy - r * 0.7)} ${r1(cx + sd * (r + 12))},${r1(cy - r * 1.2)} ${r1(cx + sd * (r + 8))},${r1(cy + r + 3)} ${r1(cx - sd * (r + 2))},${r1(cy + r + 2)}" fill="url(#${gid})" fill-opacity="0.92" stroke="${c}" stroke-width="4" stroke-linejoin="round"/>
          <path d="M${r1(cx - sd * 4)} ${r1(cy - r * 0.4)} l${r1(sd * 7)} ${r1(-r * 0.3)}" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`;
      }).join('') + `<path d="M${r1(f.x - g + r)} ${r1(f.y - r * 0.5)} L${r1(f.x + g - r)} ${r1(f.y - r * 0.5)}" stroke="${c}" stroke-width="4.5" stroke-linecap="round"/>`;
  },
  speedGoggles: (c, f, g, r) => {
    const w = g + r + 10;
    return `<path d="M${r1(f.x - w - 6)} ${r1(f.y - 4)} L${r1(f.x - w + 4)} ${r1(f.y - 10)} L${r1(f.x - w)} ${r1(f.y)} Z M${r1(f.x + w + 6)} ${r1(f.y - 4)} L${r1(f.x + w - 4)} ${r1(f.y - 10)} L${r1(f.x + w)} ${r1(f.y)} Z" fill="#ffd23f" stroke="${INK}" stroke-width="2"/>` +
      [-1, 1].map(sd => {
        const cx = f.x + sd * g, cy = f.y;
        return `<polygon points="${r1(cx - sd * (r + 2))},${r1(cy - r * 0.7)} ${r1(cx + sd * (r + 9))},${r1(cy - r * 0.9)} ${r1(cx + sd * (r + 6))},${r1(cy + r * 0.9)} ${r1(cx - sd * (r + 2))},${r1(cy + r * 0.8)}" fill="${c}" fill-opacity="0.72" stroke="#ffd23f" stroke-width="3.5" stroke-linejoin="round"/>`;
      }).join('') + `<path d="M${r1(f.x - g + r)} ${r1(f.y - 2)} L${r1(f.x + g - r)} ${r1(f.y - 2)}" stroke="#ffd23f" stroke-width="4"/>`;
  },
};

/** Things worn at the neck. y: neck height, clip: url() of the body shape. */
const NECK = {
  scarf: (c, y, clip) => {
    let stripes = '';
    for (let x = 12; x < 200; x += 22) stripes += `<rect x="${x}" y="${r1(y - 8)}" width="7" height="16" fill="#fff" opacity="0.35"/>`;
    return `
      <g clip-path="${clip}">
        <rect x="0" y="${r1(y - 8)}" width="200" height="16" fill="${c}"/>${stripes}
        <path d="M0 ${r1(y - 8)} L200 ${r1(y - 8)} M0 ${r1(y + 8)} L200 ${r1(y + 8)}" stroke="${outline(c)}" stroke-width="2.5"/>
      </g>
      <path d="M110 ${r1(y + 2)} L130 ${r1(y + 2)} L127 ${r1(y + 32)} L109 ${r1(y + 30)}Z" fill="${c}" stroke="${outline(c)}" stroke-width="2.5" stroke-linejoin="round"/>
      <rect x="114" y="${r1(y + 6)}" width="6" height="22" fill="#fff" opacity="0.35" transform="rotate(-3 117 ${r1(y + 17)})"/>
      <path d="M111 ${r1(y + 31)} l-1 6 M116 ${r1(y + 31)} l0 6 M121 ${r1(y + 32)} l0 6 M126 ${r1(y + 32)} l1 6" stroke="${outline(c)}" stroke-width="2.5" stroke-linecap="round"/>`;
  },
  bowtie: (c, y) => `
    <path d="M100 ${r1(y)} L79 ${r1(y - 12)} Q75 ${r1(y)} 79 ${r1(y + 12)}Z M100 ${r1(y)} L121 ${r1(y - 12)} Q125 ${r1(y)} 121 ${r1(y + 12)}Z" fill="${c}" stroke="${outline(c)}" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="86" cy="${r1(y - 3)}" r="2.5" fill="#fff" opacity="0.7"/><circle cx="114" cy="${r1(y + 3)}" r="2.5" fill="#fff" opacity="0.7"/>
    <rect x="94" y="${r1(y - 7)}" width="12" height="14" rx="4" fill="${shade(c, -0.15)}" stroke="${outline(c)}" stroke-width="3"/>`,
  bandana: (c, y, clip) => `
    <g clip-path="${clip}">
      <rect x="0" y="${r1(y - 7)}" width="200" height="10" fill="${c}"/>
      <path d="M0 ${r1(y - 7)} L200 ${r1(y - 7)}" stroke="${outline(c)}" stroke-width="2.5"/>
    </g>
    <path d="M78 ${r1(y - 4)} L122 ${r1(y - 4)} L100 ${r1(y + 24)}Z" fill="${c}" stroke="${outline(c)}" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="92" cy="${r1(y + 2)}" r="2.5" fill="#fff"/><circle cx="108" cy="${r1(y + 2)}" r="2.5" fill="#fff"/><circle cx="100" cy="${r1(y + 12)}" r="2.5" fill="#fff"/>`,
  necklace: (c, y) => {
    let beads = '';
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const x = (1 - t) * (1 - t) * 66 + 2 * (1 - t) * t * 100 + t * t * 134;
      const by = (1 - t) * (1 - t) * (y - 10) + 2 * (1 - t) * t * (y + 16) + t * t * (y - 10);
      beads += i === 5
        ? `<path d="M100 ${r1(by + 12)} C88 ${r1(by + 2)} 92 ${r1(by - 6)} 100 ${r1(by)} C108 ${r1(by - 6)} 112 ${r1(by + 2)} 100 ${r1(by + 12)}Z" fill="#ff6f91" stroke="#c94566" stroke-width="2"/>`
        : `<circle cx="${x.toFixed(1)}" cy="${by.toFixed(1)}" r="4.5" fill="${c}" stroke="#c9b48a" stroke-width="1.5"/>`;
    }
    return beads;
  },
  lei: (c, y) => {
    const cols = ['#ff7eb6', '#ffd35c', '#5cc46a', '#54a0ff', '#ff8f6b'];
    let out = '';
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const x = (1 - t) * (1 - t) * 64 + 2 * (1 - t) * t * 100 + t * t * 136;
      const by = (1 - t) * (1 - t) * (y - 8) + 2 * (1 - t) * t * (y + 18) + t * t * (y - 8);
      out += `<circle cx="${r1(x)}" cy="${r1(by)}" r="7.5" fill="${cols[i % cols.length]}" stroke="${INK}" stroke-width="2"/>
        <circle cx="${r1(x)}" cy="${r1(by)}" r="2.8" fill="#fff6c2"/>`;
    }
    return out;
  },
  tie: (c, y) => `
    <polygon points="94,${r1(y - 6)} 106,${r1(y - 6)} 104,${r1(y + 4)} 96,${r1(y + 4)}" fill="${shade(c, -0.15)}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
    <polygon points="96,${r1(y + 4)} 104,${r1(y + 4)} 110,${r1(y + 24)} 100,${r1(y + 34)} 90,${r1(y + 24)}" fill="${c}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M94 ${r1(y + 13)} L106 ${r1(y + 10)} M92 ${r1(y + 22)} L108 ${r1(y + 19)}" stroke="#fff" stroke-width="3" opacity="0.6"/>`,
  bell: (c, y, clip) => `
    <g clip-path="${clip}">
      <rect x="0" y="${r1(y - 6)}" width="200" height="11" fill="${c}" stroke="${INK}" stroke-width="2.5"/>
    </g>
    <circle cx="100" cy="${r1(y + 9)}" r="9" fill="#ffd23f" stroke="${INK}" stroke-width="2.5"/>
    <path d="M92 ${r1(y + 10)} L108 ${r1(y + 10)}" stroke="${INK}" stroke-width="2"/>
    <circle cx="100" cy="${r1(y + 12)}" r="2.2" fill="${INK}"/>`,
  amulet: (c, y) => `
    <path d="M72 ${r1(y - 8)} Q100 ${r1(y + 16)} 128 ${r1(y - 8)}" fill="none" stroke="#ffd23f" stroke-width="3.5" stroke-linecap="round"/>
    <polygon points="100,${r1(y - 2)} 111,${r1(y + 12)} 100,${r1(y + 26)} 89,${r1(y + 12)}" fill="${c}" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
    <polygon points="100,${r1(y + 2)} 105,${r1(y + 12)} 100,${r1(y + 18)} 95,${r1(y + 12)}" fill="#fff" opacity="0.6"/>`,
  cape: (c, y) => `
    <path d="M62 ${r1(y - 4)} L138 ${r1(y - 4)} L154 ${r1(y + 34)} Q100 ${r1(y + 24)} 46 ${r1(y + 34)}Z" fill="${c}" stroke="${INK}" stroke-width="3" stroke-linejoin="round" opacity="0.92"/>
    <path d="M72 ${r1(y - 4)} Q100 ${r1(y + 12)} 128 ${r1(y - 4)}" fill="none" stroke="#ffd23f" stroke-width="4" stroke-linecap="round"/>
    <circle cx="100" cy="${r1(y + 2)}" r="6" fill="#ffd23f" stroke="${INK}" stroke-width="2.2"/>`,
  royalCape: (c, y) => `
    <path d="M56 ${r1(y - 5)} L144 ${r1(y - 5)} L162 ${r1(y + 38)} Q100 ${r1(y + 26)} 38 ${r1(y + 38)}Z" fill="${c}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M44 ${r1(y + 33)} Q100 ${r1(y + 21)} 156 ${r1(y + 33)}" fill="none" stroke="#ffd23f" stroke-width="4"/>
    <rect x="64" y="${r1(y - 10)}" width="72" height="15" rx="7" fill="#fffdf8" stroke="${INK}" stroke-width="2.8"/>
    <circle cx="78" cy="${r1(y - 2)}" r="2.2" fill="${INK}"/><circle cx="122" cy="${r1(y - 2)}" r="2.2" fill="${INK}"/>
    <circle cx="100" cy="${r1(y - 2)}" r="7.5" fill="#ff4d6d" stroke="#ffd23f" stroke-width="3"/>`,
  goldMedal: (c, y) => `
    <path d="M78 ${r1(y - 10)} L96 ${r1(y + 10)} L104 ${r1(y + 10)} L122 ${r1(y - 10)}" fill="none" stroke="#e84a4a" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M78 ${r1(y - 10)} L96 ${r1(y + 10)} L104 ${r1(y + 10)} L122 ${r1(y - 10)}" fill="none" stroke="#ffd23f" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="100" cy="${r1(y + 16)}" r="13" fill="${c}" stroke="${INK}" stroke-width="3"/>
    <polygon points="${starPoints(100, y + 16, 8)}" fill="#fff8c4" stroke="#c98a00" stroke-width="1.5"/>`,
};

const clothesById = Object.fromEntries(CLOTHES.map(item => [item.id, item]));

/** Markup for everything worn. a: { hat: { x, y, s }, neck, face: { x, y }, gap, eyeR }, clip: url() of the body. */
function outfitMarkup(outfit, a, clip) {
  if (!outfit) return '';
  let out = '';
  const neck = clothesById[outfit.neck];
  if (neck && NECK[neck.art]) out += NECK[neck.art](neck.colour, a.neck, clip);
  const glasses = clothesById[outfit.glasses];
  if (glasses && GLASSES[glasses.art]) out += GLASSES[glasses.art](glasses.colour, a.face, a.gap, a.eyeR);
  const hat = clothesById[outfit.hat];
  if (hat && HATS[hat.art]) out += `<g transform="translate(${r1(a.hat.x)} ${r1(a.hat.y)}) scale(${r1(a.hat.s * 100) / 100})">${HATS[hat.art](hat.colour)}</g>`;
  return out;
}

// A plain head for shop pictures, so each item is shown where it is worn.
const ICON_VIEW = { hat: '30 -14 140 112', glasses: '46 80 108 76', neck: '38 98 124 98' };

/** Picture of one clothing item, on a warm storybook mannequin head, for the shop and wardrobe. */
export function clothesIconSVG(item) {
  const id = 'i' + (++uid);
  const head = '<circle cx="100" cy="130" r="54"/>';
  const face = { x: 100, y: 118 };
  const eyes = `<circle cx="78" cy="119" r="5.5" fill="${INK}" opacity="0.72"/><circle cx="122" cy="119" r="5.5" fill="${INK}" opacity="0.72"/>
    <circle cx="76.5" cy="117.5" r="1.8" fill="#fff" opacity="0.85"/><circle cx="120.5" cy="117.5" r="1.8" fill="#fff" opacity="0.85"/>
    <ellipse cx="68" cy="127" rx="5.5" ry="3.2" fill="#ff9fb3" opacity="0.35"/><ellipse cx="132" cy="127" rx="5.5" ry="3.2" fill="#ff9fb3" opacity="0.35"/>`;
  return `
  <svg viewBox="${ICON_VIEW[item.slot]}" xmlns="http://www.w3.org/2000/svg">
    <defs><clipPath id="${id}">${head}</clipPath></defs>
    <g fill="#f7ebd9">${head}</g>
    <g clip-path="url(#${id})">
      <circle cx="108" cy="138" r="54" fill="#ebdac3" opacity="0.65"/>
      <circle cx="100" cy="130" r="54" fill="#f7ebd9" transform="translate(-7 -7)"/>
    </g>
    <g fill="none" stroke="#9987a6" stroke-width="3">${head}</g>
    ${eyes}
    ${outfitMarkup({ [item.slot]: item.id }, { hat: { x: 100, y: 82, s: 1 }, neck: 160, face, gap: 22, eyeR: 15 }, `url(#${id})`)}
  </svg>`;
}

/** Crisp storybook specular highlight arc + soft crown light along top-left of the head. */
function highlightArc(f, c) {
  const at = d => [f.hx + Math.cos(rad(d)) * f.hw * 0.72, f.hy + Math.sin(rad(d)) * f.hh * 0.72];
  const [p0, p1, p2] = [at(198), at(224), at(248)];
  const cp = [2 * p1[0] - (p0[0] + p2[0]) / 2, 2 * p1[1] - (p0[1] + p2[1]) / 2];
  const dot = at(260);
  return ell(f.hx - f.hw * 0.24, f.hy - f.hh * 0.44, f.hw * 0.42, f.hh * 0.24, `fill="${c.light}" opacity="0.34" transform="rotate(-18 ${r1(f.hx - f.hw * 0.24)} ${r1(f.hy - f.hh * 0.44)})"`) +
    `<path d="M${pt(p0)} Q${pt(cp)} ${pt(p2)}" stroke="#fff" stroke-width="4.8" fill="none" opacity="0.6" stroke-linecap="round"/>` +
    circ(dot[0], dot[1], 2.5, 'fill="#fff" opacity="0.65"');
}

/** Clean cel-shading per shape so multi-part silhouettes never show double-crescent gaps. */
function celShading(shapesList, c) {
  return shapesList.map(s => `<g fill="${c.shadow}">${s}</g><g fill="${c.body}" transform="translate(-7 -8)">${s}</g>`).join('');
}

/**
 * Creature SVG markup.
 * creature: { species, colour, pattern, stage, path?, stats?, outfit? }
 * mood: happy | ok | sad | sleepy | sleeping | injured
 */
export function creatureSVG(creature, mood = 'happy') {
  const id = 'c' + (++uid);
  const species = SPECIES[creature.species] ? creature.species : 'ember';
  const element = SPECIES[species].element;
  const stage = Math.max(0, Math.min(2, creature.stage || 0));
  const k = { g: stage, ...traitsOf({ ...creature, species, stage }) };
  const c = palette(creature.colour || ELEMENTS[element].colour);
  const e = ACCENT[element];
  const P = ART[species](k, c, e);
  const f = P.f;
  const shapes = P.shapes.join('');
  const scale = [0.72, 0.86, 1][stage];

  // Training visual signatures: Smart halo/gem/stars, Fast curved wind ribbons, Strong power aura
  const halo = smartHalo(f, e, k.i);
  const aura = powerAura(f, e, k.s);
  const wind = windRibbons(f, e, k.a);
  let extras = k.i >= 1 && P.gem ? gem(P.gem.x, P.gem.y, 5.5 + 2.2 * k.i, e.gem) : '';
  if (k.i >= 2) {
    extras += sparkle(f.hx - f.hw * 1.12, f.hy - f.hh * 0.72, 7.5) +
              sparkle(f.hx + f.hw * 1.16, f.hy - f.hh * 0.88, 6.5) +
              sparkle(f.hx + f.hw * 1.06, f.hy + f.hh * 0.22, 5.5);
  }
  const face = { ...P.face, body: c.body };

  return `
  <svg class="creature-svg" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
    <defs><clipPath id="${id}">${shapes}</clipPath></defs>
    <ellipse class="shadow" cx="100" cy="188" rx="${r1(60 * scale)}" ry="${r1(9 * scale)}" fill="${INK}" opacity="0.18"/>
    <g transform="translate(100 186) scale(${scale}) translate(-100 -186)">
      ${halo}${aura}${wind}${P.back}
      <g fill="${c.dark}" stroke="${c.dark}" stroke-width="7.6" stroke-linejoin="round" stroke-linecap="round">${shapes}</g>
      <g class="body-fill" fill="${c.body}">${shapes}</g>
      <g clip-path="url(#${id})">
        ${celShading(P.shapes, c)}
        ${patternMarkup(creature.pattern, c)}${P.inner}
        ${highlightArc(f, c)}
      </g>
      ${P.front}
      ${faceMarkup(face, mood, k)}
      ${extras}
      <g class="outfit">${outfitMarkup(creature.outfit, { hat: P.hat, neck: P.neck, face: P.face, gap: P.face.gap, eyeR: P.face.r * (1 + 0.07 * k.i - 0.03 * k.s) }, `url(#${id})`)}</g>
    </g>
  </svg>`;
}

/** A round swatch showing a colour with a pattern, for the pattern picker. */
export function patternSwatchSVG(colour, pattern) {
  const id = 'p' + (++uid);
  const c = { body: colour, dark: mix(colour, '#2c1e3b', 0.72) };
  return `
  <svg viewBox="30 70 140 140" xmlns="http://www.w3.org/2000/svg">
    <defs><clipPath id="${id}"><circle cx="100" cy="140" r="62"/></clipPath></defs>
    <circle cx="100" cy="140" r="62" fill="${colour}" stroke="${c.dark}" stroke-width="5"/>
    <g clip-path="url(#${id})">${patternMarkup(pattern, { dark: c.dark })}</g>
  </svg>`;
}

// ---------- Unique Elemental Eggs ----------
// Each of the 6 elements has its own bespoke egg silhouette, shell texture and storybook accents.

/** A tiny 5-petal storybook blossom centred on (x, y), used on the Grass egg. */
function eggBlossom(x, y, r, petal, centre, line) {
  let out = `<g transform="translate(${r1(x)} ${r1(y)})">`;
  for (let j = 0; j < 5; j++) {
    const a = j * 72 - 90;
    out += `<ellipse cx="0" cy="${r1(-r * 0.62)}" rx="${r1(r * 0.44)}" ry="${r1(r * 0.56)}" transform="rotate(${a})" ${fillLine(petal, line, 2.2)}/>`;
  }
  out += `${circ(0, 0, r * 0.38, fillLine(centre, line, 2))}`;
  out += `${circ(-r * 0.1, -r * 0.1, r * 0.13, 'fill="#fff" opacity="0.8"')}</g>`;
  return out;
}

/** A glossy water bubble with crescent rim and specular dot. */
function eggBubble(x, y, r, stroke = '#2b6cb8') {
  return `<g transform="translate(${r1(x)} ${r1(y)})">
    ${circ(0, 0, r, `fill="#d8f6ff" fill-opacity="0.58" stroke="${stroke}" stroke-width="${r >= 9 ? 2.4 : 2}"`)}
    <path d="M${r1(-r * 0.52)} ${r1(-r * 0.12)} A${r1(r * 0.55)} ${r1(r * 0.55)} 0 0 1 ${r1(-r * 0.05)} ${r1(-r * 0.56)}" fill="none" stroke="#fff" stroke-width="${r >= 9 ? 2.6 : 1.8}" stroke-linecap="round" opacity="0.95"/>
    ${circ(r * 0.34, r * 0.34, Math.max(1.2, r * 0.16), 'fill="#fff" opacity="0.75"')}</g>`;
}

/** A 6-pointed frost snowflake etched onto the Ice egg. */
function eggSnowflake(x, y, r, colour, line) {
  let d = '';
  for (let j = 0; j < 3; j++) {
    const t = rad(j * 60), c = Math.cos(t), s = Math.sin(t);
    const p = (u, v) => `${r1(x + u * c - v * s)} ${r1(y + u * s + v * c)}`;
    d += `M${p(0, -r)} L${p(0, r)}`;
    for (const k of [-1, 1]) {
      d += ` M${p(0, k * r * 0.58)} L${p(-r * 0.28, k * r * 0.84)} M${p(0, k * r * 0.58)} L${p(r * 0.28, k * r * 0.84)}`;
    }
  }
  return `<path d="${d}" stroke="${line}" stroke-width="6.5" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="0.55"/>
    <path d="${d}" stroke="${colour}" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    ${circ(x, y, r * 0.22, fillLine('#ffffff', line, 2.2))}`;
}

/** Progressive hatching cracks splitting across the upper shell with a warm inner glow peeking through. */
function eggCrackMarkup(cracks, maxCracks) {
  if (!cracks || cracks <= 0) return '';
  const frac = Math.min(1, cracks / Math.max(1, maxCracks));
  const mainPts = [[44, 94], [64, 84], [80, 97], [98, 82], [116, 97], [134, 84], [156, 94]];
  const shown = Math.min(mainPts.length, Math.max(2, Math.round(frac * mainPts.length)));
  const mainPath = 'M' + mainPts.slice(0, shown).map(p => p.join(' ')).join(' L');
  let branches = '';
  if (frac >= 0.45) branches += ' M80 97 L74 114';
  if (frac >= 0.65) branches += ' M98 82 L104 66';
  if (frac >= 0.85) branches += ' M116 97 L123 112 M64 84 L58 70';
  const all = mainPath + branches;
  const glowOp = r1(0.45 + frac * 0.5);
  return `<path d="${all}" fill="none" stroke="#fff8d6" stroke-width="${r1(6.5 + frac * 3)}" stroke-linejoin="round" stroke-linecap="round" opacity="${glowOp}"/>
    <path d="${all}" fill="none" stroke="${INK}" stroke-width="3.8" stroke-linejoin="round" stroke-linecap="round"/>`;
}

/**
 * Egg SVG markup, styled uniquely for each of the 6 elements.
 * Accepts either an element id ('fire', 'water', ...) or a species id ('ember', 'gilly', ...).
 * cracks: 0 (whole) up to `maxCracks`.
 */
export function eggSVG(speciesOrElement, cracks = 0, maxCracks = 6) {
  const element = ELEMENTS[speciesOrElement]
    ? speciesOrElement
    : (SPECIES[speciesOrElement] || SPECIES.ember).element;
  const e = ACCENT[element] || ACCENT.fire;
  const id = 'egg' + (++uid);

  let shell, defs = '', back = '', inside = '', front = '', outlineW = 4.5;
  let line = mix((ELEMENTS[element] || ELEMENTS.fire).colour, INK, 0.65);

  if (element === 'fire') {
    // Volcanic fire egg: sleek flame-tapered shell, reptile scales, glowing magma tongues & flickering flames.
    shell = 'M100 26 C138 26 156 92 155 131 C154 166 132 184 100 184 C68 184 46 166 45 131 C44 92 62 26 100 26Z';
    line = '#5e2318';
    defs = `<linearGradient id="${id}g" x1="0.22" y1="0.06" x2="0.82" y2="0.96">
      <stop offset="0" stop-color="#ffc154"/><stop offset="0.46" stop-color="#ff6b35"/><stop offset="1" stop-color="#c93018"/></linearGradient>`;
    back = `${flame(46, 152, 52, -24, e)}${flame(154, 150, 50, 24, e)}${flame(152, 114, 30, 32, e)}`;
    inside = `
      <path d="${shell}" fill="#a62214" opacity="0.45"/><path d="${shell}" fill="url(#${id}g)" transform="translate(-11 -10)"/>
      <!-- Subtle overlapping scale arcs on the upper shell -->
      <g fill="none" stroke="#c73616" stroke-width="3" opacity="0.48" stroke-linecap="round">
        <path d="M68 62 Q84 74 100 62 Q116 74 132 62"/>
        <path d="M56 84 Q74 98 92 84 Q108 98 126 84 Q142 96 154 84"/>
        <path d="M50 108 Q68 122 86 108 Q104 122 122 108 Q138 122 154 108"/>
      </g>
      <!-- Molten flame licks rising from the volcanic crust base -->
      <path d="M36 144 Q52 122 64 136 Q78 96 92 132 Q104 86 116 130 Q130 100 142 136 Q154 120 166 144 L166 190 L36 190Z" fill="#ffd84d"/>
      <path d="M36 152 Q54 134 66 146 Q80 116 94 144 Q105 106 116 142 Q128 118 140 146 Q154 134 166 152 L166 190 L36 190Z" fill="#fff4b8"/>
      <path d="M36 160 Q58 148 76 158 Q96 142 118 158 Q138 148 166 160 L166 190 L36 190Z" fill="#632620"/>
      <path d="M40 166 Q62 156 80 165 Q100 152 122 165 Q140 156 162 166" fill="none" stroke="#ff9436" stroke-width="2.6" opacity="0.8"/>
      <path d="M66 84 Q70 54 90 40" stroke="#fff7d6" stroke-width="7.5" fill="none" opacity="0.72" stroke-linecap="round"/>
      ${circ(97, 36, 3.2, 'fill="#fff7d6" opacity="0.78"')}`;
    front = `
      ${flame(56, 174, 34, -18, e)}
      ${flame(142, 176, 30, 18, e)}
      ${sparkle(38, 66, 9, '#fff6b8', '#d45a15')}
      ${sparkle(162, 58, 10, '#ffe066', '#c94a10')}
      ${circ(166, 92, 3.6, 'fill="#ffd84d" stroke="#b84210" stroke-width="1.6"')}
      ${circ(36, 98, 3, 'fill="#ff9e3d" stroke="#9e3310" stroke-width="1.5"')}`;

  } else if (element === 'water') {
    // Ocean pearl egg: glossy aqua-to-cobalt shell wrapped in curling seafoam waves & rising bubbles.
    shell = 'M100 30 C139 30 158 96 158 130 C158 166 132 184 100 184 C68 184 42 166 42 130 C42 96 61 30 100 30Z';
    line = '#21487d';
    defs = `<linearGradient id="${id}g" x1="0.24" y1="0.06" x2="0.8" y2="0.96">
      <stop offset="0" stop-color="#c4f2ff"/><stop offset="0.48" stop-color="#53b3f5"/><stop offset="1" stop-color="#2268c4"/></linearGradient>`;
    back = `
      <path d="M46 154 C24 146 22 122 36 112 C32 128 38 138 52 142Z" ${fillLine('#7fd6ff', line, 2.8)}/>
      <path d="M154 148 C176 140 178 114 162 104 C168 120 162 132 148 136Z" ${fillLine('#7fd6ff', line, 2.8)}/>`;
    inside = `
      <path d="${shell}" fill="#1b54a3" opacity="0.38"/><path d="${shell}" fill="url(#${id}g)" transform="translate(-10 -10)"/>
      <!-- Upper shimmering pearl ripples -->
      <path d="M56 80 Q76 70 94 78 Q114 86 136 74" fill="none" stroke="#ffffff" stroke-width="3.5" opacity="0.52" stroke-linecap="round"/>
      <!-- Mid curling ocean wave with seafoam crest -->
      <path d="M34 114 Q56 96 80 112 Q102 126 122 106 Q142 90 166 110 L166 190 L34 190Z" fill="#2c7ad6"/>
      <path d="M34 114 Q56 96 80 112 Q102 126 122 106 Q142 90 166 110" fill="none" stroke="#e8fbff" stroke-width="7.5" stroke-linecap="round"/>
      <!-- Lower deep tidal swell with scalloped foam -->
      <path d="M34 146 Q62 132 90 146 Q116 160 144 142 Q156 136 168 144 L168 190 L34 190Z" fill="#1e58ad"/>
      <path d="M42 148 Q64 138 88 148 Q112 158 140 146" fill="none" stroke="#7fd8ff" stroke-width="4" opacity="0.72" stroke-linecap="round"/>
      <!-- Rising pearl bubbles inside the shell -->
      ${circ(78, 92, 5.5, 'fill="#e8fbff" opacity="0.72"')}
      ${circ(122, 84, 4.2, 'fill="#e8fbff" opacity="0.68"')}
      ${circ(108, 62, 3.4, 'fill="#fff" opacity="0.72"')}
      ${circ(68, 132, 4.8, 'fill="#a6e8ff" opacity="0.6"')}
      ${circ(128, 134, 6, 'fill="#a6e8ff" opacity="0.55"')}
      <!-- Wet glossy sheen -->
      <path d="M66 86 Q69 55 89 43" stroke="#ffffff" stroke-width="8" fill="none" opacity="0.82" stroke-linecap="round"/>
      ${circ(97, 39, 3.6, 'fill="#ffffff" opacity="0.86"')}`;
    front = `
      <!-- Cute water droplet splash on left & floating bubbles on right -->
      <path d="M36 66 C43 76 43 86 36 86 C29 86 29 76 36 66Z" ${fillLine('#9ae6ff', line, 2.4)}/>
      ${circ(34, 79, 2, 'fill="#fff" opacity="0.85"')}
      ${eggBubble(163, 72, 10, line)}
      ${eggBubble(171, 96, 6, line)}
      ${eggBubble(153, 48, 5.2, line)}
      ${eggBubble(38, 104, 6.5, line)}`;

  } else if (element === 'grass') {
    // Forest sprout egg: organic seed shell cradled in leaves, twin sprout at the crown, curling vine & pink blossom.
    shell = 'M100 40 C138 40 157 100 157 132 C157 166 132 184 100 184 C68 184 43 166 43 132 C43 100 62 40 100 40Z';
    line = '#235225';
    defs = `<linearGradient id="${id}g" x1="0.22" y1="0.06" x2="0.8" y2="0.96">
      <stop offset="0" stop-color="#d2f799"/><stop offset="0.5" stop-color="#68ca4e"/><stop offset="1" stop-color="#3c8f35"/></linearGradient>`;
    back = `
      ${leaf(56, 174, 50, -58, '#4aa339', line, 0.44)}
      ${leaf(144, 174, 50, 58, '#4aa339', line, 0.44)}`;
    inside = `
      <path d="${shell}" fill="#2e732b" opacity="0.4"/><path d="${shell}" fill="url(#${id}g)" transform="translate(-10 -10)"/>
      <!-- Soft sunlit dappled forest spots -->
      ${ell(76, 78, 12, 8, 'fill="#b6f07a" opacity="0.65" transform="rotate(-18 76 78)"')}
      ${ell(126, 74, 9, 6.5, 'fill="#b6f07a" opacity="0.58" transform="rotate(20 126 74)"')}
      ${ell(66, 116, 9, 7, 'fill="#3b8a34" opacity="0.35"')}
      <!-- Curling woodland vine winding across the lower-mid shell -->
      <path d="M40 148 C66 150 84 134 102 122 C118 110 136 116 160 106" fill="none" stroke="#6b4228" stroke-width="5.2" stroke-linecap="round"/>
      <path d="M40 148 C66 150 84 134 102 122 C118 110 136 116 160 106" fill="none" stroke="#a6724c" stroke-width="2" stroke-linecap="round"/>
      ${leaf(84, 134, 20, -40, '#a8e667', line, 0.46)}
      ${leaf(114, 116, 19, 32, '#91db53', line, 0.46)}
      <path d="M68 90 Q71 64 90 52" stroke="#f5ffe6" stroke-width="7" fill="none" opacity="0.72" stroke-linecap="round"/>`;
    front = `
      <!-- Sprouting twin-leaf seedling crowning the top with clean breathing room -->
      <path d="M100 42 Q99 32 100 26" stroke="${line}" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M100 42 Q99 32 100 26" stroke="#5cbf4a" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      ${leaf(99, 29, 26, -48, '#9be35b', line, 0.45)}
      ${leaf(101, 29, 24, 44, '#6ec94b', line, 0.45)}
      <!-- Leafy cup cradling the lower rim -->
      ${leaf(72, 184, 38, -28, '#7ad452', line, 0.46)}
      ${leaf(128, 184, 38, 28, '#5cbf4a', line, 0.46)}
      ${leaf(100, 186, 32, 0, '#9be35b', line, 0.48)}
      <!-- Meadow blossoms perched on the vine -->
      ${eggBlossom(132, 116, 14.5, e.flower, '#ffd84d', e.flowerLine)}
      ${eggBlossom(64, 146, 10.5, '#ffb8dc', '#ffe266', e.flowerLine)}`;

  } else if (element === 'electric') {
    // Thundercloud lightning egg: vibrant gold shell, storm-violet lightning slashes, fluffy thundercloud cradle & zapping sparks.
    shell = 'M100 28 C138 28 156 94 156 129 C156 164 132 182 100 182 C68 182 44 164 44 129 C44 94 62 28 100 28Z';
    line = '#4a3561';
    defs = `<linearGradient id="${id}g" x1="0.22" y1="0.06" x2="0.82" y2="0.96">
      <stop offset="0" stop-color="#fff8a8"/><stop offset="0.48" stop-color="#ffd52e"/><stop offset="1" stop-color="#eba010"/></linearGradient>`;
    back = `
      <!-- Crackling cyan-gold electric arcs snapping off both sides -->
      <path d="M46 90 L30 78 L41 68 L28 56" fill="none" stroke="${line}" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M46 90 L30 78 L41 68 L28 56" fill="none" stroke="#85ebff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M154 96 L170 84 L159 73 L172 60" fill="none" stroke="${line}" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M154 96 L170 84 L159 73 L172 60" fill="none" stroke="#85ebff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`;
    inside = `
      <path d="${shell}" fill="#cf7d0a" opacity="0.36"/><path d="${shell}" fill="url(#${id}g)" transform="translate(-10 -10)"/>
      <!-- Storm-violet diagonal lightning bolt stripes across the lower-mid shell -->
      <path d="M36 108 L84 96 L72 118 L120 102 L106 128 L166 110 L166 128 L96 148 L108 124 L62 140 L74 118 L36 128Z" fill="#473566"/>
      <path d="M38 110 L82 99 L71 119 L118 104 L105 129 L164 112" fill="none" stroke="#9ef2ff" stroke-width="2.6" opacity="0.88" stroke-linejoin="round"/>
      <path d="M68 82 Q71 54 90 42" stroke="#ffffff" stroke-width="7.5" fill="none" opacity="0.82" stroke-linecap="round"/>
      ${circ(97, 38, 3.2, 'fill="#ffffff" opacity="0.85"')}`;
    front = `
      <!-- Fluffy cel-shaded thundercloud puffs cradling the base -->
      <path d="M44 176 C30 176 26 160 36 152 C38 140 54 136 66 144 C76 136 94 138 100 148 C108 138 126 136 136 144 C148 136 164 142 164 154 C174 162 170 176 156 176 C144 186 120 186 100 184 C80 186 56 186 44 176Z" ${fillLine('#f2f6ff', line, 3.4)}/>
      <path d="M44 174 C58 182 82 182 100 180 C118 182 142 182 156 174 C164 172 168 164 164 158 C158 168 140 172 126 168 C114 174 88 174 74 168 C58 172 44 168 38 160 C34 166 38 172 44 174Z" fill="#c9d6f5" opacity="0.72"/>
      <!-- Bold golden lightning bolt emblem on the cloud front -->
      ${bolt(100, 160, 32, 8, '#ffe042', line)}
      ${sparkle(36, 118, 9, '#fff7a8', '#b87600')}
      ${sparkle(164, 120, 9.5, '#9ef2ff', '#2b54a8')}
      ${sparkle(148, 44, 7.5, '#fff7a8', '#b87600')}`;

  } else if (element === 'ice') {
    // Glacier crystal egg: crisp faceted crystalline egg silhouette, gleaming geometric ice planes, frost shards & etched snowflake.
    shell = 'M100 26 L124 41 L146 77 L157 122 L147 160 L124 180 L100 184 L76 180 L53 160 L43 122 L54 77 L76 41 Z';
    line = '#2e668f';
    outlineW = 4.2;
    defs = `<linearGradient id="${id}g" x1="0.2" y1="0.04" x2="0.82" y2="0.96">
      <stop offset="0" stop-color="#f2fdff"/><stop offset="0.45" stop-color="#9be4fa"/><stop offset="1" stop-color="#4da8d9"/></linearGradient>`;
    back = `
      ${crystal(46, 168, 46, -36, '#b8f0ff', line)}
      ${crystal(154, 166, 44, 34, '#92dcf7', line)}
      ${crystal(150, 88, 28, 48, '#d4f7ff', line)}`;
    inside = `
      <!-- Geometric crystal facets catching arctic light -->
      <polygon points="100,26 124,41 100,72 76,41" fill="#ffffff" opacity="0.72"/>
      <polygon points="76,41 100,72 54,77" fill="#daf8ff" opacity="0.82"/>
      <polygon points="124,41 146,77 100,72" fill="#7bd2f2" opacity="0.58"/>
      <polygon points="54,77 100,72 72,120 43,122" fill="#c7f4ff" opacity="0.62"/>
      <polygon points="146,77 157,122 128,120 100,72" fill="#52add9" opacity="0.52"/>
      <polygon points="43,122 72,120 76,180 53,160" fill="#77cef0" opacity="0.48"/>
      <polygon points="128,120 157,122 147,160 124,180" fill="#3a8ec2" opacity="0.62"/>
      <polygon points="72,120 128,120 124,180 100,184 76,180" fill="#5cb8e3" opacity="0.48"/>
      <!-- Crisp internal facet lines -->
      <path d="M76 41 L100 72 L124 41 M54 77 L100 72 L146 77 M100 72 L72 120 L43 122 M100 72 L128 120 L157 122 M72 120 L76 180 M128 120 L124 180" fill="none" stroke="#ffffff" stroke-width="2" opacity="0.65"/>
      <!-- Cold glass diagonal shine streaks -->
      <path d="M56 96 L94 42 M66 112 L106 54" stroke="#ffffff" stroke-width="5.5" opacity="0.48" stroke-linecap="round"/>
      <!-- Ornate 6-pointed frost snowflake centred on the egg -->
      ${eggSnowflake(100, 122, 27, '#ffffff', '#377ba8')}`;
    front = `
      ${crystal(62, 182, 26, -24, '#e3fbff', line)}
      ${crystal(138, 182, 24, 22, '#a8e8fc', line)}
      ${sparkle(38, 62, 9.5, '#ffffff', '#3b86b5')}
      ${sparkle(162, 54, 10, '#e0f9ff', '#3b86b5')}
      ${sparkle(166, 114, 7.5, '#ffffff', '#3b86b5')}
      ${circ(44, 96, 3.2, 'fill="#fff" stroke="#3b86b5" stroke-width="1.5"')}`;

  } else {
    // Rock geode egg: chiseled boulder silhouette, sedimentary strata, crisp amethyst crystal clusters & soft green moss.
    shell = 'M100 32 L126 42 L149 77 L158 124 L151 160 L128 180 L100 184 L72 180 L49 160 L42 124 L51 77 L74 42 Z';
    line = '#4a332a';
    const cryLine = '#4a297a';
    defs = `<linearGradient id="${id}g" x1="0.18" y1="0.08" x2="0.84" y2="0.96">
      <stop offset="0" stop-color="#deb992"/><stop offset="0.5" stop-color="#b0845d"/><stop offset="1" stop-color="#78543b"/></linearGradient>`;
    back = `
      <!-- Clean pair of faceted amethyst crystal spires jutting from the upper-right shoulder -->
      ${crystal(142, 84, 46, 28, '#c694ff', cryLine)}
      ${crystal(151, 102, 30, 54, '#e3c7ff', cryLine)}`;
    inside = `
      <!-- Chiseled matte stone planes & earthen strata -->
      <polygon points="100,32 126,42 102,68 74,42" fill="#e8cba9" opacity="0.65"/>
      <polygon points="126,42 149,77 158,124 151,160 128,180 112,150 124,96" fill="#6b4a35" opacity="0.45"/>
      <!-- Sedimentary rock bands -->
      <path d="M36 96 Q72 86 106 96 Q134 104 164 92 L164 114 Q132 124 102 114 Q68 104 36 114Z" fill="#8f6646" opacity="0.55"/>
      <path d="M36 144 Q74 134 112 146 Q140 154 166 142 L166 190 L36 190Z" fill="#704d36" opacity="0.62"/>
      <!-- Chiseled stone crevices -->
      <path d="M74 42 L86 70 L62 84 M114 146 L132 156 L124 174" fill="none" stroke="#543828" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" opacity="0.65"/>
      <!-- Mineral speckles -->
      ${circ(68, 66, 3.6, 'fill="#7d583e" opacity="0.55"')}
      ${circ(78, 122, 4.2, 'fill="#d9b793" opacity="0.55"')}
      ${circ(142, 134, 3.6, 'fill="#5c3e2c" opacity="0.52"')}
      <!-- Matte chalky stone bevel highlight -->
      <path d="M62 82 L76 48 L96 38" fill="none" stroke="#f5e3cc" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.62"/>`;
    front = `
      <!-- Crisp faceted amethyst crystal cluster emerging from a stone pocket on the front -->
      <g transform="translate(114 134)">
        <ellipse cx="0" cy="4" rx="22" ry="7" fill="#5e3e2c" stroke="${line}" stroke-width="2.6"/>
        ${crystal(-10, 3, 24, -22, '#e3c7ff', cryLine)}
        ${crystal(11, 3, 22, 24, '#b078f5', cryLine)}
        ${crystal(0, 5, 34, 2, '#d1a3ff', cryLine)}
        <path d="M-21 3 Q-8 11 0 9 Q10 11 21 3 Q12 13 0 13 Q-12 13 -21 3Z" fill="#8f6646" stroke="${line}" stroke-width="2.4" stroke-linejoin="round"/>
      </g>
      <!-- Cosy scalloped moss tuft draped over the lower-left stone rim -->
      <path d="M40 144 C36 134 48 128 56 136 C64 128 78 134 78 146 C88 148 92 162 80 168 C78 178 62 182 54 174 C44 176 34 166 40 156 C34 152 36 146 40 144Z" ${fillLine(e.moss, e.mossLine, 3)}/>
      <path d="M48 144 Q56 138 64 146 M54 156 Q64 152 72 158" fill="none" stroke="${e.mossHi}" stroke-width="3.2" stroke-linecap="round"/>
      <!-- Tiny resting pebbles at the base & amethyst sparkles -->
      ${ell(154, 178, 9, 5.5, fillLine('#a8805c', line, 2.4))}
      ${ell(142, 182, 6, 3.8, fillLine('#c9a27d', line, 2.2))}
      ${sparkle(164, 52, 8.5, '#f5e8ff', cryLine)}
      ${sparkle(134, 96, 6.5, '#ffffff', cryLine)}`;
  }

  const crack = eggCrackMarkup(cracks, maxCracks);
  return `
  <svg class="egg-svg" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="100" cy="186" rx="50" ry="8.5" fill="${INK}" opacity="0.18"/>
    <defs>
      <clipPath id="${id}"><path d="${shell}"/></clipPath>
      ${defs}
    </defs>
    ${back}
    <path d="${shell}" fill="url(#${id}g)"/>
    <g clip-path="url(#${id})">${inside}${crack}</g>
    <path d="${shell}" fill="none" stroke="${line}" stroke-width="${outlineW}" stroke-linejoin="round" stroke-linecap="round"/>
    ${front}
  </svg>`;
}

export { ACCENT };
