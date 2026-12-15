// Settings for this device (not per player): sounds, music, volume and calm mode. Kept in local storage
// on this iPad or tablet only; they aren't part of a player's save, so they aren't backed up to the PC.

import { setAudio } from './sound.js';

const KEY = 'brainbeasts.settings';
const DEFAULTS = { sound: true, music: true, volume: 3, calm: false };

function load() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
  catch (e) { return { ...DEFAULTS }; }
}

let current = load();

export function settings() { return current; }

export function setSetting(key, value) {
  current = { ...current, [key]: value };
  try { localStorage.setItem(KEY, JSON.stringify(current)); } catch (e) { /* private mode: keep it for now */ }
  apply();
}

// Calm mode puts a class on <body>: the stylesheet and battle effects drop the white flashes, screen
// shakes and flashing disco floor.
function apply() {
  setAudio(current);
  document.body.classList.toggle('calm', !!current.calm);
}

apply();
