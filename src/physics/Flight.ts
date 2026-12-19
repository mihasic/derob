import { MathUtils } from 'three';

// SI units. Lift follows dynamic pressure until level flight is possible.
// Bank trades vertical lift for centripetal acceleration in a coordinated turn.
export function fly(
  dt: number,
  speed: number,
  climb: number,
  bank: number,
  heading: number,
  airborne: boolean,
  stall: number,
  max: number,
  power: number,
  thrust: number,
  brake: number,
  steer: number,
  up: boolean,
  military = false,
) {
  const drag = (speed / max) ** 2;
  speed = MathUtils.clamp(
    speed +
      dt * (power * (thrust - drag) - brake * (military ? 26 : airborne ? 4 : 9) - (airborne ? climb * 0.1 : 0.6)),
    0,
    max,
  );
  bank = MathUtils.damp(bank, airborne ? steer * (military ? 1.18 : 0.82) : 0, military ? 6.8 : 3, dt);
  // Faster roll response and a higher load limit on the fighter.
  const turnRate = military
    ? MathUtils.clamp((43 * Math.tan(bank)) / Math.max(50, speed), -1.42, 1.42)
    : (9.81 * Math.tan(bank)) / Math.max(14, speed);
  heading += dt * (airborne ? turnRate : steer * Math.min(1, speed / 5) * 0.8);
  const lift = Math.min(1, (speed / stall) ** 2) * Math.cos(bank * (military ? 0.22 : 0.55));
  const target = (brake > 0 ? -0.15 : up && speed >= stall ? 0.29 : 0) * speed;
  climb += dt * ((target - climb) * 1.6 * lift - 9.81 * (1 - lift));
  climb = MathUtils.clamp(climb, airborne ? -27 : 0, military ? 75 : 32);
  return { speed, bank, heading, climb, stalling: airborne && lift < 0.94 };
}
