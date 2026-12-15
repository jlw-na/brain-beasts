// Battle screens: pick a wild opponent, watch the automatic battle, see the result.
// The battle itself is worked out in advance by battle.js; this file only shows it.
//
// The three wild opponents are kept on the creature (cr.foes) until one of them is beaten, then all three
// change; the player can also pay to change them. The boss is one of twelve (BOSSES in data.js), each
// beaten once per player; it stays until beaten, or the player pays to meet a different one.

import { BATTLE as B, BOSS, ELEMENTS, STATS, DEFAULT_AGE, ageOf, elementOf } from './data.js';
import { creatureSVG, eggSVG, bestStat } from './creature.js';
import { mysteryEggSVG } from './specialArt.js';
import { fullyTrained, makeBoss, makeFoes, matchup, maxHp, newBoss, newSeed, simulateBattle, upgradeBoss } from './battle.js';
import { attackEffects, attackDuration } from './attackFx.js';
import { arenaHTML, pickArena, BOSS_ARENA } from './arenaArt.js';
import { eggableSpecies, eggPrizeLeft } from './house.js';
import { sfx, music } from './sound.js';
import { icon, COIN, starRow } from './icons.js';
import { LITE } from './edition.js';
import { inApp, plugin } from './platform.js';
import { leave } from './transition.js';
import { runTutorial } from './tutorial.js';

const escapeHtml = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const elIcon = cr => ELEMENTS[elementOf(cr.species)].icon;

/**
 * Show one battle between `left` and `right`, worked out in advance (`result`, where 'a' is the left side).
 * opts: { root, later(fn, ms), left, right, result, hpLeft, hpRight, isBoss, teams?: { left, right } (markup
 *         under each name, e.g. team dots) }
 * Calls onDone(battleEl) once the loser has fainted. Used by wild and boss battles here, and friend battles.
 */
