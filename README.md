# 3D Game Template

A browser 3D game, scaffolded as a five-package Eywarian workspace.

```
pnpm install
pnpm dev        # http://localhost:4250
pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build
```

Linting and formatting are owned once at the root — `eslint .` and `prettier` run over the whole
workspace from `eslint.config.mjs` / `.prettierrc`, so no package carries its own copy of either
config or its devDependencies. Only `build`, `typecheck`, and `test` fan out per package.

## The two structural decisions

### 1. The rules are not in the renderer

`@eywaria-tpl-game3d/core` owns the entire run as plain data plus pure functions —
`createRun(seed)`, `step(state, input)`, `advance(state, input, elapsedMs)`. It
reads no clock, no DOM, no unseeded random source, **and no camera**. A run is
completely described by its seed and its input sequence.

The camera exclusion is the one that is easy to get wrong in 3D. "Forward" means
whatever the player is looking along, so the input layer resolves a
camera-relative intent into world space (`toWorldMove` in `GameRoot.tsx`) and
hands the rules a world vector. A simulation that reads the camera cannot be
replayed from inputs alone and cannot run on a server that has no camera.

What that buys: replays via `replay(options, inputs)`, a deterministic test
suite that drives real rules without a browser, a server-authoritative variant
when cheating starts to matter, and jump arcs that do not change because a phone
dropped to 30fps.

### 2. Babylon.js is imported by deep module path only

```ts
import { Engine } from '@babylonjs/core/Engines/engine'; // ✅
import { Engine } from '@babylonjs/core'; // ❌ never
```

The barrel pulls the whole engine: a minimal playable boot measures **1,077 KB
brotli** through it against **229.8 KB** through deep paths — a 4.7x delivery
penalty for the same six symbols and the same scene. It is silent, because
nothing renders differently; only the download does. A barrel import here is a
defect, not a style choice.

## Packages

| Package | Owns |
| --- | --- |
| `app` | Vite entry, the Babylon scene, the SolidJS HUD, input resolution, phase screens |
| `core` | The 3D run simulation, arenas, settings, and the single exported `gameCoreAPI` |
| `eywarian` | `defineEywarian`, the materialized API the Eywaria server reaches, and this app’s handle on the ecosystem (agents, brains, tools, peers) |
| `client` | Eywaria transport, connection lifecycle, and definition registration |
| `test` | Every test in the workspace; no production package ships its own |

## Settings that follow the player

Settings sit behind `SettingsStorage`, which keeps nothing past the page by default. Once a person is
signed in, `preferencesSettingsStorage` keeps them in that person's own Eywaria store through
`preferencesKit` of `@eywaria-libs/data-kits` - a shared, versioned shape rather than one this game
writes again:

```ts
const store = await eywaria.store({ for: 'person' });
const { preferences } = await preferencesKit.open(store, { namespace: eywariaTplGame3dEywarianDef.id });
new GameCoreService({ settingsStorage: await preferencesSettingsStorage(preferences) });
```

`packages/test/src/core/preferencesSettingsStorage.test.ts` runs it over a bare LiteStore in memory
(`@eywaria-libs/data-kits/testing`). Inventories, profiles, friends and purchases have kits of their
own; see the library's README before writing one.

## What makes this a 3D game rather than a 3D-looking one

The branch is chosen by where the authoritative rules operate, not by the art.
Here they genuinely need three dimensions:

- Shards float at varying heights, so reaching one is a route decision.
- The overlap test is a **capsule against a sphere** — the player is a standing
  body, and a sphere test at the feet would refuse exactly the head-height shard
  the arena exists to place.
- Jump, gravity, terminal velocity, coyote time, and partial air control are all
  authoritative, so a landing can cost health.

Perspective visuals alone would not have justified this branch.

## The browser gives resources back on its own schedule

`createArenaScene` listens for `webglcontextlost`, because the GPU can revoke
the context on a tab switch or a driver reset. Everything the renderer draws is
derived from run state, so the scene is rebuildable — the shell pauses and
offers a retry rather than leaving a blank canvas. `GameShell` handles the other
half: a hidden tab or a blurred window pauses the run.

## Where to start editing

