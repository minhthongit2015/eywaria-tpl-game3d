import { describe, expect, it } from 'vitest';
import {
  advance,
  createRun,
  findArena,
  IDLE_INPUT,
  replay,
  step,
  STEP_MS,
  type RunInput,
} from '@eywaria-tpl-game3d/core';

const FORWARD: RunInput = { move: { x: 0, z: -1 }, jump: false };
const JUMP_FORWARD: RunInput = { move: { x: 0, z: -1 }, jump: true };

const run = (steps: number, input: RunInput, seed?: number) => {
  let state = createRun({ seed });
  for (let index = 0; index < steps; index += 1) state = step(state, input);
  return state;
};

describe('simulation determinism', () => {
  it('produces the same run from the same seed and inputs', () => {
    const a = run(300, FORWARD, 4242);
    const b = run(300, FORWARD, 4242);

    expect(a.player).toEqual(b.player);
    expect(a.drones).toEqual(b.drones);
    expect(a.score).toBe(b.score);
  });

  it('lays out a different arena for a different seed', () => {
    expect(createRun({ seed: 1 }).shards).not.toEqual(createRun({ seed: 2 }).shards);
  });

  it('replays an input sequence to the same final state', () => {
    const inputs = Array.from({ length: 150 }, (_, index) =>
      index % 20 === 0 ? JUMP_FORWARD : index % 3 === 0 ? FORWARD : IDLE_INPUT,
    );

    expect(replay({ seed: 99 }, inputs)).toEqual(replay({ seed: 99 }, inputs));
  });
});

describe('movement and gravity', () => {
  it('keeps the player inside the arena bounds however hard it is pushed', () => {
    const arena = findArena(createRun().arenaId);
    const half = arena.size / 2;
    const state = run(2000, { move: { x: 5, z: 5 }, jump: false });

    expect(Math.abs(state.player.x)).toBeLessThanOrEqual(half);
    expect(Math.abs(state.player.z)).toBeLessThanOrEqual(half);
  });

  it('clamps an over-length input vector to full throttle', () => {
    const single = run(30, FORWARD, 7);
    const doubled = run(30, { move: { x: 0, z: -4 }, jump: false }, 7);

    expect(doubled.player.z).toBeCloseTo(single.player.z, 6);
  });

  it('leaves the ground on a jump and comes back down on its own', () => {
    const jumped = step(createRun({ seed: 7 }), JUMP_FORWARD);
    expect(jumped.events.some((event) => event.kind === 'jump')).toBe(true);
    expect(jumped.velocity.y).toBeGreaterThan(0);

    let state = jumped;
    for (let index = 0; index < 300; index += 1) state = step(state, FORWARD);
    // Gravity, not a timer, is what ends a jump.
    expect(state.grounded).toBe(true);
    expect(state.player.y).toBe(0);
  });

  it('refuses a second jump while airborne', () => {
    let state = step(createRun({ seed: 7 }), JUMP_FORWARD);
    state = step(state, JUMP_FORWARD);
    state = step(state, JUMP_FORWARD);

    expect(state.events.filter((event) => event.kind === 'jump')).toHaveLength(0);
  });

  it('gives partial air control, so a jump stays a commitment', () => {
    const grounded = step(createRun({ seed: 7 }), { move: { x: 1, z: 0 }, jump: false });
    const airborne = step(step(createRun({ seed: 7 }), JUMP_FORWARD), {
      move: { x: 1, z: 0 },
      jump: false,
    });

    expect(Math.abs(airborne.velocity.x)).toBeLessThan(Math.abs(grounded.velocity.x));
  });

  it('never falls faster than terminal speed', () => {
    let state = { ...createRun({ seed: 7 }), player: { x: 0, y: 200, z: 0 } };
    for (let index = 0; index < 400; index += 1) state = step(state, IDLE_INPUT);
    expect(state.velocity.y).toBeGreaterThanOrEqual(-34);
  });
});

describe('collection and damage', () => {
  it('reaches a shard at head height without a jump', () => {
    const base = createRun({ seed: 7 });
    const shard = base.shards[0]!;
    // The player is a standing capsule: a sphere test at the feet would refuse
    // exactly the shard a 3D arena exists to place.
    const state = step(
      { ...base, player: { x: shard.x, y: shard.y - 1.2, z: shard.z } },
      IDLE_INPUT,
    );

    expect(state.collected).toBe(1);
    expect(state.score).toBe(shard.value);
  });

  it('multiplies a second collection inside the combo window', () => {
    const base = createRun({ seed: 7 });
    const [first, second] = base.shards;
    let state = step({ ...base, player: { x: first!.x, y: first!.y, z: first!.z } }, IDLE_INPUT);
    state = step({ ...state, player: { x: second!.x, y: second!.y, z: second!.z } }, IDLE_INPUT);

    expect(state.combo).toBe(2);
    expect(state.score).toBe(first!.value + second!.value * 2);
  });

  it('grants a grace window so one drone cannot empty the bar', () => {
    const base = createRun({ seed: 7 });
    const drone = base.drones[0]!;
    let state = step({ ...base, player: { x: drone.x, y: drone.y, z: drone.z } }, IDLE_INPUT);

    const afterFirstHit = state.health;
    expect(afterFirstHit).toBeLessThan(100);

    for (let index = 0; index < 6; index += 1) state = step(state, IDLE_INPUT);
    expect(state.health).toBe(afterFirstHit);
  });

  it('costs health for a hard landing and reports the impact', () => {
    const base = createRun({ seed: 7 });
    let state = { ...base, player: { x: 0, y: 60, z: 0 }, grounded: false };
    for (let index = 0; index < 400 && state.player.y > 0; index += 1) {
      state = step(state, IDLE_INPUT);
    }

    expect(state.events.some((event) => event.kind === 'land')).toBe(true);
    expect(state.health).toBeLessThan(100);
  });

  it('clears the run when the last shard is recovered', () => {
    const base = createRun({ seed: 7 });
    const last = base.shards[0]!;
    const state = step(
      { ...base, shards: [last], player: { x: last.x, y: last.y, z: last.z } },
      IDLE_INPUT,
    );

    expect(state.status).toBe('cleared');
    expect(state.events).toContainEqual({ kind: 'cleared' });
  });

  it('fails the run when the timer expires, naming the reason', () => {
    const state = step({ ...createRun({ seed: 7 }), timeRemainingMs: STEP_MS }, IDLE_INPUT);

    expect(state.status).toBe('failed');
    expect(state.events).toContainEqual({ kind: 'failed', reason: 'time' });
  });

  it('freezes once the run has ended', () => {
    const ended = { ...createRun({ seed: 7 }), status: 'cleared' as const };
    expect(step(ended, FORWARD)).toEqual({ ...ended, events: [] });
  });
});

describe('advance', () => {
  it('runs whole steps and carries the remainder', () => {
    const result = advance(createRun({ seed: 7 }), FORWARD, STEP_MS * 2.5, 0);

    expect(result.state.tick).toBe(2);
    expect(result.carryMs).toBeCloseTo(STEP_MS * 0.5, 6);
  });

  it('caps catch-up so a backgrounded tab cannot lock the page', () => {
    expect(advance(createRun({ seed: 7 }), IDLE_INPUT, 60_000, 0).state.tick).toBeLessThanOrEqual(
      8,
    );
  });
});
