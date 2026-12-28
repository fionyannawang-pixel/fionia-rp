// A single timeline per room. Only elapsed milliseconds cross the clock boundary.
export const skies = ["sunny", "cloudy", "rain", "snow"];
export const times = [396, 540, 780, 1095, 1260, 1320, 120];
const period = 90000;
export function newWorld(seed = {}, stamp = performance.now()) {
  return {
    stamp,
    minutes:
      Number.isFinite(seed?.minutes) && seed.minutes >= 0 && seed.minutes < 1440
        ? seed.minutes
        : 540,
    weather: skies.includes(seed?.weather) ? seed.weather : skies[0],
    auto: seed?.auto !== false,
    elapsed: 0,
    dawns: 0,
  };
}
export function projectWorld(world, stamp = performance.now()) {
  const delta = Math.max(0, stamp - world.stamp);
  const elapsed = world.auto ? delta + world.elapsed : 0;
  const n =
    (skies.indexOf(world.weather) + Math.floor(elapsed / period)) %
    skies.length;
  return {
    ...world,
    stamp,
    minutes: (world.minutes + delta * 0.0018) % 1440,
    elapsed: elapsed % period,
    weather: skies[n],
  };
}
export function setWorld(world, kind, value, stamp = performance.now()) {
  const w = projectWorld(world, stamp);
  if (kind === "hour" && times.includes(value)) return { ...w, minutes: value };
  if (kind === "weather" && (value === "auto" || skies.includes(value)))
    return {
      ...w,
      auto: value === "auto",
      weather: value === "auto" ? w.weather : value,
      elapsed: 0,
    };
  return null;
}
