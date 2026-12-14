import type { Component } from 'solid-js';
import { Route, Router } from '@solidjs/router';
import { neonTheme } from '@eywaria-libs/design-systems/themes';
import { AppProvider } from '@eywaria-libs/ui-prebuilt/infrastructure';
import { AccountPagesScroll, AccountRouterRoot } from '../account';
import { GameRoot } from './GameRoot';

/**
 * The theme and the two places this game has: the game at `/`, and the shared account pages under
 * `/account/*` (sign-in, register, forgot and reset password, verify email, confirm email change, profile,
 * provider return), which draw their own full-page layout in this theme. A mailed link or a provider
 * return lands here, on the game, never on a not-found page.
 *
 * Opening the account pages leaves the game's route, which unmounts the game - its renderer, its keyboard
 * listeners and its clock - and abandons the run (`GameRoot`). The player comes back to the menu.
 *
 * The router's `root` (`AccountRouterRoot`) tells the account mount where the router is, on every route.
 */
export const AppRoot: Component = () => (
  <AppProvider colorMode="dark" lightTheme={neonTheme} darkTheme={neonTheme}>
    <Router root={AccountRouterRoot}>
      <Route path="/" component={GameRoot} />
      <Route path="/account/*" component={AccountPagesScroll} />
    </Router>
  </AppProvider>
);
