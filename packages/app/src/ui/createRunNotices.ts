import { createSignal, type Accessor } from 'solid-js';
import type { GameEvent } from '@eywaria-libs/ui-prebuilt/patterns/game';
import type { RunEvent } from '@eywaria-tpl-game3d/core';
import type { FloatingEntry } from './RunHud';

/** Feed entries kept on screen. Older ones are noise, not history. */
const MAX_FEED_ENTRIES = 5;
/** Below this impact speed a landing is worth telling the player about. */
const HARD_LANDING_NOTICE_SPEED = -20;

export interface RunNotices {
  readonly floating: Accessor<FloatingEntry[]>;
  readonly feed: Accessor<GameEvent[]>;
  /** Converts one tick's run events into what the player should see about them. */
  consume(events: readonly RunEvent[]): void;
  /** Drops a floating entry once its animation has finished. */
  dismissFloating(id: number): void;
}

/**
 * The transient presentation state a run produces: floating numbers and a feed.
 *
 * Separate from the screen because this is a projection with its own rules -
 * which events deserve a number, which deserve a line, how many lines survive -
 * and none of those rules are about layout. It is also the piece worth testing
 * on its own, which is impossible while it lives inside a component that needs a
 * renderer to exist.
 *
 * Nothing here is authoritative: the run is the core's, and every entry below is
 * discardable the moment it scrolls away.
 */
export function createRunNotices(): RunNotices {
  const [floating, setFloating] = createSignal<FloatingEntry[]>([]);
  const [feed, setFeed] = createSignal<GameEvent[]>([]);
  let floatingId = 0;
  let feedId = 0;

  const pushFloating = (text: string, tone: FloatingEntry['tone']) => {
    const id = ++floatingId;
    // Spread the burst so five collections in a row do not stack into one
    // illegible column.
    setFloating((previous) => [...previous, { id, text, tone, drift: ((id % 5) - 2) * 24 }]);
  };

  const pushFeed = (text: string, tone: GameEvent['tone']) => {
    setFeed((previous) =>
      [{ id: `${++feedId}`, text, tone }, ...previous].slice(0, MAX_FEED_ENTRIES),
    );
  };

  return {
    floating,
    feed,
    dismissFloating(id) {
      setFloating((previous) => previous.filter((entry) => entry.id !== id));
    },

    consume(events) {
      for (const event of events) {
        switch (event.kind) {
          case 'collect':
            pushFloating(`+${event.value}`, event.combo >= 3 ? 'crit' : 'damage');
            if (event.combo >= 3) pushFeed(`Combo x${event.combo}`, 'positive');
            break;
          case 'hit':
            pushFloating(`-${event.amount}`, 'heal');
            pushFeed('Clipped by a drone', 'negative');
            break;
          case 'land':
            if (event.impactSpeed < HARD_LANDING_NOTICE_SPEED) {
              pushFeed('Hard landing', 'warning');
            }
            break;
          case 'cleared':
            pushFeed('Every shard recovered', 'positive');
            break;
          case 'failed':
            pushFeed(event.reason === 'time' ? 'Out of time' : 'Integrity lost', 'negative');
            break;
          default:
            break;
        }
      }
    },
  };
}
