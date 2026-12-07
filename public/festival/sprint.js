export const sprintDuration = 5;
export const sprintRecovery = 5;

export function createSprint() {
  let remaining = sprintDuration;
  let cooldown = 0;
  return {
    get cooldown() { return cooldown; },
    boost(dt) { return cooldown > 0 ? 0 : Math.min(1, remaining / dt); },
    update(dt, sprinting) {
      if (cooldown > 0) {
        cooldown = Math.max(0, cooldown - dt);
        if (cooldown < 1e-8) {
          cooldown = 0;
          remaining = sprintDuration;
        }
      } else if (sprinting && remaining <= dt + 1e-8) {
        cooldown = Math.min(sprintRecovery, sprintRecovery + remaining - dt);
        remaining = 0;
      } else if (sprinting) {
        remaining -= dt;
      } else {
        remaining = Math.min(sprintDuration, remaining + dt);
      }
    },
  };
}
