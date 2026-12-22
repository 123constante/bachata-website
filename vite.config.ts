import { type Plugin, defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import { reactRouter } from "@react-router/dev/vite";
import path from "path";
import { classifyChunk, vendorChunkCycleGuard } from "./vite.chunks";
import { fileBytesPlugin } from "./vite.fileBytes";
import { cloudflare } from "@cloudflare/vite-plugin";
import { assetsHeadersFile } from "./workers/redirects";

// CF_WORKERS=1 adds the Cloudflare Workers plugin
// (worker = the React Router "ssr" environment, per the Cloudflare RR template).
const CF_WORKERS = process.env.CF_WORKERS === "1";
// lovable-tagger (componentTagger) is intentionally NOT restored under framework
// mode: it's a dev-only Lovable annotation, non-essential, and untested against
// the reactRouter() dev plugin. Re-add later behind a dev guard if wanted.

// The manualChunks classifier and its two package lists live in
// ./vite.chunks.ts -- extracted so tests/chunkClassifier.test.ts can call the
// classifier with real module ids. That file carries the full reasoning for
// each group (including the two wider rules that were measured and rejected);
// re-measure with the command in its header before editing either list.

// https://vitejs.dev/config/
export default defineConfig(({ isSsrBuild }) => ({
  // The going switch's preview-only override (src/lib/goingCheckin.ts) needs to
  // know a build is a Vercel PREVIEW. VERCEL_ENV is set by Vercel at build time
  // (production / preview / development); anywhere else it is "" and the switch
  // stays off. Same value in the client and server builds, so SSR and hydration agree.
  // VITE_ENABLE_GOING_PREVIEW (the per-build flag the preview tool passes) and VITE_ENABLE_GOING (the
  // production switch) are defined too so all reads become string literals and no import.meta.env object is inlined.
  define: {
    "import.meta.env.VITE_VERCEL_ENV": JSON.stringify(process.env.VERCEL_ENV ?? ""),
    "import.meta.env.VITE_ENABLE_GOING_PREVIEW": JSON.stringify(process.env.VITE_ENABLE_GOING_PREVIEW ?? ""),
    "import.meta.env.VITE_ENABLE_GOING": JSON.stringify(process.env.VITE_ENABLE_GOING ?? ""),
    "import.meta.env.VITE_TICKET_PREVIEW_ORIGIN": JSON.stringify(process.env.VITE_TICKET_PREVIEW_ORIGIN ?? ""),
    // Client skew cookie (app/lib/clientSkewCookie.ts): Vercel sets these at build time.
    "import.meta.env.VITE_VERCEL_DEPLOYMENT_ID": JSON.stringify(process.env.VERCEL_DEPLOYMENT_ID ?? ""),
    "import.meta.env.VITE_VERCEL_SKEW_PROTECTION_ENABLED": JSON.stringify(process.env.VERCEL_SKEW_PROTECTION_ENABLED === "1" ? "1" : ""),
    "import.meta.env.VITE_ENABLE_CLIENT_SKEW_COOKIE": JSON.stringify(process.env.VITE_ENABLE_CLIENT_SKEW_COOKIE ?? ""),
    "import.meta.env.VITE_ENABLE_STALE_TAB_REFRESH": JSON.stringify(process.env.VITE_ENABLE_STALE_TAB_REFRESH ?? ""),
  },
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [
    // reactRouter() owns the React transform in framework mode. vitest cannot
    // load the RR plugin, so fall back to plugin-react-swc under VITEST.
    ...(CF_WORKERS && !process.env.VITEST ? [cloudflare({ viteEnvironment: { name: "ssr" } })] : []),
    // /assets/* immutable on Workers. Static assets are
    // served before the Worker runs, so the vercel.json /assets rule is written
    // out as a Cloudflare `_headers` file (client build only, CF only).
    ...(CF_WORKERS && !process.env.VITEST
      ? [
          {
            name: "cf-assets-headers",
            applyToEnvironment: (env) => env.name === "client",
            generateBundle() {
              this.emitFile({ type: "asset", fileName: "_headers", source: assetsHeadersFile() });
            },
          } satisfies Plugin,
        ]
      : []),
    process.env.VITEST ? react() : reactRouter(),
    // Fails the build on a static import cycle through a vendor chunk (#747);
    // see vite.chunks.ts. The server build is one chunk, so it never trips there.
    vendorChunkCycleGuard(),
    // `./x.ttf?bytes` -> base64 string literal (vite.fileBytes.ts). The OG card
    // fonts ride inside the SERVER bundle this way, so rendering a card needs no
    // network round trip (incident 2026-11-04). Also registered in vitest.config.ts.
    fileBytesPlugin(),
    // SERVER BUILD ONLY. react-router-dom is a pure re-export shim in React Router 7
    // (every name this app imports from it also exists in react-router). Left external,
    // its CommonJS entry require()s react-router/dom, whose CJS file
    // (dist/development/dom-export.js) Vercel's file tracing stopped including on
    // 2026-10-06 ~12:20 UTC: every SSR route then crashed with "Cannot find module".
    // Aliasing it away removes that require from the traced graph. Proven on a preview of
    // the last-good commit (4 of 5 key routes 200, no dom-export errors in the logs).
    // Safe to delete once Vercel's tracing is confirmed fixed.
    // It is a plugin rather than a resolve.alias entry so that block stays the plain
    // "@"-only literal scripts/check-bundle-budget.mjs reads (its module walk covers the
    // CLIENT graph, which this never touches). Array form on purpose: that guard's
    // regex reads the first object-literal alias block in this file.
    {
      name: "ssr-alias-react-router-dom",
      config: (_config, env) =>
        env.isSsrBuild
          ? { resolve: { alias: [{ find: /^react-router-dom$/, replacement: "react-router" }] } }
          : undefined,
    },
  ],
  // DEV SERVER ONLY (no effect on `vite build`). Framework mode leaves optimizeDeps.entries
  // empty (RR's future.unstable_optimizeDeps is off) and there is no index.html, so Vite
  // ran no up-front dependency scan. It found deps one lazy route at a time, and each find
  // ("new dependencies optimized ... reloading") FULL-RELOADS every open page. On a cold
  // e2e server that reload hit whatever test was mid-flight: the dashboard-switch-r4 flake
  // ("Execution context was destroyed" / Infinity in expectNoHorizontalScroll) was the
  // reload that @radix-ui/react-dialog, cmdk & co. triggered as the sheet opened.
  // Scanning every client source file up front pre-bundles them all at server start.
  optimizeDeps: {
    entries: [
      "app/**/*.{ts,tsx}",
      "src/**/*.{ts,tsx}",
      "!**/*.test.{ts,tsx}",
      "!**/__tests__/**",
      "!**/*.d.ts",
    ],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      ...(CF_WORKERS ? { sharp: path.resolve(__dirname, "./workers/sharp-shim.ts") } : {}),
    },
  },
  // Under the Environment API (CF_WORKERS=1) the config runs once, so the
  // client-only chunk rules go on environments.client, not the shared build.
  ...(CF_WORKERS
    ? {
        environments: {
          client: {
            build: { manifest: true, rollupOptions: { output: { manualChunks: classifyChunk } } },
          },
        },
      }
    : {}),
  build: {
    sourcemap: "hidden",
    // What Vite 5 shipped by default (its "modules" target). Vite 7 defaults to
    // newer browsers, which would drop old phones. cssTarget follows this.
    target: ["es2020", "edge88", "firefox78", "chrome87", "safari14"],
    // Client-build manifest feeds scripts/check-bundle-budget.mjs (perf
    // programme, Pillar D): it walks the entry/route import graphs to enforce
    // first-load JS budgets in CI. Never emitted for the server build.
    manifest: !isSsrBuild && !CF_WORKERS,
    // Function-form manualChunks, CLIENT BUILD ONLY (the guard matters: the RR7
    // server build uses inlineDynamicImports, which any manualChunks breaks --
    // that conflict is why the old object-form config was removed). Pins the
    // stable heavy vendors into their own chunks so a route-code change doesn't
    // re-hash -- and so re-download -- framer-motion/query/supabase/sentry for
    // returning visitors.
    //
    // React core MUST be pinned too, as one chunk with react-dom + scheduler
    // (the lockstep trio -- never split them apart). Left unpinned, rollup fused
    // react into vendor-motion (verified in the build manifest: every chunk
    // imported vendor-motion just to reach useState), which silently dragged
    // framer-motion's ~44KB gz back into the first load of every page -- the
    // exact regression this config exists to prevent. The bundle-budget CI
    // check is the tripwire if this ever recurs.
    //
    // The 2026-08-14 request-count groups below (vendor-icons, vendor-ui,
    // vendor-ui-modal) trade AGAINST that cache-hit argument, and the trade is
    // deliberate rather than overlooked. A single Radix patch inside a routine
    // dependabot batch now re-hashes the whole vendor-ui chunk where it used to
    // re-hash one tiny per-package chunk, and adding one icon re-hashes all of
    // vendor-icons. It is still the right side of the trade while Vercel meters
    // edge REQUESTS and this account is well over allowance on them while
    // comfortable on bytes: the re-download is paid once per deploy by
    // returning visitors, the request count is paid by every visitor on every
    // page. Revisit if that ratio ever inverts. .github/dependabot.yml holds
    // majors of these packages out of the weekly batch for the same reason it
    // already held the older tuned chunks.
    ...(!isSsrBuild && !CF_WORKERS
      ? {
          rollupOptions: {
            output: {
              manualChunks: classifyChunk,
            },
          },
        }
      : {}),
  },
}));
