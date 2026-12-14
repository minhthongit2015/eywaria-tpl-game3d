import {
  accountPagePath,
  DEFAULT_ACCOUNT_BASE_PATH,
  returnToOfAddress,
} from '@eywaria-libs/ui-integrations/account';
import { RETURN_PARAM } from './RETURN_PARAM';

/** Any origin: only used to read the pieces of a path, never to reach it. */
const PROBE_ORIGIN = 'http://app.invalid';

/**
 * The link to the sign-in page that brings the person back to `from` (a path of this application) afterwards.
 *
 * What the link carries is what the shared pages expect: a same-origin path in `?returnTo=`, checked here
 * by the kit's own `returnToOfAddress` (the page that receives the link checks it again). From an account
 * page the place to come back to is not that page - it is the one that page already returns to, or none,
 * which is the start. Wrapping the account page into its own `returnTo` grew the address on every click of
 * "Sign in" and lost the place the person was really on. From the start there is nothing to carry either.
 */
export function signInHrefFrom(from: string): string {
  const signIn = accountPagePath('sign-in');
  const place = placeToComeBackTo(from);
  return place === undefined || place === '/'
    ? signIn
    : `${signIn}?${RETURN_PARAM}=${encodeURIComponent(place)}`;
}

function placeToComeBackTo(from: string): string | undefined {
  const address = new URL(from, PROBE_ORIGIN);
  const onAccountPage =
    address.pathname === DEFAULT_ACCOUNT_BASE_PATH ||
    address.pathname.startsWith(`${DEFAULT_ACCOUNT_BASE_PATH}/`);
  return returnToOfAddress(
    onAccountPage
      ? address.search
      : `?${RETURN_PARAM}=${encodeURIComponent(`${address.pathname}${address.search}`)}`,
  );
}
