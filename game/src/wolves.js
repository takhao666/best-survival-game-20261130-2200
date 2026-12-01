// Emberfall — the night threat. Wolves spawn after dark, hunt the player,
// and keep their distance from a burning campfire.
import {
  CAMPFIRE_FEAR, PLAYER_RADIUS, WOLF_BITE, WOLF_BITE_COOLDOWN,
  WOLF_HP, WOLF_SPAWN_PER_NIGHT, WOLF_SPEED,
} from './config.js';
import { clamp, distance, mulberry32, range } from './random.js';
import { isNight, nearestFire } from './world.js';

export function createWolf(x, y) {
  return {
    x, y, hp: WOLF_HP, maxHp: WOLF_HP,
    biteTimer: 0, phase: Math.random() * Math.PI * 2,
    state: 'hunt', // hunt | scared | flee
  };
}

/** How many wolves tonight: two, plus one per day survived, capped at five. */
export function wolvesForNight(day) {
  return Math.min(5, WOLF_SPAWN_PER_NIGHT + day - 1);
}

/** Spawn tonight's pack just outside the camera, around the player. */
export function spawnNightPack(state, rand) {
  const { world, player } = state;
  const count = wolvesForNight(state.day);
  for (let i = 0; i < count; i += 1) {
    const angle = rand() * Math.PI * 2;
    const dist = 620 + rand() * 160;
    let x = clamp(player.x + Math.cos(angle) * dist, 40, 2360);
    const y = clamp(player.y + Math.sin(angle) * dist, 40, 1780);
    state.wolves.push(createWolf(x, y));
  }
}

/** One wolf, one tick: chase, circle a campfire's light, or bite. */
export function stepWolf(state, wolf, dt, events) {
  const { world, player } = state;
  wolf.biteTimer -= dt;
  wolf.phase += dt * 6;

  const fire = nearestFire(world, wolf.x, wolf.y, CAMPFIRE_FEAR + 60);
  const dPlayer = distance(wolf.x, wolf.y, player.x, player.y);

  let tx = player.x;
  let ty = player.y;
  let speed = WOLF_SPEED;

  if (fire && distance(wolf.x, wolf.y, fire.x, fire.y) < CAMPFIRE_FEAR) {
    // The fire scares it: back off and circle the light's edge.
    wolf.state = 'scared';
    const away = Math.atan2(wolf.y - fire.y, wolf.x - fire.x);
    const circle = away + Math.PI / 2;
    tx = wolf.x + Math.cos(away) * 60 + Math.cos(circle) * 40;
    ty = wolf.y + Math.sin(away) * 60 + Math.sin(circle) * 40;
    speed = WOLF_SPEED * 0.7;
  } else if (!isNight(state.time)) {
    // Dawn breaks: the pack melts back into the trees.
    wolf.state = 'flee';
    tx = wolf.x + (wolf.x - player.x);
    ty = wolf.y + (wolf.y - player.y);
    speed = WOLF_SPEED * 1.4;
  } else {
    wolf.state = 'hunt';
  }

  const dx = tx - wolf.x;
  const dy = ty - wolf.y;
  const len = Math.hypot(dx, dy);
  if (len > 1) {
    wolf.x += (dx / len) * speed * dt;
    wolf.y += (dy / len) * speed * dt;
  }
  // Walls stop a wolf cold.
  for (const wall of world.walls) {
    if (Math.abs(wolf.x - wall.x) < 28 && Math.abs(wolf.y - wall.y) < 28) {
      wolf.x -= (dx / len) * speed * dt;
      wolf.y -= (dy / len) * speed * dt;
      break;
    }
  }
  wolf.x = clamp(wolf.x, 20, 2380);
  wolf.y = clamp(wolf.y, 20, 1800);

  // Bite when it reaches the player.
  if (dPlayer < PLAYER_RADIUS + 18 && wolf.biteTimer <= 0 && wolf.state === 'hunt') {
    wolf.biteTimer = WOLF_BITE_COOLDOWN;
    player.hp -= WOLF_BITE;
    events.push({ type: 'hurt', x: player.x, y: player.y - 26, text: `-${WOLF_BITE}` });
    if (player.hp <= 0) {
      player.hp = 0;
      player.dead = true;
    }
  }
}

export function stepWolves(state, dt, events) {
  for (const wolf of state.wolves) stepWolf(state, wolf, dt, events);
  state.wolves = state.wolves.filter((w) => w.hp > 0);
  // At dawn, wolves that fled far enough are gone.
  if (!isNight(state.time)) {
    state.wolves = state.wolves.filter(
      (w) => distance(w.x, w.y, state.player.x, state.player.y) < 900,
    );
  }
}

export function makeNightRand(seed, day) {
  return mulberry32(seed * 1000 + day * 77 + 13);
}

export { range };