export function playFight(opts, onDone) {
  const { root, later, left, right, result, isBoss = false } = opts;
  music(isBoss ? 'boss' : 'battle');
  const myMax = maxHp(left);
  const foeMax = maxHp(right);
  const element = { a: elementOf(left.species), b: elementOf(right.species) };
  let fast = false;

  const styleBadge = cr => {
    const b = STATS.find(s => s.id === bestStat(cr));
    return b ? `<span class="fighter-trait" title="${b.label}">${b.icon}</span>` : '';
  };

  const myElement = ELEMENTS[element.a] || ELEMENTS.fire;
  leave(root);
  root.innerHTML = `
    <div class="battle${isBoss ? ' boss-fight' : ''}">
      ${arenaHTML(isBoss ? BOSS_ARENA : opts.arena || pickArena())}
      <div class="beat-hud" id="beat-hud">
        <div class="beat-track" id="beat-track">
          <div class="beat-zone" id="beat-zone"></div>
          <div class="beat-note" id="beat-note"></div>
        </div>
        <div class="beat-streak" id="beat-streak"></div>
      </div>
      <div class="arena">
        <div class="fighter left" id="f-a">
          <div class="fighter-info"><span class="fighter-name">${elIcon(left)} ${escapeHtml(left.name)} ${styleBadge(left)}</span>
            ${opts.teams?.left || ''}
            <div class="hp-bar"><div class="hp-fill" id="hp-a"></div></div>
            <div class="turn-bar"><div class="turn-fill" id="turn-a"></div></div></div>
          <div class="fighter-art" id="art-a">${creatureSVG(left, 'happy')}</div>
        </div>
        <div class="vs">VS</div>
        <div class="fighter right" id="f-b">
          <div class="fighter-info"><span class="fighter-name">${elIcon(right)} ${escapeHtml(right.name)} ${styleBadge(right)}</span>
            ${opts.teams?.right || ''}
            <div class="hp-bar"><div class="hp-fill" id="hp-b"></div></div>
            <div class="turn-bar"><div class="turn-fill" id="turn-b"></div></div></div>
          <div class="fighter-art flip${isBoss ? ' boss-big' : ''}" id="art-b">${creatureSVG(right, 'ok')}</div>
        </div>
      </div>
      <div class="fx-layer" id="fx"></div>
      <button class="beat-btn" id="beat-btn" aria-label="Power tap" style="--beat-col:${myElement.colour}">
        <span class="beat-btn-ico" id="beat-btn-ico">${elIcon(left)}</span>
      </button>
      <button class="icon-btn fast-btn" id="fast" aria-label="Faster"><span class="fast-arrows">${icon('fastForward')}</span><span class="fast-x">×2</span></button>
    </div>`;
  const $ = s => root.querySelector(s);
  const battleEl = $('.battle');
  const fx = attackEffects($('#fx'));
  const setHp = (who, hp, max) => {
    const fill = $('#hp-' + who);
    const pct = Math.max(0, (hp / max) * 100);
    fill.style.width = `${pct}%`;
    fill.style.backgroundColor = pct < 25 ? 'var(--bad)' : pct < 55 ? 'var(--warn)' : 'var(--good)';
  };
  const setTurn = (who, pct) => {
    const fill = $('#turn-' + who);
    if (fill) fill.style.width = `${Math.max(4, Math.min(100, pct))}%`;
  };
  setHp('a', opts.hpLeft, myMax);
  setHp('b', opts.hpRight, foeMax);
  setTurn('a', 35);
  setTurn('b', 35);
  $('#fast').addEventListener('click', () => {
    fast = !fast;
    $('#fast').classList.toggle('on', fast);
    sfx.tap();
  });

  const pop = (el, cls, ms) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); later(() => el.classList.remove(cls), ms); };
  const floatAt = (who, html, cls) => {
    const f = document.createElement('div');
    f.className = `battle-float ${cls}`;
    f.innerHTML = html;
    $('#f-' + who).appendChild(f);
    later(() => f.remove(), 1200);
  };
  const pace = B.agePace?.[opts.age] ?? B.agePace?.[DEFAULT_AGE] ?? 1;
  const step = () => (fast ? B.stepMs / 2.5 : Math.round(B.stepMs * pace));
  const beatWin = () => (fast ? 155 : Math.round(220 * pace));

  // ---------- Attack & Shield timing track (pure visual/audio juice; never alters outcome) ----------
  const beatHud = $('#beat-hud');
  const beatTrack = $('#beat-track');
  const beatZone = $('#beat-zone');
  const beatNote = $('#beat-note');
  const beatStreak = $('#beat-streak');
  const beatBtn = $('#beat-btn');
  const beatBtnIco = $('#beat-btn-ico');
  let cue = null;   // { mode: 'attack'|'shield', t0, tHit, tEnd, win, hit: false }
  let streak = 0;
  let beatRaf = 0;
  let closeTut = null;

  function setStreak(n) {
    streak = n;
    if (streak >= 2) {
      beatStreak.innerHTML = `${icon('star')} ×${streak}`;
      beatStreak.classList.add('show');
      pop(beatStreak, 'bump', 280);
    } else {
      beatStreak.classList.remove('show');
    }
  }

  function startCue(mode, hitInMs) {
    const isAttack = mode === 'attack';
    beatBtn.classList.toggle('shield', !isAttack);
    beatBtn.classList.remove('in-zone');
    beatBtnIco.innerHTML = isAttack ? elIcon(left) : icon('shield');
    beatNote.innerHTML = isAttack ? elIcon(left) : icon('shield');
    beatNote.className = `beat-note show ${mode}`;
    beatZone.classList.remove('in-zone', 'hit');
    const now = performance.now();
    const tHit = now + hitInMs;
    const win = beatWin();
    cue = { mode, t0: now, tHit, tEnd: tHit + win, win, hit: false };
    if (!beatRaf) beatRaf = requestAnimationFrame(tickBeat);
  }

  function tickBeat(now) {
    beatRaf = 0;
    if (!cue || !battleEl.isConnected) return;
    const trackW = beatTrack.clientWidth || 320;
    const zoneX = trackW * 0.16;
    const startX = trackW - 26;
    const p = (now - cue.t0) / Math.max(1, cue.tHit - cue.t0);
    const x = startX + (zoneX - startX) * p;
    beatNote.style.transform = `translate3d(${x.toFixed(1)}px, -50%, 0)`;
    const inZone = !cue.hit && Math.abs(now - cue.tHit) <= cue.win;
    beatZone.classList.toggle('in-zone', inZone);
    beatBtn.classList.toggle('in-zone', inZone);
    if (now >= cue.tEnd) {
      if (!cue.hit) {
        setStreak(0);
        beatNote.classList.remove('show');
      }
      beatZone.classList.remove('in-zone');
      beatBtn.classList.remove('in-zone');
      cue = null;
      return;
    }
    beatRaf = requestAnimationFrame(tickBeat);
  }

  function onBeatTap(ev) {
    ev.preventDefault();
    pop(beatBtn, 'pressed', 180);
    if (!cue || cue.hit) return;
    const now = performance.now();
    if (Math.abs(now - cue.tHit) <= cue.win) {
      cue.hit = true;
      setStreak(streak + 1);
      sfx.star(Math.min(streak - 1, 9));
      beatZone.classList.remove('in-zone');
      beatBtn.classList.remove('in-zone');
      pop(beatZone, 'hit', 360);
      beatNote.classList.add('popped');
      pop(beatBtn, 'hit', 300);
      if (cue.mode === 'attack') {
        pop($('#art-a'), 'beat-boost', 450);
        floatAt('a', `${icon('star')}`, 'boost');
      } else {
        pop($('#art-a'), 'beat-shield', 520);
        floatAt('a', `${icon('shield')}`, 'guard-pop');
      }
    }
  }
  beatBtn.addEventListener('pointerdown', onBeatTap);

  // Where attacks start and land, inside the battle area. Measured before each
  // attack (the screen may have turned), and before the lunge moves the art.
  function spots(att, def) {
    const box = battleEl.getBoundingClientRect();
    const ra = $('#art-' + att).getBoundingClientRect();
    const rd = $('#art-' + def).getBoundingClientRect();
    const dir = rd.left > ra.left ? 1 : -1;
    return {
      size: ra.width,
      from: { x: ra.left - box.left + ra.width * (0.5 + dir * 0.22), y: ra.top - box.top + ra.height * 0.52 },
      to: { x: rd.left - box.left + rd.width * 0.5, y: rd.top - box.top + rd.height * 0.6 },
    };
  }

  let i = 0;
  function next() {
    if (i >= result.events.length) { later(finish, step()); return; }
    const e = result.events[i++];
    const att = e.by;
    const def = att === 'a' ? 'b' : 'a';
    const el = element[att];
    const { size, from, to } = spots(att, def);
    const big = e.type === 'super';
    const missed = e.type === 'miss' || e.type === 'dodge';
    const launch = fast ? 50 : Math.round((e.fast ? 95 : 140) * pace);
    const baseTravel = fast ? 220 : Math.round(480 * pace);
    const travel = e.fast ? Math.round(baseTravel * 0.72) : baseTravel;
    const flightMs = attackDuration(el, travel);
    // Keep impact synced with the timing circle for every element (even snappy ones like electric and ice),
    // with the circle centre sitting slightly ahead of impact so tapping on time beats the damage pop-up.
    const impactIn = launch + Math.max(travel, flightMs);
    const castAt = impactIn - flightMs;
    const lungeAt = Math.max(0, castAt - launch);
    const lead = fast ? 35 : Math.round(beatWin() * 0.35);
    const thisCueMode = att === 'a' ? 'attack' : 'shield';
    startCue(thisCueMode, Math.max(120, impactIn - lead));
    // Show the attacker's speed gauge hitting full, then dropping to its post-turn level.
    setTurn(att, 100);
    if (e.quick) floatAt(att, `${icon('speed')} Quick!`, 'quick');
    if (e.smart && big) pop($('#art-' + att), 'smart-flash', 420);
    const doLunge = () => pop($('#art-' + att), att === 'a' ? (e.heavy ? 'heavy-right' : 'lunge-right') : (e.heavy ? 'heavy-left' : 'lunge-left'), 450);
    if (lungeAt > 0) later(doLunge, lungeAt); else doLunge();
    later(() => {
      sfx.cast(el);
      const landsIn = fx.attack(el, from, to, { size, travel, big, heavy: e.heavy, miss: missed });
      if (typeof e.gA === 'number') { setTurn('a', e.gA); setTurn('b', e.gB); }
      later(land, landsIn);
    }, castAt);
    function land() {
      const boosted = !!(cue && cue.hit && cue.mode === 'attack' && att === 'a');
      if (missed) {
        if (e.type === 'dodge') { sfx.whoosh(); floatAt(def, `${icon('whoosh')} Dodge!`, 'dodge'); }
        else { sfx.boing(); floatAt(def, 'Miss!', 'miss'); }
        pop($('#art-' + def), 'dodge', 500);
      } else {
        fx.burst(el, to, boosted ? size * 1.15 : size, big || e.heavy || boosted);
        // A green arrow when the attack's element beats the other creature's.
        const up = e.strong ? ' <span class="up">⬆</span>' : '';
        const shield = e.guarded ? ` <span class="guard">${icon('shield')}</span>` : '';
        if (big) {
          sfx.superHit();
          fx.shake(battleEl);
          floatAt(def, `${e.smart ? `${icon('brains')} ` : ''}Super! -${e.dmg}${up}`, 'super');
        } else if (e.heavy) {
          sfx.superHit();
          fx.shake(battleEl);
          floatAt(def, `${icon('strength')} -${e.dmg}${up}${shield}`, 'heavy');
        } else {
          sfx.hit();
          floatAt(def, `-${e.dmg}${up}${shield}`, 'dmg');
        }
        pop($('#art-' + def), 'hurt', 450);
      }
      setHp('a', e.hpA, myMax);
      setHp('b', e.hpB, foeMax);
      // Wait for this attack to finish before the next one starts.
      later(next, Math.max(step() - impactIn, fast ? 150 : Math.round(320 * pace)));
    }
  }

  // First-battle tour: pause before the first attack to show how the timing bar and tap button work.
  function showPreview(mode) {
    const isAttack = mode === 'attack';
    const trackW = beatTrack.clientWidth || 320;
    const zoneX = trackW * 0.16;
    beatBtn.classList.toggle('shield', !isAttack);
    beatBtn.classList.add('in-zone');
    beatBtnIco.innerHTML = isAttack ? elIcon(left) : icon('shield');
    beatNote.innerHTML = isAttack ? elIcon(left) : icon('shield');
    beatNote.className = `beat-note show ${mode}`;
    beatNote.style.transform = `translate3d(${zoneX.toFixed(1)}px, -50%, 0)`;
    beatZone.classList.add('in-zone');
    beatZone.classList.remove('hit');
  }
  function clearPreview() {
    beatNote.classList.remove('show');
    beatZone.classList.remove('in-zone', 'hit');
    beatBtn.classList.remove('in-zone', 'shield', 'hit');
    beatBtnIco.innerHTML = elIcon(left);
    beatStreak.classList.remove('show');
  }

  if (opts.tutorial) {
    const miniBeat = (ico, cls = '') => `
      <span class="tut-beat${cls ? ' ' + cls : ''}">
        <span class="tut-beat-zone"></span>
        <span class="tut-beat-note">${ico}</span>
      </span><span class="tut-arrow">➜</span>${icon('tapHand')}`;
    later(() => {
      if (!battleEl.isConnected) return;
      closeTut = runTutorial([
        {
          targets: [beatTrack, beatBtn],
          pics: miniBeat(elIcon(left)),
          text: `You can help in battle!<br>Tap the <b>big button</b> when your <b>${myElement.label}</b> reaches the circle!`,
          onShow: () => { showPreview('attack'); beatStreak.classList.remove('show'); },
        },
        {
          targets: [beatTrack, beatBtn],
          pics: miniBeat(icon('shield'), 'shield'),
          text: 'When the other beast attacks, tap the <b>Shield</b> in the circle to block!',
          onShow: () => { showPreview('shield'); beatStreak.classList.remove('show'); },
        },
        {
          targets: [beatHud],
          pics: `${icon('star')}${icon('star')}${icon('star')}`,
          text: 'Tap in time to build a <b>star streak</b>!<br>Ready to fight?',
          onShow: () => { clearPreview(); beatStreak.innerHTML = `${icon('star')} ×3`; beatStreak.classList.add('show'); },
        },
      ], () => {
        closeTut = null;
        clearPreview();
        opts.onTutorialDone?.();
        later(next, 600);
      }, { doneLabel: "Let's battle!" });
    }, 150);
  } else {
    later(next, 800);
  }

  function finish() {
    if (beatRaf) { cancelAnimationFrame(beatRaf); beatRaf = 0; }
    if (closeTut) { closeTut(); closeTut = null; }
    cue = null;
    music(null); // the win or lose jingle plays on its own
    const won = result.winner === 'a';
    // Loser faints, winner cheers.
    const loserArt = $('#art-' + (won ? 'b' : 'a'));
    loserArt.innerHTML = creatureSVG(won ? right : left, 'sleeping');
    loserArt.classList.add('faint');
    $('#art-' + (won ? 'a' : 'b')).classList.add('cheer');
    $('#fast').remove();
    $('#beat-hud')?.remove();
    beatBtn?.remove();
    onDone(battleEl, won);
  }

  return () => {
    if (beatRaf) { cancelAnimationFrame(beatRaf); beatRaf = 0; }
    if (closeTut) { closeTut(); closeTut = null; }
    cue = null;
  };
}

