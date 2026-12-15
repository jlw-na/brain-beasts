// Hand-drawn storybook scene props and backgrounds (shop backgrounds, home scenes,
// and House / Boss House decor). Every prop uses the shared plum ink outline (#3b2d47),
// warm two-tone cel shading, and crisp highlights so zero system emoji appear in any scene.

import { INK } from './icons.js';

const S = `stroke="${INK}" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"`;
const S2 = `stroke="${INK}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"`;
const S3 = `stroke="${INK}" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round"`;
const shine = (d, w = 2.8) => `<path d="${d}" stroke="#fff" stroke-width="${w}" fill="none" opacity="0.72" stroke-linecap="round"/>`;

/** A storybook five-petal flower drawn in plum ink. 1em tall so font-size sets its size. */
export function flowerSVG(colour) {
  const petals = [0, 72, 144, 216, 288].map(a =>
    `<ellipse cx="20" cy="12" rx="6" ry="9" fill="${colour}" stroke="${INK}" stroke-width="2.5" transform="rotate(${a} 20 21)"/>`).join('');
  return `<svg class="ico" viewBox="0 0 40 48" aria-hidden="true">
    <path d="M20 22v24" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M20 38q7-4 9-1q-4 5-9 3z" fill="#6cc954" ${S2}/>
    ${petals}
    <circle cx="20" cy="21" r="5.5" fill="#ffd859" stroke="${INK}" stroke-width="2.5"/>
    <circle cx="18.5" cy="19.5" r="1.6" fill="#fff" opacity="0.8"/>
  </svg>`;
}

