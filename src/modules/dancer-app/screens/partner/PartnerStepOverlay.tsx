import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import * as Dialog from '@radix-ui/react-dialog';
import { useAuth } from '@/hooks/useAuth';
import { diffDelta } from '../../api/delta';
import { toDancerError } from '../../api/errors';
import { dancerMessageUsUrl } from '../../api/messageUs';
import { saveMyDancerProfile } from '../../api/rpc';
import type { MyDancerEdit } from '../../api/types';
import { useMyDancerEdit, usePutMyDancerEdit } from '../../api/useMyDancerEdit';
import { PARTNER_KINDS_V3, partnerCanSave, partnerDelta, partnerDraftFrom, type PartnerDraftV3 } from '../onboarding/modelV3';
import { PosterPartner, PosterPartnerSheet } from '../onboarding/PosterSteps';
import { dropPhoneBack, usePhoneBack } from '../onboarding/usePhoneBack';
import '../../theme/gigPoster.css';
import '../onboarding/posterSignup.css';

/*
 * The sign-up partner step on top of any page: it reads the signed-in dancer's own profile, saves only the
 * partner fields, and owns its history entry (phone Back closes it). After a save it calls onSaved, otherwise
 * onClose; the parent unmounts it on either. The two cards are sign-up's own; only their footer is replaced,
 * because sign-up's always says "Continue" and its sheet has no error line.
 */

type Props = { start: 'question' | 'sheet'; backLabel: string; onSaved: (looking: boolean) => void; onClose: () => void };

const SAVE_ERROR = "Couldn\u2019t save. Try again.";
const HELP_URL = dancerMessageUsUrl('Hi! My dance partner answer would not save. Please can you help?');

const P = '.dancer-app[data-look="poster"].partner-step';
const CSS = `
${P} { position: fixed; inset: 0; z-index: 90; overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain; background: #f2eadb; outline: none; }
${P} .partner-step-page.partner-step-page { display: flex; flex-direction: column; box-sizing: border-box; width: 100%; max-width: 520px; min-height: 100%; margin: 0 auto; padding: 12px 18px 18px 16px; }
${P} .partner-step-page.sheet { padding-bottom: 0; }
${P} .partner-step-out { margin-left: auto; min-height: 44px; padding: 0 2px; border: 0; background: none; color: #151311; font-family: inherit; font-size: 14px; font-weight: 600; text-decoration: underline; cursor: pointer; }
${P} .poster-signup-mid.poster-signup-mid { flex: 1 0 auto; padding: 0; }
${P} .poster-signup-mid h1 { margin-top: 20px; }
${P} .poster-signup-mid > p:not(.partner-step-err) { line-height: 21.6px; }
${P} .poster-signup-foot:not(.partner-step-foot) { display: none; }
${P} .partner-step-foot.partner-step-foot { margin: auto 0 0; padding-top: 14px; }
${P} .poster-signup-mid .poster-signup-go { margin-top: 0; }
${P} .poster-signup-mid .poster-signup-why { text-align: left; }
${P} .partner-step-err.partner-step-err { margin: 4px 0; font-size: 14px; line-height: 18.9px; font-weight: 600; color: #b3200f; }
${P} .partner-step-card { flex: 1 0 auto; display: flex; flex-direction: column; margin: 4px -18px 0 -16px; padding: 10px 18px 18px; border-top: 2px solid #151311; border-radius: 22px 22px 0 0; background: #fffaf0; }
${P} .poster-signup-sheet { position: static; flex: 1 0 auto; max-width: none; width: 100%; margin: 0; padding: 0; border: 0; border-radius: 0; background: none; }
${P} .poster-signup-smid { flex: none; padding: 0; overflow: visible; }
${P} .poster-signup-smid .poster-signup-f { margin-bottom: 0; }
${P} .poster-signup-smid .poster-signup-chips { margin: 0; padding: 0; }
${P} .partner-step-card .partner-step-err { margin: 14px 0 4px; }
${P} .partner-step-help { display: flex; align-items: center; align-self: center; min-height: 44px; padding: 1px 6px; color: #6b645b; font-size: 14px; text-decoration: underline; }
`;

/** Saved answers as the draft. A kind the sheet no longer offers is dropped (it would count as a pick nobody can see); no year limits next to a role and kind is a saved "Any". */
const savedDraft = (p: MyDancerEdit): PartnerDraftV3 => {
  const d = partnerDraftFrom(p);
  const kinds = d.kinds.filter((k) => PARTNER_KINDS_V3.some((x) => x.value === k));
  const any = d.role !== null && d.kinds.length > 0 && (p.partner_years_min ?? null) === null && (p.partner_years_max ?? null) === null;
  return { ...d, kinds, years: any ? 'any' : d.years };
};

type FootProps = { label: string; why?: string | null; disabled: boolean; busy?: boolean; autoFocus?: boolean; onGo: () => void };
const Foot = ({ label, why, disabled, busy, autoFocus, onGo }: FootProps) => {
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (autoFocus) btn.current?.focus();
  }, [autoFocus]);
  return (
    <div className="poster-signup-foot partner-step-foot">
      <button ref={btn} type="button" className="poster-signup-go" data-testid="partner-step-go" disabled={disabled || busy} aria-busy={busy || undefined} aria-describedby="partner-step-why" onClick={onGo}>
        {busy ? <>Saving&hellip;</> : label}
      </button>
      <div id="partner-step-why" className="poster-signup-why" data-testid="partner-step-why">{why}</div>
    </div>
  );
};

const ErrorLine = () => <p role="alert" data-testid="partner-step-error" className="partner-step-err">{SAVE_ERROR}</p>;

