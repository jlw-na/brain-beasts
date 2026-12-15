// Friend battles: two players on the same local network battle with teams of up to three creatures.
//   1. Pick your team (tap creatures in the order they should fight).
//   2. Nearby friends waiting on the same Wi-Fi appear automatically for one-tap joining; or host a
//      battle (which advertises on the network and shows a 4-digit code) or type a friend's code.
//   3. Transport adapter:
//      - In Safari: uses serve.py (/api/arena) on the local network.
//      - In the standalone iPad app (Capacitor): plugs into the native `LocalArena` MultipeerConnectivity
//        plugin so two iPads on the same Wi-Fi/Bluetooth battle directly without any PC server.
// Creatures fight one at a time; the winner stays in with the health it has left. Nobody gets hurt for real
// (their health at home doesn't change) and it costs no energy or food. Both players get coins.

import { VERSUS as V, ELEMENTS, elementOf, STAGE_NAMES, ageOf } from './data.js';
import { creatureSVG } from './creature.js';
import { simulateTeamBattle, swapSides } from './battle.js';
import { playFight } from './battleScreen.js';
import { ARENAS } from './arenaArt.js';
import { sfx } from './sound.js';
import { inApp, plugin } from './platform.js';
import { icon, COIN, starRow, avatarSVG } from './icons.js';
import { leave } from './transition.js';

const API = '/api/arena';
const escapeHtml = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

/** What the other iPad needs to draw and battle a creature. Nothing else of the save is sent. */
const snapshot = cr => ({
  name: String(cr.name).slice(0, 12), species: cr.species, colour: cr.colour, pattern: cr.pattern, stage: cr.stage,
  stats: { strength: cr.stats.strength, speed: cr.stats.speed, brains: cr.stats.brains },
  path: (cr.path || []).slice(0, 2), outfit: { ...(cr.outfit || {}) },
});

