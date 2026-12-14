import {
  createBrowserSolidJSClientHost,
  type BrowserSolidJSClientHost,
} from '@eywaria/eywaria-client-solidjs';

/** The one host of this page, created by the first call. */
let host: Promise<BrowserSolidJSClientHost> | undefined;

/**
 * The page's one client host, and nothing this application invented.
 *
 * It used to be one forwarded line that passed no settings at all, so the endpoint fell through to the
 * library default - `wss://localhost:3000/ws`, over a scheme with no certificate behind it, with no way
 * for the application to say otherwise. Nothing reported it: the client simply reconnected forever.
 *
 * What replaced it is what every mature browser Eywarian converged on: one call. The per-account
 * runtime registry, the runtime transport policy fetch, the development message-security factory, the
 * `import.meta.env` reads and the local development endpoint all belong to the platform, so all of them
 * are `createBrowserSolidJSClientHost`. Pass an environment only if this application genuinely reads one
 * differently.
 *
 * The host does not open a client by itself. `BrowserAccountsProvider` (mounted around the application,
 * under `packages/app/src/account`) asks it for one client per account - the signed-in accounts of this
 * browser, switched, added and signed out from the account menu - and bootstraps the application's
 * definition into each. Nothing here calls `bootstrap`.
 *
 * A function the caller awaits, not a module-level `await`: the transport policy has to be adopted before the
 * first client is configured and a SolidJS provider cannot await, so `AccountsRoot` waits for it before it
 * renders the provider - but a module that awaits at its top level cannot be loaded lazily by a desktop dev
 * bundler (it wraps modules in plain functions: `SyntaxError: Unexpected reserved word`), and a function can.
 * Memoised, because the host is the page's one; a failed attempt is forgotten, so the next call tries again.
 */
export function loadBrowserClientHost(): Promise<BrowserSolidJSClientHost> {
  host ??= createBrowserSolidJSClientHost().catch((error: unknown) => {
    host = undefined;
    throw error;
  });
  return host;
}
