// Emberfall — the game itself: state, the loop, the camera, day/night
// turns, and the wire-up between input, simulation and paint.
import { mulberry32 } from './random.js';
import { createWorld, dayNumber, isNight, stepWorld } from './world.js';
import {
  createPlayer, eat, finishCook, nearestResource, stepPlayer, tryBuildCampfire,
  tryBuildWall, tryCook, tryFeedFire,
} from './player.js';
import { makeNightRand, spawnNightPack, stepWolves } from './wolves.js';
import { createWeather, stepWeather } from './weather.js';
import { drawWorld } from './render.js';
import { drawGameOver, drawHUD, drawTitle } from './hud.js';
import { createInput, consumeActions, moveVector } from './input.js';
import { sfx, unlockAudio, setMuted, isMuted } from './audio.js';
import { stageShot } from './shots.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './screens.js';
import { SCORE_BUILD, SCORE_DAY, SCORE_GATHER, SCORE_KILL, WORLD_H, WORLD_W } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const SEED = Number(params.get('seed') ?? 20261130) || 20261130;
const SHOT = params.get('shot');

/** Build a fresh game state for one seed. */
export function createGame(seed) {
  const rand = mulberry32(seed);
  const world = createWorld(seed);
  const state = {
    seed,
    time: 0,
    day: 1,
    screen: SCREEN_TITLE,
    started: false,
    world,
    player: createPlayer(world.spawn),
    wolves: [],
    weather: createWeather(rand),
    rand,
    nightSpawned: false,
    stats: { gathered: 0, built: 0, kills: 0, daysSurvived: 0 },
    score: 0,
    popups: [],
    toasts: [],
    camera: { x: 0, y: 0 },
    muted: false,
  };
  state.reset = () => {
    const fresh = createGame(seed);
    for (const key of Object.keys(fresh)) {
      if (key !== 'reset' && key !== 'step') state[key] = fresh[key];
    }
  };
  state.step = (input, dt) => stepGame(state, input, dt);
  return state;
}

function toast(state, text) {
  state.toasts.push({ text, life: 3.5 });
  if (state.toasts.length > 3) state.toasts.shift();
}

function recomputeScore(state) {
  state.score = state.stats.daysSurvived * SCORE_DAY
    + state.stats.gathered * SCORE_GATHER
    + state.stats.kills * SCORE_KILL
    + state.stats.built * SCORE_BUILD;
}

/** One simulation tick. Pure game logic; paint happens separately. */
function stepGame(state, input, dt) {
  if (state.screen !== SCREEN_PLAY) return;
  state.time += dt;
  const day = dayNumber(state.time);
  if (day !== state.day) {
    state.day = day;
    state.stats.daysSurvived = day - 1;
    state.nightSpawned = false;
    if (day > 1) {
      toast(state, `Day ${day} — you survived the night!`);
      sfx.dawn();
    }
  }

  // Night falls: the pack arrives once, at dusk.
  if (isNight(state.time) && !state.nightSpawned) {
    state.nightSpawned = true;
    spawnNightPack(state, makeNightRand(state.seed, state.day));
    toast(state, 'Night falls — wolves are hunting!');
    sfx.night();
  }

  const events = [];
  stepPlayer(state, input, dt, events);
  stepWolves(state, dt, events);
  stepWorld(state.world, dt);
  stepWeather(state.weather, dt, isNight(state.time), state.rand);
  if (finishCook(state)) {
    toast(state, 'Cooked meal ready (+60 hunger)');
    sfx.cook();
  }

  for (const e of events) {
    state.popups.push({ x: e.x, y: e.y, text: e.text, type: e.type, life: 1.1 });
    if (e.type === 'pickup') sfx.pickup();
    if (e.type === 'hit') sfx.hit();
    if (e.type === 'hurt') sfx.hurt();
  }
  for (const p of state.popups) p.life -= dt;
  state.popups = state.popups.filter((p) => p.life > 0);
  for (const t of state.toasts) t.life -= dt;
  state.toasts = state.toasts.filter((t) => t.life > 0);

  recomputeScore(state);
  if (state.player.dead) {
    state.screen = SCREEN_OVER;
    sfx.gameover();
  }
}

