// Emberfall — weather and drifting particles: rain showers, clouds,
// falling leaves by day and fireflies by night. Purely visual.
import { range, rangeInt } from './random.js';

export function createWeather(rand) {
  const clouds = [];
  for (let i = 0; i < 7; i += 1) {
    clouds.push({
      x: range(rand, 0, 2400), y: range(rand, 0, 900),
      speed: range(rand, 6, 14), size: range(rand, 120, 260), shade: rand(),
    });
  }
  return {
    clouds, rain: 0, rainTarget: 0, rainTimer: range(rand, 40, 90),
    leaves: [], fireflies: [],
  };
}

/** Rain comes and goes in showers; leaves drift by day, fireflies by night. */
export function stepWeather(weather, dt, isNightNow, rand) {
  weather.rainTimer -= dt;
  if (weather.rainTimer <= 0) {
    weather.rainTimer = range(rand, 45, 110);
    weather.rainTarget = weather.rainTarget > 0 ? 0 : range(rand, 0.35, 0.7);
  }
  weather.rain += (weather.rainTarget - weather.rain) * Math.min(1, dt * 0.5);

  for (const cloud of weather.clouds) {
    cloud.x += cloud.speed * dt;
    if (cloud.x - cloud.size > 2400) cloud.x = -cloud.size;
  }

  if (!isNightNow && weather.leaves.length < 24 && rand() < dt * 4) {
    weather.leaves.push({
      x: range(rand, 0, 2400), y: range(rand, 0, 1800),
      vx: range(rand, -12, 12), vy: range(rand, 14, 30),
      rot: rand() * Math.PI * 2, vr: range(rand, -1, 1), life: range(rand, 6, 12),
    });
  }
  for (const leaf of weather.leaves) {
    leaf.x += leaf.vx * dt;
    leaf.y += leaf.vy * dt;
    leaf.rot += leaf.vr * dt;
    leaf.life -= dt;
  }
  weather.leaves = weather.leaves.filter((l) => l.life > 0);

  if (isNightNow && weather.fireflies.length < 18 && rand() < dt * 3) {
    weather.fireflies.push({
      x: range(rand, 0, 2400), y: range(rand, 0, 1800),
      phase: rand() * Math.PI * 2, life: range(rand, 5, 10),
    });
  }
  for (const fly of weather.fireflies) {
    fly.phase += dt * 2;
    fly.life -= dt;
  }
  weather.fireflies = weather.fireflies.filter((f) => f.life > 0);
}

export { rangeInt };
