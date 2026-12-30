// What the drawn gift screens cannot take as props, handed to them by screens/GiveStates.
import { createContext, useContext, type ReactNode } from 'react';

type Extra = { note?: ReactNode; card?: boolean; phone?: string; setPhone?: (v: string) => void; badPhone?: boolean; busy?: boolean; onBack?: () => void };
export const GiveExtra = createContext<Extra>({});
export const Note = () => <>{useContext(GiveExtra).note}</>;
/** `card`: a block on the dashboard (edge to edge, as the pick-again card) instead of a whole page. */
export const Frame = ({ children }: { children: ReactNode }) => (useContext(GiveExtra).card
  ? <section className="rtl-d rtl-pa" style={{ margin: '-12px -12px 16px' }}>{children}</section>
  : <main className="rtl-d rtl-cc">{children}</main>);
