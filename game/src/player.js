// Emberfall — the player: movement, gathering, eating, crafting and
// fighting. Holds the survivor's body and backpack.
import {
  ATTACK_DAMAGE, ATTACK_RANGE, BERRY_FOOD, CAMPFIRE_COST, CAMPFIRE_FEED,
  CHOP_INTERVAL, COOK_TIME, INTERACT_RANGE, MEAL_FOOD, PLAYER_RADIUS,
  PLAYER_SPEED, REGEN_RATE, STARVE_DAMAGE, SWING_TIME, TILE, WALL_COST,
} from './config.js';
import { clamp, distance } from './random.js';
import {
  addCampfire, addWall, gatherHit, gatherables, isWater, nearestFire,
  nodeDepleted, pruneNodes,
} from './world.js';

export function createPlayer(spawn) {
  return {
    x: spawn.x, y: spawn.y, vx: 0, vy: 0, facing: -Math.PI / 2,
    hp: 100, hunger: 100,
    wood: 0, stone: 0, berries: 0, meals: 0,
    swing: 0, swingAngle: 0, gatherTimer: 0, gatherTarget: null,
    cookTimer: 0, dead: false,
  };
}

/** The nearest thing the player can work on right now (resource or wolf). */
export function nearestGatherable(world, player) {
  let best = null;
  let bestD = INTERACT_RANGE;
  for (const node of gatherables(world)) {
    if (node.kind === 'bush' && node.berries === 0) continue;
    const d = distance(player.x, player.y, node.x, node.y);
    if (d < bestD) { bestD = d; best = node; }
  }
  return best;
}

/** The nearest resource at any distance (for steering toward it). */
export function nearestResource(world, player) {
  let best = null;
  let bestD = Infinity;
  for (const node of gatherables(world)) {
    if (node.kind === 'bush' && node.berries === 0) continue;
    const d = distance(player.x, player.y, node.x, node.y);
    if (d < bestD) { bestD = d; best = node; }
  }
  return best;
}

function moveBlocked(world, x, y) {
  if (x < 24 || y < 24 || x > 2400 - 24 || y > 1824 - 24) return true;
  if (isWater(world, x, y)) return true;
  for (const wall of world.walls) {
    if (Math.abs(x - wall.x) < 26 && Math.abs(y - wall.y) < 26) return true;
  }
  return false;
}

/**
 * Step the player one tick. `input` is {mx, my, attack, interact} and
 * `wolves` the live threat list (for the swing to hit). `events` collects
 * {type, x, y, text} popups and sounds for the frame.
 */
export function stepPlayer(state, input, dt, events) {
  const { world, player } = state;
  if (player.dead) return;

  // --- movement (WASD / arrows) ---
  const len = Math.hypot(input.mx, input.my);
  const nx = len > 0 ? input.mx / len : 0;
  const ny = len > 0 ? input.my / len : 0;
  const speed = PLAYER_SPEED * (player.swing > 0 ? 0.55 : 1);
  const tryX = player.x + nx * speed * dt;
  const tryY = player.y + ny * speed * dt;
  if (!moveBlocked(world, tryX, player.y)) player.x = tryX;
  if (!moveBlocked(world, player.x, tryY)) player.y = tryY;
  if (len > 0) player.facing = Math.atan2(ny, nx);
  player.x = clamp(player.x, 24, 2400 - 24);
  player.y = clamp(player.y, 24, 1824 - 24);

  // --- hunger, health ---
  player.hunger = Math.max(0, player.hunger - (100 / 240) * dt);
  const nearFire = nearestFire(world, player.x, player.y, 200);
  if (player.hunger <= 0) {
    player.hp -= STARVE_DAMAGE * dt;
    events.push({ type: 'hurt', x: player.x, y: player.y - 24, text: 'starving!' });
  } else if (player.hunger > 50) {
    player.hp = Math.min(100, player.hp + REGEN_RATE * dt);
  }
  if (player.hp <= 0) {
    player.hp = 0;
    player.dead = true;
    return;
  }

  // --- gathering: hold the mouse (or F) on a nearby resource ---
  if (player.swing > 0) player.swing -= dt;
  if (player.cookTimer > 0) player.cookTimer -= dt;
  const target = nearestGatherable(world, player);
  player.gatherTarget = target;
  if (input.interact && target) {
    player.facing = Math.atan2(target.y - player.y, target.x - player.x);
    player.gatherTimer += dt;
    if (player.gatherTimer >= CHOP_INTERVAL) {
      player.gatherTimer = 0;
      const got = gatherHit(target);
      if (got.wood) { player.wood += got.wood; events.push({ type: 'pickup', x: target.x, y: target.y - 20, text: '+1 wood' }); }
      if (got.stone) { player.stone += got.stone; events.push({ type: 'pickup', x: target.x, y: target.y - 20, text: '+1 stone' }); }
      if (got.berries) { player.berries += got.berries; events.push({ type: 'pickup', x: target.x, y: target.y - 20, text: `+${got.berries} berries` }); }
      state.stats.gathered += 1;
      if (nodeDepleted(target)) pruneNodes(world);
    }
  } else {
    player.gatherTimer = 0;
  }

  // --- attack: click (or Space) swings the hatchet at the nearest wolf ---
  if (input.attack && player.swing <= 0) {
    player.swing = SWING_TIME;
    player.swingAngle = player.facing;
    let hit = null;
    let bestD = ATTACK_RANGE;
    for (const wolf of state.wolves) {
      const d = distance(player.x, player.y, wolf.x, wolf.y);
      if (d < bestD) { bestD = d; hit = wolf; }
    }
    if (hit) {
      hit.hp -= ATTACK_DAMAGE;
      events.push({ type: 'hit', x: hit.x, y: hit.y - 18, text: `-${ATTACK_DAMAGE}` });
      if (hit.hp <= 0) {
        state.stats.kills += 1;
        events.push({ type: 'pickup', x: hit.x, y: hit.y - 34, text: 'wolf driven off!' });
      }
    }
  }
}

