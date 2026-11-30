// Emberwild: screenshot presets (?shot=...) and playtest hooks.
// A preset forces one readable moment of the game so a screenshot
// shows exactly that moment: title, day gathering, night with foes
// and a lit campfire, or crafting with built structures.
(function (global) {
  'use strict';

  var EW = global.EW;

  function applyShot(g) {
    const params = new URLSearchParams(window.location.search);
    const shot = params.get('shot');
    if (!shot) return;
    const t = g._test;
    const w = g.world;
    const p = g.player;
    if (shot === 'start') {
      return; // title screen as-is
    }
    if (shot === 'day' || shot === 'night' || shot === 'craft') {
      t.start();
      // a pocket of trees and bushes right in front of the player
      p.x = 1200;
      p.y = 900;
      const near = [
        { x: 1080, y: 800 }, { x: 1330, y: 820 }, { x: 1150, y: 1030 },
        { x: 1400, y: 990 }, { x: 1010, y: 960 },
      ];
      for (let i = 0; i < near.length; i++) {
        w.trees.push({ x: near[i].x, y: near[i].y, r: 19, hits: 3, sway: i, tone: i % 3 });
      }
      w.bushes.push({ x: 1260, y: 760, r: 16, berries: 3 });
      w.glowcaps.push({ x: 1470, y: 880, r: 10, taken: false });
      w.rocks.push({ x: 1090, y: 1120, r: 16, hits: 3 });
      g.inv.wood = 14;
      g.inv.stone = 8;
      g.inv.berry = 5;
      g.inv.glowcap = 3;
      g.score = 120;
      g.cam.x = EW.clamp(p.x - 640, 0, w.w - 1280);
      g.cam.y = EW.clamp(p.y - 360, 0, w.h - 720);
    }
    if (shot === 'day') {
      t.setCycle(18); // mid-morning
      g.inv.wood = 6;
      g.say('Day 1 — gather wood and stone before dark.');
      g.toastT = 2.6;
      return;
    }
    if (shot === 'night') {
      t.setCycle(EW.DAY_LEN + 14); // early night
      g.world.fires.push({ x: p.x + 120, y: p.y + 60 });
      g.world.fires.push({ x: p.x - 260, y: p.y + 140 });
      g.inv.torch = 1;
      const n = EW.spawnNightWave(w, 1, p.x, p.y, g.rng);
      // pull two foes into clear view of the player
      if (w.enemies.length > 0) { w.enemies[0].x = p.x + 180; w.enemies[0].y = p.y - 90; }
      if (w.enemies.length > 1) { w.enemies[1].x = p.x - 190; w.enemies[1].y = p.y - 120; }
      if (w.enemies.length > 2) { w.enemies[2].x = p.x + 90; w.enemies[2].y = p.y + 170; }
      g.say('Night 1 — ' + n + ' foes stalk the dark!');
      g.toastT = 2.6;
      return;
    }
    if (shot === 'craft') {
      t.setCycle(46); // late afternoon, golden light
      g.world.fires.push({ x: p.x + 130, y: p.y + 70 });
      g.world.spikes.push({ x: p.x - 150, y: p.y + 90 });
      g.world.spikes.push({ x: p.x - 190, y: p.y + 90 });
      g.inv.torch = 1;
      g.inv.meal = 2;
      g.inv.bandage = 1;
      g.score = 340;
      g.say('Campfire built — its light keeps foes back');
      g.toastT = 2.6;
      return;
    }
    if (shot === 'win') {
      t.start();
      g.state = 'won';
      g.nightsSurvived = 3;
      g.score = 1250;
      g.kills = 14;
      g.woodGathered = 42;
      return;
    }
    if (shot === 'lost') {
      t.start();
      g.state = 'lost';
      g.player.hp = 0;
      g.kills = 6;
      return;
    }
  }

  window.addEventListener('DOMContentLoaded', function () {
    const g = window.__emberwild;
    if (!g) return;
    // wait one frame so the game object is fully built, then apply
    requestAnimationFrame(function () {
      try { applyShot(g); } catch (e) { console.error('shot preset failed', e); }
    });
  });

  global.EW = global.EW || {};
  global.EW.applyShot = applyShot;
})(typeof window !== 'undefined' ? window : globalThis);