const PROPS = {
  // ---- Beach ----
  palm: `<path d="M36 60c-3-14-3-26 3-36h9c-6 10-5 22-1 36z" fill="#c9854a" ${S}/>
    <path d="M43 24c-6 10-5 22-1 36h5c-4-14-5-26 1-36z" fill="#a86834" opacity="0.55"/>
    <path d="M36 60c-3-14-3-26 3-36h9c-6 10-5 22-1 36z" fill="none" ${S}/>
    <path d="M38 51h8M38 42h8M39 33h7" stroke="${INK}" stroke-width="2.2" opacity="0.45" stroke-linecap="round"/>
    <path d="M42 22c-12-9-26-7-34 2 10-2 21 0 30 6z" fill="#52b848" ${S2}/>
    <path d="M44 21c-6-13-19-17-31-12 10 0 19 4 26 14z" fill="#6fd45b" ${S2}/>
    <path d="M44 21c5-12 14-15 20-12-7 3-12 7-15 15z" fill="#6fd45b" ${S2}/>
    <path d="M45 23c10-6 17-2 19 6-7-3-13-3-18 1z" fill="#52b848" ${S2}/>
    <circle cx="40" cy="26" r="4.5" fill="#8f542e" ${S2}/><circle cx="47" cy="27" r="4.5" fill="#7a4524" ${S2}/>`,

  shell: `<path d="M12 44c0-15 9-26 20-26s20 11 20 26c-4 3-8 4-13 5h-14c-5-1-9-2-13-5z" fill="#ffb8c8" ${S}/>
    <path d="M32 18c11 0 20 11 20 26-4 3-8 4-13 5h-7z" fill="#f092aa" opacity="0.45"/>
    <path d="M12 44c0-15 9-26 20-26s20 11 20 26c-4 3-8 4-13 5h-14c-5-1-9-2-13-5z" fill="none" ${S}/>
    <path d="M32 49V20M25 49l-4-24M39 49l4-24M19 47l-3-15M45 47l3-15" stroke="${INK}" stroke-width="2.2" opacity="0.55" stroke-linecap="round"/>
    <rect x="24" y="47" width="16" height="6" rx="3" fill="#ff9eb5" ${S2}/>
    ${shine('M19 29c3-4 6-6 9-7', 2.6)}`,

  starfish: `<path d="M32 10l6.2 14.5 15.8 1.5-12 10.5 3.6 15.5L32 44l-13.6 8 3.6-15.5-12-10.5 15.8-1.5z" fill="#ff8466" ${S}/>
    <circle cx="32" cy="31" r="2.2" fill="#ffe1b8"/><circle cx="32" cy="22" r="1.6" fill="#ffe1b8"/>
    <circle cx="41" cy="29" r="1.6" fill="#ffe1b8"/><circle cx="23" cy="29" r="1.6" fill="#ffe1b8"/>
    <circle cx="37" cy="39" r="1.6" fill="#ffe1b8"/><circle cx="27" cy="39" r="1.6" fill="#ffe1b8"/>`,

  // ---- Forest ----
  tree: `<path d="M26 60l2-24h8l2 24z" fill="#a86e42" ${S}/>
    <path d="M32 36h4l2 24h-6z" fill="#85522d" opacity="0.55"/>
    <path d="M26 60l2-24h8l2 24z" fill="none" ${S}/>
    <path d="M18 42c-8 0-12-7-9-14 1-6 6-9 11-9 2-8 10-13 18-10 7-4 17 1 17 10 5 1 8 6 7 12-1 6-6 11-13 11z" fill="#63bd4e" ${S}/>
    <path d="M49 20c5 1 8 6 7 12-1 6-6 11-13 11H18c16-2 29-9 31-23z" fill="#469638" opacity="0.55"/>
    <path d="M18 42c-8 0-12-7-9-14 1-6 6-9 11-9 2-8 10-13 18-10 7-4 17 1 17 10 5 1 8 6 7 12-1 6-6 11-13 11z" fill="none" ${S}/>
    ${shine('M17 22c3-5 8-8 14-8', 3)}`,

  pine: `<rect x="27" y="48" width="10" height="12" rx="2" fill="#9c643b" ${S}/>
    <path d="M10 50L32 28l22 22z" fill="#3e8c45" ${S}/>
    <path d="M14 38L32 18l18 20z" fill="#4fa652" ${S}/>
    <path d="M19 26L32 8l13 18z" fill="#67bf62" ${S}/>
    <path d="M32 8l13 18H32zM32 18l18 20H32zM32 28l22 22H32z" fill="#2d6e35" opacity="0.32"/>
    <path d="M10 50L32 28l22 22zM14 38L32 18l18 20zM19 26L32 8l13 18z" fill="none" ${S}/>`,

  mushroom: `<path d="M23 56c0-10 2-18 3-24h12c1 6 3 14 3 24z" fill="#fff2d6" ${S}/>
    <path d="M32 32h6c1 6 3 14 3 24h-9z" fill="#e6d2ad" opacity="0.6"/>
    <path d="M23 56c0-10 2-18 3-24h12c1 6 3 14 3 24z" fill="none" ${S}/>
    <path d="M9 36C9 20 19 11 32 11s23 9 23 25c-6 3-14 4-23 4s-17-1-23-4z" fill="#ff5a5a" ${S}/>
    <path d="M46 16c6 4 9 11 9 20-6 3-14 4-23 4-4 0-7-.3-10-.8 12-2 22-10 24-23.2z" fill="#d93843" opacity="0.5"/>
    <path d="M9 36C9 20 19 11 32 11s23 9 23 25c-6 3-14 4-23 4s-17-1-23-4z" fill="none" ${S}/>
    <circle cx="22" cy="24" r="4.5" fill="#fffdf8"/><circle cx="38" cy="20" r="3.8" fill="#fffdf8"/><circle cx="44" cy="31" r="4" fill="#fffdf8"/>`,

  // ---- Candy ----
  lollipop: `<rect x="29" y="38" width="6" height="22" rx="3" fill="#fffdf8" ${S2}/>
    <circle cx="32" cy="24" r="18" fill="#ff7eb6" ${S}/>
    <path d="M32 24m-13 0a13 13 0 1 1 24 6a9 9 0 1 1-17-5a5 5 0 1 1 9 2" fill="none" stroke="#fff6b8" stroke-width="5" stroke-linecap="round"/>
    <path d="M32 24m-13 0a13 13 0 1 1 24 6" fill="none" stroke="#6bc6ff" stroke-width="2.4" stroke-linecap="round" opacity="0.8"/>
    <circle cx="32" cy="24" r="18" fill="none" ${S}/>
    ${shine('M19 16c3-4 7-6 11-6.5', 3)}`,

  cupcake: `<path d="M16 36h32l-4 21H20z" fill="#ffbf66" ${S}/>
    <path d="M24 36l1 21M32 36v21M40 36l-1 21" stroke="#d98a2b" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M16 36h32l-4 21H20z" fill="none" ${S}/>
    <path d="M12 36c0-7 5-11 9-12 2-7 8-10 11-10s9 3 11 10c4 1 9 5 9 12-4 3-9 2-13 0-4 3-10 3-14 0-4 2-9 3-13 0z" fill="#ff96c8" ${S}/>
    <circle cx="32" cy="12" r="5.5" fill="#ff4d5a" ${S2}/>
    <circle cx="22" cy="29" r="1.8" fill="#ffd84d"/><circle cx="36" cy="27" r="1.8" fill="#6bd4ff"/><circle cx="43" cy="31" r="1.8" fill="#80ed99"/>
    ${shine('M19 25c2-3 5-5 8-5.5', 2.6)}`,

  candy: `<g transform="rotate(-24 32 32)">
    <path d="M12 25L4 19v26l8-6zM52 25l8-6v26l-8-6z" fill="#ff94c2" ${S2}/>
    <rect x="13" y="20" width="38" height="24" rx="12" fill="#6bc6ff" ${S}/>
    <path d="M23 20l-4 24M34 20l-4 24M45 20l-4 24" stroke="#fffdf8" stroke-width="5" opacity="0.85"/>
    <rect x="13" y="20" width="38" height="24" rx="12" fill="none" ${S}/>
    ${shine('M21 26h18', 2.6)}</g>`,

  doughnut: `<circle cx="32" cy="34" r="21" fill="#f0b669" ${S}/>
    <path d="M12 31c1-11 9-18 20-18s19 7 20 18c-3 4-7 1-10 4-4 3-8 1-10 0-2 1-6 3-10 0-3-3-7 0-10-4z" fill="#ff85ba" ${S2}/>
    <circle cx="32" cy="34" r="7.5" fill="#fbf3e4" ${S}/>
    <path d="M21 22l4 2M39 20l4 2M44 29l-3 3M19 31l4-1" stroke="#ffd84d" stroke-width="3" stroke-linecap="round"/>
    <path d="M30 18l3 2M42 25l3-1" stroke="#6bc6ff" stroke-width="3" stroke-linecap="round"/>`,

  // ---- Snow ----
  snowman: `<path d="M15 39L7 32M49 39l8-7" stroke="#8f5d3b" stroke-width="3.4" stroke-linecap="round"/>
    <circle cx="32" cy="45" r="15" fill="#f7fcff" ${S}/>
    <path d="M43 35a15 15 0 0 1-20 22 14 14 0 0 0 20-22z" fill="#cde5f5" opacity="0.75"/>
    <circle cx="32" cy="45" r="15" fill="none" ${S}/>
    <circle cx="32" cy="24" r="11" fill="#f7fcff" ${S}/>
    <rect x="20" y="32" width="24" height="6" rx="3" fill="#ff5a5a" ${S2}/>
    <path d="M36 36l4 10h-6l-2-10z" fill="#ff5a5a" ${S2}/>
    <circle cx="28" cy="22" r="2" fill="${INK}"/><circle cx="36" cy="22" r="2" fill="${INK}"/>
    <path d="M32 25l8 2-8 2z" fill="#ff8a24" ${S2}/>
    <circle cx="32" cy="44" r="2" fill="${INK}"/><circle cx="32" cy="51" r="2" fill="${INK}"/>
    <rect x="20" y="12" width="24" height="4" rx="2" fill="#493b5c" ${S2}/>
    <rect x="24" y="4" width="16" height="9" rx="2" fill="#493b5c" ${S2}/>`,

  snowPine: `<rect x="27" y="48" width="10" height="12" rx="2" fill="#9c643b" ${S}/>
    <path d="M10 50L32 28l22 22z" fill="#459469" ${S}/>
    <path d="M14 38L32 18l18 20z" fill="#57ad7b" ${S}/>
    <path d="M19 26L32 8l13 18z" fill="#6bc28e" ${S}/>
    <path d="M23 20l9-12 9 12q-4 3-9-1q-5 4-9 1z" fill="#fffdf8" ${S2}/>
    <path d="M17 34l5-6q4 3 10 0q6 3 10 0l5 6q-5 3-15 1q-10 2-15-1z" fill="#fffdf8" ${S2}/>`,

  // ---- Bedroom ----
  pictureFrame: `<rect x="8" y="13" width="48" height="38" rx="6" fill="#c9854a" ${S}/>
    <rect x="14" y="19" width="36" height="26" rx="2" fill="#cbe7f7" ${S2}/>
    <path d="M14 39l11-11 9 8 7-6 9 9v6H14z" fill="#9cd67e" ${S2}/>
    <circle cx="42" cy="26" r="4" fill="#ffd859" ${S2}/>`,

  teddy: `<circle cx="17" cy="17" r="7" fill="#c9854a" ${S}/><circle cx="17" cy="17" r="3.2" fill="#ffe1bd"/>
    <circle cx="47" cy="17" r="7" fill="#c9854a" ${S}/><circle cx="47" cy="17" r="3.2" fill="#ffe1bd"/>
    <ellipse cx="32" cy="46" rx="16" ry="13" fill="#c9854a" ${S}/>
    <ellipse cx="32" cy="47" rx="9" ry="7.5" fill="#ffe1bd"/>
    <circle cx="32" cy="26" r="14" fill="#d99457" ${S}/>
    <ellipse cx="32" cy="30" rx="7" ry="5.2" fill="#ffe1bd"/>
    <circle cx="26" cy="24" r="2.3" fill="${INK}"/><circle cx="38" cy="24" r="2.3" fill="${INK}"/>
    <ellipse cx="32" cy="28" rx="3" ry="2.2" fill="${INK}"/>
    <path d="M29 32q3 2.5 6 0" fill="none" ${S2}/>
    <path d="M32 39l-8-4v8zM32 39l8-4v8z" fill="#ff6b7a" ${S2}/>
    <circle cx="18" cy="52" r="5.5" fill="#ffe1bd" ${S2}/><circle cx="46" cy="52" r="5.5" fill="#ffe1bd" ${S2}/>`,

  plant: `<path d="M20 38h24l-3 20H23z" fill="#e07b53" ${S}/>
    <rect x="17" y="34" width="30" height="7" rx="3" fill="#f08f67" ${S}/>
    <path d="M32 34c-1-12-10-20-18-18 2 10 9 17 18 18z" fill="#52b848" ${S2}/>
    <path d="M32 34c1-12 10-20 18-18-2 10-9 17-18 18z" fill="#6fd45b" ${S2}/>
    <path d="M32 34c-5-11-4-22 0-26 4 4 5 15 0 26z" fill="#7be067" ${S2}/>`,

  // ---- Underwater ----
  bubbles: `<circle cx="24" cy="36" r="14" fill="#d6f4ff" fill-opacity="0.78" ${S}/>
    ${shine('M16 32c1-4 4-6 7-7', 3)}
    <circle cx="44" cy="22" r="10" fill="#d6f4ff" fill-opacity="0.78" ${S}/>
    ${shine('M39 19c1-3 3-4 5-4.5', 2.4)}
    <circle cx="44" cy="44" r="7" fill="#d6f4ff" fill-opacity="0.78" ${S2}/>`,

  coral: `<path d="M26 58v-14c-8-2-14-9-14-18 0-4 6-4 6 0 0 5 3 8 8 10V16c0-4 6-4 6 0v14c4-3 6-8 6-14 0-4 6-4 6 0 0 7-2 13-6 18 4-1 8-4 10-9 2-4 7-1 5 3-3 7-9 12-15 14v16z" fill="#ff7a96" ${S}/>
    <path d="M26 58v-14c-8-2-14-9-14-18 0-4 6-4 6 0 0 5 3 8 8 10V16c0-4 6-4 6 0v14c4-3 6-8 6-14 0-4 6-4 6 0 0 7-2 13-6 18 4-1 8-4 10-9 2-4 7-1 5 3-3 7-9 12-15 14v16z" fill="none" ${S}/>
    ${shine('M29 19v12', 2.4)}`,

  tropicalFish: `<path d="M12 32c7-13 24-15 35-3l11-9v24l-11-9c-11 12-28 10-35-3z" fill="#ff8a3d" ${S}/>
    <path d="M27 21c3 6 3 16 0 22M39 23c2 5 2 13 0 18" stroke="#fffdf8" stroke-width="5.5" fill="none"/>
    <path d="M12 32c7-13 24-15 35-3l11-9v24l-11-9c-11 12-28 10-35-3z" fill="none" ${S}/>
    <circle cx="20" cy="30" r="3.2" fill="${INK}"/><circle cx="19" cy="29" r="1.2" fill="#fff"/>`,

  octopus: `<path d="M16 42c-5 4-6 11-1 13 4 1 7-2 8-7M26 44c-1 7-1 12 3 13 3 1 5-3 5-8M38 44c1 7 1 12-3 13-3 1-5-3-5-8M48 42c5 4 6 11 1 13-4 1-7-2-8-7" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round"/>
    <path d="M16 42c-5 4-6 11-1 13 4 1 7-2 8-7M26 44c-1 7-1 12 3 13 3 1 5-3 5-8M38 44c1 7 1 12-3 13-3 1-5-3-5-8M48 42c5 4 6 11 1 13-4 1-7-2-8-7" fill="none" stroke="#b98cff" stroke-width="4.2" stroke-linecap="round"/>
    <circle cx="32" cy="27" r="17" fill="#c79eff" ${S}/>
    <circle cx="25" cy="27" r="3" fill="${INK}"/><circle cx="39" cy="27" r="3" fill="${INK}"/>
    <circle cx="24" cy="26" r="1.1" fill="#fff"/><circle cx="38" cy="26" r="1.1" fill="#fff"/>
    <path d="M27 34q5 4 10 0" fill="none" ${S2}/>
    ${shine('M21 17c3-3 6-4 9-4', 2.8)}`,

  // ---- Space ----
  planet: `<ellipse cx="32" cy="34" rx="28" ry="9" fill="none" stroke="${INK}" stroke-width="7" transform="rotate(-18 32 34)"/>
    <ellipse cx="32" cy="34" rx="28" ry="9" fill="none" stroke="#7fe3ff" stroke-width="3.6" transform="rotate(-18 32 34)"/>
    <circle cx="32" cy="32" r="16" fill="#ff9e66" ${S}/>
    <path d="M43 21a16 16 0 0 1-22 22 15 15 0 0 0 22-22z" fill="#e06e3f" opacity="0.55"/>
    <circle cx="32" cy="32" r="16" fill="none" ${S}/>
    <path d="M7 42c8 4 38-5 50-16" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
    <path d="M7 42c8 4 38-5 50-16" fill="none" stroke="#ffd859" stroke-width="3.6" stroke-linecap="round"/>
    ${shine('M22 24c2-3 5-5 8-5.5', 2.6)}`,

  rocket: `<g transform="rotate(24 32 32)">
    <path d="M27 48l5 12 5-12z" fill="#ff8a24" ${S2}/><path d="M29.5 48l2.5 7 2.5-7z" fill="#ffd84d"/>
    <path d="M22 36L13 46l10 2zM42 36l9 10-10 2z" fill="#ff616b" ${S2}/>
    <path d="M32 7c9 8 11 20 10 38H22C21 27 23 15 32 7z" fill="#fffdf8" ${S}/>
    <path d="M25 18h14c-2-5-4-8-7-11-3 3-5 6-7 11z" fill="#ff616b" ${S2}/>
    <circle cx="32" cy="29" r="5.5" fill="#78d4ff" ${S2}/>
    <circle cx="30.5" cy="27.5" r="1.8" fill="#fff"/></g>`,

  sparkleStar: `<path d="M32 6q0 22 22 22q-22 0-22 22q0-22-22-22q22 0 22-22z" fill="#ffd84d" ${S}/>
    <path d="M32 14q0 14 14 14q-14 0-14 14q0-14-14-14q14 0 14-14z" fill="#fff8c4"/>
    <circle cx="51" cy="14" r="3.5" fill="#fff2a6" ${S2}/>`,

  // ---- Volcano ----
  volcano: `<circle cx="28" cy="12" r="6" fill="#d9d2e0" ${S2}/><circle cx="37" cy="9" r="5" fill="#ebe6f0" ${S2}/>
    <path d="M6 56L24 22h16l18 34z" fill="#694c5c" ${S}/>
    <path d="M32 22h8l18 34H36z" fill="#4f3645" opacity="0.55"/>
    <path d="M6 56L24 22h16l18 34z" fill="none" ${S}/>
    <path d="M22 22h20l-2 10-5-5-3 9-4-7-4 5z" fill="#ff7324" ${S2}/>
    <path d="M26 22h12l-2 5-4-2-4 3z" fill="#ffd84d"/>`,

  boulder: `<path d="M12 52L8 34l14-18h20l14 16-4 20z" fill="#7d6e82" ${S}/>
    <path d="M42 16l14 16-4 20H30l6-22z" fill="#5c4f63" opacity="0.55"/>
    <path d="M12 52L8 34l14-18h20l14 16-4 20z" fill="none" ${S}/>
    <path d="M24 24l6 10-5 10M38 30l7 8" stroke="#ff8224" stroke-width="2.8" fill="none" stroke-linecap="round"/>`,

  // ---- Castle (Set Mastery) ----
  castle: `<path d="M16 14v-9l9 4-9 4zM48 14v-9l9 4-9 4zM32 9V2l8 3.5L32 9z" fill="#ff7a96" ${S2}/>
    <rect x="10" y="24" width="12" height="34" fill="#fff5e6" ${S}/>
    <rect x="42" y="24" width="12" height="34" fill="#fff5e6" ${S}/>
    <rect x="20" y="28" width="24" height="30" fill="#fffdf8" ${S}/>
    <polygon points="8,25 16,11 24,25" fill="#9c7aff" ${S}/>
    <polygon points="40,25 48,11 56,25" fill="#9c7aff" ${S}/>
    <polygon points="22,28 32,8 42,28" fill="#ff85b8" ${S}/>
    <path d="M26 58V44a6 6 0 0 1 12 0v14z" fill="#b57947" ${S2}/>
    <circle cx="16" cy="36" r="2.8" fill="#78d4ff" ${S2}/><circle cx="48" cy="36" r="2.8" fill="#78d4ff" ${S2}/>`,

  // ---- Golden Arena (Achievement) ----
  banner: `<path d="M18 10v48" stroke="${INK}" stroke-width="6.5" stroke-linecap="round"/>
    <path d="M18 10v48" stroke="#ffd84d" stroke-width="3" stroke-linecap="round"/>
    <circle cx="18" cy="9" r="4" fill="#ffd84d" ${S2}/>
    <path d="M20 14h34l-7 11 7 11H20z" fill="#ff5a6b" ${S}/>
    <path d="M20 22h28M20 28h28" stroke="#ffd84d" stroke-width="2.8" opacity="0.85"/>`,

  // ---- House & Boss House Floor Decor ----
  window: `<rect x="12" y="12" width="40" height="40" rx="6" fill="#bfe8ff" ${S}/>
    <path d="M12 32h40M32 12v40" ${S}/>
    <rect x="12" y="12" width="40" height="40" rx="6" fill="none" stroke="#c9854a" stroke-width="6"/>
    <rect x="12" y="12" width="40" height="40" rx="6" fill="none" ${S}/>`,

  bed: `<rect x="8" y="26" width="8" height="28" rx="3" fill="#b57947" ${S}/>
    <rect x="48" y="34" width="8" height="20" rx="3" fill="#b57947" ${S}/>
    <rect x="16" y="32" width="14" height="10" rx="4" fill="#fffdf8" ${S2}/>
    <rect x="14" y="38" width="38" height="14" rx="4" fill="#ff9ec4" ${S}/>`,

  sofa: `<rect x="10" y="24" width="44" height="22" rx="8" fill="#7d9cf0" ${S}/>
    <rect x="6" y="32" width="10" height="18" rx="4" fill="#6384e0" ${S}/>
    <rect x="48" y="32" width="10" height="18" rx="4" fill="#6384e0" ${S}/>
    <rect x="15" y="38" width="34" height="12" rx="4" fill="#9bb5ff" ${S}/>`,

  door: `<path d="M16 58V22a16 16 0 0 1 32 0v36z" fill="#c9854a" ${S}/>
    <path d="M22 54V24a10 10 0 0 1 20 0v30" fill="none" stroke="#9c6234" stroke-width="2.5"/>
    <circle cx="40" cy="39" r="3" fill="#ffd84d" ${S2}/>`,

  books: `<rect x="10" y="42" width="44" height="12" rx="3" fill="#5ca8ff" ${S}/>
    <rect x="14" y="30" width="38" height="12" rx="3" fill="#ff7a96" ${S}/>
    <rect x="12" y="18" width="40" height="12" rx="3" fill="#7be07b" ${S}/>
    <path d="M18 48h26M22 36h22M20 24h24" stroke="#fff" stroke-width="2.4" opacity="0.7" stroke-linecap="round"/>`,

  candle: `<rect x="24" y="30" width="16" height="26" rx="3" fill="#fff2d6" ${S}/>
    <path d="M24 34c4 3 7 0 10 3 3-3 5 0 6-2v-5H24z" fill="#fffdf8"/>
    <rect x="18" y="52" width="28" height="6" rx="3" fill="#9c8aa8" ${S2}/>
    <path d="M32 28c-6 0-8-5-6-10 1-3 4-6 6-10 2 4 5 7 6 10 2 5 0 10-6 10z" fill="#ff9633" ${S2}/>
    <path d="M32 25c-3 0-4-3-3-5 1-2 2-4 3-6 1 2 2 4 3 6 1 2 0 5-3 5z" fill="#ffe666"/>`,
};

