import { AccountsRouterBridge } from '@eywaria-libs/ui-integrations/account-menu';
import { useLocation, useNavigate, type RouteSectionProps } from '@solidjs/router';
import type { JSX } from 'solid-js';

/**
 * The `root` of this game's router: the one place the router tells the account mount where it is
 * (`AccountsRouterBridge`, rendered inside the router).
 *
 * It is the router's root and not a part of `AccountEntry` because the entry lives in the game's own
 * route and is gone while an account page is on screen - and that is exactly when the mount needs to follow it.
 */
export function AccountRouterRoot(props: RouteSectionProps): JSX.Element {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <AccountsRouterBridge pathname={location.pathname} onNavigate={(href) => navigate(href)} />
      {props.children}
    </>
  );
}
