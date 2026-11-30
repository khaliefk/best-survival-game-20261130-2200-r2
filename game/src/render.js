// Emberwild: every pixel is drawn on canvas — terrain, creatures,
// firelight, HUD and screens. No image assets.
(function (global) {
  'use strict';

  var EW = global.EW;
  var clamp = EW.clamp;
  var lerp = EW.lerp;

  var VIEW_W = 1280;
  var VIEW_H = 720;

  function nightFactor(g) {
    // 0 = full day, 1 = deep night. Smooth in/out at the edges.
    if (!g.isNight) return 0;
    const t = g.phaseInNight; // 0..1 across the night
    const edge = Math.min(t * 4, (1 - t) * 4, 1);
    return 0.55 + 0.45 * edge;
  }

  function drawGround(ctx, g, cam) {
    const nf = nightFactor(g);
    const base = g.isNight ? [13, 26, 16] : [34, 74, 40];
    ctx.fillStyle = 'rgb(' + base[0] + ',' + base[1] + ',' + base[2] + ')';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // soft light/dark patches
    const w = g.world;
    for (let i = 0; i < w.grassTufts.length; i++) {
      const t = w.grassTufts[i];
      const sx = t.x - cam.x, sy = t.y - cam.y;
      if (sx < -30 || sx > VIEW_W + 30 || sy < -30 || sy > VIEW_H + 30) continue;
      ctx.strokeStyle = t.hue === 0 ? 'rgba(70,130,70,0.5)' : t.hue === 1 ? 'rgba(52,110,60,0.5)' : 'rgba(88,140,72,0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 3 * t.s, sy - 7 * t.s);
      ctx.moveTo(sx + 2, sy);
      ctx.lineTo(sx + 4 * t.s, sy - 6 * t.s);
      ctx.stroke();
    }
    // world border: a ring of dark pines
    ctx.strokeStyle = nf > 0.4 ? '#0a1a0e' : '#1d4a26';
    ctx.lineWidth = 26;
    ctx.strokeRect(-cam.x - 13, -cam.y - 13, w.w + 26, w.h + 26);
  }

  function drawTree(ctx, t, cam, time, nf) {
    const sx = t.x - cam.x, sy = t.y - cam.y;
    if (sx < -60 || sx > VIEW_W + 60 || sy < -80 || sy > VIEW_H + 60) return;
    const sway = Math.sin(time * 0.8 + t.sway) * 2;
    const greens = ['#2c6b34', '#357a3a', '#27602e'];
    ctx.fillStyle = '#4a3220';
    ctx.fillRect(sx - 4, sy - 6, 8, 16);
    ctx.fillStyle = greens[t.tone];
    ctx.beginPath();
    ctx.arc(sx + sway * 0.4, sy - 26, t.r + 6, 0, 6.283);
    ctx.arc(sx - t.r * 0.5 + sway, sy - 12, t.r * 0.7, 0, 6.283);
    ctx.arc(sx + t.r * 0.5 + sway, sy - 12, t.r * 0.7, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = 'rgba(120,200,110,0.35)';
    ctx.beginPath();
    ctx.arc(sx - 5 + sway * 0.4, sy - 32, t.r * 0.45, 0, 6.283);
    ctx.fill();
    if (t.hits < 3) {
      // chop marks
      ctx.strokeStyle = '#e8d8a0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx - 6, sy - 2);
      ctx.lineTo(sx + 6, sy - 2);
      ctx.stroke();
    }
  }

  function drawRock(ctx, r, cam) {
    const sx = r.x - cam.x, sy = r.y - cam.y;
    if (sx < -40 || sx > VIEW_W + 40 || sy < -40 || sy > VIEW_H + 40) return;
    ctx.fillStyle = '#7d838a';
    ctx.beginPath();
    ctx.ellipse(sx, sy, r.r, r.r * 0.75, 0.3, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = '#9aa0a8';
    ctx.beginPath();
    ctx.ellipse(sx - r.r * 0.25, sy - r.r * 0.25, r.r * 0.5, r.r * 0.35, 0.3, 0, 6.283);
    ctx.fill();
  }

  function drawBush(ctx, b, cam) {
    const sx = b.x - cam.x, sy = b.y - cam.y;
    if (sx < -40 || sx > VIEW_W + 40 || sy < -40 || sy > VIEW_H + 40) return;
    ctx.fillStyle = '#2f7a33';
    ctx.beginPath();
    ctx.arc(sx, sy, b.r, 0, 6.283);
    ctx.arc(sx - 9, sy + 4, b.r * 0.6, 0, 6.283);
    ctx.arc(sx + 9, sy + 4, b.r * 0.6, 0, 6.283);
    ctx.fill();
    if (b.berries > 0) {
      ctx.fillStyle = '#e33e5a';
      for (let i = 0; i < b.berries; i++) {
        const a = i * 1.7;
        ctx.beginPath();
        ctx.arc(sx + Math.cos(a) * 8, sy + Math.sin(a) * 6 - 2, 3.2, 0, 6.283);
        ctx.fill();
      }
    }
  }

  function drawGlowcap(ctx, gc, cam, time) {
    const sx = gc.x - cam.x, sy = gc.y - cam.y;
    if (sx < -40 || sx > VIEW_W + 40 || sy < -40 || sy > VIEW_H + 40) return;
    if (gc.taken) return;
    const pulse = 0.7 + 0.3 * Math.sin(time * 3 + gc.x);
    const glow = ctx.createRadialGradient(sx, sy, 2, sx, sy, 26 * pulse);
    glow.addColorStop(0, 'rgba(120,230,255,0.55)');
    glow.addColorStop(1, 'rgba(120,230,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 28, sy - 28, 56, 56);
    ctx.fillStyle = '#7fe3ff';
    ctx.beginPath();
    ctx.arc(sx, sy - 4, 6, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = '#d8f6ff';
    ctx.beginPath();
    ctx.arc(sx - 1.5, sy - 5.5, 2.2, 0, 6.283);
    ctx.fill();
    ctx.strokeStyle = '#3f9db5';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, sy + 2);
    ctx.lineTo(sx, sy + 8);
    ctx.stroke();
  }

  function drawFire(ctx, f, cam, time) {
    const sx = f.x - cam.x, sy = f.y - cam.y;
    if (sx < -220 || sx > VIEW_W + 220 || sy < -220 || sy > VIEW_H + 220) return;
    const flick = 0.85 + 0.15 * Math.sin(time * 9 + f.x) * Math.sin(time * 5.3);
    const glow = ctx.createRadialGradient(sx, sy - 8, 8, sx, sy - 8, 190 * flick);
    glow.addColorStop(0, 'rgba(255,190,80,0.34)');
    glow.addColorStop(0.5, 'rgba(255,140,40,0.14)');
    glow.addColorStop(1, 'rgba(255,120,30,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 200, sy - 200, 400, 400);
    // stone ring
    ctx.fillStyle = '#8a8f96';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * 6.283;
      ctx.beginPath();
      ctx.arc(sx + Math.cos(a) * 20, sy + Math.sin(a) * 13, 5, 0, 6.283);
      ctx.fill();
    }
    // logs
    ctx.strokeStyle = '#5a3a1e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(sx - 12, sy + 6); ctx.lineTo(sx + 12, sy - 2);
    ctx.moveTo(sx + 12, sy + 6); ctx.lineTo(sx - 12, sy - 2);
    ctx.stroke();
    // flame
    const fh = 26 * flick;
    ctx.fillStyle = '#ff7a1e';
    ctx.beginPath();
    ctx.moveTo(sx, sy - 8 - fh);
    ctx.quadraticCurveTo(sx + 12, sy - 6, sx + 6, sy + 4);
    ctx.quadraticCurveTo(sx, sy + 8, sx - 6, sy + 4);
    ctx.quadraticCurveTo(sx - 12, sy - 6, sx, sy - 8 - fh);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(sx, sy - 4 - fh * 0.6);
    ctx.quadraticCurveTo(sx + 7, sy - 2, sx + 3, sy + 4);
    ctx.quadraticCurveTo(sx, sy + 6, sx - 3, sy + 4);
    ctx.quadraticCurveTo(sx - 7, sy - 2, sx, sy - 4 - fh * 0.6);
    ctx.fill();
  }

  function drawSpikes(ctx, s, cam) {
    const sx = s.x - cam.x, sy = s.y - cam.y;
    if (sx < -60 || sx > VIEW_W + 60 || sy < -60 || sy > VIEW_H + 60) return;
    ctx.strokeStyle = '#8a6a3a';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(sx + i * 14, sy + 12);
      ctx.lineTo(sx + i * 14 + 3, sy - 14);
      ctx.stroke();
    }
    ctx.strokeStyle = '#c9a35c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx - 18, sy + 2);
    ctx.lineTo(sx + 18, sy + 2);
    ctx.stroke();
  }

  function drawTorch(ctx, x, y, cam, time) {
    const sx = x - cam.x, sy = y - cam.y;
    const flick = 0.85 + 0.15 * Math.sin(time * 11 + x);
    const glow = ctx.createRadialGradient(sx, sy - 10, 4, sx, sy - 10, 110 * flick);
    glow.addColorStop(0, 'rgba(255,200,90,0.30)');
    glow.addColorStop(1, 'rgba(255,180,60,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 115, sy - 125, 230, 230);
    ctx.fillStyle = '#ff9a2e';
    ctx.beginPath();
    ctx.arc(sx, sy - 12, 5 * flick, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = '#ffe27a';
    ctx.beginPath();
    ctx.arc(sx, sy - 12, 2.5 * flick, 0, 6.283);
    ctx.fill();
  }

  function drawPlayer(ctx, g, cam, time) {
    const p = g.player;
    const sx = p.x - cam.x, sy = p.y - cam.y;
    const walking = p.moving ? Math.sin(time * 11) * 2.5 : 0;
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 14, 13, 5, 0, 0, 6.283);
    ctx.fill();
    // cloak
    ctx.fillStyle = '#7a4a21';
    ctx.beginPath();
    ctx.moveTo(sx, sy - 20);
    ctx.quadraticCurveTo(sx + 13, sy - 6, sx + 11, sy + 12 + walking * 0.3);
    ctx.lineTo(sx - 11, sy + 12 - walking * 0.3);
    ctx.quadraticCurveTo(sx - 13, sy - 6, sx, sy - 20);
    ctx.fill();
    // hood + face
    ctx.fillStyle = '#8a5a2a';
    ctx.beginPath();
    ctx.arc(sx, sy - 16, 9, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(sx + p.faceX * 2, sy - 15, 5.5, 0, 6.283);
    ctx.fill();
    // eyes
    ctx.fillStyle = '#1c1c1c';
    ctx.fillRect(sx + p.faceX * 2 - 3.5, sy - 16, 2, 2);
    ctx.fillRect(sx + p.faceX * 2 + 1.5, sy - 16, 2, 2);
    // axe in hand, swings on attack
    const swing = p.swingT > 0 ? Math.sin((1 - p.swingT / 0.35) * 3.14) * 1.1 : 0;
    const ax = sx + Math.cos(p.aim + swing) * 16;
    const ay = sy - 4 + Math.sin(p.aim + swing) * 16;
    ctx.strokeStyle = '#6b4a26';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx + p.faceX * 4, sy - 2);
    ctx.lineTo(ax, ay);
    ctx.stroke();
    ctx.fillStyle = '#b9c0c8';
    ctx.beginPath();
    ctx.arc(ax, ay, 5, 0, 6.283);
    ctx.fill();
    // torch light carried by the player
    if (g.inv.torch > 0) drawTorch(ctx, p.x, p.y - 6, cam, time);
  }

  function drawEnemy(ctx, e, cam, time) {
    const sx = e.x - cam.x, sy = e.y - cam.y;
    if (sx < -60 || sx > VIEW_W + 60 || sy < -60 || sy > VIEW_H + 60) return;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 12, e.r, e.r * 0.35, 0, 0, 6.283);
    ctx.fill();
    if (e.kind === 'gloomfang') {
      const bob = Math.sin(time * 10 + e.x) * 1.5;
      ctx.fillStyle = '#221a2e';
      ctx.beginPath();
      ctx.ellipse(sx, sy + bob, e.r + 4, e.r * 0.7, 0, 0, 6.283);
      ctx.fill();
      // ears
      ctx.beginPath();
      ctx.moveTo(sx - 10, sy - 8 + bob); ctx.lineTo(sx - 13, sy - 20 + bob); ctx.lineTo(sx - 4, sy - 11 + bob);
      ctx.moveTo(sx + 10, sy - 8 + bob); ctx.lineTo(sx + 13, sy - 20 + bob); ctx.lineTo(sx + 4, sy - 11 + bob);
      ctx.fill();
      // snout toward player
      ctx.fillStyle = '#2e2340';
      ctx.beginPath();
      ctx.arc(sx + e.faceX * 10, sy + 2 + bob, 6, 0, 6.283);
      ctx.fill();
      // glowing eyes
      ctx.fillStyle = '#ff3b30';
      ctx.beginPath();
      ctx.arc(sx - 5, sy - 6 + bob, 2.6, 0, 6.283);
      ctx.arc(sx + 5, sy - 6 + bob, 2.6, 0, 6.283);
      ctx.fill();
    } else {
      // murkbat
      const flap = Math.sin(time * 16 + e.flap) * 0.7;
      ctx.fillStyle = '#1c1430';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx - 22, sy - 14 - flap * 12, sx - 30, sy + 2 - flap * 8);
      ctx.quadraticCurveTo(sx - 14, sy + 2, sx, sy + 4);
      ctx.quadraticCurveTo(sx + 14, sy + 2, sx + 30, sy + 2 - flap * 8);
      ctx.quadraticCurveTo(sx + 22, sy - 14 - flap * 12, sx, sy);
      ctx.fill();
      ctx.fillStyle = '#2a1e44';
      ctx.beginPath();
      ctx.arc(sx, sy, 8, 0, 6.283);
      ctx.fill();
      ctx.fillStyle = '#c96bff';
      ctx.beginPath();
      ctx.arc(sx - 3, sy - 2, 1.8, 0, 6.283);
      ctx.arc(sx + 3, sy - 2, 1.8, 0, 6.283);
      ctx.fill();
    }
    // hp bar
    if (e.hp < e.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(sx - 14, sy - e.r - 12, 28, 4);
      ctx.fillStyle = '#ff5040';
      ctx.fillRect(sx - 14, sy - e.r - 12, 28 * (e.hp / e.maxHp), 4);
    }
  }

  function drawParticles(ctx, g, cam) {
    const ps = g.world.particles;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x - cam.x, p.y - cam.y, p.size, 0, 6.283);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // drifting leaves
    ctx.fillStyle = 'rgba(150,200,90,0.5)';
    for (let i = 0; i < g.world.leaves.length; i++) {
      const l = g.world.leaves[i];
      const sx = l.x - cam.x, sy = l.y - cam.y;
      if (sx < 0 || sx > VIEW_W || sy < 0 || sy > VIEW_H) continue;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(l.rot);
      ctx.fillRect(-3, -1.5, 6, 3);
      ctx.restore();
    }
    // fireflies at night
    if (g.isNight) {
      for (let i = 0; i < g.world.fireflies.length; i++) {
        const f = g.world.fireflies[i];
        const sx = f.x - cam.x, sy = f.y - cam.y;
        if (sx < 0 || sx > VIEW_W || sy < 0 || sy > VIEW_H) continue;
        const a = 0.35 + 0.35 * Math.sin(g.time * 2 + f.ph);
        ctx.fillStyle = 'rgba(190,255,120,' + a.toFixed(2) + ')';
        ctx.beginPath();
        ctx.arc(sx, sy, 2.2, 0, 6.283);
        ctx.fill();
      }
    }
  }

  function drawNightVeil(ctx, g) {
    const nf = nightFactor(g);
    if (nf <= 0) return;
    ctx.fillStyle = 'rgba(4,8,26,' + (nf * 0.55).toFixed(3) + ')';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // moon glow top-right
    const mx = VIEW_W - 130, my = 90;
    const mg = ctx.createRadialGradient(mx, my, 4, mx, my, 90);
    mg.addColorStop(0, 'rgba(220,230,255,0.5)');
    mg.addColorStop(1, 'rgba(220,230,255,0)');
    ctx.fillStyle = mg;
    ctx.fillRect(mx - 95, my - 95, 190, 190);
    ctx.fillStyle = '#e8eefc';
    ctx.beginPath();
    ctx.arc(mx, my, 26, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = 'rgba(180,190,220,0.7)';
    ctx.beginPath();
    ctx.arc(mx - 8, my - 5, 5, 0, 6.283);
    ctx.arc(mx + 7, my + 8, 4, 0, 6.283);
    ctx.fill();
  }

  function drawSunMoon(ctx, g) {
    if (g.isNight) return;
    const t = g.clock01; // 0..1 across the day
    const sx = 90 + t * (VIEW_W - 180);
    const sy = 110 - Math.sin(t * 3.1416) * 60;
    const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, 80);
    sg.addColorStop(0, 'rgba(255,230,140,0.55)');
    sg.addColorStop(1, 'rgba(255,230,140,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(sx - 85, sy - 85, 170, 170);
    ctx.fillStyle = '#ffe98a';
    ctx.beginPath();
    ctx.arc(sx, sy, 22, 0, 6.283);
    ctx.fill();
  }

  function bar(ctx, x, y, w, h, frac, fill, bg) {
    ctx.fillStyle = bg || 'rgba(0,0,0,0.55)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fill;
    ctx.fillRect(x + 1, y + 1, (w - 2) * clamp(frac, 0, 1), h - 2);
  }

  function drawHUD(ctx, g) {
    const p = g.player;
    // top-left panel: health + hunger
    ctx.fillStyle = 'rgba(8,14,10,0.72)';
    ctx.fillRect(14, 12, 330, 66);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1;
    ctx.strokeRect(14.5, 12.5, 330, 66);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('HP', 24, 32);
    bar(ctx, 70, 20, 210, 14, p.hp / p.maxHp, p.hp < 30 ? '#e33e2e' : '#4fc94f');
    ctx.fillText('FOOD', 24, 56);
    bar(ctx, 70, 44, 210, 14, p.hunger / 100, p.hunger < 25 ? '#e8a13c' : '#e8c93c');
    ctx.fillStyle = '#fff';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(Math.ceil(p.hp) + ' / ' + p.maxHp, 330, 32);
    ctx.fillText(Math.ceil(p.hunger) + '', 330, 56);
    ctx.textAlign = 'left';

    // top-right: day / night clock
    ctx.fillStyle = 'rgba(8,14,10,0.72)';
    ctx.fillRect(VIEW_W - 264, 12, 250, 66);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.strokeRect(VIEW_W - 263.5, 12.5, 250, 66);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText((g.isNight ? 'NIGHT ' : 'DAY ') + g.day, VIEW_W - 250, 38);
    ctx.fillStyle = '#fff';
    ctx.font = '13px sans-serif';
    ctx.fillText(g.clockLabel, VIEW_W - 250, 60);
    ctx.fillStyle = g.isNight ? '#ff5040' : '#4fc94f';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('FOES ' + g.world.enemies.length, VIEW_W - 110, 38);
    ctx.fillStyle = '#fff';
    ctx.font = '13px sans-serif';
    ctx.fillText('SCORE ' + g.score, VIEW_W - 110, 60);

    // bottom-left: inventory
    const inv = g.inv;
    ctx.fillStyle = 'rgba(8,14,10,0.72)';
    ctx.fillRect(14, VIEW_H - 96, 330, 82);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.strokeRect(14.5, VIEW_H - 95.5, 330, 82);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('PACK', 24, VIEW_H - 76);
    const items = [
      ['WOOD', inv.wood, '#c9a35c'],
      ['STONE', inv.stone, '#9aa0a8'],
      ['BERRY', inv.berry, '#e33e5a'],
      ['GLOWCAP', inv.glowcap, '#7fe3ff'],
      ['MEAL', inv.meal, '#e8a13c'],
      ['BANDAGE', inv.bandage, '#f2f2f2'],
    ];
    ctx.font = '12px sans-serif';
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const x = 24 + (i % 3) * 106;
      const y = VIEW_H - 58 + Math.floor(i / 3) * 22;
      ctx.fillStyle = it[2];
      ctx.fillRect(x, y - 9, 10, 10);
      ctx.fillStyle = '#fff';
      ctx.fillText(it[0] + ' x' + it[1], x + 15, y);
    }

    // bottom-right: crafting
    ctx.fillStyle = 'rgba(8,14,10,0.72)';
    ctx.fillRect(VIEW_W - 414, VIEW_H - 96, 400, 82);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.strokeRect(VIEW_W - 413.5, VIEW_H - 95.5, 400, 82);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('CRAFT  [1-5]', VIEW_W - 404, VIEW_H - 76);
    ctx.font = '12px sans-serif';
    const crafts = [
      ['1 CAMPFIRE', '5W 3S', g.canCraft('campfire')],
      ['2 SPIKES', '3W', g.canCraft('spikes')],
      ['3 TORCH', '2W 1G', g.canCraft('torch')],
      ['4 MEAL', '2B fire', g.canCraft('meal')],
      ['5 BANDAGE', '1B 1G', g.canCraft('bandage')],
    ];
    for (let i = 0; i < crafts.length; i++) {
      const c = crafts[i];
      const x = VIEW_W - 404 + (i % 3) * 132;
      const y = VIEW_H - 58 + Math.floor(i / 3) * 22;
      ctx.fillStyle = c[2] ? '#8ce68c' : 'rgba(255,255,255,0.45)';
      ctx.fillText(c[0], x, y);
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.font = '11px sans-serif';
      ctx.fillText(c[1], x + 84, y);
      ctx.font = '12px sans-serif';
    }

    // center toast
    if (g.toastT > 0) {
      ctx.globalAlpha = clamp(g.toastT, 0, 1);
      ctx.fillStyle = 'rgba(8,14,10,0.8)';
      const tw = ctx.measureText(g.toast).width + 28;
      ctx.fillRect((VIEW_W - tw) / 2, 92, tw, 30);
      ctx.fillStyle = '#ffe98a';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(g.toast, VIEW_W / 2, 112);
      ctx.textAlign = 'left';
      ctx.globalAlpha = 1;
    }

    // eating hints
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '12px sans-serif';
    ctx.fillText('E berry   F meal   Q glowcap   B bandage   P pause   M mute   R restart', 14, VIEW_H - 106);
  }

  function drawTitle(ctx, g) {
    ctx.fillStyle = '#0a140c';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // fireflies + trees silhouette
    for (let i = 0; i < 40; i++) {
      const fx = (i * 173) % VIEW_W, fy = 80 + ((i * 97) % 480);
      ctx.fillStyle = 'rgba(190,255,120,0.5)';
      ctx.beginPath();
      ctx.arc(fx, fy, 2, 0, 6.283);
      ctx.fill();
    }
    ctx.fillStyle = '#12291a';
    for (let i = 0; i < 24; i++) {
      const tx = (i * 97) % VIEW_W;
      ctx.beginPath();
      ctx.moveTo(tx, VIEW_H);
      ctx.lineTo(tx + 26, VIEW_H - 180 - ((i * 53) % 90));
      ctx.lineTo(tx + 52, VIEW_H);
      ctx.fill();
    }
    // campfire glow center
    const cg = ctx.createRadialGradient(VIEW_W / 2, VIEW_H - 150, 10, VIEW_W / 2, VIEW_H - 150, 260);
    cg.addColorStop(0, 'rgba(255,170,60,0.35)');
    cg.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(VIEW_W / 2 - 270, VIEW_H - 420, 540, 420);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 72px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('EMBERWILD', VIEW_W / 2, 190);
    ctx.fillStyle = '#8ce68c';
    ctx.font = 'italic 26px Georgia, serif';
    ctx.fillText('Survive the Hollow Night', VIEW_W / 2, 232);
    ctx.fillStyle = '#fff';
    ctx.font = '17px sans-serif';
    ctx.fillText('Gather by day. Build by dusk. Survive three nights.', VIEW_W / 2, 300);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('WASD move    Click / Space chop & fight    1-5 craft    E / F / Q eat    P pause    M mute', VIEW_W / 2, 352);
    ctx.fillText('Campfire 5 wood + 3 stone    Spikes 3 wood    Torch 2 wood + 1 glowcap', VIEW_W / 2, 380);
    ctx.fillText('Meal 2 berry by a fire    Bandage 1 berry + 1 glowcap', VIEW_W / 2, 406);
    const blink = 0.6 + 0.4 * Math.sin(g.time * 4);
    ctx.globalAlpha = blink;
    ctx.fillStyle = '#ffe98a';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('CLICK OR PRESS ENTER TO BEGIN', VIEW_W / 2, 480);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  function drawEnd(ctx, g, won) {
    ctx.fillStyle = won ? 'rgba(10,26,14,0.88)' : 'rgba(26,8,10,0.88)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = won ? '#ffd23e' : '#ff5040';
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText(won ? 'DAWN BREAKS' : 'THE HOLLOW TOOK YOU', VIEW_W / 2, 250);
    ctx.fillStyle = '#fff';
    ctx.font = '22px sans-serif';
    ctx.fillText(
      won ? 'Three nights survived. Emberwild is yours.' : 'Night ' + g.day + ' was your last. The forest keeps your embers.',
      VIEW_W / 2, 300);
    ctx.font = '17px sans-serif';
    ctx.fillText('Score ' + g.score + '   •   Nights survived ' + g.nightsSurvived + '   •   Foes beaten ' + g.kills + '   •   Wood gathered ' + g.woodGathered, VIEW_W / 2, 350);
    const blink = 0.6 + 0.4 * Math.sin(g.time * 4);
    ctx.globalAlpha = blink;
    ctx.fillStyle = '#ffe98a';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('PRESS R TO PLAY AGAIN', VIEW_W / 2, 420);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  function drawPause(ctx) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 48px Georgia, serif';
    ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 10);
    ctx.font = '17px sans-serif';
    ctx.fillText('Press P to keep playing', VIEW_W / 2, VIEW_H / 2 + 30);
    ctx.textAlign = 'left';
  }

  function drawWorld(ctx, g) {
    const cam = g.cam;
    drawGround(ctx, g, cam);
    drawSunMoon(ctx, g);
    const w = g.world;
    let i;
    // sort drawables by y for a top-down feel
    const items = [];
    for (i = 0; i < w.trees.length; i++) items.push({ y: w.trees[i].y, k: 0, o: w.trees[i] });
    for (i = 0; i < w.rocks.length; i++) items.push({ y: w.rocks[i].y, k: 1, o: w.rocks[i] });
    for (i = 0; i < w.bushes.length; i++) items.push({ y: w.bushes[i].y, k: 2, o: w.bushes[i] });
    for (i = 0; i < w.glowcaps.length; i++) items.push({ y: w.glowcaps[i].y, k: 3, o: w.glowcaps[i] });
    for (i = 0; i < w.fires.length; i++) items.push({ y: w.fires[i].y, k: 4, o: w.fires[i] });
    for (i = 0; i < w.spikes.length; i++) items.push({ y: w.spikes[i].y, k: 5, o: w.spikes[i] });
    for (i = 0; i < w.enemies.length; i++) items.push({ y: w.enemies[i].y, k: 6, o: w.enemies[i] });
    items.push({ y: g.player.y, k: 7, o: null });
    items.sort(function (a, b) { return a.y - b.y; });
    for (i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.k === 0) drawTree(ctx, it.o, cam, g.time, nightFactor(g));
      else if (it.k === 1) drawRock(ctx, it.o, cam);
      else if (it.k === 2) drawBush(ctx, it.o, cam);
      else if (it.k === 3) drawGlowcap(ctx, it.o, cam, g.time);
      else if (it.k === 4) drawFire(ctx, it.o, cam, g.time);
      else if (it.k === 5) drawSpikes(ctx, it.o, cam);
      else if (it.k === 6) drawEnemy(ctx, it.o, cam, g.time);
      else drawPlayer(ctx, g, cam, g.time);
    }
    drawParticles(ctx, g, cam);
    drawNightVeil(ctx, g);
  }

  EW.Render = {
    VIEW_W: VIEW_W,
    VIEW_H: VIEW_H,
    nightFactor: nightFactor,
    drawWorld: drawWorld,
    drawHUD: drawHUD,
    drawTitle: drawTitle,
    drawEnd: drawEnd,
    drawPause: drawPause,
  };
})(typeof window !== 'undefined' ? window : globalThis);
