/**
 * The simulation's public surface.
 *
 * One import path for consumers, four modules behind it: the numbers that
 * balance the game, the determinism and geometry primitives, the rules of one
 * tick, and the clock that drives them.
 */
export { STEP_MS } from './tuning';
export { createRun, type CreateRunOptions } from './createRun';
export { step } from './step';
export { advance, replay, type AdvanceResult } from './advance';
