// Emberfall — tuning constants. One place for every number that shapes
// how the game feels, so balance can be changed without touching logic.
export const TILE = 48;
export const WORLD_COLS = 50;
export const WORLD_ROWS = 38;
export const WORLD_W = WORLD_COLS * TILE;
export const WORLD_H = WORLD_ROWS * TILE;

export const PLAYER_SPEED = 175;
export const PLAYER_RADIUS = 16;
export const INTERACT_RANGE = 78;
export const ATTACK_RANGE = 95;
export const ATTACK_DAMAGE = 34;
export const SWING_TIME = 0.28;

export const DAY_SECONDS = 100;
export const NIGHT_SECONDS = 50;
export const CYCLE_SECONDS = DAY_SECONDS + NIGHT_SECONDS;

export const HUNGER_DRAIN = 100 / 240; // full belly lasts about 4 minutes
export const BERRY_FOOD = 25;
export const MEAL_FOOD = 60;
export const STARVE_DAMAGE = 3; // hp per second while hunger is 0
export const REGEN_RATE = 1.5; // hp per second while well fed

export const TREE_HITS = 3;
export const TREE_WOOD = 3;
export const ROCK_HITS = 3;
export const ROCK_STONE = 3;
export const BUSH_BERRIES = 2;
export const BUSH_REGROW = 60;
export const CHOP_INTERVAL = 0.45; // seconds between gather hits

export const CAMPFIRE_COST = { wood: 3, stone: 2 };
export const CAMPFIRE_FUEL = 120; // seconds a fresh fire burns
export const CAMPFIRE_FEED = 40; // extra seconds per wood fed in
export const CAMPFIRE_LIGHT = 230;
export const CAMPFIRE_FEAR = 150; // wolves will not come closer than this
export const WALL_COST = { wood: 2 };
export const COOK_TIME = 0.8;

export const WOLF_HP = 50;
export const WOLF_SPEED = 110;
export const WOLF_BITE = 8;
export const WOLF_BITE_COOLDOWN = 1.0;
export const WOLF_SPAWN_PER_NIGHT = 2; // +1 per day survived, capped below

export const SCORE_DAY = 100;
export const SCORE_GATHER = 2;
export const SCORE_KILL = 15;
export const SCORE_BUILD = 10;
