import { onCleanup, onMount } from 'solid-js';
import { gameCoreAPI } from '@eywaria-tpl-game3d/core';
import type { ArenaSceneHandle } from '../babylon/createArenaScene';

/** Movement keys, as the eight vectors two of them can combine into. */
const KEY_AXIS: Record<string, { x: number; z: number }> = {
  ArrowUp: { x: 0, z: -1 },
  ArrowDown: { x: 0, z: 1 },
  ArrowLeft: { x: -1, z: 0 },
  ArrowRight: { x: 1, z: 0 },
  w: { x: 0, z: -1 },
  s: { x: 0, z: 1 },
  a: { x: -1, z: 0 },
  d: { x: 1, z: 0 },
};

/**
 * Rotates a camera-relative intent into world space.
 *
 * This is the only place the camera and the rules meet, and it is on the input
 * side on purpose: "forward" means whatever the player is looking along, but the
 * simulation must never learn that, or it stops being replayable from inputs
 * alone and unrunnable on a server that has no camera.
 */
export function toWorldMove(
  local: { x: number; z: number },
  yawDeg: number,
): { x: number; z: number } {
  const yaw = (yawDeg * Math.PI) / 180;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  return { x: local.x * cos - local.z * sin, z: local.x * sin + local.z * cos };
}

export interface RunInputControls {
  /** Points the run somewhere from a device other than the keyboard. */
  setStick(vector: { x: number; z: number }): void;
  /** Holds or releases jump from a device other than the keyboard. */
  setJump(held: boolean): void;
}

export interface RunInputOptions {
  /** The live scene, read only for its camera yaw. */
  scene(): ArenaSceneHandle | undefined;
}

/**
 * Turns held keys and stick input into the run's input while mounted.
 *
 * Its own module because device translation is neither rendering nor game
 * rules, and because a second source - touch here, a gamepad later - is the same
 * translation with a different front end. Keeping it in the screen is what made
 * adding one mean editing the screen.
 *
 * Held keys are deliberately not reactive state: nothing renders them, and a
 * signal per key press would re-run the whole screen sixty times a second.
 */
export function createRunInput(options: RunInputOptions): RunInputControls {
  const held = new Set<string>();
  let jumpHeld = false;
  let stick = { x: 0, z: 0 };

  const applyInput = () => {
    let x = stick.x;
    let z = stick.z;
    for (const key of held) {
      const axis = KEY_AXIS[key];
      if (axis) {
        x += axis.x;
        z += axis.z;
      }
    }
    const yaw = options.scene()?.getCameraYawDeg() ?? 0;
    gameCoreAPI.setInput({ move: toWorldMove({ x, z }, yaw), jump: jumpHeld });
  };

  const normalize = (event: KeyboardEvent): string =>
    event.key.length === 1 ? event.key.toLowerCase() : event.key;

  onMount(() => {
    const down = (event: KeyboardEvent) => {
      const key = normalize(event);
      if (key === 'Escape') {
        gameCoreAPI.pauseRun();
        return;
      }
      if (key === ' ') {
        event.preventDefault();
        jumpHeld = true;
        applyInput();
        return;
      }
      if (!KEY_AXIS[key]) return;
      event.preventDefault();
      held.add(key);
      applyInput();
    };
    const up = (event: KeyboardEvent) => {
      const key = normalize(event);
      if (key === ' ') {
        jumpHeld = false;
        applyInput();
        return;
      }
      if (held.delete(key)) applyInput();
    };

    document.addEventListener('keydown', down);
    document.addEventListener('keyup', up);
    onCleanup(() => {
      document.removeEventListener('keydown', down);
      document.removeEventListener('keyup', up);
      // Releasing the keys is not enough: an unmount mid-press would otherwise
      // leave the run moving in the direction it was last told to.
      held.clear();
      jumpHeld = false;
      stick = { x: 0, z: 0 };
      applyInput();
    });
  });

  return {
    setStick(vector) {
      stick = vector;
      applyInput();
    },
    setJump(next) {
      jumpHeld = next;
      applyInput();
    },
  };
}
