import { DEFAULT_ARENA_ID, findArena } from '../arenas';
import type { RunState } from '../types';
import { scatter } from './geometry';
import { COYOTE_MS, DEFAULT_SEED } from './tuning';

export interface CreateRunOptions {
  arenaId?: string;
  seed?: number;
}

/**
 * Builds the starting state of a run.
 *
 * Separate from `step` because the two answer different questions - what a run
 * begins as, and what one tick does to it - and because this is the only place
 * arena data turns into runtime entities.
 */
export function createRun(options: CreateRunOptions = {}): RunState {
  const arena = findArena(options.arenaId ?? DEFAULT_ARENA_ID);
  const seed = options.seed ?? DEFAULT_SEED;

  // Shards sit between knee height and just above a single jump, so reaching
  // the high ones is a route decision rather than a reflex.
  const shards = scatter(seed, arena.shardCount, arena, 'shard', 0.8, arena.height * 0.55);
  const drones = scatter(shards.seed, arena.droneCount, arena, 'drone', 1.2, arena.height * 0.7);

  return {
    tick: 0,
    seed: drones.seed,
    arenaId: arena.id,
    status: 'running',

    player: { x: 0, y: 0, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    facingDeg: 0,
    grounded: true,
    coyoteMs: COYOTE_MS,

    health: 100,
    healthMax: 100,
    healthTrail: 100,
    invulnerableMs: 0,

    score: 0,
    combo: 0,
    comboWindowMs: 0,
    collected: 0,

    timeRemainingMs: arena.durationMs,
    shards: shards.points.map((point, index) => ({
      ...point,
      // Higher shards are worth more, so height is a risk the player can price.
      value: 100 + Math.round(point.y * 12) + index * 5,
    })),
    drones: drones.points.map((point, index) => ({
      ...point,
      velocity: {
        x: (index % 2 === 0 ? 1 : -1) * arena.droneSpeed,
        y: (index % 3 === 0 ? 1 : -1) * arena.droneSpeed * 0.35,
        z: (index % 5 === 0 ? -1 : 1) * arena.droneSpeed * 0.8,
      },
    })),
    events: [],
  };
}
