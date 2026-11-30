// Emberwild: the forest world — trees, rocks, berries, glowcaps,
// campfires, spike walls, torches, enemies and particles.
(function (global) {
  'use strict';

  var EW = global.EW;
  var clamp = EW.clamp;
  var dist = EW.dist;

  var WORLD_W = 2400;
  var WORLD_H = 1800;

  function makeWorld(seed) {
    const rng = EW.makeRng(seed);
    const world = {
      seed: seed,
      w: WORLD_W,
      h: WORLD_H,
      trees: [],
      rocks: [],
      bushes: [],
      glowcaps: [],
      fires: [],
      spikes: [],
      torches: [],
      enemies: [],
      particles: [],
      fireflies: [],
      leaves: [],
      clouds: [],
      grassTufts: [],
    };
    let i;
    for (i = 0; i < 46; i++) world.trees.push(makeTree(rng, world));
    for (i = 0; i < 22; i++) world.rocks.push({ x: rng.range(60, WORLD_W - 60), y: rng.range(60, WORLD_H - 60), r: rng.range(12, 22), hits: 3 });
    for (i = 0; i < 18; i++) world.bushes.push({ x: rng.range(60, WORLD_W - 60), y: rng.range(60, WORLD_H - 60), r: 16, berries: rng.int(2, 4) });
    for (i = 0; i < 14; i++) world.glowcaps.push({ x: rng.range(60, WORLD_W - 60), y: rng.range(60, WORLD_H - 60), r: 10, taken: false });
    for (i = 0; i < 260; i++) world.grassTufts.push({ x: rng.range(20, WORLD_W - 20), y: rng.range(20, WORLD_H - 20), s: rng.range(0.6, 1.4), hue: rng.pick([0, 1, 2]) });
    for (i = 0; i < 60; i++) world.fireflies.push({ x: rng.range(0, WORLD_W), y: rng.range(0, WORLD_H), ph: rng.range(0, 6.28), sp: rng.range(0.3, 0.9) });
    for (i = 0; i < 40; i++) world.leaves.push({ x: rng.range(0, WORLD_W), y: rng.range(0, WORLD_H), vy: rng.range(8, 22), vx: rng.range(-6, 6), rot: rng.range(0, 6.28), vr: rng.range(-1, 1) });
    for (i = 0; i < 7; i++) world.clouds.push({ x: rng.range(0, WORLD_W), y: rng.range(0, 500), s: rng.range(0.7, 1.6), v: rng.range(4, 10) });
    return world;
  }

  function makeTree(rng, world) {
    return {
      x: rng.range(60, world.w - 60),
      y: rng.range(60, world.h - 60),
      r: rng.range(15, 22),
      hits: 3,
      sway: rng.range(0, 6.28),
      tone: rng.pick([0, 1, 2]),
    };
  }

  function addParticles(world, x, y, n, color, speed, life, size) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283;
      const v = (speed || 60) * (0.4 + Math.random() * 0.8);
      world.particles.push({
        x: x, y: y,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20,
        life: (life || 0.6) * (0.6 + Math.random() * 0.7),
        maxLife: life || 0.6,
        size: (size || 3) * (0.7 + Math.random() * 0.6),
        color: color,
      });
    }
  }

  function updateParticles(world, dt) {
    for (let i = world.particles.length - 1; i >= 0; i--) {
      const p = world.particles[i];
      p.life -= dt;
      if (p.life <= 0) { world.particles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 30 * dt;
    }
    for (let i = 0; i < world.leaves.length; i++) {
      const l = world.leaves[i];
      l.y += l.vy * dt;
      l.x += l.vx * dt + Math.sin(l.y * 0.02 + l.rot) * 8 * dt;
      l.rot += l.vr * dt;
      if (l.y > WORLD_H + 10) { l.y = -10; l.x = Math.random() * WORLD_W; }
    }
    for (let i = 0; i < world.clouds.length; i++) {
      const c = world.clouds[i];
      c.x += c.v * dt;
      if (c.x > WORLD_W + 160) c.x = -160;
    }
  }

  function nearestHarvestable(world, x, y, range) {
    let best = null;
    let bestD = range;
    let kind = '';
    let i, d;
    for (i = 0; i < world.trees.length; i++) {
      d = dist(x, y, world.trees[i].x, world.trees[i].y);
      if (d < bestD + world.trees[i].r) { best = world.trees[i]; bestD = d; kind = 'tree'; }
    }
    for (i = 0; i < world.rocks.length; i++) {
      d = dist(x, y, world.rocks[i].x, world.rocks[i].y);
      if (d < bestD + world.rocks[i].r) { best = world.rocks[i]; bestD = d; kind = 'rock'; }
    }
    for (i = 0; i < world.bushes.length; i++) {
      const b = world.bushes[i];
      if (b.berries <= 0) continue;
      d = dist(x, y, b.x, b.y);
      if (d < bestD + b.r) { best = b; bestD = d; kind = 'bush'; }
    }
    for (i = 0; i < world.glowcaps.length; i++) {
      const g = world.glowcaps[i];
      if (g.taken) continue;
      d = dist(x, y, g.x, g.y);
      if (d < bestD + g.r) { best = g; bestD = d; kind = 'glowcap'; }
    }
    return best ? { target: best, kind: kind } : null;
  }

  function spawnEnemy(world, night, px, py, rng) {
    const kind = rng.chance(0.35 + night * 0.05) ? 'murkbat' : 'gloomfang';
    const a = rng.range(0, 6.283);
    const r = rng.range(420, 560);
    const x = clamp(px + Math.cos(a) * r, 40, WORLD_W - 40);
    const y = clamp(py + Math.sin(a) * r, 40, WORLD_H - 40);
    const e = kind === 'gloomfang'
      ? { kind: kind, x: x, y: y, hp: 30 + night * 6, maxHp: 30 + night * 6, speed: 78 + night * 4, dmg: 8, r: 16, atkCd: 0, flap: 0 }
      : { kind: kind, x: x, y: y, hp: 15 + night * 3, maxHp: 15 + night * 3, speed: 118 + night * 5, dmg: 5, r: 12, atkCd: 0, flap: rng.range(0, 6) };
    world.enemies.push(e);
    return e;
  }

  function spawnNightWave(world, night, px, py, rng) {
    const gloom = 2 + night * 2;
    const bats = night;
    let i;
    for (i = 0; i < gloom; i++) spawnEnemy(world, night, px, py, rng);
    for (i = 0; i < bats; i++) spawnEnemy(world, night, px, py, rng);
    return gloom + bats;
  }

  function regrowAtDawn(world, rng) {
    let i;
    for (i = 0; i < 6; i++) world.trees.push(makeTree(rng, world));
    for (i = 0; i < world.bushes.length; i++) {
      if (world.bushes[i].berries < 4) world.bushes[i].berries += 1;
    }
    for (i = 0; i < world.glowcaps.length; i++) world.glowcaps[i].taken = false;
    if (world.rocks.length < 22) {
      world.rocks.push({ x: rng.range(60, WORLD_W - 60), y: rng.range(60, WORLD_H - 60), r: rng.range(12, 22), hits: 3 });
    }
  }

  EW.WORLD_W = WORLD_W;
  EW.WORLD_H = WORLD_H;
  EW.makeWorld = makeWorld;
  EW.addParticles = addParticles;
  EW.updateParticles = updateParticles;
  EW.nearestHarvestable = nearestHarvestable;
  EW.spawnEnemy = spawnEnemy;
  EW.spawnNightWave = spawnNightWave;
  EW.regrowAtDawn = regrowAtDawn;
})(typeof window !== 'undefined' ? window : globalThis);