/** Render a storybook scene prop as inline SVG sized by font-size (.ico). */
export function propSVG(name, cls = 'ico') {
  return `<svg class="${cls}" viewBox="0 0 64 64" aria-hidden="true">${PROPS[name] || ''}</svg>`;
}

/** A hand-drawn storybook heavy punching bag with hanging ring, leather straps, cel shading and target star. */
export function punchBagSVG() {
  return `<svg class="bag-svg" viewBox="0 0 120 178" aria-hidden="true">
    <!-- Hanging leather straps & brass swivel ring -->
    <path d="M52 16L36 42M68 16L84 42" stroke="${INK}" stroke-width="11" stroke-linecap="round"/>
    <path d="M52 16L36 42M68 16L84 42" stroke="#b57a45" stroke-width="5.5" stroke-linecap="round"/>
    <circle cx="60" cy="14" r="9.5" fill="#d3dce8" stroke="${INK}" stroke-width="3.8"/>
    <circle cx="60" cy="14" r="4" fill="#fbf3e4" stroke="${INK}" stroke-width="2.5"/>
    <!-- Heavy leather bag silhouette -->
    <path d="M22 52C22 38 34 34 60 34s38 4 38 18l3 86c0 22-14 34-41 34s-41-12-41-34z" fill="#e85650" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    <!-- Right-side cel shadow -->
    <path d="M84 37c9 3 14 7 14 15l3 86c0 22-14 34-41 34-6 0-12-.7-17-2 22-3 36-15 36-36l-2-82c0-7 2-12 7-15z" fill="#c4383b" opacity="0.62"/>
    <!-- Top & bottom stitched leather trim caps -->
    <path d="M22 52C22 38 34 34 60 34s38 4 38 18v8c-12 4-26 6-38 6s-26-2-38-6z" fill="#a8343a" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M20 144c12 5 26 7 40 7s28-2 40-7c-2 18-15 28-40 28s-38-10-40-28z" fill="#a8343a" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
    <!-- Re-stroke clean outer edge -->
    <path d="M22 52C22 38 34 34 60 34s38 4 38 18l3 86c0 22-14 34-41 34s-41-12-41-34z" fill="none" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    <!-- Strap rivets -->
    <circle cx="37" cy="48" r="4" fill="#ffd859" stroke="${INK}" stroke-width="2.4"/>
    <circle cx="83" cy="48" r="4" fill="#ffd859" stroke="${INK}" stroke-width="2.4"/>
    <!-- Cream & gold target emblem -->
    <circle cx="60" cy="102" r="26" fill="#fff6e0" stroke="${INK}" stroke-width="3.4"/>
    <circle cx="60" cy="102" r="18" fill="#ffd859" stroke="${INK}" stroke-width="2.8"/>
    <path d="M60 88l3.8 8.8 9.6.8-7.3 6.3 2.2 9.3-8.3-4.9-8.3 4.9 2.2-9.3-7.3-6.3 9.6-.8z" fill="#ff7a3d" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <!-- Stitch dashes & crisp storybook highlight -->
    <path d="M28 64h64M26 140h68" stroke="#fff2d6" stroke-width="2.2" stroke-dasharray="6 6" opacity="0.55" stroke-linecap="round"/>
    <path d="M30 76v42" stroke="#fff" stroke-width="5" opacity="0.52" stroke-linecap="round"/>
    <circle cx="30" cy="126" r="2.8" fill="#fff" opacity="0.55"/>
  </svg>`;
}
