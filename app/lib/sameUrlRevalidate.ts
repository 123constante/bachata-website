import type { ShouldRevalidateFunctionArgs } from "react-router";

// The ticket view AND the top nav search overlay (src/components/nav search, flag navV2) push a
// same-URL history entry and close with history.back().
// Without this, that POP re-runs the route loader (.data fetch) and flashes the
// NavigationSplash. A same-URL navigation with no form submit has nothing new to load (P265).
// A later useRevalidator().revalidate() on these routes is a no-op (same URL, no form); add an exception here if one is ever needed.
export function sameUrlNoRevalidate(args: ShouldRevalidateFunctionArgs): boolean {
  if (!args.formMethod && args.currentUrl.href === args.nextUrl.href) return false;
  return args.defaultShouldRevalidate;
}
