// Emberwild: game state, loop, combat, crafting, hunger and win/lose.
(function (global) {
  'use strict';

  var EW = global.EW;
  var clamp = EW.clamp;
  var dist = EW.dist;

  var DAY_LEN = 60;   // seconds of daylight
  var NIGHT_LEN = 40; // seconds of night
  var CYCLE = DAY_LEN + NIGHT_LEN;
  var NIGHTS_TO_WIN = 3;
  var PLAYER_SPEED = 210;
  var ATTACK_RANGE = 78;
  var ATTACK_DMG = 25;
  var ATTACK_CD = 0.35;

  var RECIPES = {
    campfire: { wood: 5, stone: 3 },
    spikes: { wood: 3 },
    torch: { wood: 2, glowcap: 1 },
    meal: { berry: 2 },
    bandage: { berry: 1, glowcap: 1 },
  };

  function freshState(seed) {
    return {
      seed: seed,
      world: EW.makeWorld(seed),
      rng: EW.makeRng(seed + 7919),
      state: 'title', // title | play | pause | won | lost
      time: 0,        // total seconds since run start (render clock)
      playTime: 0,    // seconds spent in play
      day: 1,
      cycleT: 0,      // seconds inside the current day/night cycle
      isNight: false,
      clock01: 0,     // 0..1 across the current day or night
      phaseInNight: 0,
      clockLabel: '06:00',
      player: {
        x: 1200, y: 900, hp: 100, maxHp: 100, hunger: 100,
        faceX: 1, faceY: 0, aim: 0, moving: false,
        swingT: 0, atkCd: 0, hurtT: 0, chopT: 0,
      },
      inv: { wood: 0, stone: 0, berry: 0, glowcap: 0, meal: 0, bandage: 0, torch: 0 },
      cam: { x: 0, y: 0 },
      score: 0,
      kills: 0,
      woodGathered: 0,
      nightsSurvived: 0,
      nightSpawned: false,
      toast: '',
      toastT: 0,
      waveAnnounced: false,
    };
  }

  function makeGame(canvas) {
    const ctx = canvas.getContext('2d');
    const g = freshState(20261130);
    const input = EW.Input;
    const Sfx = EW.Sfx;
    input.attach(canvas);

    g.canCraft = function (kind) {
      const r = RECIPES[kind];
      if (!r) return false;
      const inv = g.inv;
      if (r.wood && inv.wood < r.wood) return false;
      if (r.stone && inv.stone < r.stone) return false;
      if (r.berry && inv.berry < r.berry) return false;
      if (r.glowcap && inv.glowcap < r.glowcap) return false;
      if (kind === 'meal' && !nearFire(g, 220)) return false;
      if (kind === 'torch' && inv.torch >= 1) return false;
      return true;
    };

    function nearFire(gg, range) {
      for (let i = 0; i < gg.world.fires.length; i++) {
        if (dist(gg.player.x, gg.player.y, gg.world.fires[i].x, gg.world.fires[i].y) < range) return true;
      }
      return false;
    }
    g.nearFire = nearFire;

    function say(text) {
      g.toast = text;
      g.toastT = 2.6;
    }
    g.say = say;

    function addScore(n) { g.score += n; }

    function startRun() {
      const keep = g.seed;
      const fresh = freshState(keep);
      // keep the same canvas bindings; copy fresh fields over
      for (const k in fresh) { if (k !== 'canCraft' && k !== 'say' && k !== 'nearFire') g[k] = fresh[k]; }
      g.state = 'play';
      g.rng = EW.makeRng(keep + 7919 + Math.floor(Math.random() * 100000));
      say('Day 1 — gather wood and stone before dark.');
    }
    g.startRun = startRun;

    function doAttack() {
      const p = g.player;
      if (p.atkCd > 0) return;
      p.atkCd = ATTACK_CD;
      p.swingT = ATTACK_CD;
      const w = g.world;
      let hitSomething = false;
      // enemies first: closest in range of the aim cone
      let best = null, bestD = ATTACK_RANGE + 30;
      for (let i = 0; i < w.enemies.length; i++) {
        const e = w.enemies[i];
        const d = dist(p.x, p.y, e.x, e.y);
        if (d < bestD) { best = e; bestD = d; }
      }
      if (best) {
        best.hp -= ATTACK_DMG;
        EW.addParticles(w, best.x, best.y, 10, '#ffd23e', 90, 0.4, 3);
        Sfx.hit();
        hitSomething = true;
        if (best.hp <= 0) {
          w.enemies.splice(w.enemies.indexOf(best), 1);
          g.kills++;
          addScore(50);
          EW.addParticles(w, best.x, best.y, 18, '#c96bff', 110, 0.7, 4);
          Sfx.enemyDie();
          say('Foe beaten! +50');
        }
        return;
      }
      // otherwise harvest what is in front
      const hx = p.x + Math.cos(p.aim) * 46;
      const hy = p.y + Math.sin(p.aim) * 46;
      const found = EW.nearestHarvestable(w, hx, hy, 40);
      if (!found) return;
      const t = found.target;
      Sfx.chop();
      EW.addParticles(w, t.x, t.y, 8, '#d8c08a', 70, 0.5, 3);
      if (found.kind === 'tree') {
        t.hits--;
        if (t.hits <= 0) {
          w.trees.splice(w.trees.indexOf(t), 1);
          g.inv.wood += 3;
          g.woodGathered += 3;
          addScore(10);
          say('+3 wood');
          Sfx.pickup();
        }
      } else if (found.kind === 'rock') {
        t.hits--;
        if (t.hits <= 0) {
          w.rocks.splice(w.rocks.indexOf(t), 1);
          g.inv.stone += 2;
          addScore(10);
          say('+2 stone');
          Sfx.pickup();
        }
      } else if (found.kind === 'bush') {
        t.berries--;
        g.inv.berry += 2;
        addScore(10);
        say('+2 berries');
        Sfx.pickup();
      } else if (found.kind === 'glowcap') {
        t.taken = true;
        g.inv.glowcap += 1;
        addScore(10);
        say('+1 glowcap');
        Sfx.pickup();
      }
    }

    function doCraft(kind) {
      if (!g.canCraft(kind)) {
        const need = { campfire: '5 wood + 3 stone', spikes: '3 wood', torch: '2 wood + 1 glowcap', meal: '2 berries near a campfire', bandage: '1 berry + 1 glowcap' }[kind];
        say('Need ' + need);
        Sfx.craftFail();
        return;
      }
      const r = RECIPES[kind];
      const inv = g.inv;
      if (r.wood) inv.wood -= r.wood;
      if (r.stone) inv.stone -= r.stone;
      if (r.berry) inv.berry -= r.berry;
      if (r.glowcap) inv.glowcap -= r.glowcap;
      const p = g.player;
      if (kind === 'campfire') {
        g.world.fires.push({ x: p.x + p.faceX * 44, y: p.y + 30 });
        say('Campfire built — its light keeps foes back');
      } else if (kind === 'spikes') {
        g.world.spikes.push({ x: p.x + p.faceX * 40, y: p.y + 24 });
        say('Spike wall set — foes bleed on it');
      } else if (kind === 'torch') {
        inv.torch = 1;
        say('Torch lit — carry the light with you');
      } else if (kind === 'meal') {
        inv.meal += 1;
        say('Cooked a meal — press F to eat it');
      } else if (kind === 'bandage') {
        inv.bandage += 1;
        say('Bandage ready — press B to use it');
      }
      addScore(25);
      Sfx.craft();
      EW.addParticles(g.world, p.x, p.y, 12, '#8ce68c', 70, 0.6, 3);
    }

    function eat(kind) {
      const p = g.player;
      if (kind === 'berry') {
        if (g.inv.berry <= 0) { say('No berries — pick them from bushes'); return; }
        g.inv.berry--;
        p.hunger = clamp(p.hunger + 15, 0, 100);
        say('Ate a berry (+15 food)');
      } else if (kind === 'meal') {
        if (g.inv.meal <= 0) { say('No cooked meal — craft one by a fire'); return; }
        g.inv.meal--;
        p.hunger = clamp(p.hunger + 45, 0, 100);
        p.hp = clamp(p.hp + 10, 0, p.maxHp);
        say('Ate a warm meal (+45 food, +10 HP)');
      } else if (kind === 'glowcap') {
        if (g.inv.glowcap <= 0) { say('No glowcaps'); return; }
        g.inv.glowcap--;
        p.hunger = clamp(p.hunger + 10, 0, 100);
        p.hp = clamp(p.hp + 5, 0, p.maxHp);
        say('Ate a glowcap (+10 food, +5 HP)');
      }
      Sfx.eat();
    }

    function useBandage() {
      const p = g.player;
      if (g.inv.bandage <= 0) { say('No bandage — craft one with 1 berry + 1 glowcap'); return; }
      if (p.hp >= p.maxHp) { say('Already at full health'); return; }
      g.inv.bandage--;
      p.hp = clamp(p.hp + 30, 0, p.maxHp);
      say('Bandaged up (+30 HP)');
      Sfx.eat();
    }

    function hurtPlayer(dmg) {
      const p = g.player;
      if (p.hurtT > 0 || g.state !== 'play') return;
      p.hp -= dmg;
      p.hurtT = 0.7;
      EW.addParticles(g.world, p.x, p.y, 10, '#ff5040', 90, 0.5, 3);
      Sfx.hurt();
      if (p.hp <= 0) {
        p.hp = 0;
        g.state = 'lost';
        Sfx.lose();
      }
    }

    function updateEnemies(dt) {
      const w = g.world;
      const p = g.player;
      for (let i = w.enemies.length - 1; i >= 0; i--) {
        const e = w.enemies[i];
        e.atkCd -= dt;
        // firelight repels: stay out of a campfire's glow
        let fleeX = 0, fleeY = 0;
        for (let f = 0; f < w.fires.length; f++) {
          const d = dist(e.x, e.y, w.fires[f].x, w.fires[f].y);
          if (d < 150) {
            const a = Math.atan2(e.y - w.fires[f].y, e.x - w.fires[f].x);
            fleeX += Math.cos(a) * (150 - d);
            fleeY += Math.sin(a) * (150 - d);
          }
        }
        if (g.inv.torch > 0) {
          const d = dist(e.x, e.y, p.x, p.y);
          if (d < 95) {
            const a = Math.atan2(e.y - p.y, e.x - p.x);
            fleeX += Math.cos(a) * (95 - d);
            fleeY += Math.sin(a) * (95 - d);
          }
        }
        let mx, my;
        if (fleeX !== 0 || fleeY !== 0) {
          const len = Math.sqrt(fleeX * fleeX + fleeY * fleeY) || 1;
          mx = (fleeX / len) * e.speed * 0.9;
          my = (fleeY / len) * e.speed * 0.9;
        } else {
          const a = Math.atan2(p.y - e.y, p.x - e.x);
          const wob = e.kind === 'murkbat' ? Math.sin(g.time * 3 + e.flap) * 0.7 : 0;
          mx = Math.cos(a + wob) * e.speed;
          my = Math.sin(a + wob) * e.speed;
        }
        e.x = clamp(e.x + mx * dt, 20, w.w - 20);
        e.y = clamp(e.y + my * dt, 20, w.h - 20);
        e.faceX = p.x >= e.x ? 1 : -1;
        // spike walls wound anything that touches them
        for (let s = 0; s < w.spikes.length; s++) {
          if (dist(e.x, e.y, w.spikes[s].x, w.spikes[s].y) < 26) {
            e.hp -= 12 * dt;
            if (Math.random() < dt * 6) EW.addParticles(w, e.x, e.y, 3, '#ff5040', 60, 0.4, 3);
            e.x += (e.x - w.spikes[s].x) * dt * 2;
            e.y += (e.y - w.spikes[s].y) * dt * 2;
            if (e.hp <= 0) {
              w.enemies.splice(i, 1);
              g.kills++;
              addScore(50);
              Sfx.enemyDie();
              break;
            }
          }
        }
        if (i >= w.enemies.length || w.enemies[i] !== e) continue;
        const d = dist(e.x, e.y, p.x, p.y);
        if (d < e.r + 16 && e.atkCd <= 0) {
          e.atkCd = 1.0;
          hurtPlayer(e.dmg);
        }
      }
    }

    function updateClock(dt) {
      g.cycleT += dt;
      if (g.cycleT >= CYCLE) {
        g.cycleT -= CYCLE;
        g.day++;
        g.nightSpawned = false;
        if (g.day > NIGHTS_TO_WIN) {
          g.state = 'won';
          g.nightsSurvived = NIGHTS_TO_WIN;
          addScore(500);
          Sfx.win();
          return;
        }
        EW.regrowAtDawn(g.world, g.rng);
        say('Day ' + g.day + ' — the forest grew back a little');
        Sfx.dawn();
      }
      const wasNight = g.isNight;
      g.isNight = g.cycleT >= DAY_LEN;
      if (g.isNight) {
        g.clock01 = (g.cycleT - DAY_LEN) / NIGHT_LEN;
        g.phaseInNight = g.clock01;
        const mins = Math.floor(18 * 60 + g.clock01 * 12 * 60);
        g.clockLabel = String(Math.floor(mins / 60) % 24).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0');
        if (!g.nightSpawned) {
          g.nightSpawned = true;
          const n = EW.spawnNightWave(g.world, g.day, g.player.x, g.player.y, g.rng);
          say('Night ' + g.day + ' — ' + n + ' foes stalk the dark!');
          Sfx.nightSting();
        }
      } else {
        g.clock01 = g.cycleT / DAY_LEN;
        g.phaseInNight = 0;
        const mins = Math.floor(6 * 60 + g.clock01 * 12 * 60);
        g.clockLabel = String(Math.floor(mins / 60) % 24).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0');
        if (wasNight) g.nightsSurvived = g.day - 1;
      }
    }

    function update(dt) {
      g.time += dt;
      if (g.toastT > 0) g.toastT -= dt;
      if (g.state === 'title') {
        if (input.hit('Enter') || input.consumeClick()) {
          Sfx.ensure();
          startRun();
        }
        EW.updateParticles(g.world, dt);
        input.endFrame();
        return;
      }
      if (g.state === 'won' || g.state === 'lost') {
        if (input.hit('r') || input.hit('R')) startRun();
        EW.updateParticles(g.world, dt);
        input.endFrame();
        return;
      }
      if (g.state === 'pause') {
        if (input.hit('p') || input.hit('P') || input.hit('Escape')) g.state = 'play';
        input.endFrame();
        return;
      }
      // ---- play ----
      g.playTime += dt;
      const p = g.player;
      if (input.hit('p') || input.hit('P') || input.hit('Escape')) { g.state = 'pause'; input.endFrame(); return; }
      if (input.hit('m') || input.hit('M')) {
        const muted = Sfx.toggleMute();
        say(muted ? 'Sound off' : 'Sound on');
      }
      if (input.hit('r') || input.hit('R')) { startRun(); input.endFrame(); return; }

      // movement
      let mx = 0, my = 0;
      if (input.down('w') || input.down('ArrowUp')) my -= 1;
      if (input.down('s') || input.down('ArrowDown')) my += 1;
      if (input.down('a') || input.down('ArrowLeft')) mx -= 1;
      if (input.down('d') || input.down('ArrowRight')) mx += 1;
      if (mx !== 0 || my !== 0) {
        const len = Math.sqrt(mx * mx + my * my);
        p.x = clamp(p.x + (mx / len) * PLAYER_SPEED * dt, 24, g.world.w - 24);
        p.y = clamp(p.y + (my / len) * PLAYER_SPEED * dt, 24, g.world.h - 24);
        p.faceX = mx !== 0 ? Math.sign(mx) : p.faceX;
        p.faceY = my;
        p.moving = true;
      } else {
        p.moving = false;
      }
      // aim follows the mouse
      const wx = input.mouse.x + g.cam.x;
      const wy = input.mouse.y + g.cam.y;
      p.aim = Math.atan2(wy - p.y, wx - p.x);
      if (Math.abs(wx - p.x) > 4) p.faceX = wx >= p.x ? 1 : -1;

      // attack: click or Space
      const click = input.consumeClick();
      if (click || input.hit(' ')) doAttack();
      if (p.atkCd > 0) p.atkCd -= dt;
      if (p.swingT > 0) p.swingT -= dt;
      if (p.hurtT > 0) p.hurtT -= dt;

      // crafting + eating
      if (input.hit('1')) doCraft('campfire');
      if (input.hit('2')) doCraft('spikes');
      if (input.hit('3')) doCraft('torch');
      if (input.hit('4')) doCraft('meal');
      if (input.hit('5')) doCraft('bandage');
      if (input.hit('e')) eat('berry');
      if (input.hit('f')) eat('meal');
      if (input.hit('q')) eat('glowcap');
      if (input.hit('b')) useBandage();

      // hunger drains; starving hurts
      p.hunger = clamp(p.hunger - 0.32 * dt, 0, 100);
      if (p.hunger <= 0) {
        p.hp -= 2 * dt;
        if (p.hp <= 0) {
          p.hp = 0;
          g.state = 'lost';
          Sfx.lose();
        }
      } else if (p.hunger > 70 && p.hp < p.maxHp) {
        p.hp = clamp(p.hp + 1.2 * dt, 0, p.maxHp);
      }

      updateClock(dt);
      if (g.state !== 'play') { input.endFrame(); return; }
      updateEnemies(dt);
      EW.updateParticles(g.world, dt);
      // campfire embers
      if (Math.random() < dt * 8 && g.world.fires.length > 0) {
        const f = g.world.fires[Math.floor(Math.random() * g.world.fires.length)];
        EW.addParticles(g.world, f.x, f.y - 8, 1, Math.random() < 0.5 ? '#ffb03e' : '#ff7a1e', 26, 0.9, 2.5);
      }
      // camera follows the player
      g.cam.x = clamp(p.x - EW.Render.VIEW_W / 2, 0, g.world.w - EW.Render.VIEW_W);
      g.cam.y = clamp(p.y - EW.Render.VIEW_H / 2, 0, g.world.h - EW.Render.VIEW_H);
      input.endFrame();
    }

    function draw() {
      const R = EW.Render;
      if (g.state === 'title') {
        R.drawTitle(ctx, g);
        return;
      }
      R.drawWorld(ctx, g);
      R.drawHUD(ctx, g);
      if (g.state === 'pause') R.drawPause(ctx);
      if (g.state === 'won') R.drawEnd(ctx, g, true);
      if (g.state === 'lost') R.drawEnd(ctx, g, false);
    }

    let last = performance.now();
    function frame(now) {
      const dt = clamp((now - last) / 1000, 0, 0.05);
      last = now;
      try {
        update(dt);
      } catch (err) {
        // never let one bad frame kill the game; surface it for debugging
        if (!g._errLogged) {
          g._errLogged = true;
          console.error('Emberwild update error', err);
        }
      }
      try {
        draw();
      } catch (err) {
        if (!g._errLogged) {
          g._errLogged = true;
          console.error('Emberwild draw error', err);
        }
      }
      requestAnimationFrame(frame);
    }

    // test hooks: deterministic stepping for playtests and screenshots
    g._test = {
      state: g,
      start: startRun,
      update: update,
      draw: draw,
      doAttack: doAttack,
      doCraft: doCraft,
      eat: eat,
      useBandage: useBandage,
      input: input,
      setCycle: function (t) {
        g.cycleT = t;
        g.isNight = t >= DAY_LEN;
        if (g.isNight) {
          g.clock01 = (t - DAY_LEN) / NIGHT_LEN;
          g.phaseInNight = g.clock01;
        } else {
          g.clock01 = t / DAY_LEN;
          g.phaseInNight = 0;
        }
      },
    };

    requestAnimationFrame(frame);
    return g;
  }

  EW.DAY_LEN = DAY_LEN;
  EW.NIGHT_LEN = NIGHT_LEN;
  EW.CYCLE = CYCLE;
  EW.makeGame = makeGame;

  // boot
  window.addEventListener('DOMContentLoaded', function () {
    const canvas = document.getElementById('game');
    if (!canvas) return;
    window.__emberwild = makeGame(canvas);
  });
})(typeof window !== 'undefined' ? window : globalThis);
