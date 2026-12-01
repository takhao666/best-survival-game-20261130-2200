// Emberfall — the world: terrain, trees, rocks, berry bushes, campfires
// and walls. Generated once from a seed; the simulation mutates it.
import {
  BUSH_BERRIES, BUSH_REGROW, CAMPFIRE_FUEL, CYCLE_SECONDS, DAY_SECONDS,
  ROCK_HITS, ROCK_STONE, TILE, TREE_HITS, TREE_WOOD,
  WORLD_COLS, WORLD_H, WORLD_ROWS, WORLD_W,
} from './config.js';
import { clamp, mulberry32, range, rangeInt } from './random.js';

export const TILE_GRASS = 0;
export const TILE_WATER = 1;
export const TILE_SAND = 2;

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';

/** 0..1 through the day/night cycle; day is the first DAY_SECONDS/CYCLE part. */
export function cycleT(time) {
  return (time % CYCLE_SECONDS) / CYCLE_SECONDS;
}

export function isNight(time) {
  return cycleT(time) * CYCLE_SECONDS >= DAY_SECONDS;
}

/** 0 at noon, 1 at midnight: how dark the world should look. */
export function darkness(time) {
  const t = cycleT(time) * CYCLE_SECONDS;
  if (t < DAY_SECONDS - 12) return 0;
  if (t < DAY_SECONDS) return (t - (DAY_SECONDS - 12)) / 12 * 0.55;
  if (t < DAY_SECONDS + 8) return 0.55 + (t - DAY_SECONDS) / 8 * 0.45;
  if (t < CYCLE_SECONDS - 10) return 1;
  return 1 - (t - (CYCLE_SECONDS - 10)) / 10;
}

export function dayNumber(time) {
  return 1 + Math.floor(time / CYCLE_SECONDS);
}

export function createWorld(seed) {
  const rand = mulberry32(seed);
  const tiles = new Uint8Array(WORLD_COLS * WORLD_ROWS);
  const shade = new Float32Array(WORLD_COLS * WORLD_ROWS);
  for (let i = 0; i < tiles.length; i += 1) shade[i] = rand();

  // A lake in the north-west and a pond in the south-east, ringed with sand.
  const lakes = [
    { cx: 9, cy: 7, rx: 7, ry: 5 },
    { cx: 42, cy: 30, rx: 5, ry: 4 },
  ];
  for (let y = 0; y < WORLD_ROWS; y += 1) {
    for (let x = 0; x < WORLD_COLS; x += 1) {
      let tile = TILE_GRASS;
      for (const lake of lakes) {
        const dx = (x - lake.cx) / lake.rx;
        const dy = (y - lake.cy) / lake.ry;
        const d = dx * dx + dy * dy;
        if (d < 0.8) tile = TILE_WATER;
        else if (d < 1.15) tile = TILE_SAND;
      }
      tiles[y * WORLD_COLS + x] = tile;
    }
  }

  const spawn = { x: WORLD_W / 2, y: WORLD_H / 2 };
  const clearOfSpawn = (x, y) => Math.hypot(x - spawn.x, y - spawn.y) > 180;
  const onLand = (x, y) => {
    const tx = clamp(Math.floor(x / TILE), 0, WORLD_COLS - 1);
    const ty = clamp(Math.floor(y / TILE), 0, WORLD_ROWS - 1);
    return tiles[ty * WORLD_COLS + tx] === TILE_GRASS;
  };
  const scatter = (count, minGap) => {
    const placed = [];
    let guard = 0;
    while (placed.length < count && guard < count * 40) {
      guard += 1;
      const x = range(rand, 60, WORLD_W - 60);
      const y = range(rand, 60, WORLD_H - 60);
      if (!onLand(x, y) || !clearOfSpawn(x, y)) continue;
      if (placed.some((p) => Math.hypot(p.x - x, p.y - y) < minGap)) continue;
      placed.push({ x, y });
    }
    return placed;
  };

  const trees = scatter(95, 46).map((p) => ({
    kind: KIND_TREE, x: p.x, y: p.y, hp: TREE_HITS, maxHp: TREE_HITS,
    sway: rand() * Math.PI * 2, tint: rand(),
  }));
  const rocks = scatter(36, 70).map((p) => ({
    kind: KIND_ROCK, x: p.x, y: p.y, hp: ROCK_HITS, maxHp: ROCK_HITS,
    tint: rand(),
  }));
  const bushes = scatter(30, 80).map((p) => ({
    kind: KIND_BUSH, x: p.x, y: p.y, hp: 1, maxHp: 1,
    berries: BUSH_BERRIES, regrow: 0, tint: rand(),
  }));
  const flowers = scatter(70, 30).map((p) => ({
    x: p.x, y: p.y, color: ['#e86a92', '#f2c14e', '#c9a7eb'][rangeInt(rand, 0, 2)],
  }));

  return {
    seed, tiles, shade, trees, rocks, bushes, flowers,
    fires: [], walls: [], spawn,
  };
}

export function tileAt(world, x, y) {
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  if (tx < 0 || ty < 0 || tx >= WORLD_COLS || ty >= WORLD_ROWS) return TILE_WATER;
  return world.tiles[ty * WORLD_COLS + tx];
}

export function isWater(world, x, y) {
  return tileAt(world, x, y) === TILE_WATER;
}

/** All gatherable things, nearest first from a point. */
export function gatherables(world) {
  return [...world.trees, ...world.rocks, ...world.bushes];
}

/** Advance regrowth and fire fuel; returns true while any fire still burns. */
export function stepWorld(world, dt) {
  for (const bush of world.bushes) {
    if (bush.berries === 0) {
      bush.regrow -= dt;
      if (bush.regrow <= 0) { bush.berries = BUSH_BERRIES; bush.hp = 1; }
    }
  }
  for (const fire of world.fires) fire.fuel -= dt;
  world.fires = world.fires.filter((f) => f.fuel > 0);
}

export function nearestFire(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const fire of world.fires) {
    const d = Math.hypot(fire.x - x, fire.y - y);
    if (d < bestD) { bestD = d; best = fire; }
  }
  return best;
}

export function addCampfire(world, x, y) {
  const fire = { x, y, fuel: CAMPFIRE_FUEL, born: 0 };
  world.fires.push(fire);
  return fire;
}

export function addWall(world, x, y) {
  const wall = { x, y };
  world.walls.push(wall);
  return wall;
}

/** Yield of one gather hit; mutates the node, returns what was picked up. */
export function gatherHit(node) {
  if (node.kind === KIND_TREE) {
    node.hp -= 1;
    return { wood: 1 };
  }
  if (node.kind === KIND_ROCK) {
    node.hp -= 1;
    return { stone: 1 };
  }
  // Bush: one hit strips it; it regrows later.
  node.hp = 0;
  node.berries = 0;
  node.regrow = BUSH_REGROW;
  return { berries: BUSH_BERRIES };
}

export function nodeDepleted(node) {
  return node.hp <= 0;
}

/** Remove spent nodes from the world after a gather finishes. */
export function pruneNodes(world) {
  world.trees = world.trees.filter((t) => t.hp > 0);
  world.rocks = world.rocks.filter((r) => r.hp > 0);
  world.bushes = world.bushes.filter((b) => b.hp > 0 || b.berries === 0);
}

export { TREE_WOOD, ROCK_STONE };
