/**
 * Every number that decides how the game feels.
 *
 * Its own module because these are the values a designer changes and the rules
 * are not: a balance pass touches one small file whose whole diff is numbers,
 * and a rules change never hides inside one.
 */

/**
 * The simulation step, in milliseconds.
 *
 * Fixed, and not a parameter anywhere in this package. A variable step makes
 * jump arcs and collision outcomes depend on frame rate - the single most
 * common way a browser game stops being the same game on a slow phone.
 */
export const STEP_MS = 1000 / 60;

/** Whole steps one frame may catch up on before the remainder is dropped. */
export const MAX_CATCHUP_STEPS = 8;

export const PLAYER_RADIUS = 0.6;
export const PLAYER_HEIGHT = 1.8;
export const SHARD_RADIUS = 0.5;
export const DRONE_RADIUS = 0.7;

export const GROUND_SPEED = 9.5;
export const AIR_CONTROL = 0.45;
export const GRAVITY = -26;
export const JUMP_SPEED = 10.5;
/** Grace period after leaving an edge in which a jump still counts. */
export const COYOTE_MS = 110;
export const TERMINAL_FALL_SPEED = -34;
export const HARD_LANDING_SPEED = -18;
export const HARD_LANDING_DAMAGE = 8;

export const COMBO_WINDOW_MS = 2600;
export const DRONE_DAMAGE = 14;
export const INVULNERABLE_MS = 1000;
export const HEALTH_TRAIL_DECAY_PER_SECOND = 44;

/** The default seed, so an unseeded run is still reproducible. */
export const DEFAULT_SEED = 20260830;
