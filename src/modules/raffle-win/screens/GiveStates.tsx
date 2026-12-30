// The drawn gift screens (GiveScreens, kept as drawn) plus their extra states, data and variants.
import type { ReactNode } from 'react';
import { CantComeWithFriend as Cant, FriendNumber as Num, FriendOffer as Offer, GateWithFriend as Gate, GiveGone as Gone, GiveSend as Send, GiveWaiting as Waiting, KeepMeIn as Keep, WonWithFriend as Won } from './GiveScreens';
import { GiveExtra } from '../give/giveExtra';
import { winExpiryOn } from '../model';
export { GiveDead, type DeadKind } from './GiveScreens';
const RETRY = 'That did not work. Try again.';
const Band = (p: { children: ReactNode }) => <div role="alert" className="band" style={{ overflowWrap: 'anywhere' }}>{p.children}</div>;
const Off = (p: { busy?: boolean; children: ReactNode }) => <fieldset role="presentation" disabled={!!p.busy} style={{ display: 'contents' }}>{p.children}</fieldset>;
const Id = (p: { id: string; children: ReactNode }) => <div data-testid={p.id} style={{ display: 'contents' }}>{p.children}</div>;
type F = () => void;
export const GiveSend = ({ failed, byHand, busy, ...p }: { night?: string; failed?: boolean; byHand?: string | null; busy?: boolean; onWhatsApp: F; onCopy: F; onBack: F }) => (
  <GiveExtra.Provider value={{ note: failed ? (p.night ? null : <Band>We could not make the link. Try again.</Band>) : byHand && <Band>Copy this link: {byHand}</Band> }}>
    <Send {...p} failed={failed && !!p.night} onWhatsApp={busy ? undefined : p.onWhatsApp} onCopy={busy ? undefined : p.onCopy} />
  </GiveExtra.Provider>);
export const CantComeWithFriend = ({ failed, busy, onBack, ...p }: { night: string; title: string; failed?: boolean | 'unsure'; busy?: boolean; onGive: F; onBack?: F; onKeep: F }) => (
  <GiveExtra.Provider value={{ note: failed && <Band>{failed === 'unsure' ? 'We could not check if that saved. Try again.' : 'That did not save. Your ticket still works. Try again.'}</Band> }}>
    <Off busy={busy}><Cant {...p} onBack={onBack ?? null} /></Off>
  </GiveExtra.Provider>);
export const GiveWaiting = ({ failed, busy, ...p }: { busy?: boolean; failed?: boolean; onAgain: F; onCancel: F }) => (
  <GiveExtra.Provider value={{ note: failed && <p role="alert" style={{ margin: '10px 0 0' }}>{RETRY}</p> }}>
    <Id id="give-waiting"><Off busy={busy}><Waiting {...p} /></Off></Id>
  </GiveExtra.Provider>);
export const GiveGone = ({ card, ...p }: { friend: string; night: string; card?: boolean; onHome: F }) => <GiveExtra.Provider value={{ card }}><Gone {...p} /></GiveExtra.Provider>;
export const FriendOffer = ({ failed, busy, ...p }: { from: string; signedOut?: boolean; failed?: boolean; busy?: boolean; onAccept: F; onNo: F }) => (
  <GiveExtra.Provider value={{ note: failed && <Band>{RETRY}</Band> }}><Offer {...p} onAccept={busy ? undefined : p.onAccept} /></GiveExtra.Provider>);
export const GateWithFriend = (p: { signInHref: string; onSignIn: F; onGive: F }) => <Id id="win-gate"><Gate {...p} /></Id>;
export const WonWithFriend = (p: { daysLeft: number | null; onChoose: F; onGive: F }) => <Id id="win-won"><Won {...p} daysLeft={winExpiryOn() ? p.daysLeft : null} /></Id>;
export const PickGiveLink = (p: { onGive: F }) => (
  <button type="button" onClick={p.onGive} style={{ minHeight: 48, width: '100%', background: 'none', border: 0, color: '#f7ecd9', fontWeight: 700, textDecoration: 'underline' }}>Can&rsquo;t use it? Give it to a friend</button>);
export const FriendNumber = ({ phone, onPhone, problem, busy, onBack, onContinue }: { phone: string; onPhone: (v: string) => void; problem?: 'failed' | 'bad_phone' | null; busy?: boolean; onContinue: F; onBack: F }) => (
  <GiveExtra.Provider value={{ phone, setPhone: onPhone, badPhone: problem === 'bad_phone', busy, onBack, note: problem && <p role="alert" className="m-0 text-[15px] font-semibold text-[#ffc27a]">{problem === 'bad_phone' ? 'That number does not look right. Check it and try again.' : RETRY}</p> }}>
    <Num onContinue={onContinue} />
  </GiveExtra.Provider>);
export const KeepMeIn = ({ failed, ...p }: { kept?: boolean; failed?: boolean; onKeep: F; onHome: F }) => <GiveExtra.Provider value={{ note: !p.kept && failed && <Band>{RETRY}</Band> }}><Keep {...p} /></GiveExtra.Provider>;