1. `packages/core/src/game/arenas.ts` — arenas are data; add one.
2. `packages/core/src/game/simulation.ts` — the rules. Change these and the
   tests tell you what broke.
3. `packages/app/src/babylon/createArenaScene.ts` — swap primitives for glTF
   meshes and PBR materials. Nothing else has to know.
4. `packages/app/src/ui/RunHud.tsx` — the HUD composition.

## What is deliberately not here

- **No asset pipeline.** The scene builds primitives so the template runs with
  zero binary files. Add `@babylonjs/loaders` and glTF/GLB with meshopt and KTX2
  when you have art; the manifest, decoder support, and texture ceilings are a
  per-project measurement.
- **No physics.** Babylon Physics V2 with `@babylonjs/havok` is the supported
  path when collision needs more than these queries. Starting there costs the
  determinism you have not needed yet.
- **No WebXR.** It is a Babylon feature away, but a tracked session is a
  different design problem than a fixed camera and deserves its own decision.

## Accounts

Several accounts can be signed in at once, through the shared account kit and nothing written here.
`AccountsRoot` (`packages/app/src/account`) mounts the shared `MultiAccountApp` around the game (`sessionRequired={false}`: the accounts and the menu's context, no gate); the shell
header's `AccountEntry` is the account menu (Profile, Sign out, Switch, Add account) for someone with an
account in this browser and a Sign in link for everyone else, so the game plays the same with no account
and no server. The sign-in, register, forgot and reset password, verify email, confirm email change,
profile and provider-return pages are drawn by the kit at `/account/*` (`AppRoot` renders `AccountPagesRoute` on it beside the game's route, and `AccountRouterRoot` tells the mount where the router is), and a sign-in returns to where it started. Opening the account pages leaves the game's route and unmounts it - the renderer, the input and the clock - so it abandons the run, as "Abandon run" does, and the player returns to the menu.
`account-access.json` records why the game never waits for a session.

## Registering with Eywaria

An Eywaria server admits only programs someone registered, and this one is an **app** eywarian: an
application people use. It holds no key — a bundle is not a place a secret can live — and reaches
the system only through a person who signs in to it, never further than that person. Its eywarian
id is the id its definition declares (`eywarian:<id>`), and it is the `clientId` its sign-in names.

It is declared in `eywaria.registration.json` at this project's root, with the origins its dev
server is reached at — set `eywarianId` to its definition's id and the origins to its ports when you
rename it. A native app (Capacitor, Tauri) lists its webview's origins; one with no browser origin
lists none.

- **Locally**, the development Eywaria server applies every manifest of the container on start;
  after a database reset or a new manifest, run
  `devhub run @eywaria/registry-cli eywaria-registry -- apply`.
- **Anywhere else**, run `eywaria-registry apply --endpoint <wss url>` signed in with your own key, or
  register it on the console's Eywarians page.

A sign-in from an origin it does not list is refused `EYWARIAN_ORIGIN_REFUSED`.

**Who can register: `"users": "owner-reach"`.** The manifest entry admits only the accounts its owner can reach: a person who registers on their own is refused at sign-in, and the sign-in and register pages ask the server whether registration is open for this app's `clientId`, so they show no Register link and the register form says it is closed. That is the right start for an app still being built, and nobody can sign up to it by accident. To let anyone create an account, set `"users": "any"` on the entry and run the `apply` above; the Register link, the form and the social "create account" buttons then appear with no change to the code.

## Users, permissions and data from Eywaria

Eywaria is its user system; it writes none of it. Every call is decided as the signed-in person AND
this app's layer, and the server refuses whatever they do not hold — so hiding a control the person
lacks (in a SolidJS app, `useCaller()` and `useEywarianAccess(id)` from
`@eywaria/eywaria-client-solidjs`) is a convenience, not the protection. Its tables come from its store:
`(await eywaria.store()).table(name, spec)` is the signed-in person's own; data every user shares
is in the app's, `eywaria.store({ for: 'app' })`. People see their access on every eywarian at the Eywaria console's
`/account/access`. The guide, with worked examples:
`eywaria/technical-docs/best-practices/eywarian-authoring.md` in the Pandora container.
