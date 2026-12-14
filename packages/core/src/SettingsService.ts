/** Quality tier for the renderer. Presentation only — never a rule change. */
export type QualityTier = 'low' | 'medium' | 'high';

export interface GameSettings {
  quality: QualityTier;
  /** Master volume, 0–1. */
  volume: number;
  /** Suppresses non-essential motion in the presentation layer. */
  reducedMotion: boolean;
  /** Draws the on-screen stick and action buttons regardless of input device. */
  touchControls: boolean;
}

export const DEFAULT_SETTINGS: GameSettings = Object.freeze({
  quality: 'medium',
  volume: 0.7,
  reducedMotion: false,
  touchControls: false,
});

export type SettingsListener = (settings: GameSettings) => void;

/**
 * Where a settings value is kept between sessions.
 *
 * An interface rather than a direct `localStorage` call, because storage is the
 * one browser capability a game cannot assume: private mode, a quota, and a
 * cleared origin all make it fail, and the run has to keep working when it does.
 */
export interface SettingsStorage {
  read(): string | null;
  write(value: string): void;
}

/** Storage that keeps nothing. The default, so core never touches the DOM. */
export const memorySettingsStorage = (): SettingsStorage => {
  let held: string | null = null;
  return {
    read: () => held,
    write: (value) => {
      held = value;
    },
  };
};

function coerce(raw: unknown): GameSettings {
  if (typeof raw !== 'object' || raw === null) return { ...DEFAULT_SETTINGS };
  const candidate = raw as Partial<GameSettings>;
  return {
    quality:
      candidate.quality === 'low' || candidate.quality === 'high'
        ? candidate.quality
        : DEFAULT_SETTINGS.quality,
    volume:
      typeof candidate.volume === 'number' && candidate.volume >= 0 && candidate.volume <= 1
        ? candidate.volume
        : DEFAULT_SETTINGS.volume,
    reducedMotion:
      typeof candidate.reducedMotion === 'boolean'
        ? candidate.reducedMotion
        : DEFAULT_SETTINGS.reducedMotion,
    touchControls:
      typeof candidate.touchControls === 'boolean'
        ? candidate.touchControls
        : DEFAULT_SETTINGS.touchControls,
  };
}

/**
 * Player settings, validated on the way in.
 *
 * Stored values are untrusted input: a hand-edited or half-written entry must
 * produce defaults, not a run that boots with `volume: "loud"`.
 */
export class SettingsService {
  private settings: GameSettings;
  private readonly listeners = new Set<SettingsListener>();

  constructor(private readonly storage: SettingsStorage = memorySettingsStorage()) {
    this.settings = this.load();
  }

  get(): GameSettings {
    return this.settings;
  }

  update(patch: Partial<GameSettings>): GameSettings {
    this.settings = coerce({ ...this.settings, ...patch });
    this.persist();
    for (const listener of this.listeners) listener(this.settings);
    return this.settings;
  }

  reset(): GameSettings {
    return this.update(DEFAULT_SETTINGS);
  }

  subscribe(listener: SettingsListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private load(): GameSettings {
    try {
      const raw = this.storage.read();
      return raw ? coerce(JSON.parse(raw)) : { ...DEFAULT_SETTINGS };
    } catch {
      // Corrupt or unreadable settings are not a reason to refuse to start.
      return { ...DEFAULT_SETTINGS };
    }
  }

  private persist(): void {
    try {
      this.storage.write(JSON.stringify(this.settings));
    } catch {
      // A full quota or a blocked origin loses persistence, not the session.
    }
  }
}
