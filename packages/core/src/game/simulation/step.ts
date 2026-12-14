import { findArena } from '../arenas';
import {
  IDLE_INPUT,
  type Drone,
  type RunEvent,
  type RunInput,
  type RunState,
  type Shard,
  type Vec3,
} from '../types';
import { clamp, overlapsPlayer } from './geometry';
import {
  AIR_CONTROL,
  COMBO_WINDOW_MS,
  COYOTE_MS,
  DRONE_DAMAGE,
  DRONE_RADIUS,
  GRAVITY,
  GROUND_SPEED,
  HARD_LANDING_DAMAGE,
  HARD_LANDING_SPEED,
  HEALTH_TRAIL_DECAY_PER_SECOND,
  INVULNERABLE_MS,
  JUMP_SPEED,
  PLAYER_HEIGHT,
  PLAYER_RADIUS,
  SHARD_RADIUS,
  STEP_MS,
  TERMINAL_FALL_SPEED,
} from './tuning';

/**
 * Advances the run by exactly one fixed step: the game's rules, and nothing else.
 *
 * Pure: same state and input in, same state out, on every machine. Nothing here
 * reads a clock, the DOM, the camera, or an unseeded random source - driving the
 * clock is `advance`'s job, and the numbers it balances against are `tuning`'s.
 */
export function step(state: RunState, input: RunInput = IDLE_INPUT): RunState {
  if (state.status !== 'running') return { ...state, events: [] };

  const arena = findArena(state.arenaId);
  const dt = STEP_MS / 1000;
  const events: RunEvent[] = [];
  const half = arena.size / 2 - PLAYER_RADIUS;

  // Horizontal movement. Air control is deliberately partial: a jump is a
  // commitment, and full mid-air steering removes the decision entirely.
  const magnitude = Math.hypot(input.move.x, input.move.z);
  const throttle = magnitude > 1 ? 1 / magnitude : 1;
  const authority = state.grounded ? 1 : AIR_CONTROL;
  const targetX = input.move.x * throttle * GROUND_SPEED;
  const targetZ = input.move.z * throttle * GROUND_SPEED;

  const velocity: Vec3 = {
    x: state.velocity.x + (targetX - state.velocity.x) * authority,
    y: state.velocity.y,
    z: state.velocity.z + (targetZ - state.velocity.z) * authority,
  };

  // Jump, with a coyote window so an input a frame after an edge still lands.
  let coyoteMs = state.grounded ? COYOTE_MS : Math.max(state.coyoteMs - STEP_MS, 0);
  if (input.jump && coyoteMs > 0 && velocity.y <= 0) {
    velocity.y = JUMP_SPEED;
    coyoteMs = 0;
    events.push({ kind: 'jump', at: { ...state.player } });
  }

  velocity.y = Math.max(velocity.y + GRAVITY * dt, TERMINAL_FALL_SPEED);

  const player: Vec3 = {
    x: clamp(state.player.x + velocity.x * dt, -half, half),
    y: state.player.y + velocity.y * dt,
    z: clamp(state.player.z + velocity.z * dt, -half, half),
  };

  let health = state.health;
  let grounded = false;
  if (player.y <= 0) {
    grounded = true;
    // The landing is resolved before the impact speed is cleared, so a hard
    // landing can still cost health - the fall is the hazard, not the floor.
    if (velocity.y <= HARD_LANDING_SPEED) {
      health = Math.max(health - HARD_LANDING_DAMAGE, 0);
      events.push({ kind: 'land', at: { ...player, y: 0 }, impactSpeed: velocity.y });
    }
    player.y = 0;
    velocity.y = 0;
    coyoteMs = COYOTE_MS;
  } else if (player.y > arena.height - PLAYER_HEIGHT) {
    player.y = arena.height - PLAYER_HEIGHT;
    velocity.y = Math.min(velocity.y, 0);
  }

  const facingDeg =
    magnitude > 0.01
      ? ((Math.atan2(input.move.x, -input.move.z) * 180) / Math.PI + 360) % 360
      : state.facingDeg;

  // Drones bounce off the arena bounds in all three axes. Reflection happens
  // before the overlap test, so a drone cannot strike from outside.
  const drones: Drone[] = state.drones.map((drone) => {
    const next = { ...drone.velocity };
    let { x, y, z } = drone;
    x += next.x * dt;
    y += next.y * dt;
    z += next.z * dt;
    const bound = arena.size / 2 - DRONE_RADIUS;
    if (x < -bound || x > bound) {
      next.x = -next.x;
      x = clamp(x, -bound, bound);
    }
    if (z < -bound || z > bound) {
      next.z = -next.z;
      z = clamp(z, -bound, bound);
    }
    if (y < DRONE_RADIUS || y > arena.height - DRONE_RADIUS) {
      next.y = -next.y;
      y = clamp(y, DRONE_RADIUS, arena.height - DRONE_RADIUS);
    }
    return { ...drone, x, y, z, velocity: next };
  });

  // Collection. The overlap is a capsule against a sphere, because the player is
  // tall: a shard at head height is reachable without a jump and a
  // sphere-to-sphere test would say otherwise.
  let combo = state.combo;
  let comboWindowMs = Math.max(state.comboWindowMs - STEP_MS, 0);
  if (comboWindowMs === 0) combo = 0;

  let score = state.score;
  let collected = state.collected;
  const shards: Shard[] = state.shards.filter((shard) => {
    if (!overlapsPlayer(player, shard, SHARD_RADIUS)) return true;
    combo += 1;
    comboWindowMs = COMBO_WINDOW_MS;
    const value = shard.value * combo;
    score += value;
    collected += 1;
    events.push({ kind: 'collect', at: { x: shard.x, y: shard.y, z: shard.z }, value, combo });
    return false;
  });

  // Damage, with a grace window so one drone cannot empty the bar.
  let invulnerableMs = Math.max(state.invulnerableMs - STEP_MS, 0);
  if (invulnerableMs === 0) {
    const struckBy = drones.find((drone) => overlapsPlayer(player, drone, DRONE_RADIUS));
    if (struckBy) {
      health = Math.max(health - DRONE_DAMAGE, 0);
      invulnerableMs = INVULNERABLE_MS;
      combo = 0;
      comboWindowMs = 0;
      events.push({
        kind: 'hit',
        at: { x: struckBy.x, y: struckBy.y, z: struckBy.z },
        amount: DRONE_DAMAGE,
      });
    }
  }

  const healthTrail =
    state.healthTrail > health
      ? Math.max(health, state.healthTrail - HEALTH_TRAIL_DECAY_PER_SECOND * dt)
      : health;

  const timeRemainingMs = Math.max(state.timeRemainingMs - STEP_MS, 0);

  let status: RunState['status'] = 'running';
  if (shards.length === 0) {
    status = 'cleared';
    events.push({ kind: 'cleared' });
  } else if (health <= 0) {
    status = 'failed';
    events.push({ kind: 'failed', reason: 'health' });
  } else if (timeRemainingMs <= 0) {
    status = 'failed';
    events.push({ kind: 'failed', reason: 'time' });
  }

  return {
    ...state,
    tick: state.tick + 1,
    status,
    player,
    velocity,
    facingDeg,
    grounded,
    coyoteMs,
    health,
    healthTrail,
    invulnerableMs,
    score,
    combo,
    comboWindowMs,
    collected,
    timeRemainingMs,
    shards,
    drones,
    events,
  };
}
