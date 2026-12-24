// The cream /auth box's heading, by where the sign-in returns to. Leaf module: literal paths, no imports.
const TICKETS = /^\/(account\/my-tickets|app\/tickets)(\/|$)/;
const ORGANISER = /^\/(account\/(o|p3|new)|add-events|start-organiser)(\/|$)/;
const ACCOUNT = /^\/(account|app)(\/|$)/;

export function signInDoorTitle(returnTo: string | null | undefined): string {
  const path = (returnTo ?? '').split(/[?#]/)[0].toLowerCase();
  if (TICKETS.test(path)) return 'See your tickets';
  if (ORGANISER.test(path)) return 'Organiser pages';
  if (ACCOUNT.test(path)) return 'Open your account';
  return 'Enter your email';
}
