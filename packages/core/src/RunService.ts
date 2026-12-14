import { createRun, advance, STEP_MS, type CreateRunOptions } from './game/simulation';
import { DEFAULT_ARENA_ID } from './game/arenas';
import { IDLE_INPUT, type RunEvent, type RunInput, type RunState } from './game/types';

/** What the player is looking at. The shell renders one screen per phase. */
export type RunPhase = 'menu' | 'loading' | 'playing' | 'paused' | 'ended';

export interface RunSnapshot {
  phase: RunPhase;
  state: RunState;
}

export type RunListener = (snapshot: RunSnapshot, events: readonly RunEvent[]) => void;

/**
 * The state owner for a run.
 *
 * It holds the phase, the authoritative `RunState`, and the current input, and
 * it is the only thing that calls the simulation. Renderer-independent on
 * purpose: the Phaser scene, the HUD, and the tests all read the same snapshot,
 * so none of them can hold a second opinion about what is true.
 *
 * It owns no clock either. `tick(elapsedMs)` is driven from outside — by the
 * browser's frame callback in the app, and by a plain loop in a test.
 */
export class RunService {
  private phase: RunPhase = 'menu';
  private state: RunState;
  private input: RunInput = IDLE_INPUT;
  private carryMs = 0;
  private options: CreateRunOptions;
  private readonly listeners = new Set<RunListener>();

  constructor(options: CreateRunOptions = {}) {
    this.options = { arenaId: options.arenaId ?? DEFAULT_ARENA_ID, seed: options.seed };
    this.state = createRun(this.options);
  }

  getSnapshot(): RunSnapshot {
    return { phase: this.phase, state: this.state };
  }

  subscribe(listener: RunListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Replaces the whole input for the next steps. Idempotent and cheap. */
  setInput(input: RunInput): void {
    this.input = input;
  }

  start(options: CreateRunOptions = {}): void {
    this.options = {
      arenaId: options.arenaId ?? this.options.arenaId,
      seed: options.seed ?? this.options.seed,
    };
    this.state = createRun(this.options);
    this.input = IDLE_INPUT;
    this.carryMs = 0;
    this.setPhase('loading');
  }

  /** Called when the assets a level needs are ready. */
  ready(): void {
    if (this.phase === 'loading') this.setPhase('playing');
  }

  pause(): void {
    if (this.phase === 'playing') {
      // A paused run must not keep the last input held, or the player resumes
      // already walking into whatever they were avoiding.
      this.input = IDLE_INPUT;
      this.setPhase('paused');
    }
  }

  resume(): void {
    if (this.phase === 'paused') {
      this.carryMs = 0;
      this.setPhase('playing');
    }
  }

  abandon(): void {
    this.input = IDLE_INPUT;
    this.setPhase('menu');
  }

  /**
   * Advances the run by a wall-clock delta.
   *
   * Returns the events produced so a caller that wants them without
   * subscribing — a test, a headless verifier — can read them directly.
   */
  tick(elapsedMs: number): readonly RunEvent[] {
    if (this.phase !== 'playing') return [];

    const result = advance(this.state, this.input, elapsedMs, this.carryMs);
    this.state = result.state;
    this.carryMs = result.carryMs;

    if (this.state.status !== 'running') {
      this.phase = 'ended';
      this.input = IDLE_INPUT;
    }

    if (result.events.length > 0 || this.phase === 'ended') this.emit(result.events);
    return result.events;
  }

  /** Runs exactly `steps` fixed steps. The deterministic path, for tests. */
  tickSteps(steps: number): readonly RunEvent[] {
    return this.tick(STEP_MS * steps);
  }

  private setPhase(phase: RunPhase): void {
    if (this.phase === phase) return;
    this.phase = phase;
    this.emit([]);
  }

  private emit(events: readonly RunEvent[]): void {
    const snapshot = this.getSnapshot();
    for (const listener of this.listeners) listener(snapshot, events);
  }
}
