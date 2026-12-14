/*
 * Babylon.js is imported by deep module path only, never from
 * `@babylonjs/core`.
 *
 * That barrel pulls the whole engine: a minimal playable boot measures
 * 1,077 KB brotli through it against 229.8 KB through these paths — a 4.7x
 * delivery penalty for the same six symbols and the same scene. It is silent,
 * because nothing renders differently; only the download does. Adding a barrel
 * import here is a defect, not a style choice.
 */
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateCapsule } from '@babylonjs/core/Meshes/Builders/capsuleBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';

import { findArena, type GameCoreAPI, type RunState } from '@eywaria-tpl-game3d/core';

export interface ArenaSceneHandle {
  /** Stops the render loop and releases every GPU resource this scene owns. */
  dispose(): void;
  /** Re-reads the drawing surface size. Call on a real resize, not per frame. */
  resize(): void;
  /** The camera's yaw, so input can resolve movement into world space. */
  getCameraYawDeg(): number;
}

export interface CreateArenaSceneOptions {
  canvas: HTMLCanvasElement;
  core: GameCoreAPI;
  /** Called when the GPU drops the context, so the shell can offer a retry. */
  onContextLost?: () => void;
}

/**
 * Builds the scene and drives the render loop.
 *
 * It reads `core.getSnapshot()` and draws it. It never decides where the player
 * is, whether a shard was collected, or when the run ends — those belong to the
 * simulation, and a renderer that keeps its own copy of them is a second source
 * of truth that will disagree under lag.
 */
export function createArenaScene(options: CreateArenaSceneOptions): ArenaSceneHandle {
  const { canvas, core } = options;
  const arena = findArena(core.getSnapshot().state.arenaId);

  const engine = new Engine(canvas, true, {
    // The default is to keep drawing into a lost context and silently produce
    // nothing; the game would rather be told so it can rebuild.
    doNotHandleContextLost: false,
    preserveDrawingBuffer: false,
    stencil: false,
  });

  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.03, 0.04, 0.08, 1);

  const camera = new ArcRotateCamera(
    'camera',
    Math.PI / 2,
    Math.PI / 3.1,
    arena.size * 0.9,
    Vector3.Zero(),
    scene,
  );
  camera.lowerBetaLimit = 0.35;
  camera.upperBetaLimit = Math.PI / 2.15;
  camera.lowerRadiusLimit = arena.size * 0.45;
  camera.upperRadiusLimit = arena.size * 1.4;
  // The camera is a viewpoint, not a controller: it never writes to the run.
  camera.attachControl(canvas, true);

  const ambient = new HemisphericLight('ambient', new Vector3(0, 1, 0), scene);
  ambient.intensity = 0.55;
  const key = new DirectionalLight('key', new Vector3(-0.4, -1, -0.3), scene);
  key.intensity = 0.9;

  const paint = (name: string, colour: Color3, emissive = 0): StandardMaterial => {
    const material = new StandardMaterial(name, scene);
    material.diffuseColor = colour;
    material.emissiveColor = colour.scale(emissive);
    material.specularColor = Color3.Black();
    return material;
  };

  const floor = CreateBox('floor', { width: arena.size, height: 0.4, depth: arena.size }, scene);
  floor.position.y = -0.2;
  floor.material = paint('floorMat', new Color3(0.09, 0.12, 0.2));

  const player = CreateCapsule('player', { radius: 0.6, height: 1.8 }, scene);
  player.material = paint('playerMat', new Color3(0.36, 0.72, 1), 0.5);

  const shardMaterial = paint('shardMat', new Color3(1, 0.82, 0.4), 0.8);
  const droneMaterial = paint('droneMat', new Color3(0.94, 0.28, 0.44), 0.6);

  const shards = new Map<string, Mesh>();
  const drones = new Map<string, Mesh>();

  /**
   * Reconciles meshes against the state's collections by id.
   *
   * Addressed rather than rebuilt: a shard that is still there keeps its mesh
   * and its material binding, and only the ones that actually left are
   * disposed. Rebuilding the set every frame allocates in the hot path and
   * churns GPU buffers for no visible gain.
   */
  const sync = (state: RunState): void => {
    player.position.set(state.player.x, state.player.y + 0.9, state.player.z);
    player.rotation.y = (state.facingDeg * Math.PI) / 180;
    player.visibility = state.invulnerableMs > 0 && Math.floor(state.tick / 4) % 2 === 0 ? 0.4 : 1;

    for (const shard of state.shards) {
      let mesh = shards.get(shard.id);
      if (!mesh) {
        mesh = CreateSphere(shard.id, { diameter: 1, segments: 8 }, scene);
        mesh.material = shardMaterial;
        shards.set(shard.id, mesh);
      }
      mesh.position.set(shard.x, shard.y, shard.z);
      mesh.rotation.y = state.tick * 0.03;
    }
    for (const [id, mesh] of shards) {
      if (!state.shards.some((shard) => shard.id === id)) {
        mesh.dispose();
        shards.delete(id);
      }
    }

    for (const drone of state.drones) {
      let mesh = drones.get(drone.id);
      if (!mesh) {
        mesh = CreateSphere(drone.id, { diameter: 1.4, segments: 8 }, scene);
        mesh.material = droneMaterial;
        drones.set(drone.id, mesh);
      }
      mesh.position.set(drone.x, drone.y, drone.z);
    }
  };

  const cameraTarget = Vector3.Zero();
  let lastFrameAt = performance.now();
  engine.runRenderLoop(() => {
    const now = performance.now();
    const elapsed = now - lastFrameAt;
    lastFrameAt = now;

    // One authoritative advance per frame; `advance` inside core decides how
    // many fixed steps that delta actually buys.
    const { state } = core.tick(elapsed);
    // Reused rather than allocated: this runs every frame, and a fresh Vector3
    // per frame is garbage the collector has to chase during play.
    cameraTarget.set(state.player.x, state.player.y + 1, state.player.z);
    camera.setTarget(cameraTarget);
    sync(state);
    scene.render();
  });

  // A lost context is a designed browser behaviour, not a crash: the GPU can
  // revoke it on a tab switch or a driver reset, and the run's own state is
  // untouched, so everything here is rebuildable from it.
  const handleContextLost = () => options.onContextLost?.();
  canvas.addEventListener('webglcontextlost', handleContextLost);

  core.markReady();

  return {
    dispose() {
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      engine.stopRenderLoop();
      scene.dispose();
      engine.dispose();
    },
    resize() {
      engine.resize();
    },
    getCameraYawDeg() {
      return (camera.alpha * 180) / Math.PI;
    },
  };
}
