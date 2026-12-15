// Saving: each profile is kept in local storage (fast, always there to read straight away) and
// backed up somewhere safer, at most every few seconds:
// - in Safari: to the PC, through serve.py (saves/brainbeasts/). Safari can clear website storage,
//   and the storage is tied to the PC's address, so the PC copy is the safety net.
// - in the app: to one file per profile in the app's own private folder (Documents on iOS, which is
//   kept and included in iCloud and computer backups; the app's data folder on Android, kept through
//   updates). A web view's storage can be cleared on its own, so when the app starts, init() brings
//   back anything local storage has lost.
// - by hand: grown-ups can save every player to one backup file and load it back (exportFile and
//   readBackupFile below). That is the only copy that survives uninstalling the app or moves to a new
//   tablet: on Android an uninstalled app's own files go with it, and a reinstalled app isn't allowed
//   to read files its earlier install wrote to shared storage (a file picker can, though).
// - the free web version on the support site (WEB_LITE) has no PC to back up to: local storage is all there is,
//   so it asks the browser to keep it (persistent storage), and grown-ups are told to use Save backup.

import { inApp, plugin, platformName, WEB_LITE } from './platform.js';

// The game was called Hatchlings until 24 November 2026; the rename started everyone afresh, so
// nothing is read from the old 'hatchlings.*' keys or folders.
const KEY = 'brainbeasts.saves';
const API = '/api/save/brainbeasts/';

// ---- Profile versions and upgrades ----
// From the first App Store release, saves are never wiped again. Any change to what a profile
// holds bumps PROFILE_VERSION and adds a step here that upgrades the old shape:
// MIGRATIONS[n] turns a version n profile into a version n + 1 profile, in place. For example:
//   2: p => { p.creatures.forEach(c => { c.hat = c.hat || null; }); },
// Every saved copy (local storage, PC and app files) is upgraded as it is read.
export const PROFILE_VERSION = 2;
const OLDEST_KEPT = 2; // version 1 profiles were retired with version 2
const MIGRATIONS = {
};

for (let v = OLDEST_KEPT; v < PROFILE_VERSION; v++) {
  if (!MIGRATIONS[v]) console.error(`save.js: no upgrade from profile version ${v} to ${v + 1}`);
}

/** The profile brought up to PROFILE_VERSION, or null if it can't be used. */
function upgrade(p) {
  if (!p || typeof p !== 'object' || !p.id || !Array.isArray(p.creatures)) return null;
  let v = p.version || 1;
  if (v < OLDEST_KEPT) return null;
  // A profile from a newer copy of the game (version > PROFILE_VERSION) is kept as it is.
  while (v < PROFILE_VERSION && MIGRATIONS[v]) {
    MIGRATIONS[v](p);
    p.version = ++v;
  }
  return p;
}

// ---- Local storage ----
function readLocal() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    if (data && data.profiles) {
      for (const id of Object.keys(data.profiles)) {
        if (!upgrade(data.profiles[id])) delete data.profiles[id];
      }
      data.order = (data.order || []).filter(id => data.profiles[id]);
      return data;
    }
  } catch (e) { /* fall through */ }
  return { profiles: {}, order: [], lastId: null };
}

let store = readLocal();

function writeLocal() {
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* storage full or blocked */ }
}

/** Add or replace a profile in the store, keeping the list order. */
function keep(profile) {
  store.profiles[profile.id] = profile;
  if (!store.order.includes(profile.id)) store.order.push(profile.id);
}

// ---- The backup: the PC in Safari, the app's private folder in the app ----
const fs = plugin('Filesystem');
const DIR = platformName === 'ios' ? 'DOCUMENTS' : 'DATA'; // Android's DOCUMENTS is the shared one
const FOLDER = 'brainbeasts';
const REMOVED = 'brainbeasts-removed';