/** Eat a berry (key 1) or a cooked meal (key 2). Returns what was eaten. */
export function eat(player, kind) {
  if (kind === 'berry' && player.berries > 0 && player.hunger < 100) {
    player.berries -= 1;
    player.hunger = Math.min(100, player.hunger + BERRY_FOOD);
    return 'berry';
  }
  if (kind === 'meal' && player.meals > 0 && player.hunger < 100) {
    player.meals -= 1;
    player.hunger = Math.min(100, player.hunger + MEAL_FOOD);
    return 'meal';
  }
  return null;
}

/** Cook one berry into a meal at a nearby campfire (key C). */
export function tryCook(state) {
  const { world, player } = state;
  if (player.berries <= 0 || player.cookTimer > 0) return false;
  if (!nearestFire(world, player.x, player.y, 130)) return false;
  player.berries -= 1;
  player.cookTimer = COOK_TIME;
  // The meal lands when the timer finishes (see finishCook).
  player.cooking = true;
  return true;
}

export function finishCook(state) {
  const { player } = state;
  if (player.cooking && player.cookTimer <= 0) {
    player.cooking = false;
    player.meals += 1;
    return true;
  }
  return false;
}

/** Build a campfire just ahead of the player (key B). */
export function tryBuildCampfire(state) {
  const { world, player } = state;
  if (player.wood < CAMPFIRE_COST.wood || player.stone < CAMPFIRE_COST.stone) return false;
  // The fire goes a step ahead of the player, so it is never stood on.
  const fx = player.x + Math.cos(player.facing) * 55;
  const fy = player.y + Math.sin(player.facing) * 55;
  if (nearestFire(world, fx, fy, 90)) return false;
  if (isWater(world, fx, fy)) return false;
  player.wood -= CAMPFIRE_COST.wood;
  player.stone -= CAMPFIRE_COST.stone;
  addCampfire(world, fx, fy);
  state.stats.built += 1;
  return true;
}

/** Build a wooden wall one tile ahead of the player (key N). */
export function tryBuildWall(state) {
  const { world, player } = state;
  if (player.wood < WALL_COST.wood) return false;
  const wx = Math.round((player.x + Math.cos(player.facing) * (TILE + 10)) / TILE) * TILE;
  const wy = Math.round((player.y + Math.sin(player.facing) * (TILE + 10)) / TILE) * TILE;
  if (isWater(world, wx, wy)) return false;
  if (world.walls.some((w) => w.x === wx && w.y === wy)) return false;
  if (Math.hypot(wx - player.x, wy - player.y) < 40) return false;
  player.wood -= WALL_COST.wood;
  addWall(world, wx, wy);
  state.stats.built += 1;
  return true;
}

/** Feed a nearby campfire one wood to keep it burning (key F near a fire). */
export function tryFeedFire(state) {
  const { world, player } = state;
  if (player.wood <= 0) return false;
  const fire = nearestFire(world, player.x, player.y, 110);
  if (!fire) return false;
  player.wood -= 1;
  fire.fuel += CAMPFIRE_FEED;
  return true;
}

export { PLAYER_RADIUS };
