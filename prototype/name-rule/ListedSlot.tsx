// Drawing only: stands where the Dancers page will ask "is this person signed in, and is their profile finished?".
import type { ReactNode } from 'react';
import { ListedLine, NotListedCard } from './NotListedCard';
import { scene } from './stub';

export function ListedSlot({ children }: { children: ReactNode }) {
  const v = scene.viewer;
  if (v.kind === 'unfinished') return <NotListedCard missing={v.missing} nameTooShort={v.nameTooShort} href="/finish-profile?returnTo=%2Fdancers" />;
  if (v.kind === 'listed') return <ListedLine firstName={v.firstName} fresh={v.fresh} href="/dancers/p1" />;
  return <>{children}</>;
}
