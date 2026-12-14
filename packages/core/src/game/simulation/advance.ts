import type { RunEvent, RunInput, RunState } from '../types';
import { createRun, type CreateRunOptions } from './createRun';
import { step } from './step';
import { MAX_CATCHUP_STEPS, STEP_MS } from './tuning';

export interface AdvanceResult {
  state: RunState;
  /** Wall-clock time that did not fill a whole step; feed it back next frame. */
  carryMs: number;
  events: RunEvent[];
}

/**
 * Turns wall-clock time into whole fixed steps.
 *
 * This is the only module that knows about elapsed time, which is what keeps
 * `step` pure and testable: the rules never see a clock, and the clock never
 * decides an outcome.
 *
 * The accumulator is capped: a tab restored after a minute in the background
 * would otherwise try to simulate 3,600 steps inside one frame and lock the
 * page. Dropping that time is correct - the player was not there.
 */
export function advance(
  state: RunState,
  input: RunInput,
  elapsedMs: number,
  carryMs = 0,
): AdvanceResult {
  let accumulator = Math.min(carryMs + elapsedMs, STEP_MS * MAX_CATCHUP_STEPS);
  let current = state;
  const events: RunEvent[] = [];

  while (accumulator >= STEP_MS && current.status === 'running') {
    current = step(current, input);
    events.push(...current.events);
    accumulator -= STEP_MS;
  }

  return { state: current, carryMs: accumulator, events };
}

/** The determinism contract as a function: same seed and inputs, same result. */
export function replay(options: CreateRunOptions, inputs: readonly RunInput[]): RunState {
  let current = createRun(options);
  for (const input of inputs) current = step(current, input);
  return current;
}
