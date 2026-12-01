// Emberfall — the HUD: health and hunger, the day dial, the backpack and
// the craft hints, all drawn in the same wood-and-ember style as the world.
import { CYCLE_SECONDS, DAY_SECONDS } from './config.js';
import { canAfford, costText, RECIPES } from './crafting.js';
import { dayNumber, isNight } from './world.js';

function bar(ctx, x, y, w, h, frac, fill, label, icon) {
  ctx.fillStyle = 'rgba(20,16,12,0.72)';
  roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 7);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, Math.max(0, w * Math.min(1, Math.max(0, frac))), h, 5);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${icon} ${label}`, x + 6, y + h - 4);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawDayDial(ctx, state, w) {
  const cx = w / 2;
  const cy = 34;
  const r = 24;
  const t = (state.time % CYCLE_SECONDS) / CYCLE_SECONDS;
  const night = isNight(state.time);
  ctx.fillStyle = 'rgba(20,16,12,0.72)';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
  ctx.fill();
  // Sky arc: gold by day, deep blue by night.
  ctx.fillStyle = night ? '#1d2b52' : '#f7c948';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  // The sun/moon rides the dial; its position is the clock.
  const a = -Math.PI / 2 + t * Math.PI * 2;
  const px = cx + Math.cos(a) * (r - 8);
  const py = cy + Math.sin(a) * (r - 8);
  ctx.fillStyle = night ? '#f2ead8' : '#fff3b0';
  ctx.beginPath();
  ctx.arc(px, py, 7, 0, Math.PI * 2);
  ctx.fill();
  if (night) {
    ctx.fillStyle = '#1d2b52';
    ctx.beginPath();
    ctx.arc(px + 3, py - 2, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Day ${dayNumber(state.time)}`, cx, cy + r + 22);
  ctx.font = '12px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const phase = night
    ? 'Night — wolves hunt'
    : state.time % CYCLE_SECONDS > DAY_SECONDS - 15 ? 'Dusk — night is coming' : 'Daylight — gather and build';
  ctx.fillText(phase, cx, cy + r + 38);
}

function drawInventory(ctx, state, w, h) {
  const p = state.player;
  const slots = [
    { icon: '🪵', label: 'Wood', value: p.wood },
    { icon: '🪨', label: 'Stone', value: p.stone },
    { icon: '🫐', label: 'Berries', value: p.berries },
    { icon: '🍲', label: 'Meals', value: p.meals },
  ];
  const slotW = 92;
  const slotH = 52;
  const total = slots.length * slotW + (slots.length - 1) * 8;
  let x = (w - total) / 2;
  const y = h - slotH - 14;
  ctx.textAlign = 'center';
  for (const slot of slots) {
    ctx.fillStyle = 'rgba(20,16,12,0.72)';
    roundRect(ctx, x, y, slotW, slotH, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(247,201,72,0.5)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, x, y, slotW, slotH, 9);
    ctx.stroke();
    ctx.font = '20px sans-serif';
    ctx.fillText(slot.icon, x + slotW / 2, y + 26);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(`${slot.label} ×${slot.value}`, x + slotW / 2, y + 44);
    x += slotW + 8;
  }
  // Cook progress bar when a meal is on the fire.
  if (p.cooking) {
    ctx.fillStyle = 'rgba(20,16,12,0.72)';
    roundRect(ctx, (w - 160) / 2, y - 26, 160, 16, 8);
    ctx.fill();
    ctx.fillStyle = '#f7c948';
    roundRect(ctx, (w - 160) / 2 + 2, y - 24, 156 * (1 - p.cookTimer / 0.8), 12, 6);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '11px sans-serif';
    ctx.fillText('Cooking…', w / 2, y - 28);
  }
}

function drawCraftHints(ctx, state, w, h) {
  const p = state.player;
  const lines = [];
  for (const recipe of RECIPES) {
    const ok = canAfford(p, recipe.cost);
    lines.push({
      text: `[${recipe.key}] ${recipe.name} — ${costText(recipe.cost)}`,
      ok,
    });
  }
  lines.push({ text: '[1] Eat berry  [2] Eat meal  [F] Feed fire  [M] Mute', ok: true });
  ctx.textAlign = 'left';
  ctx.font = '13px sans-serif';
  let y = h - 84 - lines.length * 20;
  for (const line of lines) {
    ctx.fillStyle = 'rgba(20,16,12,0.62)';
    const tw = ctx.measureText(line.text).width;
    roundRect(ctx, 12, y - 14, tw + 16, 19, 6);
    ctx.fill();
    ctx.fillStyle = line.ok ? '#ffe9a8' : 'rgba(255,255,255,0.45)';
    ctx.fillText(line.text, 20, y);
    y += 20;
  }
  void w;
}

