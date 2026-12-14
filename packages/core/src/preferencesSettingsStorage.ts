import type { PreferenceService } from '@eywaria-libs/data-kits';
import type { SettingsStorage } from './SettingsService';

/** The preference the player's settings are kept under. */
export const SETTINGS_PREFERENCE_KEY = 'game.settings';

/**
 * The player's settings kept in their own preferences - `preferencesKit` of `@eywaria-libs/data-kits`,
 * opened on the signed-in person's store - behind the same synchronous seam `localStorage` would fill:
 * read once before the core is built, then written through on every change. A store that cannot be
 * reached costs persistence, never the run, exactly like a blocked `localStorage`.
 *
 * Whose settings these are is the session's answer, not this module's: `for: 'person'` is the store of the
 * Eywaria principal (`principalId`) the active account of this browser signed in as, so two accounts on one
 * browser keep two sets of settings, and nothing is keyed by an address or a name. A switch of account opens
 * the new account's store; it never reuses the previous account's `preferences`.
 *
 * ```ts
 * const store = await eywaria.store({ for: 'person' });
 * const { preferences } = await preferencesKit.open(store, { namespace: eywariaTplGame3dEywarianDef.id });
 * const core = new GameCoreService({ settingsStorage: await preferencesSettingsStorage(preferences) });
 * ```
 */
export async function preferencesSettingsStorage(
  preferences: PreferenceService,
): Promise<SettingsStorage> {
  let held: string | null = null;
  try {
    const stored = await preferences.valueOf(SETTINGS_PREFERENCE_KEY);
    held = stored === undefined ? null : JSON.stringify(stored);
  } catch {
    // Unreadable now: the run starts from defaults, as it does on a first visit.
  }
  return {
    read: () => held,
    write: (value) => {
      held = value;
      void preferences.set(SETTINGS_PREFERENCE_KEY, JSON.parse(value)).catch(() => undefined);
    },
  };
}
