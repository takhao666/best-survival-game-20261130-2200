// Emberfall — the painter: draws the world, its creatures and the night
// light onto the canvas. Nothing here changes game state.
import { CAMPFIRE_LIGHT, TILE, WORLD_COLS, WORLD_H, WORLD_ROWS, WORLD_W } from './config.js';
import { darkness, isNight, TILE_GRASS, TILE_SAND, TILE_WATER } from './world.js';

let lightCanvas = null;
let lightCtx = null;

function ensureLight(w, h) {
  if (!lightCanvas || lightCanvas.width !== w || lightCanvas.height !== h) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = w;
    lightCanvas.height = h;
    lightCtx = lightCanvas.getContext('2d');
  }
  return lightCtx;
}

function grassColor(shade) {
  // A patchwork meadow: three greens that read as one field.
  if (shade < 0.33) return '#5d8a48';
  if (shade < 0.66) return '#67994f';
  return '#557f43';
}

function drawGround(ctx, world, camX, camY, viewW, viewH, time) {
  const x0 = Math.max(0, Math.floor(camX / TILE));
  const y0 = Math.max(0, Math.floor(camY / TILE));
  const x1 = Math.min(WORLD_COLS - 1, Math.ceil((camX + viewW) / TILE));
  const y1 = Math.min(WORLD_ROWS - 1, Math.ceil((camY + viewH) / TILE));
  for (let ty = y0; ty <= y1; ty += 1) {
    for (let tx = x0; tx <= x1; tx += 1) {
      const i = ty * WORLD_COLS + tx;
      const tile = world.tiles[i];
      const px = tx * TILE;
      const py = ty * TILE;
      if (tile === TILE_WATER) {
        ctx.fillStyle = '#2f6f8f';
        ctx.fillRect(px, py, TILE, TILE);
        // Slow shimmer lines on the water.
        ctx.strokeStyle = 'rgba(180,220,240,0.25)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        const off = ((time * 12 + tx * 37 + ty * 91) % TILE);
        ctx.moveTo(px + off - 14, py + 14);
        ctx.lineTo(px + off + 14, py + 14);
        ctx.moveTo(px + TILE - off - 10, py + 34);
        ctx.lineTo(px + TILE - off + 10, py + 34);
        ctx.stroke();
      } else if (tile === TILE_SAND) {
        ctx.fillStyle = '#cbb37e';
        ctx.fillRect(px, py, TILE, TILE);
      } else {
        ctx.fillStyle = grassColor(world.shade[i]);
        ctx.fillRect(px, py, TILE, TILE);
        // A few grass blades per tile, seeded by the tile's shade.
        ctx.strokeStyle = 'rgba(30,60,25,0.35)';
        ctx.lineWidth = 1;
        const bx = px + 8 + world.shade[i] * 30;
        ctx.beginPath();
        ctx.moveTo(bx, py + 34);
        ctx.lineTo(bx + 3, py + 26);
        ctx.moveTo(bx + 12, py + 38);
        ctx.lineTo(bx + 15, py + 30);
        ctx.stroke();
      }
    }
  }
  // Flowers dot the meadow.
  for (const f of world.flowers) {
    if (f.x < camX - 20 || f.x > camX + viewW + 20 || f.y < camY - 20 || f.y > camY + viewH + 20) continue;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff8d0';
    ctx.beginPath();
    ctx.arc(f.x, f.y, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTree(ctx, tree, time) {
  const sway = Math.sin(time * 0.9 + tree.sway) * 2.5;
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(tree.x - 4, tree.y - 4, 8, 16);
  const greens = ['#2f6b2f', '#3a7d33', '#2a5e2a'];
  const g = greens[Math.floor(tree.tint * 3) % 3];
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(tree.x + sway, tree.y - 22, 20, 0, Math.PI * 2);
  ctx.arc(tree.x - 12 + sway, tree.y - 10, 13, 0, Math.PI * 2);
  ctx.arc(tree.x + 12 + sway, tree.y - 10, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,200,0.12)';
  ctx.beginPath();
  ctx.arc(tree.x - 6 + sway, tree.y - 28, 9, 0, Math.PI * 2);
  ctx.fill();
  // Chopped trees show their wounds.
  if (tree.hp < tree.maxHp) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('×'.repeat(tree.maxHp - tree.hp), tree.x, tree.y - 46);
  }
}

function drawRock(ctx, rock) {
  ctx.fillStyle = rock.tint < 0.5 ? '#8d9299' : '#7a7f87';
  ctx.beginPath();
  ctx.moveTo(rock.x - 16, rock.y + 8);
  ctx.lineTo(rock.x - 10, rock.y - 12);
  ctx.lineTo(rock.x + 8, rock.y - 14);
  ctx.lineTo(rock.x + 16, rock.y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.moveTo(rock.x - 10, rock.y - 12);
  ctx.lineTo(rock.x + 8, rock.y - 14);
  ctx.lineTo(rock.x + 2, rock.y - 4);
  ctx.closePath();
  ctx.fill();
}

function drawBush(ctx, bush) {
  ctx.fillStyle = '#3f7a34';
  ctx.beginPath();
  ctx.arc(bush.x, bush.y, 15, 0, Math.PI * 2);
  ctx.arc(bush.x - 10, bush.y + 4, 10, 0, Math.PI * 2);
  ctx.arc(bush.x + 10, bush.y + 4, 10, 0, Math.PI * 2);
  ctx.fill();
  if (bush.berries > 0) {
    ctx.fillStyle = '#d23c4e';
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2 + bush.tint;
      ctx.beginPath();
      ctx.arc(bush.x + Math.cos(a) * 8, bush.y + Math.sin(a) * 6, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawWall(ctx, wall) {
  ctx.fillStyle = '#7a5a35';
  ctx.fillRect(wall.x - 22, wall.y - 14, 44, 26);
  ctx.fillStyle = '#8f6c42';
  ctx.fillRect(wall.x - 22, wall.y - 14, 44, 6);
  ctx.strokeStyle = '#5d4326';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(wall.x - 7, wall.y - 14);
  ctx.lineTo(wall.x - 7, wall.y + 12);
  ctx.moveTo(wall.x + 8, wall.y - 14);
  ctx.lineTo(wall.x + 8, wall.y + 12);
  ctx.stroke();
}

function drawFire(ctx, fire, time) {
  const flick = Math.sin(time * 11 + fire.x) * 2 + Math.sin(time * 23) * 1.5;
  // Stone ring.
  ctx.fillStyle = '#8d9299';
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(fire.x + Math.cos(a) * 16, fire.y + Math.sin(a) * 12, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Flame: layered teardrops that never sit still.
  ctx.fillStyle = '#e8862e';
  ctx.beginPath();
  ctx.moveTo(fire.x - 10, fire.y + 4);
  ctx.quadraticCurveTo(fire.x - 12 + flick, fire.y - 16, fire.x + flick, fire.y - 26);
  ctx.quadraticCurveTo(fire.x + 12 + flick, fire.y - 16, fire.x + 10, fire.y + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f7c948';
  ctx.beginPath();
  ctx.moveTo(fire.x - 6, fire.y + 4);
  ctx.quadraticCurveTo(fire.x - 7, fire.y - 10, fire.x, fire.y - 18);
  ctx.quadraticCurveTo(fire.x + 7, fire.y - 10, fire.x + 6, fire.y + 4);
  ctx.closePath();
  ctx.fill();
  // Embers rising.
  ctx.fillStyle = 'rgba(247,180,60,0.8)';
  for (let i = 0; i < 3; i += 1) {
    const p = ((time * 0.5 + i / 3 + fire.x * 0.01) % 1);
    ctx.beginPath();
    ctx.arc(fire.x + Math.sin(time * 3 + i * 2) * 6, fire.y - 20 - p * 26, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWolf(ctx, wolf, time) {
  const bob = Math.sin(wolf.phase) * 2;
  const dir = wolf.state === 'flee' ? -1 : 1;
  ctx.save();
  ctx.translate(wolf.x, wolf.y + bob);
  // Tail.
  ctx.strokeStyle = '#5a5f6b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-14 * dir, -2);
  ctx.quadraticCurveTo(-24 * dir, -8 + Math.sin(time * 5 + wolf.phase) * 4, -20 * dir, 4);
  ctx.stroke();
  // Body.
  ctx.fillStyle = wolf.state === 'scared' ? '#6e7686' : '#565d6d';
  ctx.beginPath();
  ctx.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head.
  ctx.beginPath();
  ctx.arc(16 * dir, -8, 10, 0, Math.PI * 2);
  ctx.fill();
  // Ears.
  ctx.beginPath();
  ctx.moveTo(10 * dir, -16);
  ctx.lineTo(13 * dir, -24);
  ctx.lineTo(17 * dir, -15);
  ctx.closePath();
  ctx.fill();
  // Snout.
  ctx.fillStyle = '#3c414d';
  ctx.beginPath();
  ctx.ellipse(24 * dir, -6, 6, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Eyes: they glow at night, so the danger reads before it arrives.
  ctx.fillStyle = isNight(time) ? '#ffd23e' : '#1c1f26';
  ctx.beginPath();
  ctx.arc(17 * dir, -10, 2.2, 0, Math.PI * 2);
  ctx.fill();
  // Health bar when hurt.
  if (wolf.hp < wolf.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(-18, -34, 36, 5);
    ctx.fillStyle = '#e05252';
    ctx.fillRect(-17, -33, 34 * (wolf.hp / wolf.maxHp), 3);
  }
  ctx.restore();
}

function drawPlayer(ctx, player, time) {
  const bob = Math.sin(time * 9) * 1.2;
  ctx.save();
  ctx.translate(player.x, player.y + bob);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 14 - bob, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak: a hooded survivor in ember red.
  ctx.fillStyle = '#b8452f';
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.quadraticCurveTo(13, -8, 12, 12);
  ctx.quadraticCurveTo(0, 16, -12, 12);
  ctx.quadraticCurveTo(-13, -8, 0, -20);
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#8f3323';
  ctx.beginPath();
  ctx.arc(0, -14, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath();
  ctx.arc(Math.cos(player.facing) * 2, -13 + Math.sin(player.facing) * 2, 5.5, 0, Math.PI * 2);
  ctx.fill();
  // Hatchet swing.
  if (player.swing > 0) {
    const prog = 1 - player.swing / 0.28;
    const a = player.swingAngle - 1.2 + prog * 2.4;
    ctx.strokeStyle = '#8a6a3f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10 - 4);
    ctx.lineTo(Math.cos(a) * 26, Math.sin(a) * 26 - 4);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 30, Math.sin(a) * 30 - 4, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Gather progress ring over a resource being worked.
  ctx.restore();
}

function drawGatherRing(ctx, player) {
  if (!player.gatherTarget || player.gatherTimer <= 0) return;
  const t = player.gatherTarget;
  const prog = player.gatherTimer / 0.45;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(t.x, t.y - 8, 24, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
  ctx.stroke();
}

function drawPopups(ctx, popups) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px sans-serif';
  for (const p of popups) {
    const alpha = Math.max(0, p.life / 1.1);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.type === 'hurt' ? '#ff6b5e' : p.type === 'hit' ? '#ffd23e' : '#ffffff';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 3;
    const y = p.y - (1.1 - p.life) * 34;
    ctx.strokeText(p.text, p.x, y);
    ctx.fillText(p.text, p.x, y);
    ctx.globalAlpha = 1;
  }
}

function drawLighting(ctx, state, viewW, viewH, camX, camY) {
  const dark = darkness(state.time);
  if (dark <= 0.02) return;
  const lctx = ensureLight(viewW, viewH);
  lctx.clearRect(0, 0, viewW, viewH);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = `rgba(8,10,34,${(dark * 0.86).toFixed(3)})`;
  lctx.fillRect(0, 0, viewW, viewH);
  lctx.globalCompositeOperation = 'destination-out';
  const punch = (sx, sy, radius, strength) => {
    const g = lctx.createRadialGradient(sx, sy, 10, sx, sy, radius);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(0.7, `rgba(0,0,0,${strength * 0.7})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(sx, sy, radius, 0, Math.PI * 2);
    lctx.fill();
  };
  punch(state.player.x - camX, state.player.y - camY, 190, 0.95);
  for (const fire of state.world.fires) {
    punch(fire.x - camX, fire.y - camY, CAMPFIRE_LIGHT, 0.98);
  }
  ctx.drawImage(lightCanvas, 0, 0);
}

function drawRain(ctx, weather, viewW, viewH, time) {
  if (weather.rain < 0.03) return;
  ctx.strokeStyle = `rgba(170,200,230,${(weather.rain * 0.55).toFixed(3)})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 60; i += 1) {
    const x = ((i * 137.5 + time * 340) % (viewW + 40)) - 20;
    const y = ((i * 89.3 + time * 520) % (viewH + 40)) - 20;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 5, y + 16);
  }
  ctx.stroke();
}

function drawCloudShadows(ctx, weather, camX, camY, viewW, viewH) {
  for (const cloud of weather.clouds) {
    const sx = cloud.x - camX;
    const sy = cloud.y - camY;
    if (sx + cloud.size < 0 || sx - cloud.size > viewW || sy + 60 < 0 || sy - 60 > viewH) continue;
    ctx.fillStyle = 'rgba(20,30,50,0.10)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, cloud.size / 2, 34, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Paint one frame of the live game. `view` is {camX, camY, w, h}. */
export function drawWorld(ctx, state, view) {
  const { world, player, time, weather } = state;
  const { camX, camY, w, h } = view;
  ctx.save();
  ctx.translate(-camX, -camY);

  drawGround(ctx, world, camX, camY, w, h, time);
  drawCloudShadows(ctx, weather, camX, camY, w, h);
  for (const wall of world.walls) drawWall(ctx, wall);
  for (const tree of world.trees) drawTree(ctx, tree, time);
  for (const rock of world.rocks) drawRock(ctx, rock);
  for (const bush of world.bushes) drawBush(ctx, bush);
  for (const fire of world.fires) drawFire(ctx, fire, time);
  for (const wolf of state.wolves) drawWolf(ctx, wolf, time);
  drawPlayer(ctx, player, time);
  drawGatherRing(ctx, player);

  // Leaves and fireflies drift over the world.
  ctx.fillStyle = '#c98f2e';
  for (const leaf of weather.leaves) {
    ctx.save();
    ctx.translate(leaf.x, leaf.y);
    ctx.rotate(leaf.rot);
    ctx.fillRect(-3, -1.5, 6, 3);
    ctx.restore();
  }
  for (const fly of weather.fireflies) {
    const glow = 0.4 + 0.6 * Math.abs(Math.sin(fly.phase));
    ctx.fillStyle = `rgba(220,255,120,${glow.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(fly.x, fly.y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  drawPopups(ctx, state.popups);

  ctx.restore();

  // Screen-space weather and night light sit above the world.
  drawRain(ctx, weather, w, h, time);
  drawLighting(ctx, state, w, h, camX, camY);
}

export { WORLD_W, WORLD_H };
