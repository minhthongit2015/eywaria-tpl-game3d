import { describe, expect, it } from 'vitest';
import { eywarianId } from '@eywaria/eywarian-core';
import {
  eywariaTplGame3dEywarianDef,
  eywariaTplGame3dEywarianAPI,
} from '@eywaria-tpl-game3d/eywarian';
import { gameCoreAPI } from '@eywaria-tpl-game3d/core';

describe('eywariaTplGame3dEywarian', () => {
  it('declares a stable id and a described identity', () => {
    expect(eywariaTplGame3dEywarianDef.id).toBe(eywarianId('eywaria-tpl-game3d'));
    expect(eywariaTplGame3dEywarianDef.info.name).toBeTruthy();
    expect(eywariaTplGame3dEywarianDef.info.description).toBeTruthy();
  });

  it('exposes the core capabilities under the short core branch', () => {
    // The Eywarian is a door onto the same API the app calls, not a second
    // implementation of it.
    expect(typeof eywariaTplGame3dEywarianAPI.core.listArenas).toBe('function');
    expect(eywariaTplGame3dEywarianAPI.core.listArenas()).toEqual(gameCoreAPI.listArenas());
  });

  it('answers a task with the current run status', async () => {
    gameCoreAPI.startRun();
    const result = await eywariaTplGame3dEywarianDef.taskHandler!.handle(
      { id: 'task-1' } as never,
      {} as never,
    );

    expect(result).toMatchObject({ type: 'text' });
    expect(String((result as { data: string }).data)).toContain('eywaria-tpl-game3d');
  });
});
