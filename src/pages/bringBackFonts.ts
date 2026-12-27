const HREF = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,800&family=Inter+Tight:wght@400;700&display=swap';

/** The reminder screens' two fonts (bringBack.css), as one stylesheet link added once. Not render-blocking. */
export function loadBringBackFonts(): void {
  if (document.querySelector(`link[href="${HREF}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = HREF;
  document.head.appendChild(link);
}
