import type { ArenaDefinition, Vec3 } from '../types';
import { PLAYER_HEIGHT, PLAYER_RADIUS } from './tuning';

/**
 * The determinism primitives and the one spatial test the rules depend on.
 *
 * Separate from the rules because both are used by things that are not rules: a
 * replay and a test fixture need the same seeded sequence, and the overlap test
 * is geometry that can be verified on its own, with no run in existence.
 */

/** Mulberry32 - small, fully specified, and a pure function of the seed. */
export function nextRandom(seed: number): { value: number; seed: number } {
  const next = (seed + 0x6d2b79f5) | 0;
  let mixed = next;
  mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
  mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
  return { value: ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296, seed: next };
}

/** Places `count` identified points inside the arena, between two heights. */
export function scatter(
  seed: number,
  count: number,
  arena: ArenaDefinition,
  prefix: string,
  minY: number,
  maxY: number,
): { points: (Vec3 & { id: string })[]; seed: number } {
  const points: (Vec3 & { id: string })[] = [];
  const half = arena.size / 2 - 3;
  let cursor = seed;
  for (let index = 0; index < count; index += 1) {
    const rx = nextRandom(cursor);
    const ry = nextRandom(rx.seed);
    const rz = nextRandom(ry.seed);
    cursor = rz.seed;
    points.push({
      id: `${prefix}-${index}`,
      x: -half + rx.value * half * 2,
      y: minY + ry.value * (maxY - minY),
      z: -half + rz.value * half * 2,
    });
  }
  return { points, seed: cursor };
}

/** Keeps a value inside an inclusive range. */
export const clamp = (value: number, low: number, high: number) =>
  value < low ? low : value > high ? high : value;

/**
 * Capsule-versus-sphere overlap.
 *
 * The player is a standing capsule from `player.y` to `player.y + height`; the
 * test clamps the target's height onto that segment before measuring. A plain
 * sphere test at the player's feet would refuse a shard at head height, which
 * is exactly the shard a 3D arena exists to place.
 */
export function overlapsPlayer(player: Vec3, target: Vec3, targetRadius: number): boolean {
  const closestY = clamp(target.y, player.y, player.y + PLAYER_HEIGHT);
  const dx = target.x - player.x;
  const dy = target.y - closestY;
  const dz = target.z - player.z;
  return Math.hypot(dx, dy, dz) < PLAYER_RADIUS + targetRadius;
}