const Step = ({ profile, start, top, onDone, onClose }: { profile: MyDancerEdit; start: Props['start']; top: ReactNode; onDone: (looking: boolean) => void; onClose: () => void }) => {
  const put = usePutMyDancerEdit();
  const [draft, setDraft] = useState<PartnerDraftV3>(() => ({ ...savedDraft(profile), ...(start === 'sheet' ? { answer: 'yes' as const } : {}) }));
  const [stage, setStage] = useState(start);
  const [closedSheet, setClosedSheet] = useState(false);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  // The sheet is aria-modal, so its error and Save are drawn inside it.
  const [sheet, setSheet] = useState<Element | null>(null);
  const card = useCallback((el: HTMLElement | null) => setSheet(el?.querySelector('[data-testid="partner-sheet"]') ?? null), []);

  const change = (next: PartnerDraftV3) => {
    setError(false);
    setDraft(next);
  };
  const show = (next: Props['start']) => {
    setError(false);
    setClosedSheet(next === 'question');
    setStage(next);
  };
  const send = async () => {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError(false);
    try {
      put(await saveMyDancerProfile(diffDelta(profile, partnerDelta(draft)), profile));
      onDone(draft.answer === 'yes');
    } catch {
      sending.current = false;
      setBusy(false);
      setError(true);
    }
  };

  if (stage === 'sheet') {
    const ready = partnerCanSave({ partnerKinds: draft.kinds, partnerRole: draft.role, partnerYears: draft.years });
    return (
      <div className="poster-signup partner-step-page sheet">
        {top}
        <div ref={card} className="partner-step-card">
          <PosterPartnerSheet draft={draft} busy={busy} onChange={(d) => !sending.current && change(d)} onClose={() => (start === 'sheet' ? onClose() : show('question'))} onSave={() => void send()} />
          {sheet && createPortal(
            <>
              {error && <ErrorLine />}
              {error && <a className="partner-step-help" data-testid="partner-step-help" href={HELP_URL} target="_blank" rel="noopener noreferrer">Message us on WhatsApp</a>}
              <Foot label={error ? 'Try again' : 'Save'} busy={busy} disabled={!ready} why={ready ? null : 'Pick a kind, their role and years dancing to save.'} onGo={() => void send()} />
            </>,
            sheet,
          )}
        </div>
      </div>
    );
  }
  const same = draft.answer === 'no' && profile.looking_for_partner === false;
  const why = draft.answer === null ? 'Pick an answer to save.' : same ? 'You are not looking now. Nothing to save.' : null;
  const go = () => (draft.answer === 'yes' ? show('sheet') : void send());
  return (
    <div className="poster-signup partner-step-page">
      {top}
      <div className="poster-signup-mid">
        <PosterPartner answer={draft.answer} busy={busy} onAnswer={(answer) => !sending.current && change({ ...draft, answer })} onContinue={go} />
        {error && <ErrorLine />}
        <Foot label={draft.answer === 'yes' ? 'Continue' : error ? 'Try again' : 'Save'} busy={busy} disabled={why !== null} why={why} autoFocus={closedSheet} onGo={go} />
      </div>
    </div>
  );
};

const PartnerStepOverlay = ({ start, backLabel, onSaved, onClose }: Props) => {
  const { user, isLoading } = useAuth();
  const q = useMyDancerEdit();
  const box = useRef<HTMLDivElement>(null);
  const left = useRef(false);
  /** Every way out: once only, and the extra history entry comes off first. */
  const leave = (then: () => void) => {
    if (left.current) return;
    left.current = true;
    dropPhoneBack(then);
  };
  const close = () => leave(onClose);
  usePhoneBack(true, close);

  const loadError = q.isError && !q.data ? toDancerError(q.error) : null;
  const nobody = (!isLoading && !user) || loadError?.code === 'no_profile';
  useEffect(() => {
    if (nobody) close();
  });
  if (nobody) return null;

  const top = (
    <div className="poster-signup-top">
      <button type="button" className="partner-step-out" data-testid="partner-step-back" onClick={close}>{backLabel}</button>
    </div>
  );
  return (
    <Dialog.Root open onOpenChange={(o) => !o && close()}>
      <Dialog.Portal>
        <Dialog.Overlay style={{ position: 'fixed', inset: 0, zIndex: 90, background: '#f2eadb' }} />
        <Dialog.Content
          ref={box}
          className="dancer-app partner-step"
          data-look="poster"
          data-testid="partner-step"
          aria-describedby={undefined}
          // Escape in the sheet is its Close.
          onEscapeKeyDown={(e) => {
            const sheetClose = box.current?.querySelector<HTMLElement>('[data-testid="partner-sheet-close"]');
            if (!sheetClose) return;
            e.preventDefault();
            sheetClose.click();
          }}
          onInteractOutside={(e) => e.preventDefault()}
        >
          <style>{CSS}</style>
          <Dialog.Title asChild><span className="sr-only">Dance partner</span></Dialog.Title>
          {q.data ? (
            <Step key={q.data.profile_id} profile={q.data} start={start} top={top} onDone={(looking) => leave(() => onSaved(looking))} onClose={close} />
          ) : (
            <div className="poster-signup partner-step-page">
              {top}
              <div className="poster-signup-mid">
                {loadError ? (
                  <>
                    <p role="alert" data-testid="partner-step-load-error" className="partner-step-err">{loadError.message}</p>
                    <Foot label="Try again" busy={false} disabled={q.isFetching} onGo={() => void q.refetch()} />
                  </>
                ) : (
                  <p role="status" data-testid="partner-step-loading">Loading your profile&hellip;</p>
                )}
              </div>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

export default PartnerStepOverlay;
