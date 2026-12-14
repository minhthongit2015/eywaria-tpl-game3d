import { describe, expect, it } from 'vitest';
import { preferencesKit } from '@eywaria-libs/data-kits';
import { openMemoryTableSource } from '@eywaria-libs/data-kits/testing';
import {
  DEFAULT_SETTINGS,
  GameCoreService,
  preferencesSettingsStorage,
  SETTINGS_PREFERENCE_KEY,
} from '@eywaria-tpl-game3d/core';

/** Lets the write-through the settings service started reach the store. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('preferencesSettingsStorage', () => {
  it("keeps the player's settings in their preferences, for the next session to start from", async () => {
    // One person's store; the kit's in-memory store stands in for `eywaria.store({ for: 'person' })`.
    const store = await openMemoryTableSource();
    const open = async () =>
      (await preferencesKit.open(store, { namespace: 'eywaria-tpl-game3d' })).preferences;

    const first = new GameCoreService({
      settingsStorage: await preferencesSettingsStorage(await open()),
    });
    expect(first.getSettings()).toEqual(DEFAULT_SETTINGS);
    first.updateSettings({ quality: 'high', volume: 0.3 });
    await settle();
    expect(await (await open()).valueOf(SETTINGS_PREFERENCE_KEY)).toMatchObject({
      quality: 'high',
    });

    // Another session - another device - signed in as the same person.
    const second = new GameCoreService({
      settingsStorage: await preferencesSettingsStorage(await open()),
    });
    expect(second.getSettings()).toMatchObject({ quality: 'high', volume: 0.3 });
    await store.close();
  });

  it('starts from defaults when nothing was kept yet', async () => {
    const store = await openMemoryTableSource();
    const { preferences } = await preferencesKit.open(store);
    const core = new GameCoreService({
      settingsStorage: await preferencesSettingsStorage(preferences),
    });
    expect(core.getSettings()).toEqual(DEFAULT_SETTINGS);
    await store.close();
  });
});
