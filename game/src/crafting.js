// Emberfall — crafting recipes: what each build costs and what it does.
// The HUD reads this file, so the recipes on screen always match the rules.
import { CAMPFIRE_COST, WALL_COST } from './config.js';

export const RECIPES = [
  {
    id: 'campfire',
    key: 'B',
    name: 'Campfire',
    cost: CAMPFIRE_COST,
    blurb: 'Light, warmth and cooking. Wolves keep their distance.',
  },
  {
    id: 'wall',
    key: 'N',
    name: 'Wooden wall',
    cost: WALL_COST,
    blurb: 'Blocks wolves. Build a ring and fight from behind it.',
  },
  {
    id: 'meal',
    key: 'C',
    name: 'Cooked meal',
    cost: { berries: 1 },
    blurb: 'Cook a berry at a campfire: +60 hunger instead of +25.',
  },
];

export function costText(cost) {
  return Object.entries(cost)
    .map(([kind, n]) => `${n} ${kind}`)
    .join(' + ');
}

export function canAfford(player, cost) {
  return Object.entries(cost).every(([kind, n]) => (player[kind] ?? 0) >= n);
}