const pcBackup = {
  write(p) {
    return fetch(API + p.id, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(p),
      keepalive: true,
    });
  },
  async read(id) {
    const res = await fetch(API + id);
    return res.ok ? res.json() : null;
  },
  async ids() {
    const res = await fetch(API);
    return res.ok ? res.json() : [];
  },
  // Removing from the iPad leaves the PC copy, so it can be restored.
  async remove() {},
};

const fileBackup = {
  write(p) {
    return fs.writeFile({
      path: `${FOLDER}/${p.id}.json`, directory: DIR, encoding: 'utf8', recursive: true,
      data: JSON.stringify(p),
    });
  },
  async read(id) {
    const r = await fs.readFile({ path: `${FOLDER}/${id}.json`, directory: DIR, encoding: 'utf8' });
    return JSON.parse(r.data);
  },
  async ids() {
    let r;
    try { r = await fs.readdir({ path: FOLDER, directory: DIR }); } catch (e) { return []; } // no saves yet
    return r.files
      .map(f => (typeof f === 'string' ? f : f.name))
      .filter(name => name.endsWith('.json'))
      .map(name => name.slice(0, -5));
  },
  // Kept to one side rather than deleted, so a profile removed by mistake can still be got back.
  async remove(id) {
    const p = await fileBackup.read(id);
    await fs.writeFile({
      path: `${REMOVED}/${id}.json`, directory: DIR, encoding: 'utf8', recursive: true,
      data: JSON.stringify(p),
    });
    await fs.deleteFile({ path: `${FOLDER}/${id}.json`, directory: DIR });
  },
};

// Missing in the app if the Filesystem plugin wasn't installed, and in the web version: then local storage is all
// there is.
const backupStore = inApp ? (fs ? fileBackup : null) : WEB_LITE ? null : pcBackup;

/**
 * Only in Safari opened from serve.py. In the app, the restore-from-PC screen isn't needed: init() restores from the
 * app's own files. The web version has no PC.
 */
export const canRestoreFromPC = !inApp && !WEB_LITE;

// Ask the browser not to clear the web version's saves when it's short of space. Safari may still clear a website's
// storage after a week without a visit, so the About Lite card tells grown-ups to use Save backup. (A Home Screen
// copy on iOS has its own separate storage, so adding it later doesn't keep Safari's saves.)
if (WEB_LITE) navigator.storage?.persist?.().catch(() => { /* not offered: nothing more to do */ });

/**
 * Call once before the first screen. In the app, brings back any profile that local storage is
 * missing or holds an older copy of, and backs up any the files are missing.
 */
export async function init() {
  if (!inApp || !backupStore) return;
  const ids = await backupStore.ids();
  const found = [];
  for (const id of ids) {
    try {
      const p = upgrade(await backupStore.read(id));
      if (p && p.id === id) found.push(p);
    } catch (e) { /* unreadable file: skip it, the local copy (if any) is kept */ }
  }
  found.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  let changed = false;
  for (const p of found) {
    const local = store.profiles[p.id];
    if (!local || (p.savedAt || 0) > (local.savedAt || 0)) { keep(p); changed = true; }
  }
  if (changed) writeLocal();
  for (const id of store.order) {
    const file = found.find(p => p.id === id);
    if (!file || (file.savedAt || 0) < (store.profiles[id].savedAt || 0)) queueBackup(id);
  }
}

export function listProfiles() {
  return store.order.map(id => store.profiles[id]).filter(Boolean);
}

export function getProfile(id) {
  return store.profiles[id] || null;
}

export function lastProfileId() {
  return store.lastId;
}

export function newId() {
  const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
  let id = '';
  for (let i = 0; i < 10; i++) id += chars[Math.floor(Math.random() * chars.length)];
  return id;
}

// ---- Saving, with the backup sent at most every few seconds ----
const pending = new Map();

export function saveProfile(profile) {
  profile.savedAt = Date.now();
  keep(profile);
  store.lastId = profile.id;
  writeLocal();
  queueBackup(profile.id);
}

function queueBackup(id) {
  if (backupStore && !pending.has(id)) {
    pending.set(id, setTimeout(() => backup(id), 3000));
  }
}

