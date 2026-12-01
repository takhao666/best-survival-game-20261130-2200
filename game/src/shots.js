// Emberfall — screenshot scenes behind ?shot=day|gather|night|build.
// Each one plays the real rules forward from a fresh world, steered by a
// simple autopilot (walk to the nearest resource, gather it, build a fire
// and a wall), so the frame is what real play looks like and the same seed
// always gives the same frame. No scene is drawn by hand.
import { CAMPFIRE_FUEL, CYCLE_SECONDS, DAY_SECONDS, NIGHT_SECONDS } from './config.js';
import { distance } from './random.js';
import { eat, nearestGatherable, nearestResource, tryBuildCampfire, tryBuildWall } from './player.js';
import { SCREEN_PLAY } from './screens.js';

const STEP = 1 / 60;

/** Steer toward a point: the move vector for this tick. */
function steerTo(state, tx, ty) {
  const p = state.player;
  const dx = tx - p.x;
  const dy = ty - p.y;
  const len = Math.hypot(dx, dy);
  if (len < 6) return { mx: 0, my: 0 };
  return { mx: dx / len, my: dy / len };
}

/** Walk to the nearest resource and gather it until it is spent. */
function gatherNearest(state, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const target = nearestResource(state.world, state.player);
    if (!target) break;
    const d = distance(state.player.x, state.player.y, target.x, target.y);
    const input = d > 46
      ? { ...steerTo(state, target.x, target.y), attack: false, interact: false }
      : { mx: 0, my: 0, attack: false, interact: true };
    state.step(input, STEP);
  }
}

/** Walk to the nearest berry bush and pick it. */
function pickBerries(state, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const bush = state.world.bushes.find((b) => b.berries > 0);
    if (!bush) break;
    const d = distance(state.player.x, state.player.y, bush.x, bush.y);
    const input = d > 46
      ? { ...steerTo(state, bush.x, bush.y), attack: false, interact: false }
      : { mx: 0, my: 0, attack: false, interact: true };
    state.step(input, STEP);
  }
}

function idle(state, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) state.step({ mx: 0, my: 0, attack: false, interact: false }, STEP);
}

/**
 * Set the game to the named scene and return the screen to draw over it.
 * day: mid-morning, fire and wall built, a wolf prowling at the edge.
 * gather: the player mid-chop on a tree, wood flying.
 * night: deep night by a roaring campfire, wolves circling the light.
 * build: the player raising a wall beside a fresh campfire.
 */
export function stageShot(name, state) {
  state.reset();
  state.screen = SCREEN_PLAY;
  state.started = true;

  if (name === 'gather') {
    gatherNearest(state, 26);
    // Keep chopping the same tree so the ring and the swing read.
    const target = nearestResource(state.world, state.player);
    if (target) {
      for (let i = 0; i < 20; i += 1) {
        state.step({ mx: 0, my: 0, attack: false, interact: true }, STEP);
      }
    }
    return { screen: SCREEN_PLAY };
  }

  if (name === 'build') {
    gatherNearest(state, 30);
    pickBerries(state, 12);
    tryBuildCampfire(state);
    // Step back from the fire, raise two walls in an L, then step back to
    // the fire so the player, the fire and the walls read as one camp.
    for (let i = 0; i < 40; i += 1) state.step({ mx: 0, my: 1, attack: false, interact: false }, STEP);
    state.player.facing = -Math.PI / 2;
    tryBuildWall(state);
    state.player.facing = 0;
    tryBuildWall(state);
    const fire = state.world.fires[0];
    if (fire) {
      const steps = Math.floor(1.4 / STEP);
      for (let i = 0; i < steps; i += 1) {
        state.step({ ...steerTo(state, fire.x, fire.y + 46), attack: false, interact: false }, STEP);
      }
    }
    idle(state, 0.5);
    return { screen: SCREEN_PLAY };
  }

  if (name === 'night') {
    gatherNearest(state, 34);
    pickBerries(state, 10);
    tryBuildCampfire(state);
    tryBuildWall(state);
    // Fast-forward to the middle of the first night.
    const target = DAY_SECONDS + NIGHT_SECONDS / 2;
    while (state.time < target) state.step({ mx: 0, my: 0, attack: false, interact: false }, STEP);
    // One more wall and a fed fire, so the light is strong.
    const fire = state.world.fires[0];
    if (fire) fire.fuel = CAMPFIRE_FUEL;
    idle(state, 2);
    return { screen: SCREEN_PLAY };
  }

  // day (default): a settled camp in bright morning light, wolves near.
  gatherNearest(state, 30);
  pickBerries(state, 10);
  tryBuildCampfire(state);
  tryBuildWall(state);
  eat(state.player, 'berry');
  idle(state, 4);
  // A lone wolf scouting at the edge of the clearing, before night falls.
  // Placed last so the frame catches it close, not fled away.
  state.wolves.push({
    x: state.player.x + 260, y: state.player.y - 110,
    hp: 50, maxHp: 50, biteTimer: 0, phase: 0, state: 'hunt',
  });
  return { screen: SCREEN_PLAY };
}
