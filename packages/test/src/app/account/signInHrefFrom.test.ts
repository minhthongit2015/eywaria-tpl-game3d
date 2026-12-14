import { describe, expect, it, vi } from 'vitest';
import { signInHrefFrom } from '../../../../app/src/account/signInHrefFrom';

/*
  The kit's `/account` entry draws TSX pages and needs a renderer; this suite stays in Node like its
  siblings (the presentation layer holds no behaviour a Node suite cannot reach). So the three things the
  link takes from the kit are stood in for by what the kit documents them to do: the path of a page under
  `/account`, the base path, and `returnToOfAddress` - the `returnTo` of an address when it is a
  same-origin path, else nothing. The link's own logic is what is under test; the kit's behaviour is its own.
*/
vi.mock('@eywaria-libs/ui-integrations/account', () => ({
  DEFAULT_ACCOUNT_BASE_PATH: '/account',
  accountPagePath: (page: string) => `/account/${page}`,
  returnToOfAddress: (search: string) => {
    const requested = new URLSearchParams(search).get('returnTo');
    const sameOrigin =
      requested !== null && requested.startsWith('/') && !/^\/[/\\]/.test(requested);
    return sameOrigin ? requested : undefined;
  },
}));

/**
 * The sign-in link from three kinds of place. The third is the defect this file exists to catch: from an
 * account page the link wrapped that page into its own `returnTo`, and the address grew on every click.
 */
describe('signInHrefFrom', () => {
  it('from the start carries nothing: the shared pages go to the start anyway', () => {
    expect(signInHrefFrom('/')).toBe('/account/sign-in');
  });

  it('from a page with a query carries that page, whole, as a same-origin path', () => {
    const href = signInHrefFrom('/x?y=1');
    expect(href).toBe('/account/sign-in?returnTo=%2Fx%3Fy%3D1');
    expect(new URL(href, 'http://app.test').searchParams.get('returnTo')).toBe('/x?y=1');
  });

  it('from an account page does not nest: it carries the place that page already returns to', () => {
    const href = signInHrefFrom('/account/sign-in?returnTo=/a');
    expect(href).toBe('/account/sign-in?returnTo=%2Fa');
    expect(href.match(/returnTo/g)).toHaveLength(1);
    expect(signInHrefFrom(href)).toBe(href);
  });

  it('from an account page that returns nowhere carries nothing', () => {
    expect(signInHrefFrom('/account/sign-in')).toBe('/account/sign-in');
    expect(signInHrefFrom('/account/register?other=1')).toBe('/account/sign-in');
  });

  it('never carries a place outside this origin', () => {
    expect(signInHrefFrom('/account/sign-in?returnTo=//evil.test/a')).toBe('/account/sign-in');
    expect(signInHrefFrom('/account/sign-in?returnTo=https://evil.test/a')).toBe(
      '/account/sign-in',
    );
  });
});