/** Keep the camera on the player, inside the world, showing danger early. */
function updateCamera(state, viewW, viewH) {
  const p = state.player;
  const cam = state.camera;
  // Look ahead in the direction the player faces, so threats arrive on screen.
  const lookX = p.x + Math.cos(p.facing) * 70 - viewW / 2;
  const lookY = p.y + Math.sin(p.facing) * 70 - viewH / 2;
  cam.x += (lookX - cam.x) * 0.12;
  cam.y += (lookY - cam.y) * 0.12;
  cam.x = Math.max(0, Math.min(WORLD_W - viewW, cam.x));
  cam.y = Math.max(0, Math.min(WORLD_H - viewH, cam.y));
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

const state = createGame(SEED);
const input = createInput(canvas);
resize();
window.addEventListener('resize', resize);

// A screenshot scene stages the real game before the first frame, then
// snaps the camera onto the player (no lerp: the shot is taken at once).
if (SHOT) {
  stageShot(SHOT, state);
  const p = state.player;
  state.camera.x = Math.max(0, Math.min(WORLD_W - window.innerWidth, p.x + Math.cos(p.facing) * 70 - window.innerWidth / 2));
  state.camera.y = Math.max(0, Math.min(WORLD_H - window.innerHeight, p.y + Math.sin(p.facing) * 70 - window.innerHeight / 2));
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  // A staged screenshot never advances: the captured frame is the staged one.
  if (!SHOT) {
    const actions = consumeActions(input);
    const mv = moveVector(input);

    if (state.screen === SCREEN_TITLE) {
    if (actions.start) {
      state.screen = SCREEN_PLAY;
      state.started = true;
      unlockAudio();
      toast(state, 'Day 1 — gather before dark!');
    }
  } else if (state.screen === SCREEN_OVER) {
    if (actions.restart) {
      const fresh = createGame(SEED);
      for (const key of Object.keys(fresh)) {
        if (key !== 'reset' && key !== 'step') state[key] = fresh[key];
      }
      state.screen = SCREEN_PLAY;
      state.started = true;
    }
  } else {
    // One-shot actions, each with its own sound and toast.
    if (actions.eatBerry && eat(state.player, 'berry')) sfx.eat();
    if (actions.eatMeal && eat(state.player, 'meal')) sfx.eat();
    if (actions.buildFire) {
      if (tryBuildCampfire(state)) { sfx.build(); toast(state, 'Campfire built — wolves keep back'); }
      else toast(state, 'Need 3 wood + 2 stone for a campfire');
    }
    if (actions.buildWall) {
      if (tryBuildWall(state)) { sfx.build(); toast(state, 'Wall raised'); }
      else toast(state, 'Need 2 wood for a wall');
    }
    if (actions.cook) {
      if (tryCook(state)) toast(state, 'Cooking a meal…');
      else toast(state, 'Cook at a campfire with a berry (C)');
    }
    if (actions.feedFire && tryFeedFire(state)) toast(state, 'Fed the fire (+40s)');

    // Mouse click aims the swing and the gather at the cursor.
    if (actions.attack || actions.interact) {
      const wx = input.mouseX + state.camera.x;
      const wy = input.mouseY + state.camera.y;
      state.player.facing = Math.atan2(wy - state.player.y, wx - state.player.x);
    }
    state.step(
      { mx: mv.mx, my: mv.my, attack: actions.attack, interact: actions.interact },
      dt,
    );
  }

  // Mute toggle (M), checked on the raw key set.
  if (input.keys.has('m') && !state.muteHandled) {
    state.muteHandled = true;
    setMuted(!isMuted());
    toast(state, isMuted() ? 'Sound off' : 'Sound on');
  }
  if (!input.keys.has('m')) state.muteHandled = false;
  } // end if (!SHOT): a staged screenshot never advances

  const viewW = window.innerWidth;
  const viewH = window.innerHeight;
  updateCamera(state, viewW, viewH);
  const view = { camX: state.camera.x, camY: state.camera.y, w: viewW, h: viewH };

  ctx.clearRect(0, 0, viewW, viewH);
  drawWorld(ctx, state, view);
  if (state.screen === SCREEN_PLAY) drawHUD(ctx, state, viewW, viewH);
  if (state.screen === SCREEN_TITLE) drawTitle(ctx, state, viewW, viewH);
  if (state.screen === SCREEN_OVER) drawGameOver(ctx, state, viewW, viewH);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Debug handle for automated play-testing: read-only state snapshot.
window.__emberfall = {
  state: () => ({
    screen: state.screen,
    time: state.time,
    day: state.day,
    hp: state.player.hp,
    hunger: state.player.hunger,
    wood: state.player.wood,
    stone: state.player.stone,
    berries: state.player.berries,
    meals: state.player.meals,
    x: Math.round(state.player.x),
    y: Math.round(state.player.y),
    wolves: state.wolves.length,
    fires: state.world.fires.length,
    walls: state.world.walls.length,
    score: state.score,
    stats: { ...state.stats },
    night: isNight(state.time),
  }),
  start: () => { state.screen = SCREEN_PLAY; state.started = true; },
  // Read-only debug view for automated play-testing.
  debug: () => {
    const p = state.player;
    const near = nearestResource(state.world, p);
    return {
      player: { x: Math.round(p.x), y: Math.round(p.y), facing: p.facing },
      nearest: near
        ? { kind: near.kind, x: Math.round(near.x), y: Math.round(near.y) }
        : null,
      wolves: state.wolves.map((w) => ({ x: Math.round(w.x), y: Math.round(w.y), hp: w.hp })),
      fires: state.world.fires.map((f) => ({ x: Math.round(f.x), y: Math.round(f.y), fuel: Math.round(f.fuel) })),
      walls: state.world.walls.map((w) => ({ x: w.x, y: w.y })),
      treesLeft: state.world.trees.length,
      camera: { x: Math.round(state.camera.x), y: Math.round(state.camera.y) },
    };
  },
};
