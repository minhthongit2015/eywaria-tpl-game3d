/** Three-dimensional world coordinates. `y` is up, in world units. */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/**
 * Everything a player can ask the run to do, named as intent rather than as a
 * key, a button, or a camera direction.
 *
 * `move` is in *world* space, already resolved against the camera by the input
 * layer. The rules must never learn where the camera is pointing: a simulation
 * that reads the camera cannot be replayed from inputs alone, and cannot be run
 * on a server that has no camera at all.
 */
export interface RunInput {
  /** Desired ground movement on the XZ plane. Length is throttle; >1 clamps. */
  move: { x: number; z: number };
  /** Held this tick. The rules decide whether a jump is legal. */
  jump: boolean;
}

export const IDLE_INPUT: RunInput = Object.freeze({
  move: Object.freeze({ x: 0, z: 0 }) as { x: number; z: number },
  jump: false,
});

export type RunStatus = 'running' | 'cleared' | 'failed';

export interface Shard extends Vec3 {
  id: string;
  value: number;
}

export interface Drone extends Vec3 {
  id: string;
  velocity: Vec3;
}

/**
 * The authoritative state of a run.
 *
 * Plain data, transitioned by a pure function of `(state, input)`. A run is
 * fully described by its seed and its input sequence — which is what makes
 * replays, deterministic tests, and a server-authoritative variant possible,
 * and none of those can be added later to rules that read the clock.
 */
export interface RunState {
  tick: number;
  seed: number;
  arenaId: string;
  status: RunStatus;

  player: Vec3;
  velocity: Vec3;
  /** Facing on the XZ plane, in degrees clockwise from -Z (world north). */
  facingDeg: number;
  grounded: boolean;
  coyoteMs: number;

  health: number;
  healthMax: number;
  healthTrail: number;
  invulnerableMs: number;

  score: number;
  combo: number;
  comboWindowMs: number;
  collected: number;

  timeRemainingMs: number;
  shards: Shard[];
  drones: Drone[];

  events: RunEvent[];
}

export type RunEvent =
  | { kind: 'collect'; at: Vec3; value: number; combo: number }
  | { kind: 'hit'; at: Vec3; amount: number }
  | { kind: 'jump'; at: Vec3 }
  | { kind: 'land'; at: Vec3; impactSpeed: number }
  | { kind: 'cleared' }
  | { kind: 'failed'; reason: 'health' | 'time' };

/** An arena is data, so a new one is a fixture rather than a code change. */
export interface ArenaDefinition {
  id: string;
  name: string;
  /** Floor extent, centred on the origin. */
  size: number;
  /** Ceiling height. Shards never float above it. */
  height: number;
  shardCount: number;
  droneCount: number;
  droneSpeed: number;
  durationMs: number;
}