async function httpCall(path = '', method = 'GET', body = null) {
  const opts = { method };
  if (body) { opts.headers = { 'Content-Type': 'application/json' }; opts.body = JSON.stringify(body); }
  const res = await fetch(API + path, opts);
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

// Local-network transport: native MultipeerConnectivity plugin in the standalone iPad app, or serve.py in Safari.
const nativeArena = inApp ? plugin('LocalArena') : null;
const transport = nativeArena ? {
  native: true,
  list: () => nativeArena.listPeers().then(r => ({ status: 200, data: r.peers || [] })),
  host: side => nativeArena.host({ side }).then(data => ({ status: 200, data })),
  poll: code => nativeArena.poll({ code }).then(data => ({ status: data ? 200 : 404, data })),
  join: (code, side) => nativeArena.join({ code, side }).then(data => ({ status: 200, data })),
  cancel: code => nativeArena.cancel({ code }).catch(() => {}),
} : {
  native: false,
  list: () => httpCall('', 'GET'),
  host: side => httpCall('', 'POST', side),
  poll: code => httpCall('/' + code, 'GET'),
  join: (code, side) => httpCall('/' + code, 'POST', side),
  cancel: code => httpCall('/' + code, 'DELETE').catch(() => {}),
};

/**
 * ctx: { app, profile, persist(), toast(text), onExit() }
 * Returns a cleanup function that stops timers and polling.
 */
export function openVersus(ctx) {
  const { app, profile } = ctx;
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
  let gone = false;
  let activeHostCode = null;
  const stop = () => {
    gone = true;
    timers.forEach(clearTimeout);
    timers.clear();
    if (activeHostCode) { transport.cancel(activeHostCode); activeHostCode = null; }
  };
  const $ = s => app.querySelector(s);
  const me = { name: String(profile.name).slice(0, 12), avatar: profile.avatar };

  // The team, in fighting order (indexes into profile.creatures). Starts with the creature being looked after.
  let team = [profile.active];

  const offline = () => {
    sfx.no();
    ctx.toast(inApp && !nativeArena ? 'Needs local network plugin 📡' : "Can't find the PC 🖥️");
  };

  // ---------- 1. Pick a team (with live nearby Wi-Fi lobby discovery) ----------
  function pickTeam() {
    if (activeHostCode) { transport.cancel(activeHostCode); activeHostCode = null; }
    leave(app);
    app.innerHTML = `
      <div class="screen versus-screen">
        <button class="icon-btn close-btn corner" id="back" aria-label="Back">✖</button>
        <h1 class="title">${icon('friends')} Pick your team!</h1>
        <div class="team-grid">
          ${profile.creatures.map((cr, i) => `
            <button class="team-card" data-i="${i}" aria-label="${escapeHtml(cr.name)}">
              <span class="team-art">${creatureSVG(cr, 'happy')}</span>
              <span class="team-name">${ELEMENTS[elementOf(cr.species)].icon} ${escapeHtml(cr.name)}</span>
              <span class="team-stars" aria-label="${STAGE_NAMES[cr.stage]}">${starRow(cr.stage + 1, cr.stage + 1)}</span>
              <span class="team-badge"></span>
            </button>`).join('')}
        </div>
        <div class="nearby-box" id="nearby"></div>
        <div class="versus-go">
          <button class="big-btn" id="host"><span class="go-icon">${icon('wifi')}</span> Host battle</button>
          <button class="big-btn alt" id="join"><span class="go-icon">${icon('keypad')}</span> Type a code</button>
        </div>
      </div>`;
    let inPick = true;
    const mark = () => {
      app.querySelectorAll('.team-card').forEach(b => {
        const n = team.indexOf(+b.dataset.i);
        b.classList.toggle('picked', n >= 0);
        b.querySelector('.team-badge').textContent = n >= 0 ? n + 1 : '';
      });
      $('#host').disabled = $('#join').disabled = !team.length;
      app.querySelectorAll('.nearby-btn').forEach(b => { b.disabled = !team.length; });
    };
    app.querySelectorAll('.team-card').forEach(b => b.addEventListener('click', () => {
      const i = +b.dataset.i;
      if (team.includes(i)) team = team.filter(x => x !== i);
      else if (team.length < V.teamSize) team.push(i);
      else { sfx.no(); ctx.toast(`${V.teamSize} is the most! 👫`); return; }
      sfx.tap();
      mark();
    }));
    $('#back').addEventListener('click', () => { inPick = false; sfx.tap(); ctx.onExit(); });
    $('#host').addEventListener('click', () => { inPick = false; sfx.tap(); host(); });
    $('#join').addEventListener('click', () => { inPick = false; sfx.tap(); joinPad(); });
    mark();

    // Auto-discover waiting friends on the same network!
    const nearbyEl = $('#nearby');
    let lastNearbyKey = '';
    async function scanNearby() {
      if (gone || !inPick) return;
      if (inApp && !nativeArena) return;
      try {
        const r = await transport.list();
        if (gone || !inPick) return;
        const list = (r.status === 200 && Array.isArray(r.data)) ? r.data : [];
        const key = list.map(x => `${x.code}:${x.player?.name}`).join('|');
        if (key !== lastNearbyKey) {
          lastNearbyKey = key;
          nearbyEl.innerHTML = list.length ? `
            <div class="nearby-label">${icon('wifi')} On your Wi-Fi now:</div>
            <div class="nearby-list">${list.map(w => `
              <button class="nearby-btn" data-code="${escapeHtml(w.code)}"${team.length ? '' : ' disabled'}>
                <span class="nearby-av">${avatarSVG(w.player?.avatar)}</span>
                <span>Join ${escapeHtml(w.player?.name || 'Friend')}!</span>
                <span class="nearby-go">${icon('battle')}</span>
              </button>`).join('')}</div>` : '';
          nearbyEl.querySelectorAll('.nearby-btn').forEach(b => b.addEventListener('click', async () => {
            if (!team.length) return;
            inPick = false;
            sfx.tap();
            let jr;
            try { jr = await transport.join(b.dataset.code, mySide()); } catch (e) { jr = null; }
            if (gone) return;
            if (jr && jr.status === 200) { start(jr.data, 'b'); return; }
            if (!jr) offline();
            else { sfx.no(); ctx.toast(jr.status === 409 ? 'That battle has started 🙈' : 'Battle closed 🤔'); }
            pickTeam();
          }));
        }
      } catch (e) { /* offline: keep quiet until the player taps Host/Join */ }
      if (!gone && inPick) later(scanNearby, 2000);
    }
    scanNearby();
  }

  const mySide = () => ({ player: me, team: team.map(i => snapshot(profile.creatures[i])) });

  // ---------- 2a. Host a battle (visible on Wi-Fi AND via 4-digit code) ----------
  async function host() {
    let res;
    try { res = await transport.host(mySide()); } catch (e) { offline(); return; }
    if (gone) return;
    if (res.status !== 200) { offline(); return; }
    const code = res.data.code;
    activeHostCode = code;
    leave(app);
    app.innerHTML = `
      <div class="screen versus-screen">
        <button class="icon-btn close-btn corner" id="back" aria-label="Back">✖</button>
        <h1 class="title">Waiting on Wi-Fi…</h1>
        <p class="subtitle">Your friend can tap your name, or type this code:</p>
        <div class="code-show">${[...code].map(d => `<span>${d}</span>`).join('')}</div>
        <div class="versus-wait">${teamRow(mySide().team)}<span class="wait-dots"><i></i><i></i><i></i></span><span class="wait-friend">${icon('friends')}</span></div>
      </div>`;
    sfx.chime();
    $('#back').addEventListener('click', () => { sfx.tap(); stop(); ctx.onExit(); });
    const poll = async () => {
      if (gone) return;
      let r;
      try { r = await transport.poll(code); } catch (e) { r = null; }
      if (gone) return;
      if (r && r.status === 200 && r.data.guest) { activeHostCode = null; start(r.data, 'a'); return; }
      if (r && r.status === 404) { activeHostCode = null; offline(); pickTeam(); return; }
      later(poll, V.pollMs);
    };
    later(poll, V.pollMs);
  }

  // ---------- 2b. Type a friend's code ----------
  function joinPad() {
    let digits = '';
    leave(app);
    app.innerHTML = `
      <div class="screen versus-screen">
        <button class="icon-btn close-btn corner" id="back" aria-label="Back">✖</button>
        <h1 class="title">Type the code!</h1>
        <div class="code-show typing" id="slots">${'<span></span>'.repeat(4)}</div>
        <div class="num-pad">
          ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button class="num-key" data-n="${n}">${n}</button>`).join('')}
          <button class="num-key del" id="del" aria-label="Delete">⌫</button>
          <button class="num-key" data-n="0">0</button>
          <span></span>
        </div>
      </div>`;
    const slots = [...app.querySelectorAll('#slots span')];
    const show = () => slots.forEach((s, i) => { s.textContent = digits[i] || ''; s.classList.toggle('next', i === digits.length); });
    let busy = false;
    app.querySelectorAll('.num-key[data-n]').forEach(b => b.addEventListener('click', async () => {
      if (busy || digits.length >= 4) return;
      sfx.tap();
      digits += b.dataset.n;
      show();
      if (digits.length < 4) return;
      busy = true;
      let r;
      try { r = await transport.join(digits, mySide()); } catch (e) { r = null; }
      if (gone) return;
      busy = false;
      if (r && r.status === 200) { start(r.data, 'b'); return; }
      if (!r) offline();
      else { sfx.no(); ctx.toast(r.status === 409 ? 'That battle has started 🙈' : 'No battle with that code 🤔'); }
      const box = $('#slots');
      box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
      digits = '';
      later(show, 300);
    }));
    $('#del').addEventListener('click', () => { if (busy) return; sfx.tap(); digits = digits.slice(0, -1); show(); });
    $('#back').addEventListener('click', () => { sfx.tap(); pickTeam(); });
    show();
  }

  // ---------- 3. Both iPads: count down to the shared start time, then play the same battle ----------
  // `side` is 'a' for the player who made the code, 'b' for the one who typed it. Each sees their own team on the left.
  function start(arena, side) {
    const offset = arena.now - Date.now(); // the PC's clock minus this iPad's
    const startLocal = arena.startAt - offset;
    const teamA = arena.host.team, teamB = arena.guest.team;
    const battle = simulateTeamBattle(teamA, teamB, arena.seed);
    // Both players see the same backdrop: it comes from the shared seed.
    const backdrop = ARENAS[Math.abs(Math.floor(Number(arena.seed) || 0)) % ARENAS.length];
    const mine = side === 'a' ? teamA : teamB;
    const theirs = side === 'a' ? teamB : teamA;
    const friend = side === 'a' ? arena.guest.player : arena.host.player;

    leave(app);
    app.innerHTML = `
      <div class="screen versus-screen">
        <div class="versus-meet">
          <div class="meet-side">${teamRow(mine)}<span class="meet-who">${avatarSVG(me.avatar)} ${escapeHtml(me.name)}</span></div>
          <div class="vs">VS</div>
          <div class="meet-side">${teamRow(theirs)}<span class="meet-who">${avatarSVG(friend.avatar)} ${escapeHtml(friend.name || '')}</span></div>
        </div>
        <div class="countdown versus-count" id="count"></div>
      </div>`;
    sfx.hatch();
    const count = $('#count');
    const tick = () => {
      if (gone) return;
      const left = startLocal - Date.now();
      if (left <= 0) { playRound(0); return; }
      const n = String(Math.ceil(left / 1000));
      if (count.textContent !== n) { count.textContent = n; count.classList.remove('count-pop'); void count.offsetWidth; count.classList.add('count-pop'); sfx.tap(); }
      later(tick, Math.min(200, left));
    };
    tick();

    function dots(team, current, fainted) {
      return `<div class="team-dots">${team.map((c, i) =>
        `<span class="team-dot${i === current ? ' now' : ''}${i < fainted ? ' out' : ''}">${creatureSVG(c, i < fainted ? 'sleeping' : 'happy')}</span>`).join('')}</div>`;
    }

    function playRound(n) {
      if (gone) return;
      const round = battle.rounds[n];
      const myIndex = side === 'a' ? round.a : round.b;
      const theirIndex = side === 'a' ? round.b : round.a;
      const result = side === 'a' ? round.result : swapSides(round.result);
      const left = { ...mine[myIndex], hp: side === 'a' ? round.hpA : round.hpB };
      const right = { ...theirs[theirIndex], hp: side === 'a' ? round.hpB : round.hpA };
      playFight({
        root: app, later, left, right, result, hpLeft: left.hp, hpRight: right.hp, age: ageOf(profile),
        teams: { left: dots(mine, myIndex, myIndex), right: dots(theirs, theirIndex, theirIndex) }, arena: backdrop,
      }, battleEl => {
        sfx[result.winner === 'a' ? 'win' : 'boing']();
        if (n + 1 < battle.rounds.length) {
          // The next creature comes in.
          later(() => {
            const card = document.createElement('div');
            card.className = 'versus-next';
            card.textContent = 'Next!';
            battleEl.appendChild(card);
          }, 600);
          later(() => playRound(n + 1), 1800);
        } else {
          later(() => finish(battleEl), 1000);
        }
      });
    }

    function finish(battleEl) {
      const won = battle.winner === side;
      const tokens = won ? V.winTokens : V.loseTokens;
      profile.tokens += tokens;
      ctx.persist();
      if (won) sfx.win(); else sfx.hatch();
      const card = document.createElement('div');
      card.className = 'battle-result';
      card.innerHTML = `
        <div class="result-big">${won ? icon('trophy') : icon('handshake')}</div>
        <div class="result-text">${won ? 'You win!' : 'Good game!'}</div>
        <div class="result-reward">+${tokens} ${COIN}</div>
        <button class="big-btn" id="done">OK</button>`;
      battleEl.appendChild(card);
      card.querySelector('#done').addEventListener('click', () => { sfx.tap(); ctx.onExit(); });
    }
  }

  /** A row of little creatures, for the team about to battle. */
  function teamRow(list) {
    return `<span class="team-row">${list.map(c => `<span class="team-mini">${creatureSVG(c, 'happy')}</span>`).join('')}</span>`;
  }

  pickTeam();
  return stop;
}

