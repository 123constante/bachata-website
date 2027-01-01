import type { ReactNode } from 'react';
import sheet from './cream.css?raw';

/**
 * cream.css is the frozen mockup sheet: its top lines restyle html, body and every p, and it asks Google for the font.
 * Only its `.dc` rules (the sign-up screens) may reach the live site, so they are cut out of it here.
 */
export const creamRules = (css: string): string => css.slice(css.indexOf('\n.dc{'), css.indexOf('\n.me p{'));
const RULES = creamRules(sheet);

/** One cream screen over the whole page. `locked`: a save is running, so nothing in it can be pressed or typed. */
export const CreamPage = ({ children, locked = false, testId }: { children: ReactNode; locked?: boolean; testId?: string }) => (
  <div className="cream-page" data-testid={testId}>
    <style>{RULES}</style>
    <div className="dc"><fieldset className="cream-lock" disabled={locked} aria-busy={locked}>{children}</fieldset></div>
  </div>
);