function backup(id) {
  pending.delete(id);
  const p = store.profiles[id];
  if (!p) return;
  backupStore.write(p).catch(() => { /* PC not reachable, or the file couldn't be written: the local copy is still safe */ });
}

/** Send any waiting backups straight away (e.g. when the app is closed). */
export function flushBackups() {
  for (const [id, timer] of pending) {
    clearTimeout(timer);
    backup(id);
  }
}

/** If the PC holds a newer copy of this profile (e.g. after a restore), use it. */
export async function syncFromPC(id) {
  if (!canRestoreFromPC) return null;
  try {
    const remote = upgrade(await pcBackup.read(id));
    const local = store.profiles[id];
    if (remote && remote.id === id && (!local || (remote.savedAt || 0) > (local.savedAt || 0))) {
      keep(remote);
      writeLocal();
      return remote;
    }
  } catch (e) { /* offline */ }
  return null;
}

/** Profiles saved on the PC that aren't on this iPad, for the Restore screen. */
export async function restorableProfiles() {
  if (!canRestoreFromPC) return [];
  try {
    const ids = (await pcBackup.ids()).filter(id => !store.profiles[id]);
    const found = [];
    for (const id of ids) {
      const p = upgrade(await pcBackup.read(id));
      if (p && p.id === id) found.push(p);
    }
    return found;
  } catch (e) {
    return [];
  }
}

export function addRestored(profile) {
  keep(profile);
  writeLocal();
}

/**
 * Remove a profile from this iPad. In Safari the PC backup stays, so it can be restored; in the
 * app its file is moved to a "removed" folder. Only call it for a profile that isn't open: an open
 * profile is saved again when the app is put away.
 */
export function removeLocal(id) {
  if (pending.has(id)) { clearTimeout(pending.get(id)); pending.delete(id); }
  delete store.profiles[id];
  store.order = store.order.filter(x => x !== id);
  if (store.lastId === id) store.lastId = null;
  writeLocal();
  if (backupStore) backupStore.remove(id).catch(() => { /* no file to move */ });
}

// ---- Backup files for grown-ups ----
const BACKUP_GAME = 'brainbeasts';

/** Every player on this device, as one backup file's text. */
function backupText() {
  return JSON.stringify({ game: BACKUP_GAME, savedAt: Date.now(), profiles: listProfiles() });
}

/**
 * Saves every player to one backup file: in the app to the tablet's Documents/Brain Beasts folder,
 * in a browser as a download. Returns where it went, to tell the grown-up.
 */
export async function exportFile() {
  const d = new Date();
  const two = n => String(n).padStart(2, '0');
  const name = `brainbeasts-backup-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}.json`;
  if (inApp && fs) {
    await fs.writeFile({ path: `Brain Beasts/${name}`, directory: 'DOCUMENTS', encoding: 'utf8', recursive: true, data: backupText() });
    return `${platformName === 'ios' ? 'Files' : 'Documents'} › Brain Beasts › ${name}`;
  }
  const url = URL.createObjectURL(new Blob([backupText()], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return `Downloads › ${name}`;
}

/** The players in a backup file's text, or null if it isn't a Brain Beasts backup. */
export function readBackupFile(text) {
  let data;
  try { data = JSON.parse(text); } catch (e) { return null; }
  if (!data || data.game !== BACKUP_GAME || !Array.isArray(data.profiles)) return null;
  return data.profiles.map(upgrade).filter(Boolean);
}

/** Players from the text of single save files (one profile each, e.g. Brain Beasts Lite's), skipping any unreadable. */
export function readSaveTexts(texts) {
  return texts.map(t => { try { return upgrade(JSON.parse(t)); } catch (e) { return null; } }).filter(Boolean);
}

/** Adds the players from a backup file, replacing any already here with the same id. */
export function addFromBackup(profiles) {
  for (const p of profiles) {
    keep(p);
    queueBackup(p.id);
  }
  writeLocal();
}