function drawToasts(ctx, state, w) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px sans-serif';
  let y = 92;
  for (const toast of state.toasts) {
    ctx.globalAlpha = Math.max(0, Math.min(1, toast.life));
    ctx.fillStyle = 'rgba(20,16,12,0.75)';
    const tw = ctx.measureText(toast.text).width;
    roundRect(ctx, w / 2 - tw / 2 - 10, y - 15, tw + 20, 21, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(toast.text, w / 2, y);
    ctx.globalAlpha = 1;
    y += 26;
  }
}

/** The whole in-game HUD, drawn in screen space. */
export function drawHUD(ctx, state, w, h) {
  const p = state.player;
  bar(ctx, 14, 14, 220, 20, p.hp / 100, p.hp > 30 ? '#5da85a' : '#e05252', `${Math.ceil(p.hp)} HP`, '❤');
  bar(ctx, 14, 42, 220, 20, p.hunger / 100, '#e8a33d', `${Math.ceil(p.hunger)}`, '🍖');
  // Score, top right.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(20,16,12,0.72)';
  const scoreText = `Score ${state.score}   •   Day ${dayNumber(state.time)}   •   Kills ${state.stats.kills}`;
  const sw = ctx.measureText(scoreText).width;
  roundRect(ctx, w - sw - 34, 12, sw + 20, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(scoreText, w - 24, 30);
  drawDayDial(ctx, state, w);
  drawInventory(ctx, state, w, h);
  drawCraftHints(ctx, state, w, h);
  drawToasts(ctx, state, w);
  // Low-health warning.
  if (p.hp <= 30 && !p.dead) {
    ctx.fillStyle = `rgba(224,82,82,${(0.12 + 0.08 * Math.sin(state.time * 6)).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  }
}

function overlay(ctx, w, h) {
  ctx.fillStyle = 'rgba(12,10,8,0.62)';
  ctx.fillRect(0, 0, w, h);
}

export function drawTitle(ctx, state, w, h) {
  overlay(ctx, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f7c948';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText('EMBERFALL', w / 2, h / 2 - 110);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillText('One clearing. One fire. One long night.', w / 2, h / 2 - 72);
  ctx.fillStyle = '#fff';
  ctx.font = '16px sans-serif';
  const lines = [
    'Gather wood, stone and berries by day. Build a campfire and walls before dusk.',
    'Wolves hunt at night — firelight keeps them back, walls stop them cold.',
    'Cook berries into meals at the fire. Eat, or starve. Survive as many days as you can.',
    '',
    'Move: WASD / arrows    Gather & fight: mouse click (hold to gather) or Space',
    'B campfire (3 wood + 2 stone)    N wall (2 wood)    C cook    1 eat berry    2 eat meal',
  ];
  let y = h / 2 - 30;
  for (const line of lines) {
    ctx.fillText(line, w / 2, y);
    y += 26;
  }
  ctx.fillStyle = '#f7c948';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('— Click or press Enter to begin —', w / 2, y + 22);
  void state;
}

export function drawGameOver(ctx, state, w, h) {
  overlay(ctx, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8a7a';
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText('The fire went out.', w / 2, h / 2 - 80);
  ctx.fillStyle = '#fff';
  ctx.font = '19px sans-serif';
  ctx.fillText(`You survived ${state.stats.daysSurvived} day${state.stats.daysSurvived === 1 ? '' : 's'} — score ${state.score}.`, w / 2, h / 2 - 38);
  ctx.fillText(`Gathered ${state.stats.gathered} times, built ${state.stats.built} things, drove off ${state.stats.kills} wolves.`, w / 2, h / 2 - 8);
  ctx.fillStyle = '#f7c948';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Press R to try again', w / 2, h / 2 + 40);
}
