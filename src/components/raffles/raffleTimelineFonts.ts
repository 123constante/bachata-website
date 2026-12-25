/** Bricolage Grotesque for the raffle screens' Timeline look, as one stylesheet link added once. Not render-blocking. */
const HREF = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700;12..96,800&display=swap';

export function loadRaffleTimelineFonts(): void {
  if (typeof document === 'undefined' || document.querySelector(`link[href="${HREF}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = HREF;
  document.head.appendChild(link);
}
