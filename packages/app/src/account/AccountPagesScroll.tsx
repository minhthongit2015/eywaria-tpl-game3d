import { AccountPagesRoute } from '@eywaria-libs/ui-integrations/account-menu';
import { Box } from '@eywaria-libs/ui-library';
import type { JSX } from 'solid-js';

/**
 * The component of the `/account/*` route: the shared account pages (sign-in, register, forgot and reset
 * password, verify email, confirm email change, profile, provider return) in this game's theme.
 *
 * The page of a game never scrolls (`styles/main.css` fixes the body to the viewport so a drag is input),
 * so the account pages scroll inside their own box: a register form is taller than a phone in landscape.
 */
export function AccountPagesScroll(): JSX.Element {
  return (
    <Box sx={{ height: '100%', overflowY: 'auto' }}>
      <AccountPagesRoute />
    </Box>
  );
}
