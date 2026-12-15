// Furniture for the House and the Boss House: hand-drawn storybook pieces in the shared plum ink, so the
// rooms look lived in (a bedroom, a kitchen and lounge, a garden; a throne room, a training hall and a
// treasure vault). Each piece has its own viewBox and is placed by `piece()` as a span sized by its height,
// with `aspect-ratio` giving the width (Safari 15+). Everything is static SVG; only the torch flames and the
// lamp glows animate, with opacity and transform, so the A9 stays smooth.

import { INK } from './icons.js';
import { propSVG, flowerSVG, punchBagSVG } from './sceneArt.js';

const S = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const S2 = `stroke="${INK}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"`;
const line = (d, w = 2.2, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const shine = (d, w = 2.4) => `<path d="${d}" stroke="#fff" stroke-width="${w}" fill="none" opacity="0.7" stroke-linecap="round"/>`;
const flame = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><g class="fx-flame">
    <path d="M0 0c-7 0-9-6-7-11 1-4 5-7 7-12 2 5 6 8 7 12 2 5 0 11-7 11z" fill="#ff9633" ${S2}/>
    <path d="M0-3c-3 0-4-3-3-5l3-6 3 6c1 2 0 5-3 5z" fill="#ffe666"/></g></g>`;

// [width, height, markup]
const PIECES = {
  // ==================== Bedroom ====================
  bed: [150, 84, `
    <path d="M6 82V24a13 13 0 0 1 26 0v58z" fill="#c4875a" ${S}/>
    <path d="M12 30a7 7 0 0 1 14 0v14H12z" fill="#a86e42" opacity="0.6"/>
    <rect x="126" y="44" width="18" height="38" rx="6" fill="#c4875a" ${S}/>
    <rect x="28" y="50" width="100" height="18" rx="5" fill="#fffdf8" ${S}/>
    <rect x="34" y="36" width="30" height="18" rx="8" fill="#fff" ${S2}/>
    ${shine('M40 41h14', 2)}
    <path d="M58 46h66a5 5 0 0 1 5 5v14a5 5 0 0 1-5 5H62c-7 0-10-4-10-9v-7c0-4 2-8 6-8z" fill="#ff9ec4" ${S}/>
    <path d="M58 46c-4 0-6 4-6 8v4h77v-7a5 5 0 0 0-5-5z" fill="#ffc2da"/>
    <path d="M58 46h66a5 5 0 0 1 5 5v14a5 5 0 0 1-5 5H62c-7 0-10-4-10-9v-7c0-4 2-8 6-8z" fill="none" ${S}/>
    <circle cx="74" cy="62" r="3" fill="#fff" opacity="0.8"/><circle cx="94" cy="56" r="3" fill="#fff" opacity="0.8"/>
    <circle cx="112" cy="63" r="3" fill="#fff" opacity="0.8"/><circle cx="84" cy="66" r="2" fill="#fff" opacity="0.8"/>`],

  nightstand: [54, 96, `
    <rect x="23" y="40" width="8" height="14" fill="#9c8aa8" ${S2}/>
    <path d="M27 20c10 0 13 2 14 6l4 14H9l4-14c1-4 4-6 14-6z" fill="#ffd35c" ${S}/>
    <path d="M14 34h26" stroke="#fff" stroke-width="2" opacity="0.6"/>
    <ellipse class="fx-glow" cx="27" cy="44" rx="22" ry="8" fill="#fff4b8" opacity="0.5"/>
    <rect x="6" y="54" width="42" height="34" rx="4" fill="#b57947" ${S}/>
    <path d="M6 70h42" ${S2}/>
    <circle cx="27" cy="62" r="2.4" fill="#ffd84d" ${S2}/><circle cx="27" cy="78" r="2.4" fill="#ffd84d" ${S2}/>
    <path d="M10 88v6M44 88v6" ${S}/>`],

  window: [88, 78, `
    <rect x="14" y="10" width="60" height="54" rx="6" fill="#bfe8ff" ${S}/>
    <path d="M28 26c0-5 7-6 9-2 2-3 8-2 8 2 3 0 4 4 1 5H29c-3 0-4-4-1-5z" fill="#fff"/>
    <circle cx="62" cy="22" r="5" fill="#ffd84d" opacity="0.9"/>
    <path d="M14 37h60M44 10v54" stroke="#c9854a" stroke-width="5"/>
    <rect x="14" y="10" width="60" height="54" rx="6" fill="none" stroke="#c9854a" stroke-width="6"/>
    <rect x="14" y="10" width="60" height="54" rx="6" fill="none" ${S}/>
    <path d="M4 6h80" stroke="#8f5d3b" stroke-width="5" stroke-linecap="round"/>
    <path d="M6 6c0 20 6 40 2 66h14c-6-18-4-44 0-66z" fill="#ff8fb8" ${S2}/>
    <path d="M82 6c0 20-6 40-2 66H66c6-18 4-44 0-66z" fill="#ff8fb8" ${S2}/>
    <path d="M7 44c5 2 10 2 14 0M81 44c-5 2-10 2-14 0" stroke="#ffd84d" stroke-width="3" stroke-linecap="round"/>`],

  bookshelf: [64, 108, `
    <rect x="4" y="4" width="56" height="100" rx="4" fill="#b57947" ${S}/>
    <rect x="10" y="10" width="44" height="88" fill="#8f5d3b"/>
    <path d="M10 38h44M10 68h44" stroke="#c4875a" stroke-width="5"/>
    <rect x="12" y="16" width="7" height="20" rx="1.5" fill="#5ca8ff" ${S2}/><rect x="20" y="14" width="7" height="22" rx="1.5" fill="#ff7a96" ${S2}/>
    <rect x="28" y="18" width="6" height="18" rx="1.5" fill="#7be07b" ${S2}/><path d="M37 36l6-18 6 2-6 16z" fill="#ffd35c" ${S2}/>
    <rect x="12" y="48" width="8" height="18" rx="1.5" fill="#b58cff" ${S2}/><rect x="21" y="44" width="7" height="22" rx="1.5" fill="#ff9f43" ${S2}/>
    <circle cx="42" cy="58" r="8" fill="#ff6b6b" ${S2}/>${shine('M38 55a4 4 0 0 1 4-3', 1.8)}
    <rect x="12" y="78" width="16" height="18" rx="3" fill="#fff2d6" ${S2}/><path d="M16 84h8M16 89h6" stroke="${INK}" stroke-width="1.6"/>
    <rect x="32" y="74" width="7" height="22" rx="1.5" fill="#38b6a8" ${S2}/><rect x="40" y="76" width="7" height="20" rx="1.5" fill="#ff7a96" ${S2}/>`],

  toybox: [70, 62, `
    <circle cx="20" cy="14" r="6" fill="#c9854a" ${S2}/><circle cx="40" cy="14" r="6" fill="#c9854a" ${S2}/>
    <circle cx="30" cy="22" r="12" fill="#c9854a" ${S}/>
    <circle cx="26" cy="20" r="1.8" fill="${INK}"/><circle cx="34" cy="20" r="1.8" fill="${INK}"/>
    <ellipse cx="30" cy="26" rx="4" ry="3" fill="#ffe1bd"/><circle cx="30" cy="25" r="1.4" fill="${INK}"/>
    <path d="M52 30l6-20 8 4z" fill="#ffd35c" ${S2}/>
    <rect x="4" y="30" width="62" height="30" rx="5" fill="#5ca8ff" ${S}/>
    <rect x="2" y="26" width="66" height="9" rx="4" fill="#3f8fe8" ${S}/>
    <path d="M28 40l3 6 6 1-4 4 1 6-6-3-6 3 1-6-4-4 6-1z" fill="#ffd84d" ${S2}/>`],

  rug: [160, 26, `
    <ellipse cx="80" cy="13" rx="76" ry="10" fill="#b9a3ff" ${S}/>
    <ellipse cx="80" cy="13" rx="58" ry="6.5" fill="none" stroke="#fff" stroke-width="2.4" stroke-dasharray="6 5" opacity="0.8"/>
    <ellipse cx="80" cy="13" rx="34" ry="3.5" fill="#ffc2da"/>`],

  frame: [52, 46, `
    <rect x="4" y="4" width="44" height="38" rx="5" fill="#ffd35c" ${S}/>
    <rect x="10" y="10" width="32" height="26" rx="2" fill="#cbe7f7"/>
    <path d="M10 36l9-12 7 8 5-5 11 9z" fill="#7cc45e"/>
    <circle cx="35" cy="16" r="3.5" fill="#ff9f43"/>
    <rect x="10" y="10" width="32" height="26" rx="2" fill="none" ${S2}/>`],

  // ==================== Kitchen & lounge ====================
  fridge: [56, 112, `
    <rect x="4" y="4" width="48" height="104" rx="9" fill="#f2f7ff" ${S}/>
    <path d="M40 8c5 2 8 5 8 10v80c0 4-3 7-7 7" fill="none" stroke="#c9d6ea" stroke-width="5"/>
    <path d="M4 40h48" ${S}/>
    <rect x="40" y="18" width="5" height="14" rx="2.5" fill="#9c8aa8" ${S2}/>
    <rect x="40" y="48" width="5" height="22" rx="2.5" fill="#9c8aa8" ${S2}/>
    <circle cx="16" cy="56" r="4.5" fill="#ff6b6b" ${S2}/><rect x="22" y="66" width="10" height="8" rx="1.5" fill="#ffd35c" ${S2}/>
    <path d="M14 82l3 6 6 1-4 4 1 6-6-3" fill="#7be07b" ${S2}/>
    <rect x="12" y="16" width="12" height="14" rx="1.5" fill="#fff" ${S2}/><path d="M15 21h6M15 25h4" stroke="#ff7a96" stroke-width="1.6"/>
    <path d="M8 108v2M48 108v2" ${S}/>`],

  stove: [70, 96, `
    <path d="M24 32c-3-4 3-6 0-11M35 30c-3-4 3-6 0-11M46 32c-3-4 3-6 0-11" class="fx-steam" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity="0.85"/>
    <rect x="18" y="34" width="34" height="16" rx="4" fill="#ff7a5c" ${S}/>
    <rect x="14" y="32" width="42" height="6" rx="3" fill="#ff9a80" ${S2}/>
    <path d="M14 36H6M56 36h8" stroke="${INK}" stroke-width="3.4" stroke-linecap="round"/>
    <rect x="4" y="50" width="62" height="42" rx="5" fill="#e6ecf5" ${S}/>
    <circle cx="14" cy="57" r="3" fill="#ff6b6b" ${S2}/><circle cx="26" cy="57" r="3" fill="#ffd35c" ${S2}/><circle cx="38" cy="57" r="3" fill="#7be07b" ${S2}/>
    <rect x="12" y="64" width="46" height="22" rx="4" fill="#3b2d47"/>
    <rect x="16" y="68" width="38" height="14" rx="3" fill="#ffb15c" opacity="0.75"/>
    ${shine('M20 71h12', 2)}`],

  counter: [96, 80, `
    <path d="M18 30c0-9 6-14 14-14s14 5 14 14z" fill="#fff2d6" ${S2}/>
    <circle cx="25" cy="20" r="6" fill="#ff6b6b" ${S2}/><circle cx="37" cy="18" r="6" fill="#7be07b" ${S2}/><path d="M30 14c3-6 8-8 12-7-1 5-6 8-12 7z" fill="#ffd84d" ${S2}/>
    <path d="M14 30h36c0 6-8 10-18 10s-18-4-18-10z" fill="#5ca8ff" ${S}/>
    <rect x="62" y="16" width="14" height="22" rx="4" fill="#fffdf8" ${S2}/><path d="M76 22c5 0 5 10 0 10" fill="none" ${S2}/>
    <path d="M65 24h8" stroke="#ff7a96" stroke-width="2.4"/>
    <rect x="2" y="38" width="92" height="8" rx="3" fill="#d9c2a3" ${S}/>
    <rect x="6" y="46" width="84" height="32" rx="3" fill="#7fc8b8" ${S}/>
    <path d="M48 46v32" ${S2}/>
    <rect x="38" y="56" width="4" height="10" rx="2" fill="#fffdf8" ${S2}/><rect x="54" y="56" width="4" height="10" rx="2" fill="#fffdf8" ${S2}/>`],

  wallShelf: [84, 40, `
    <rect x="16" y="6" width="12" height="20" rx="3" fill="#ffd35c" ${S2}/><rect x="15" y="4" width="14" height="5" rx="2" fill="#ff9f43" ${S2}/>
    <rect x="34" y="10" width="12" height="16" rx="3" fill="#fff" ${S2}/><path d="M46 14c5 0 5 8 0 8" fill="none" ${S2}/>
    <rect x="54" y="8" width="12" height="18" rx="3" fill="#ff8fb8" ${S2}/><rect x="53" y="6" width="14" height="5" rx="2" fill="#ff6b98" ${S2}/>
    <rect x="4" y="26" width="76" height="6" rx="3" fill="#b57947" ${S}/>
    <path d="M14 32l4 6M70 32l-4 6" ${S}/>`],

  couch: [140, 78, `
    <rect x="16" y="14" width="108" height="36" rx="14" fill="#7d9cf0" ${S}/>
    <path d="M70 18v30" stroke="#6384e0" stroke-width="3"/>
    ${shine('M26 22h30M84 22h30')}
    <rect x="4" y="34" width="24" height="34" rx="10" fill="#6384e0" ${S}/>
    <rect x="112" y="34" width="24" height="34" rx="10" fill="#6384e0" ${S}/>
    <rect x="24" y="44" width="92" height="22" rx="8" fill="#9bb5ff" ${S}/>
    <path d="M70 46v18" ${S2}/>
    <path d="M30 28c4-6 18-6 22 0 2 4-1 12-11 13-10-1-13-9-11-13z" fill="#ffd35c" ${S2}/>
    <path d="M14 68v6M126 68v6" ${S}/>`],

  floorLamp: [44, 120, `
    <ellipse class="fx-glow" cx="22" cy="34" rx="22" ry="10" fill="#fff4b8" opacity="0.5"/>
    <path d="M10 26L16 6h12l6 20z" fill="#ff9f43" ${S}/>
    <path d="M14 20h16" stroke="#fff" stroke-width="2" opacity="0.6"/>
    <path d="M22 26v86" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>
    <path d="M22 26v86" stroke="#d9c2a3" stroke-width="2.4" stroke-linecap="round"/>
    <ellipse cx="22" cy="114" rx="14" ry="4.5" fill="#9c8aa8" ${S2}/>`],

  tv: [80, 92, `
    <path d="M30 6l10 12 12-14" fill="none" ${S2}/>
    <rect x="8" y="18" width="64" height="44" rx="8" fill="#3b2d47" ${S}/>
    <rect x="14" y="24" width="52" height="32" rx="5" fill="#8fd8f0"/>
    <path d="M14 48c10-6 16 4 26-2s16-2 26 2v3a5 5 0 0 1-5 5H19a5 5 0 0 1-5-5z" fill="#7cc45e"/>
    <path d="M40 38c-3-4-9-1-6 3l6 5 6-5c3-4-3-7-6-3z" fill="#ff6b98"/>
    ${shine('M18 29l6-3', 2)}
    <rect x="4" y="62" width="72" height="26" rx="4" fill="#b57947" ${S}/>
    <path d="M40 62v26" ${S2}/><circle cx="34" cy="75" r="2.2" fill="#ffd84d" ${S2}/><circle cx="46" cy="75" r="2.2" fill="#ffd84d" ${S2}/>`],

  clock: [44, 44, `
    <circle cx="22" cy="22" r="18" fill="#fffdf8" ${S}/>
    <circle cx="22" cy="22" r="18" fill="none" stroke="#ff8f6b" stroke-width="3"/>
    <circle cx="22" cy="22" r="18" fill="none" ${S2}/>
    <path d="M22 11v11l7 5" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="22" cy="22" r="2" fill="${INK}"/>`],

  // ==================== Garden ====================
  swing: [96, 100, `
    <path d="M10 98L26 8M86 98L70 8" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
    <path d="M10 98L26 8M86 98L70 8" stroke="#ff8f6b" stroke-width="3" stroke-linecap="round"/>
    <path d="M18 8h60" stroke="${INK}" stroke-width="8" stroke-linecap="round"/>
    <path d="M18 8h60" stroke="#ffd35c" stroke-width="4" stroke-linecap="round"/>
    <g class="fx-swing"><path d="M38 10v58M58 10v58" stroke="${INK}" stroke-width="2"/>
    <rect x="32" y="66" width="32" height="7" rx="3" fill="#5ca8ff" ${S2}/></g>`],

  sandpit: [100, 44, `
    <rect x="4" y="14" width="92" height="26" rx="6" fill="#c4875a" ${S}/>
    <path d="M10 18c10-6 26-4 40-6s30-2 40 6v14H10z" fill="#ffe29a"/>
    <path d="M14 28c6-2 10 0 14-2M60 30c6-2 10 0 14-2" stroke="#e8c272" stroke-width="2" stroke-linecap="round"/>
    <path d="M26 24l-3-14h14l-3 14z" fill="#ff6b6b" ${S2}/><path d="M23 10c2-6 12-6 14 0" fill="none" ${S2}/>
    <path d="M66 22l10-16" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M74 4l6 2-2 6-6-2z" fill="#5ca8ff" ${S2}/>
    <path d="M60 22c0-4 10-4 10 0z" fill="#ffd35c" ${S2}/>`],

  birdhouse: [44, 104, `
    <path d="M22 50v52" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>
    <path d="M22 50v52" stroke="#a86e42" stroke-width="2.6" stroke-linecap="round"/>
    <rect x="8" y="22" width="28" height="30" rx="3" fill="#ffd35c" ${S}/>
    <path d="M4 24L22 6l18 18" fill="#ff6b6b" ${S}/>
    <circle cx="22" cy="34" r="5" fill="${INK}"/>
    <path d="M18 44h8" ${S2}/>`],

  bush: [80, 50, `
    <path d="M8 46c-6-10 2-20 12-18 0-12 16-18 24-10 6-8 22-6 24 6 10 0 14 12 6 22z" fill="#5cbf4a" ${S}/>
    <path d="M14 44c0-6 4-10 10-10M46 26c4-2 10 0 12 4" fill="none" stroke="#3f9a3a" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="28" cy="26" r="3" fill="#ff6b98" ${S2}/><circle cx="52" cy="34" r="3" fill="#ffd84d" ${S2}/><circle cx="64" cy="22" r="3" fill="#ff6b98" ${S2}/>`],

  cloud: [90, 40, `
    <path d="M14 34c-10 0-12-12-2-14 0-10 14-14 20-6 4-10 22-10 26 0 10-4 20 4 16 12 8 2 6 8 0 8z" fill="#fff" ${S2} opacity="0.95"/>`],

  // ==================== Boss House ====================
  throne: [84, 120, `
    <path d="M16 110V30c0-12 10-24 26-28 16 4 26 16 26 28v80z" fill="#7a49b8" ${S}/>
    <path d="M24 100V34c0-8 8-18 18-22 10 4 18 14 18 22v66z" fill="#9c6bff"/>
    <path d="M42 18l4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1z" fill="#ffd35c" ${S2}/>
    <rect x="10" y="66" width="64" height="16" rx="6" fill="#e84a4a" ${S}/>
    ${shine('M18 71h30', 2)}
    <rect x="6" y="56" width="14" height="36" rx="5" fill="#ffc93c" ${S}/>
    <rect x="64" y="56" width="14" height="36" rx="5" fill="#ffc93c" ${S}/>
    <rect x="12" y="82" width="60" height="28" rx="3" fill="#ffc93c" ${S}/>
    <circle cx="42" cy="96" r="5" fill="#42d4ff" ${S2}/>
    <circle cx="13" cy="54" r="5" fill="#ff5c8a" ${S2}/><circle cx="71" cy="54" r="5" fill="#ff5c8a" ${S2}/>`],

  pennant: [40, 92, `
    <path d="M4 6h32" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>
    <path d="M4 6h32" stroke="#ffc93c" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M8 8h24v74l-12-10-12 10z" fill="#c73e5c" ${S}/>
    <path d="M12 30l4 6 4-8 4 8 4-6-2 12H14z" fill="#ffd35c" ${S2}/>
    <path d="M8 18h24M8 54h24" stroke="#ffd35c" stroke-width="2.4"/>`],

  torch: [34, 70, `
    <ellipse class="fx-glow" cx="17" cy="22" rx="17" ry="17" fill="#ffb84d" opacity="0.35"/>
    ${flame(17, 30, 1.1)}
    <path d="M8 30h18l-4 12h-10z" fill="#9c8aa8" ${S2}/>
    <path d="M17 42v18" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>
    <path d="M17 42v18" stroke="#8f5d3b" stroke-width="2.6" stroke-linecap="round"/>
    <rect x="9" y="56" width="16" height="8" rx="2" fill="#7d6e82" ${S2}/>`],

  carpet: [180, 22, `
    <path d="M14 4h152l10 14H4z" fill="#c73e5c" ${S}/>
    <path d="M18 8h144l6 7H12z" fill="none" stroke="#ffd35c" stroke-width="2.2"/>`],

  chandelier: [90, 60, `
    <path d="M45 0v14" stroke="${INK}" stroke-width="2.4"/>
    <path d="M10 28c10 12 60 12 70 0" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>
    <path d="M10 28c10 12 60 12 70 0" fill="none" stroke="#ffc93c" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="45" cy="18" r="6" fill="#ffc93c" ${S2}/>
    <rect x="8" y="22" width="6" height="8" fill="#fff2d6" ${S2}/><rect x="42" y="30" width="6" height="8" fill="#fff2d6" ${S2}/><rect x="76" y="22" width="6" height="8" fill="#fff2d6" ${S2}/>
    ${flame(11, 22, 0.45)}${flame(45, 30, 0.45)}${flame(79, 22, 0.45)}`],

  dummy: [56, 112, `
    <path d="M28 70v38" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
    <path d="M28 70v38" stroke="#a86e42" stroke-width="3" stroke-linecap="round"/>
    <path d="M14 108h28" ${S}/>
    <path d="M4 44h48" stroke="${INK}" stroke-width="8" stroke-linecap="round"/>
    <path d="M4 44h48" stroke="#e8c272" stroke-width="4" stroke-linecap="round"/>
    <path d="M14 36c0-6 6-8 14-8s14 2 14 8l-2 36H16z" fill="#f0d08a" ${S}/>
    <circle cx="28" cy="52" r="9" fill="#fff" ${S2}/><circle cx="28" cy="52" r="5" fill="#ff6b6b"/><circle cx="28" cy="52" r="1.8" fill="#fff"/>
    <circle cx="28" cy="16" r="12" fill="#f0d08a" ${S}/>
    <path d="M22 14l4 3M34 14l-4 3M23 21c3 2 7 2 10 0" fill="none" ${S2}/>
    <path d="M18 10c3-4 7-6 10-6" fill="none" stroke="#c99a50" stroke-width="2"/>`],

  weights: [90, 60, `
    <path d="M10 56V24M80 56V24" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>
    <path d="M10 56V24M80 56V24" stroke="#9c8aa8" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M4 58h82" ${S}/>
    <path d="M10 26h70M10 44h70" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
    <rect x="18" y="16" width="10" height="20" rx="3" fill="#e84a4a" ${S2}/><rect x="62" y="16" width="10" height="20" rx="3" fill="#e84a4a" ${S2}/>
    <rect x="22" y="36" width="8" height="16" rx="3" fill="#3f8fe8" ${S2}/><rect x="60" y="36" width="8" height="16" rx="3" fill="#3f8fe8" ${S2}/>
    <rect x="38" y="38" width="6" height="12" rx="2" fill="#ffc93c" ${S2}/><rect x="46" y="38" width="6" height="12" rx="2" fill="#ffc93c" ${S2}/>`],

  mat: [150, 20, `
    <path d="M12 3h126l10 14H2z" fill="#54a0ff" ${S}/>
    <path d="M52 3l-4 14M100 3l4 14" stroke="#3a7fd0" stroke-width="2.4"/>`],

  chest: [96, 76, `
    <path d="M12 34c0-14 12-26 36-26s36 12 36 26z" fill="#a86e42" ${S}/>
    <path d="M20 14c8-4 16-6 28-6" fill="none" stroke="#c4875a" stroke-width="3" stroke-linecap="round"/>
    <circle cx="30" cy="34" r="6" fill="#ffd35c" ${S2}/><circle cx="44" cy="30" r="6" fill="#ffd35c" ${S2}/><circle cx="58" cy="33" r="6" fill="#ffd35c" ${S2}/>
    <circle cx="70" cy="36" r="5" fill="#ffd35c" ${S2}/><path d="M48 24l5 6-5 6-5-6z" fill="#42d4ff" ${S2}/>
    <path d="M22 30l-4 8 6 2z" fill="#ff5c8a" ${S2}/>
    <rect x="8" y="38" width="80" height="34" rx="5" fill="#b57947" ${S}/>
    <path d="M8 46h80" stroke="#ffc93c" stroke-width="4"/><path d="M8 46h80" fill="none" ${S2}/>
    <path d="M24 38v34M72 38v34" stroke="#ffc93c" stroke-width="5"/>
    <rect x="42" y="44" width="12" height="14" rx="3" fill="#ffc93c" ${S2}/><circle cx="48" cy="51" r="2" fill="${INK}"/>`],

  coins: [80, 34, `
    <path d="M6 32c4-14 16-24 34-24s30 10 34 24z" fill="#ffc93c" ${S}/>
    <circle cx="24" cy="22" r="5" fill="#ffe27a" ${S2}/><circle cx="40" cy="15" r="5" fill="#ffe27a" ${S2}/><circle cx="56" cy="22" r="5" fill="#ffe27a" ${S2}/>
    <circle cx="34" cy="27" r="4" fill="#ffe27a" ${S2}/><path d="M64 28l4-6 4 6-4 4z" fill="#ff5c8a" ${S2}/>`],

  barrel: [50, 64, `
    <path d="M8 8c10-4 24-4 34 0 4 16 4 32 0 48-10 4-24 4-34 0-4-16-4-32 0-48z" fill="#b57947" ${S}/>
    <path d="M6 20c12 3 26 3 38 0M6 44c12 3 26 3 38 0" stroke="#7d6e82" stroke-width="4"/>
    <path d="M6 20c12 3 26 3 38 0M6 44c12 3 26 3 38 0" fill="none" ${S2}/>
    <path d="M18 8c-2 16-2 32 0 48M32 8c2 16 2 32 0 48" fill="none" stroke="#8f5d3b" stroke-width="2"/>`],

  vaultArch: [80, 100, `
    <path d="M6 98V40a34 34 0 0 1 68 0v58z" fill="#5a4878" ${S}/>
    <path d="M16 98V42a24 24 0 0 1 48 0v56z" fill="#22183a"/>
    <path d="M40 18v80M16 58h48" stroke="#3a2c58" stroke-width="3"/>
    <path d="M24 98V78M32 98V74M48 98V74M56 98V78" stroke="#9c8aa8" stroke-width="3" stroke-linecap="round"/>`],
};

/** One furniture piece as inline SVG filling its box. */
export function furnitureSVG(name) {
  const p = PIECES[name];
  if (!p) return '';
  return `<svg viewBox="0 0 ${p[0]} ${p[1]}" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${p[2]}</svg>`;
}

/**
 * A placed piece: `h` is its height as a % of the room, `x` its left edge in % (or `right` for the right
 * edge), `y` its bottom in %. `front` puts it in front of the wall line but still behind the creatures.
 * `art` can be ready-made SVG markup (for props from sceneArt.js) with `ratio` as width / height.
 */
export function piece(name, { x, right, y = 18, h = 60, cls = '', art, ratio, max } = {}) {
  const p = PIECES[name];
  const r = ratio || (p ? p[0] / p[1] : 1);
  const side = right != null ? `right:${right}%` : `left:${x}%`;
  const cap = max ? `max-height:${max}px;` : '';
  const svg = art || furnitureSVG(name);
  // Art that moves inside its own drawing (flames, the swing) repaints every frame. "fx-live" gives the piece a
  // layer of its own (style.css), so only this small piece repaints instead of the whole house.
  const live = /fx-flame|fx-swing|twinkle|disco-spin/.test(svg) ? ' fx-live' : '';
  return `<span class="fur fur-${name}${cls ? ' ' + cls : ''}${live}" style="${side};bottom:${y}%;height:${h}%;${cap}aspect-ratio:${r.toFixed(3)}">${svg}</span>`;
}

// Props drawn for the shop backgrounds, reused here (their art is a 64 x 64 square).
const prop = (name, opts) => piece(name, { ...opts, ratio: 1, art: propSVG(name, 'fur-prop') });

// ==================== The rooms ====================
// Each room is a full-width layer of decor behind the walking creatures. Pieces sit against the wall
// (the wall meets the floor 28% up from the bottom) and rugs lie on the floor in front.

export function bedroomDecor() {
  return [
    piece('window', { x: 30, y: 46, h: 44, max: 96 }),
    piece('frame', { x: 62, y: 54, h: 26, max: 54 }),
    piece('bed', { x: 1.5, y: 14, h: 60, max: 132 }),
    piece('nightstand', { x: 24.5, y: 16, h: 50, max: 112 }),
    piece('rug', { x: 38, y: 4, h: 13, max: 30 }),
    piece('bookshelf', { right: 16, y: 16, h: 66, max: 150 }),
    piece('toybox', { right: 3, y: 12, h: 36, max: 82 }),
  ].join('');
}

export function kitchenDecor() {
  return [
    piece('wallShelf', { x: 14, y: 62, h: 20, max: 44 }),
    piece('clock', { x: 49, y: 56, h: 24, max: 52 }),
    piece('fridge', { x: 1.5, y: 14, h: 72, max: 160 }),
    piece('stove', { x: 10.5, y: 15, h: 54, max: 120 }),
    piece('counter', { x: 20.5, y: 15, h: 46, max: 100 }),
    piece('rug', { right: 22, y: 4, h: 13, max: 30 }),
    piece('tv', { x: 56, y: 16, h: 50, max: 110 }),
    piece('couch', { right: 11, y: 12, h: 44, max: 100 }),
    piece('floorLamp', { right: 3, y: 14, h: 70, max: 156 }),
    prop('plant', { x: 47, y: 14, h: 34, max: 76 }),
  ].join('');
}

export function gardenDecor() {
  return `
    <svg class="garden-fence" aria-hidden="true"><defs><pattern id="picket" width="26" height="46" patternUnits="userSpaceOnUse">
      <path d="M5 46V10l6-7 6 7v36z" fill="#fffdf8" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/></pattern></defs>
      <rect x="0" y="14" width="100%" height="6" fill="#e8dcc6" stroke="${INK}" stroke-width="2"/>
      <rect x="0" y="30" width="100%" height="6" fill="#e8dcc6" stroke="${INK}" stroke-width="2"/>
      <rect x="0" y="0" width="100%" height="46" fill="url(#picket)"/></svg>
    ${piece('cloud', { x: 34, y: 70, h: 20, max: 40, cls: 'fx-drift' })}
    ${piece('cloud', { x: 66, y: 76, h: 14, max: 30, cls: 'fx-drift slow' })}
    ${prop('tree', { x: 0, y: 22, h: 80, max: 170 })}
    ${piece('swing', { x: 15, y: 16, h: 66, max: 150 })}
    ${piece('birdhouse', { x: 47, y: 24, h: 56, max: 124 })}
    ${piece('bush', { right: 24, y: 30, h: 30, max: 64 })}
    ${piece('sandpit', { right: 4, y: 6, h: 26, max: 56 })}
    ${piece('flower', { x: 30, y: 6, h: 18, max: 40, ratio: 1, art: flowerSVG('#ffd859') })}
    ${piece('flower', { x: 60, y: 4, h: 16, max: 36, ratio: 1, art: flowerSVG('#ff94c2') })}
    ${piece('flower', { right: 30, y: 8, h: 15, max: 34, ratio: 1, art: flowerSVG('#b9a3ff') })}`;
}

export function throneDecor() {
  return [
    piece('chandelier', { x: 42, y: 66, h: 34, max: 70 }),
    piece('pennant', { x: 4, y: 40, h: 56, max: 112 }),
    piece('pennant', { right: 4, y: 40, h: 56, max: 112 }),
    piece('torch', { x: 15, y: 44, h: 40, max: 84 }),
    piece('torch', { right: 15, y: 44, h: 40, max: 84 }),
    piece('carpet', { x: 31, y: 4, h: 13, max: 28 }),
    piece('throne', { x: 44.5, y: 15, h: 70, max: 150 }),
  ].join('');
}

export function trainingDecor() {
  return [
    piece('punchbag', { x: 4, y: 24, h: 70, max: 150, ratio: 120 / 178, art: punchBagSVG() }),
    piece('torch', { x: 33, y: 44, h: 40, max: 84 }),
    piece('torch', { right: 33, y: 44, h: 40, max: 84 }),
    piece('mat', { x: 34, y: 4, h: 12, max: 26 }),
    piece('weights', { x: 15, y: 15, h: 38, max: 84 }),
    piece('dummy', { right: 14, y: 15, h: 70, max: 156 }),
    piece('barrel', { right: 3, y: 14, h: 36, max: 80 }),
  ].join('');
}

export function treasureDecor() {
  return [
    piece('vaultArch', { x: 44, y: 18, h: 66, max: 146 }),
    piece('torch', { x: 37, y: 46, h: 38, max: 80 }),
    piece('torch', { right: 37, y: 46, h: 38, max: 80 }),
    piece('chest', { x: 3, y: 14, h: 46, max: 104 }),
    piece('coins', { x: 18, y: 10, h: 18, max: 40 }),
    piece('barrel', { x: 25, y: 16, h: 36, max: 80 }),
    piece('chest', { right: 4, y: 14, h: 40, max: 92 }),
    piece('coins', { right: 18, y: 8, h: 16, max: 36 }),
    piece('barrel', { right: 23, y: 16, h: 32, max: 72 }),
  ].join('');
}