/**
 * ctx: { app, profile, cr, persist(), toast(text), onVersus(), onLite(),
 *        onExit({ grew, toDoctor, hatch: 'pick' | species id | undefined }) }
 * Beating the boss adds 'pick' to profile.eggs (an egg for a creature you don't have); a wild battle can drop
 * an egg of one particular species (its id is added to profile.eggs). `hatch` asks main.js to hatch that egg.
 * Brain Beasts Lite (edition.js) finds no eggs, and has no boss or friend battles: the boss card is locked and
 * onLite() says they're in the full game.
 * Returns a cleanup function that stops any running timers.
 */
export function openBattle(ctx) {
  const { app, profile, cr } = ctx;
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
  let picking = false;
  let stopFight = null;
  const onEdition = () => { if (picking) choose(); };
  window.addEventListener('brainbeasts:edition', onEdition);
  const stop = () => {
    picking = false;
    window.removeEventListener('brainbeasts:edition', onEdition);
    if (stopFight) { stopFight(); stopFight = null; }
    timers.forEach(clearTimeout);
    timers.clear();
  };

  // Fill in what older saves don't have: the twelve fixed bosses, and this creature's opponents.
  if (!Array.isArray(profile.bossesBeaten)) profile.bossesBeaten = [];
  profile.boss = upgradeBoss(profile.boss);
  if (profile.boss && profile.bossesBeaten.includes(profile.boss.id)) profile.boss = null;
  if (!profile.boss) profile.boss = newBoss(profile);
  if (!cr.foes || cr.foes.stage !== cr.stage || !Array.isArray(cr.foes.list) || cr.foes.list.length !== B.levels.length) {
    cr.foes = makeFoes(cr);
  }
  ctx.persist();

  /** Pay for something: true if there were enough tokens. */
  function pay(price) {
    if (profile.tokens < price) {
      sfx.no();
      ctx.toast(`${profile.tokens} / ${price} 🪙`);
      return false;
    }
    profile.tokens -= price;
    sfx.coin();
    ctx.persist();
    return true;
  }

  // A reroll button asks twice: the first tap shows ✔ and the price, the second pays (within a few seconds).
  function rerollButton(btn, price, onPaid) {
    let armed = null;
    btn.addEventListener('click', () => {
      if (!armed) {
        sfx.tap();
        btn.classList.add('armed');
        armed = later(() => { armed = null; btn.classList.remove('armed'); }, 3000);
        return;
      }
      clearTimeout(armed);
      timers.delete(armed);
      armed = null;
      btn.classList.remove('armed');
      if (pay(price)) onPaid();
    });
  }

  // ---------- Pick an opponent ----------
  function choose() {
    picking = true;
    const wilds = B.levels.map((level, i) => ({ level, wild: cr.foes.list[i] }));
    const boss = profile.boss ? makeBoss(profile.boss) : null;
    // A creature that has already beaten a boss is a champion: someone else has to fight the next one.
    const champ = !!cr.bossBeaten;
    const ready = !LITE && !!boss && cr.stage >= BOSS.minStage && !champ;
    const eggPrize = !LITE && eggPrizeLeft(profile);
    const bossesLeft = 12 - profile.bossesBeaten.length;
    // A green up-badge when your element beats theirs, a coral down-badge when theirs beats yours.
    const edge = wild => (matchup(cr, wild) > 1 ? `<span class="edge good" aria-label="Good match">${icon('edgeGood')}</span>`
      : matchup(wild, cr) > 1 ? `<span class="edge bad" aria-label="Tricky match">${icon('edgeBad')}</span>` : '');
    const reroll = (id, price, label) => `
      <button class="reroll-btn" id="${id}" aria-label="${label}">
        <span class="reroll-icon">${icon('dice')}</span><span class="reroll-yes">✔</span><span class="reroll-price">${COIN} ${price}</span>
      </button>`;
    const bossCard = boss ? `
        <button class="boss-card${ready ? '' : ' locked'}" id="boss" aria-label="Boss">
          <span class="foe-el">${elIcon(boss)}</span>${edge(boss)}
          <span class="boss-art">${creatureSVG(boss, 'ok')}</span>
          <span class="boss-text">
            <span class="boss-title">${icon('crown')} Boss <span class="boss-count">${profile.bossesBeaten.length}/12</span></span>
            <span class="foe-name">${escapeHtml(boss.name)}</span>
            <span class="boss-reward">${eggPrize ? `<span class="boss-egg">${mysteryEggSVG()}</span>+ ${COIN} ${BOSS.tokens}` : `${COIN} ${BOSS.tokensNoEgg}`}</span>
          </span>
          ${ready ? '' : LITE ? `<span class="boss-lock">${icon('lock')}</span>` : champ ? `<span class="boss-lock">${icon('lock')}<span>${icon('crown')}</span></span>` : `<span class="boss-lock">${icon('lock')}<span>${starRow(3)}</span></span>`}
        </button>
        ${bossesLeft > 1 && !LITE ? reroll('boss-reroll', BOSS.rerollPrice, 'Different boss') : ''}`
      : `<div class="boss-card all-beaten"><span class="boss-title">${icon('trophy')} 12/12 ${icon('crown')}</span></div>`;
    const canVersus = !LITE && (!inApp || !!plugin('LocalArena'));
    app.innerHTML = `
      <div class="screen battle-choose">
        <button class="icon-btn close-btn corner" id="back" aria-label="Back">✖</button>
        ${canVersus ? `<button class="versus-btn" id="versus" aria-label="Battle a friend">${icon('friends')}</button>` : ''}
        <h1 class="title">Pick a battle!</h1>
        <div class="foe-cards">
          ${wilds.map((w, i) => `
            <button class="foe-card foe-${w.level.id}" data-i="${i}">
              <span class="foe-el">${elIcon(w.wild)}</span>${edge(w.wild)}
              <span class="foe-level">${w.level.icon} ${w.level.label}</span>
              <span class="foe-art">${creatureSVG(w.wild, w.level.id === 'hard' ? 'ok' : 'happy')}</span>
              <span class="foe-name">${escapeHtml(w.wild.name)}</span>
              <span class="foe-reward">${COIN} ${w.level.tokens}</span>
            </button>`).join('')}
          ${reroll('foe-reroll', B.rerollPrice, 'New opponents')}
        </div>
        <div class="boss-row">${bossCard}</div>
      </div>`;
    app.querySelector('#back').addEventListener('click', () => { sfx.tap(); ctx.onExit({}); });
    app.querySelector('#versus')?.addEventListener('click', () => { sfx.tap(); ctx.onVersus(); });
    app.querySelectorAll('.foe-card').forEach(btn => btn.addEventListener('click', () => {
      sfx.tap();
      const w = wilds[+btn.dataset.i];
      fight(w.wild, w.level);
    }));
    rerollButton(app.querySelector('#foe-reroll'), B.rerollPrice, () => {
      cr.foes = makeFoes(cr);
      ctx.persist();
      choose();
      app.querySelectorAll('.foe-card').forEach(c => c.classList.add('deal'));
    });
    const bossReroll = app.querySelector('#boss-reroll');
    if (bossReroll) {
      rerollButton(bossReroll, BOSS.rerollPrice, () => {
        profile.boss = newBoss(profile, profile.boss.id);
        ctx.persist();
        choose();
        app.querySelector('#boss')?.classList.add('deal');
      });
    }
    app.querySelector('#boss')?.addEventListener('click', e => {
      const btn = e.currentTarget;
      if (LITE) { sfx.tap(); ctx.onLite?.(); return; }
      if (!ready) {
        // Not grown up yet (the lock and three stars say why), or already a champion (lock and crown).
        sfx.no();
        btn.classList.remove('shake'); void btn.offsetWidth; btn.classList.add('shake');
        ctx.toast(champ ? 'Already a champion! 👑 Pick someone else 🏠' : 'Grown-ups only! ⭐⭐⭐');
        return;
      }
      if (cr.energy < BOSS.energyCost + 5) {
        sfx.no();
        ctx.toast('Too tired! 😴');
        return;
      }
      sfx.tap();
      fight(boss, null);
    });
  }

  // ---------- The battle ----------
  // `level` is null for the boss.
  function fight(wild, level) {
    picking = false;
    const isBoss = !level;
    // Battles cost a little energy and food, like training (the boss costs more).
    cr.energy = Math.max(0, cr.energy - (isBoss ? BOSS.energyCost : B.energyCost));
    cr.food = Math.max(0, cr.food - (isBoss ? BOSS.foodCost : B.foodCost));
    const me = { species: cr.species, stats: cr.stats, stage: cr.stage, hp: Math.round(cr.hp) };
    // A kept opponent always starts at full health.
    const foe = { ...wild, hp: maxHp(wild) };
    // A creature trained all the way always beats the boss, however its points were shared out.
    const rule = isBoss ? (fullyTrained(cr) ? { ...BOSS, winMin: 1, winMax: 1 } : BOSS) : B;
    const result = simulateBattle(me, foe, newSeed(), rule);
    ctx.persist();

    stopFight = playFight({
      root: app, later, left: cr, right: foe, result, hpLeft: me.hp, hpRight: foe.hp, isBoss,
      age: ageOf(profile),
      tutorial: !profile.battleTutorialDone,
      onTutorialDone: () => { profile.battleTutorialDone = true; ctx.persist(); },
    }, (battleEl, won) => {
      stopFight = null;
      const last = result.events[result.events.length - 1];
      cr.hp = Math.max(0, last ? last.hpA : me.hp);
      if (won) sfx.win(); else sfx.lose();

      let tokens, egg = null;
      if (isBoss) {
        tokens = won ? BOSS.tokensNoEgg : BOSS.loseTokens;
        if (won) {
          if (!LITE && eggPrizeLeft(profile)) {
            egg = 'pick';
            tokens = BOSS.tokens;
            profile.eggs = [...(profile.eggs || []), 'pick'];
          }
          profile.bossWins = (profile.bossWins || 0) + 1;
          profile.bossesBeaten = [...profile.bossesBeaten, profile.boss.id];
          // The winner wears a crown from now on (only boss winners may), and can't fight another boss.
          cr.bossBeaten = true;
          if (!profile.owned.includes('crown')) profile.owned.push('crown');
          cr.outfit = { ...cr.outfit, hat: 'crown' };
          profile.boss = newBoss(profile);
        }
      } else {
        tokens = won ? level.tokens : B.loseTokens;
        if (won) {
          // Beat one of the three: all three change next time.
          cr.foes = null;
          // Now and then a win drops an egg for a species the player doesn't have yet.
          const could = eggableSpecies(profile);
          if (!LITE && could.length && Math.random() < level.eggChance) {
            egg = could[Math.floor(Math.random() * could.length)];
            profile.eggs = [...(profile.eggs || []), egg];
          }
        }
      }
      profile.tokens += tokens;
      if (won) {
        if (!profile.progress) profile.progress = {};
        profile.progress.battlesWon = (profile.progress.battlesWon || 0) + 1;
      }
      if (ctx.onCheckAchievements) ctx.onCheckAchievements();
      if (!cr.foes) cr.foes = makeFoes(cr);
      ctx.persist();

      later(() => {
        const card = document.createElement('div');
        card.className = 'battle-result';
        const eggArt = egg === 'pick' ? mysteryEggSVG() : egg ? eggSVG(egg) : '';
        card.innerHTML = egg
          ? `<div class="result-big">${icon('trophy')}</div><div class="result-text">${isBoss ? 'You beat the boss!' : 'You win! An egg!'}</div>
             <div class="result-egg">${eggArt}</div><div class="result-reward">+${tokens} ${COIN}</div>
             <div class="result-buttons"><button class="big-btn" id="done">${icon('egg')} Hatch!</button>
               <button class="icon-btn later-btn" id="later" aria-label="Keep it in the house">${icon('house')}</button></div>`
          : won
          ? `<div class="result-big">${icon('trophy')}</div><div class="result-text">You win!</div><div class="result-reward">+${tokens} ${COIN}</div>
             <button class="big-btn" id="done">OK</button>`
          : `<div class="result-big">${icon('injured')}</div><div class="result-text">Oh no!</div><div class="result-reward">+${tokens} ${COIN}</div>
             <button class="big-btn" id="done">${icon('doctor')} Doctor</button>`;
        battleEl.appendChild(card);
        if (egg) sfx.hatch();
        card.querySelector('#done').addEventListener('click', () => {
          sfx.tap();
          ctx.onExit({ toDoctor: !won, hatch: egg || undefined });
        });
        // Keep the egg for later: it waits in the house.
        card.querySelector('#later')?.addEventListener('click', () => {
          sfx.tap();
          ctx.onExit({ toDoctor: !won });
        });
      }, 1200);
    });
  }

  choose();
  return stop;
}
