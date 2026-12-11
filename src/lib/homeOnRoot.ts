// HOME_ON_ROOT (city-home slice 1a): with the server env switch on, "/" on www
// (and apex / *.vercel.app) serves the London home page itself instead of a 307
// to /city/london-gb. Default OFF = exactly the old redirect.
//
// The switch is a SERVER env var. It reaches the client through the root
// loader's data (app/root.tsx), the one channel that is on every document and
// never revalidates; Root hands it to CityProvider as a prop (first render,
// server and client alike) and records it here for routes/index.tsx's
// clientLoader, which runs outside React.

/** The city "/" serves when the switch is on. */
export const HOME_ROOT_CITY_SLUG = "london-gb";

/** Server env switch, read at call time. Default OFF. */
export function homeOnRootEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.HOME_ON_ROOT === "true";
}

let clientHomeOnRoot = false;

/** Root records the root loader's answer on the client (host is fixed per page load). */
export function noteHomeOnRoot(on: boolean): void {
  clientHomeOnRoot = on;
}

/** Client side: did this document's root loader say "/" is the home page? */
export function homeOnRootOnClient(): boolean {
  return clientHomeOnRoot;
}
