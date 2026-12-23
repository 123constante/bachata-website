// The front door's look for a part drawn inside another page (the public claim card, the owner's list): its own chunk, so with the
// switch off neither page loads look.css. The card and the list stay the real parts; only this wrapper carries the root class.
import type { ReactNode } from 'react';
import './look.css';

export default function DoorLook({ className = '', children }: { className?: string; children: ReactNode }) {
  return <div className="org-door"><div className={`d-part ${className}`}>{children}</div></div>;
}
