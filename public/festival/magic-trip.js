export const magicHeight = 2;
const riseTime = .65;
const landingTime = .84;
const smooth = value => value * value * (3 - 2 * value);

export function createMagicTrip(playback) {
  let landing = null;
  return {
    stop: playback.stop,
    update(dt) {
      const age = playback.elapsed;
      if (age < playback.duration) {
        const lift = smooth(Math.min(1, age / riseTime));
        return { height: magicHeight * lift, lift, hue: age * 360 / 5.2 % 360, strength: 1, landing: false, done: false };
      }
      landing = landing === null ? 0 : Math.min(landingTime, landing + dt);
      const lift = 1 - smooth(landing / landingTime);
      return {
        height: magicHeight * lift, lift, hue: playback.duration * 360 / 5.2 % 360,
        strength: lift, landing: true, done: landing === landingTime,
      };
    },
  };
}
