import { For } from 'solid-js';
import type { Component } from 'solid-js';
import {
  AbilitySlot,
  Countdown,
  Crosshair,
  FloatingText,
  HotBar,
  HudLayer,
  HudRegion,
  Minimap,
  ScoreReadout,
} from '@eywaria-libs/ui-library';
import { EventFeed, ObjectiveTracker, PlayerVitals } from '@eywaria-libs/ui-prebuilt/patterns/game';
import type { GameEvent } from '@eywaria-libs/ui-prebuilt/patterns/game';
import { findArena, type RunState } from '@eywaria-tpl-game3d/core';

export interface FloatingEntry {
  id: number;
  text: string;
  tone: 'damage' | 'crit' | 'heal';
  drift: number;
}

export interface RunHudProps {
  state: RunState;
  floating: FloatingEntry[];
  feed: GameEvent[];
  onFloatingDone: (id: number) => void;
}

/**
 * The heads-up display.
 *
 * Every component reads `props.state`; none holds a clock, a counter, or a copy
 * of the run. The minimap flattens the arena's XZ plane — height is deliberately
 * dropped there and carried by the shard-height readout instead, because a
 * top-down map that tries to encode elevation stops being readable at a glance.
 */
export const RunHud: Component<RunHudProps> = (props) => {
  const arena = () => findArena(props.state.arenaId);
  const half = () => arena().size / 2;

  return (
    <HudLayer label="Run HUD">
      <HudRegion anchor="top-left" gap={1}>
        <PlayerVitals
          compact
          tracks={[
            {
              id: 'health',
              label: 'Integrity',
              value: props.state.health,
              max: props.state.healthMax,
              tone: 'health',
              trailValue: props.state.healthTrail,
            },
          ]}
        />
      </HudRegion>

      <HudRegion anchor="top-center" align="center">
        <Countdown
          valueMs={props.state.timeRemainingMs}
          label={arena().name}
          ariaLabel="Time remaining"
        />
      </HudRegion>

      <HudRegion anchor="top-right" align="end" gap={1}>
        <ScoreReadout
          value={props.state.score}
          label="Score"
          ariaLabel="Score"
          size="lg"
          showDelta
        />
        <Minimap
          size={128}
          shape="circle"
          bounds={{ minX: -half(), minY: -half(), maxX: half(), maxY: half() }}
          viewport={{
            x: props.state.player.x,
            y: props.state.player.z,
            headingDeg: props.state.facingDeg,
          }}
          blips={[
            ...props.state.shards.map((shard) => ({
              id: shard.id,
              x: shard.x,
              y: shard.z,
              kind: 'objective' as const,
              // Height belongs in the label, where it can be read, rather than
              // in a shape a player has to decode mid-run.
              label: `Shard at ${shard.y.toFixed(0)} metres up`,
            })),
            ...props.state.drones.map((drone) => ({
              id: drone.id,
              x: drone.x,
              y: drone.z,
              kind: 'enemy' as const,
              label: 'Drone',
            })),
          ]}
        />
      </HudRegion>

      <HudRegion anchor="middle-left">
        <ObjectiveTracker
          title="Objectives"
          activeOnly
          objectives={[
            {
              id: 'shards',
              title: 'Recover every shard',
              state: props.state.shards.length === 0 ? 'complete' : 'active',
              progress: props.state.collected,
              target: props.state.collected + props.state.shards.length,
              pinned: true,
            },
            {
              id: 'survive',
              title: 'Avoid the drones',
              state: props.state.status === 'failed' ? 'failed' : 'active',
            },
          ]}
        />
      </HudRegion>

      <HudRegion anchor="middle-center" align="center">
        <Crosshair state={props.state.invulnerableMs > 0 ? 'blocked' : 'idle'} spread={5} />
        <For each={props.floating}>
          {(entry) => (
            <FloatingText
              tone={entry.tone}
              drift={entry.drift}
              onDone={() => props.onFloatingDone(entry.id)}
            >
              {entry.text}
            </FloatingText>
          )}
        </For>
      </HudRegion>

      <HudRegion anchor="bottom-left">
        <EventFeed events={props.feed} limit={4} />
      </HudRegion>

      <HudRegion anchor="bottom-center" interactive align="center">
        <HotBar label="Abilities">
          <AbilitySlot
            name="Jump"
            keybind="Space"
            active={!props.state.grounded}
            description="Air control is partial: a jump is a commitment."
          />
          <AbilitySlot name="Scan" keybind="Q" disabled description="Not wired up yet." />
        </HotBar>
      </HudRegion>
    </HudLayer>
  );
};
