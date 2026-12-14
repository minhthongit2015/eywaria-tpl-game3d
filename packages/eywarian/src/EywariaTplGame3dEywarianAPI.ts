import { materializeAPI } from '@eywaria/eywaria-core/communication/api';
import { gameCoreAPI, type GameCoreAPI } from '@eywaria-tpl-game3d/core';

/**
 * What this game exposes to the rest of the Eywaria ecosystem via
 * `eywarian.api`.
 *
 * Core capabilities sit under a short `core` branch rather than being flattened
 * onto the root, so the contract can grow a second module — telemetry, a level
 * editor, a spectator feed — without every capability sharing one namespace.
 */
export interface EywariaTplGame3dEywarianAPI {
  core: GameCoreAPI;
}

/*
  materializeAPI, not APIProxy.wrap: this definition is registered across LiteRPC, whose walk reads
  a value's own enumerable properties only. A class instance keeps
  its methods on a prototype, so `APIProxy.wrap` publishes an api that arrives empty — it registers,
  resolves, and offers nothing, with nothing reporting it. See `eywaria/technical-docs/architecture/
  live-objects-over-literpc.md`.
*/
export const eywariaTplGame3dEywarianAPI = materializeAPI<EywariaTplGame3dEywarianAPI>({
  core: gameCoreAPI,
});
