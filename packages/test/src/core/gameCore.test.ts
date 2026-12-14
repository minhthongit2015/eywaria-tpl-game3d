import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SETTINGS,
  GameCoreService,
  RunService,
  STEP_MS,
  type SettingsStorage,
} from '@eywaria-tpl-game3d/core';

const failingStorage = (): SettingsStorage => ({
  read() {
    throw new Error('storage unavailable');
  },
  write() {
    throw new Error('storage unavailable');
  },
});

describe('RunService', () => {
  it('starts in the menu and only plays once the renderer reports ready', () => {
    const run = new RunService({ seed: 7 });
    expect(run.getSnapshot().phase).toBe('menu');

    run.start();
    expect(run.getSnapshot().phase).toBe('loading');

    run.ready();
    expect(run.getSnapshot().phase).toBe('playing');
  });

  it('does not advance outside the playing phase', () => {
    const run = new RunService({ seed: 7 });
    run.tickSteps(10);
    expect(run.getSnapshot().state.tick).toBe(0);
  });

  it('drops held input on pause, so a resume does not walk into a drone', () => {
    const run = new RunService({ seed: 7 });
    run.start();
    run.ready();
    run.setInput({ move: { x: 1, z: 0 }, jump: false });
    run.tickSteps(10);
    const movedTo = run.getSnapshot().state.player.x;

    run.pause();
    run.resume();
    run.tickSteps(10);

    expect(run.getSnapshot().state.player.x).toBe(movedTo);
  });

  it('notifies subscribers and stops after unsubscribe', () => {
    const run = new RunService({ seed: 7 });
    const listener = vi.fn();
    const unsubscribe = run.subscribe(listener);

    run.start();
    expect(listener).toHaveBeenCalled();

    unsubscribe();
    listener.mockClear();
    run.ready();
    expect(listener).not.toHaveBeenCalled();
  });

  it('moves to ended when the run finishes', () => {
    const run = new RunService({ seed: 7 });
    run.start();
    run.ready();
    // 80 seconds of arena time; the catch-up cap means this needs real steps.
    for (let index = 0; index < 5000; index += 1) run.tick(STEP_MS);

    expect(run.getSnapshot().phase).toBe('ended');
    expect(run.getSnapshot().state.status).toBe('failed');
  });
});

describe('GameCoreService', () => {
  it('exposes the shipped levels', () => {
    const core = new GameCoreService();
    expect(core.listArenas().length).toBeGreaterThan(0);
    expect(core.listArenas()[0]?.id).toBeTruthy();
  });

  it('summarises the run without exposing its internals', () => {
    const core = new GameCoreService({ seed: 7 });
    core.startRun();
    const summary = core.getSummary();

    expect(summary.status).toBe('running');
    expect(summary.collected).toBe(0);
    expect(summary.remaining).toBeGreaterThan(0);
  });

  it('starts the requested level rather than the default', () => {
    const core = new GameCoreService();
    const second = core.listArenas()[1]!;
    expect(core.startRun(second.id).state.arenaId).toBe(second.id);
  });

  it('validates settings on the way in', () => {
    const core = new GameCoreService();
    const updated = core.updateSettings({
      quality: 'ultra' as never,
      volume: 12 as never,
    });

    // Stored values are untrusted input; a bad one yields the default, never a
    // run that boots with `volume: 12`.
    expect(updated.quality).toBe(DEFAULT_SETTINGS.quality);
    expect(updated.volume).toBe(DEFAULT_SETTINGS.volume);
  });

  it('keeps working when storage refuses to read or write', () => {
    const core = new GameCoreService({ settingsStorage: failingStorage() });

    expect(core.getSettings()).toEqual(DEFAULT_SETTINGS);
    expect(() => core.updateSettings({ volume: 0.2 })).not.toThrow();
    expect(core.getSettings().volume).toBe(0.2);
  });
});
