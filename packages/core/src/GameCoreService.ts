import { ARENAS } from './game/arenas';
import type { ArenaDefinition, RunInput } from './game/types';
import { RunService, type RunListener, type RunSnapshot } from './RunService';
import { SettingsService, type GameSettings, type SettingsStorage } from './SettingsService';
import type { GameCoreAPI, RunSummary } from './GameCoreAPI';

export interface GameCoreServiceOptions {
  arenaId?: string;
  seed?: number;
  settingsStorage?: SettingsStorage;
}

/**
 * The one implementation behind {@link GameCoreAPI}.
 *
 * It composes the run and the settings rather than reimplementing either, so
 * "what the game can do" stays one object while "how a run behaves" and "what
 * the player configured" stay separately testable.
 */
export class GameCoreService implements GameCoreAPI {
  private readonly run: RunService;
  private readonly settings: SettingsService;

  constructor(options: GameCoreServiceOptions = {}) {
    this.run = new RunService({ arenaId: options.arenaId, seed: options.seed });
    this.settings = new SettingsService(options.settingsStorage);
  }

  listArenas(): readonly ArenaDefinition[] {
    return ARENAS;
  }

  startRun(arenaId?: string, seed?: number): RunSnapshot {
    this.run.start({ arenaId, seed });
    return this.run.getSnapshot();
  }

  markReady(): RunSnapshot {
    this.run.ready();
    return this.run.getSnapshot();
  }

  pauseRun(): RunSnapshot {
    this.run.pause();
    return this.run.getSnapshot();
  }

  resumeRun(): RunSnapshot {
    this.run.resume();
    return this.run.getSnapshot();
  }

  abandonRun(): RunSnapshot {
    this.run.abandon();
    return this.run.getSnapshot();
  }

  setInput(input: RunInput): void {
    this.run.setInput(input);
  }

  tick(elapsedMs: number): RunSnapshot {
    this.run.tick(elapsedMs);
    return this.run.getSnapshot();
  }

  getSnapshot(): RunSnapshot {
    return this.run.getSnapshot();
  }

  getSummary(): RunSummary {
    const { state } = this.run.getSnapshot();
    return {
      arenaId: state.arenaId,
      status: state.status,
      score: state.score,
      collected: state.collected,
      remaining: state.shards.length,
      timeRemainingMs: state.timeRemainingMs,
    };
  }

  subscribeToRun(listener: RunListener): () => void {
    return this.run.subscribe(listener);
  }

  getSettings(): GameSettings {
    return this.settings.get();
  }

  updateSettings(patch: Partial<GameSettings>): GameSettings {
    return this.settings.update(patch);
  }
}

/**
 * The shared core API instance.
 *
 * One instance, exported once: the app, the Eywarian proxy, and any future
 * surface all address the same run. A second instance would mean two games
 * running behind one HUD.
 */
export const gameCoreAPI: GameCoreAPI = new GameCoreService();
