import { render } from 'solid-js/web';
import { AccountsRoot } from './account';
import { AppRoot } from './ui/AppRoot';
import './styles/main.css';

const host = document.getElementById('app');
if (!host) throw new Error('Missing #app host element');

/**
 * Registering with Eywaria is optional for playing.
 *
 * The game is fully playable offline; the connection adds remote control and
 * telemetry. The accounts provider is the one place a client is opened - one
 * per signed-in account of this browser, each with this game's definition
 * registered - and it is not awaited before the first paint, because a player
 * who cannot reach the server should still get a run.
 */
render(
  () => (
    <AccountsRoot>
      <AppRoot />
    </AccountsRoot>
  ),
  host,
);
