import { createEffect, createMemo, createSignal, onCleanup, onMount } from 'solid-js';
import type { Component } from 'solid-js';
import { Stack, scrollNetworkOf } from '@eywaria-libs/ui-library';
import { GameShell } from '@eywaria-libs/ui-prebuilt/layouts/game';
import { TouchControls } from '@eywaria-libs/ui-prebuilt/patterns/game';
import {
  GameLoadingScreen,
  GameMenuScreen,
  GameResultScreen,
} from '@eywaria-libs/ui-prebuilt/templates/game';
import { findArena, gameCoreAPI } from '@eywaria-tpl-game3d/core';
import { createArenaScene, type ArenaSceneHandle } from '../babylon/createArenaScene';
import { createRunInput } from './createRunInput';
import { createRunNotices } from './createRunNotices';
import { RunHud } from './RunHud';
import { AccountEntry } from '../account/index';

/**
 * The application frame.
 *
 * It owns the screen: which phase is shown, where the canvas mounts, and the
 * browser lifecycle around both. Device translation is `createRunInput`, the
 * floating numbers and the feed are `createRunNotices`, the run is
 * `gameCoreAPI`'s, and the pixels are Babylon's.
 */
export const GameRoot: Component = () => {
  const [snapshot, setSnapshot] = createSignal(gameCoreAPI.getSnapshot());
  const [contextLost, setContextLost] = createSignal(false);
  const notices = createRunNotices();

  // The account pages are another route, so reaching them unmounts this screen: the renderer, the keyboard
  // listeners and the clock go with it, and a run that outlived them would resume with no renderer. Leaving
  // for the account pages therefore ends the run, as "Abandon run" does, and the player returns to the menu.
  onCleanup(() => gameCoreAPI.abandonRun());

  let canvas: HTMLCanvasElement | undefined;
  let sceneHandle: ArenaSceneHandle | undefined;
  const input = createRunInput({ scene: () => sceneHandle });

  onMount(() => {
    const unsubscribe = gameCoreAPI.subscribeToRun((next, events) => {
      setSnapshot({ ...next });
      notices.consume(events);
    });
    onCleanup(unsubscribe);
  });

  // Babylon drives its own render loop and calls `core.tick`, so the shell
  // re-reads the snapshot on the same cadence rather than running a second loop.
  onMount(() => {
    // The page's paced frames (60 a second, 30 while the machine is short of resources, set once by the app frame).
    const frames = scrollNetworkOf(document).pacedFrames;
    let frame = 0;
    const pump = () => {
      setSnapshot({ ...gameCoreAPI.getSnapshot() });
      frame = frames.request(pump);
    };
    frame = frames.request(pump);
    onCleanup(() => frames.cancel(frame));
  });

  // The canvas follows the window; the engine owns the resize, not the layout.
  onMount(() => {
    const resize = () => sceneHandle?.resize();
    window.addEventListener('resize', resize);
    onCleanup(() => window.removeEventListener('resize', resize));
  });

  // The engine is created once and kept for the life of the page. Disposing it
  // between runs would drop the WebGL context, and rebuilding one is the most
  // expensive thing a browser game can be asked to do.
  createEffect(() => {
    if (snapshot().phase !== 'loading' || sceneHandle || !canvas) return;
    sceneHandle = createArenaScene({
      canvas,
      core: gameCoreAPI,
      onContextLost: () => {
        setContextLost(true);
        gameCoreAPI.pauseRun();
      },
    });
    onCleanup(() => {
      sceneHandle?.dispose();
      sceneHandle = undefined;
    });
  });

  const arena = createMemo(() => findArena(snapshot().state.arenaId));

  const renderOverlay = () => {
    const { phase, state } = snapshot();

    if (contextLost()) {
      return (
        <GameLoadingScreen
          title="Graphics interrupted"
          error="The browser released the graphics context."
          retryLabel="Rebuild the scene"
          onRetry={() => {
            // Everything the renderer draws is derived from run state, so a
            // reload rebuilds the scene without losing the run's meaning.
            setContextLost(false);
            window.location.reload();
          }}
        />
      );
    }

    switch (phase) {
      case 'menu':
        return (
          <GameMenuScreen
            title="Shard Vault"
            subtitle="Recover every shard before the vault seals."
            items={gameCoreAPI.listArenas().map((entry, index) => ({
              id: entry.id,
              label: entry.name,
              description: `${entry.shardCount} shards · ${entry.droneCount} drones`,
              primary: index === 0,
            }))}
            footer={<>Seed and arena fully determine the run.</>}
            onSelect={(item) => gameCoreAPI.startRun(item.id)}
          />
        );
      case 'loading':
        return <GameLoadingScreen title={arena().name} stage="Building the vault" />;
      case 'paused':
        return (
          <GameMenuScreen
            title="Paused"
            items={[
              { id: 'resume', label: 'Resume', keybind: 'Esc', primary: true },
              { id: 'abandon', label: 'Abandon run' },
            ]}
            onSelect={(item) =>
              item.id === 'resume' ? gameCoreAPI.resumeRun() : gameCoreAPI.abandonRun()
            }
          />
        );
      case 'ended':
        return (
          <GameResultScreen
            outcome={state.status === 'cleared' ? 'victory' : 'defeat'}
            score={state.score}
            summary={
              state.status === 'cleared' ? 'The vault is empty.' : 'The vault kept the rest.'
            }
            stats={[
              { id: 'shards', label: 'Shards', value: state.collected },
              {
                id: 'time',
                label: 'Time left',
                value: `${Math.ceil(state.timeRemainingMs / 1000)}s`,
              },
            ]}
            actions={[
              { id: 'again', label: 'Run again', primary: true },
              { id: 'menu', label: 'Arena select' },
            ]}
            onAction={(action) =>
              action.id === 'again' ? gameCoreAPI.startRun(state.arenaId) : gameCoreAPI.abandonRun()
            }
          />
        );
      default:
        return undefined;
    }
  };

  return (
    <GameShell
      header={
        <Stack direction="row" justifyContent="flex-end" sx={{ px: 1, py: 0.5 }}>
          <AccountEntry />
        </Stack>
      }
      phase={snapshot().phase}
      fit="fill"
      label={`${arena().name} arena`}
      stateDescription={`Integrity ${Math.round(snapshot().state.health)} of ${
        snapshot().state.healthMax
      }. ${snapshot().state.shards.length} shards left. Score ${snapshot().state.score}.`}
      renderSurface={
        <canvas
          ref={(element) => (canvas = element)}
          aria-hidden="true"
          style={{ display: 'block', width: '100%', height: '100%', 'touch-action': 'none' }}
        />
      }
      overlay={renderOverlay()}
      footer={
        <TouchControls
          movement="joystick"
          hidden={snapshot().phase !== 'playing'}
          actions={[{ id: 'jump', label: 'Jump', primary: true }]}
          onMove={(vector) => input.setStick({ x: vector.x, z: vector.y })}
          onAction={() => {
            // One frame of jump intent; the rules decide whether it is legal.
            input.setJump(true);
            queueMicrotask(() => input.setJump(false));
          }}
        />
      }
      onRequestPause={() => gameCoreAPI.pauseRun()}
      hud={
        <RunHud
          state={snapshot().state}
          floating={notices.floating()}
          feed={notices.feed()}
          onFloatingDone={(id) => notices.dismissFloating(id)}
        />
      }
    />
  );
};
