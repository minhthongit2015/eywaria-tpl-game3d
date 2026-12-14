import { MultiAccountApp } from '@eywaria-libs/ui-integrations/account-menu';
import { loadBrowserClientHost } from '@eywaria-tpl-game3d/client';
import { eywariaTplGame3dEywarianDef } from '@eywaria-tpl-game3d/eywarian';
import { createResource, Show, type JSX } from 'solid-js';
import { LOCAL_TENANT } from './LOCAL_TENANT';

/**
 * Several accounts at once, for the whole game: one client per signed-in account of this
 * browser (switch, add another, sign out one or all, remembered across reloads and tabs), each with
 * this game's definition registered. The storage namespace is the game's own id, because
 * local storage is shared by every page of an origin.
 *
 * `sessionRequired={false}`: this game works with no account and no server, so the mount only
 * provides the accounts and the menu's context and never holds the game behind a session. The account
 * pages are the `/account/*` route (`AccountPagesRoute`), and `AccountRouterRoot` tells the mount where
 * the router is. The router sits inside `AppRoot`, below this mount, so no `pathname` or `onNavigate`
 * is passed.
 *
 * The host comes from `loadBrowserClientHost`, a function awaited here before the provider renders (a SolidJS
 * provider cannot await): the children appear once the host is ready, as they did when the module awaited it.
 */
export function AccountsRoot(props: { readonly children: JSX.Element }): JSX.Element {
  const [host] = createResource(loadBrowserClientHost);
  return (
    <Show when={host()}>
      {(resolved) => (
        <MultiAccountApp
          host={resolved()}
          definition={eywariaTplGame3dEywarianDef}
          clientId={eywariaTplGame3dEywarianDef.id}
          tenant={LOCAL_TENANT}
          sessionRequired={false}
          checkingLabel="Checking your session..."
        >
          {props.children}
        </MultiAccountApp>
      )}
    </Show>
  );
}
