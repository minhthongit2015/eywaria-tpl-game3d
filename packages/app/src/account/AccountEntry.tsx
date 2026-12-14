import { AccountSwitcherMenu } from '@eywaria-libs/ui-integrations/account-menu';
import { useBrowserAccounts, useSessionPhase, SessionPhase } from '@eywaria/eywaria-client-solidjs';
import { buttonLinkPropsOf } from '@eywaria-libs/ui-prebuilt/infrastructure';
import { Button } from '@eywaria-libs/ui-library';
import { useLocation } from '@solidjs/router';
import { Show, type JSX } from 'solid-js';
import { signInHrefFrom } from './signInHrefFrom';

/**
 * The account affordance of the header's bar. Someone with an account in this browser gets the account
 * menu (the accounts, Switch, Add account, Profile, Sign out, Sign out of all accounts); a visitor with
 * none gets a Sign in link that returns them to this page. Neither is ever a wall: this game works
 * with no account and no server, so the entry is a link and the page stays usable either way.
 *
 * `useSessionPhase` is what keeps it honest when a session ends (it expired, was revoked, or was signed
 * out in another tab): the menu then offers the sign-in on that account instead of a stale profile.
 */
export function AccountEntry(): JSX.Element {
  const accounts = useBrowserAccounts();
  const phase = useSessionPhase();
  const location = useLocation();
  const known = () => accounts.accounts().length > 0 || phase() === SessionPhase.SIGNED_IN;
  return (
    <Show
      when={known()}
      fallback={
        <Button
          size="sm"
          variant="text"
          {...buttonLinkPropsOf(signInHrefFrom(`${location.pathname}${location.search}`))}
        >
          Sign in
        </Button>
      }
    >
      <AccountSwitcherMenu />
    </Show>
  );
}
