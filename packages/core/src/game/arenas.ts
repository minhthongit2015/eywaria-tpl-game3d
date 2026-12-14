import type { ArenaDefinition } from './types';

/**
 * The shipped arenas.
 *
 * Data, not code: adding one is an entry here, and tuning one never becomes a
 * diff in the rules. The fields are the small set the simulation actually
 * reads; anything an arena cannot change is a constant in `simulation.ts`,
 * where it can be reasoned about once.
 */
export const ARENAS: readonly ArenaDefinition[] = Object.freeze([
  Object.freeze({
    id: 'atrium',
    name: 'The Atrium',
    size: 40,
    height: 12,
    shardCount: 8,
    droneCount: 3,
    droneSpeed: 4.2,
    durationMs: 80_000,
  }),
  Object.freeze({
    id: 'gantry',
    name: 'Upper Gantry',
    size: 48,
    height: 18,
    shardCount: 12,
    droneCount: 5,
    droneSpeed: 5.6,
    durationMs: 75_000,
  }),
  Object.freeze({
    id: 'vault',
    name: 'The Vault',
    size: 56,
    height: 24,
    shardCount: 16,
    droneCount: 8,
    droneSpeed: 7.0,
    durationMs: 70_000,
  }),
]);

export const DEFAULT_ARENA_ID = ARENAS[0]!.id;

export function findArena(arenaId: string): ArenaDefinition {
  const arena = ARENAS.find((candidate) => candidate.id === arenaId);
  if (!arena) throw new Error(`Unknown arena: ${arenaId}`);
  return arena;
}
