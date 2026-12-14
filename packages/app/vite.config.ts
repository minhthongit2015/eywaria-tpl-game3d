import { defineConfig, type Alias } from 'vite';
import solid from 'vite-plugin-solid';
import { getUiLibraryAliases } from '@eywaria-libs/ui-library/aliases';
import { getUiPrebuiltAliases } from '@eywaria-libs/ui-prebuilt/aliases';
import {
  eywariaLibrarySourceAliases,
  isBundledDev,
  resolveDevServerPort,
} from '@eywaria-libs/eywarian-vite';
import { iconsRolldownOptimizerPlugin } from '@eywaria-libs/icons/vite';

export default defineConfig({
  // Bundle in dev too: a few chunks instead of one request per library source
  // file, with hot reload kept. `isBundledDev` has the measurements and the
  // `EYWARIA_UNBUNDLED_DEV=1` way back.
  experimental: { bundledDev: isBundledDev() },
  plugins: [solid()],
  resolve: {
    // One copy of the reactive runtime. Two SolidJS instances share no reactive
    // graph, so the app renders once and then stops updating — and two copies
    // of the router lose the route context entirely.
    dedupe: ['solid-js', '@solidjs/router'],

    // Only the libraries' own internal specifiers. `@eywaria-libs/ui-library`
    // and `@eywaria-libs/ui-prebuilt` are workspace links whose `exports` maps
    // already point a workspace consumer at `src` through the `development`
    // condition, so the package names need no alias here and each package
    // locates its own source.
    //
    // Pointing these at `dist/` instead, as this config used to, buys nothing
    // and costs a great deal: every edit inside a library needs a rebuild
    // before the app can see it, a rebuild republishes whatever else is
    // uncommitted in that library, and any subpath without a matching alias
    // entry falls through to a second copy of the package — which surfaces as
    // `useTheme must be used within a ThemeProvider` from a component that is
    // plainly inside one.
    // The package names are aliased too, not just the libraries' internal
    // specifiers. Without them a production build takes the `import` branch of
    // each `exports` map and reads `dist/` — which for these libraries is not
    // built, so `vite build` fails to resolve `@eywaria-libs/ui-library`
    // outright. The helper emits an anchored pair per package rather than one
    // bare string, which is what stops a prefix match from swallowing the
    // subpaths the comment above warns about.
    alias: [
      ...eywariaLibrarySourceAliases(undefined, import.meta.url),
      ...Object.entries({
        ...getUiLibraryAliases(),
        ...getUiPrebuiltAliases(),
      }).map(([find, replacement]): Alias => ({ find, replacement })),
    ],
  },
  optimizeDeps: {
    // Served from source, not prebundled: these are the workspace libraries
    // being edited alongside the app, and prebundling them is what would
    // reintroduce the rebuild step.
    exclude: ['@eywaria-libs/ui-library', '@eywaria-libs/ui-prebuilt'],

    // Every third-party package those excluded libraries reach for. An excluded
    // package is served from source, so the optimizer's first scan never walks
    // into it; those dependencies would otherwise appear only when a lazy route
    // first imports one, at which point the optimizer re-bundles mid-session and
    // rotates every chunk hash, and requests already in flight 404.
    include: [
      '@eywaria-libs/ui-library > @monaco-editor/loader',
      '@eywaria-libs/ui-library > dompurify',
      '@eywaria-libs/ui-library > marked',
      '@eywaria-libs/ui-library > fflate',
      '@eywaria-libs/ui-library > pdfjs-dist',
      '@eywaria-libs/icons > solid-icons/bi',
      '@eywaria-libs/icons > solid-icons/fi',
    ],

    rolldownOptions: {
      plugins: [iconsRolldownOptimizerPlugin],
    },
  },
  server: {
    // 4250, from this template's reserved block in `ports.json` at the
    // container root: every package there owns ten ports. Not 3000 (the
    // Eywaria webapp) and no longer 4300, which six things claimed at once.
    // `strictPort` matters as much as the number - without it Vite walks
    // quietly to the next free port, which lands in a neighbour's block.
    port: resolveDevServerPort(4250),
    strictPort: true,
    host: '0.0.0.0',
  },
  // 4251, the next number in the block: `vite preview` of the built `dist`, on every interface like the dev server.
  preview: {
    port: resolveDevServerPort(4251),
    strictPort: true,
    host: '0.0.0.0',
  },
  build: {
    outDir: 'dist',
    // Sourcemaps ship because a minified stack from a player's device is the
    // only diagnostic a browser game gets, and the file is not served unless a
    // devtools session asks for it.
    sourcemap: true,
    rollupOptions: {
      output: {
        // Babylon is the largest dependency by far and changes on its own
        // schedule; splitting it keeps a gameplay patch from invalidating it
        // in every player's cache. The chunk is matched by path rather than by
        // package name because the engine is imported by deep module path.
        //
        // `advancedChunks`, not `manualChunks`: Vite 8 bundles with rolldown,
        // whose output options replaced the rollup spelling - the old one type
        // -checks nowhere and silently stops splitting anything.
        advancedChunks: {
          groups: [{ name: 'babylon', test: /@babylonjs/ }],
        },
      },
    },
  },
});
