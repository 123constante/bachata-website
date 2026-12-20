import { startTransition } from "react";
import { hydrateRoot } from "react-dom/client";
import { HydratedRouter } from "react-router/dom";
import { initWebVitals } from "@/lib/webVitals";
import { attemptChunkReloadOnce, isOptionalAssetPreloadError } from "@/lib/staleChunk";
import { scheduleDecorativeFonts } from "@/lib/decorativeFonts";
import { setClientSkewCookie } from "./lib/clientSkewCookie";
import { captureEntryReferrer } from "@/lib/entryReferrer";
import { flags } from "@/lib/featureFlags";
import { captureRefCode } from "@/lib/refCode";

// Carries over EVERY browser-only side effect from src/main.tsx (the SPA entry,
// dead on this branch). Dropping any of these is a silent regression:

// - async Google-Fonts loader — decorative fonts (Cormorant/Bebas/etc.)

if (typeof window !== "undefined") {
  // Before hydration, so every later lazy-chunk fetch is pinned to this deployment.
  setClientSkewCookie({
    enabled: import.meta.env.VITE_VERCEL_SKEW_PROTECTION_ENABLED === "1",
    deploymentId: import.meta.env.VITE_VERCEL_DEPLOYMENT_ID,
    flagOn: import.meta.env.VITE_ENABLE_CLIENT_SKEW_COOKIE === "true",
  });

  // src/main.tsx also calls this, but it is dead in production; this is the live entry.
  if (flags.referrerCapture) captureEntryReferrer();

  // src/main.tsx also calls this, but it is dead in production; this is the live entry.
  if (flags.refCapture) captureRefCode(window.location.search);

  window.addEventListener("vite:preloadError", (ev) => {
    if (isOptionalAssetPreloadError(ev)) {
      // Optional asset (face detector); its caller handles the failure.
      ev.preventDefault();
      return;
    }
    // Offline a reload only lands on the browser offline page; the caller shows its own Try again.
    if (navigator.onLine === false) return;
    attemptChunkReloadOnce();
  });

  if ("scrollRestoration" in window.history) {
    window.history.scrollRestoration = "manual";
  }

  // Initialize web performance monitoring on idle.
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(initWebVitals, { timeout: 3000 });
  } else {
    // `in window` narrows this branch to never; plain setTimeout is the same timer.
    setTimeout(initWebVitals, 2000);
  }

  scheduleDecorativeFonts();
}

startTransition(() => {
  hydrateRoot(document, <HydratedRouter />, {
    // Surface hydration mismatches with their component stack instead of the
    // opaque "Switched to client rendering" — routed to the console (and Sentry
    // captures console.error in prod) so SSR-safety regressions are diagnosable.
    onRecoverableError(error, errorInfo) {
      // eslint-disable-next-line no-console
      console.error("[hydration]", (error as Error)?.message, errorInfo?.componentStack);
    },
  });
});
