import type { ShouldRevalidateFunctionArgs } from "react-router";

// The ticket view pushes a same-URL history entry and closes with history.back().
// Without this, that POP re-runs the route loader (.data fetch) and flashes the
// NavigationSplash. A same-URL navigation with no form submit has nothing new to load (P265).
export function sameUrlNoRevalidate(args: ShouldRevalidateFunctionArgs): boolean {
  if (!args.formMethod && args.currentUrl.href === args.nextUrl.href) return false;
  return args.defaultShouldRevalidate;
}
