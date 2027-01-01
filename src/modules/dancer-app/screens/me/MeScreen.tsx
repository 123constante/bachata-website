import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { flags } from '@/lib/featureFlags';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { BUYER_ONBOARDING_ENABLED } from '@/lib/buyerOnboardingFlag';
import { POSTPAY_TICKETS_TAB_ENABLED } from '@/lib/postpayTicketsTabFlag';
import { Card, SummaryRow } from '@/modules/organiser/ui';
import { APP_ACCOUNT_SETTINGS_PATH } from '@/lib/accountRouting';
import { isEmail } from '@/modules/tickets/pickerModel';
import { mainAction, nextStepCopy, profileName, roleCityLine } from './model';
import { useMyDancerEdit } from '../../api/useMyDancerEdit';
import { ACCOUNT_SETTINGS_LABEL } from '../../copy/sharedCopy';
import { LinkRow, SectionTitle } from '../blocks';
import { QueryGate } from './ui';
import './posterMe.css';
import '../cream/me.css';
import { FeedbackScreen, InstallScreen, LinkScreen, MeHome, type LinkState } from '../cream/Me';
import { DANCER_LAYOUT_C_ENABLED } from '../home/layoutCFlag';
import { ACCOUNT_SETTINGS_PATH, SITE_HOME_PATH, detectPlatform, optionsRows, shareOrCopy, shareUrlFor } from '../options/optionsModel';
import { FEEDBACK_KIND_CHIPS, FEEDBACK_OFFLINE, FEEDBACK_THANKS, feedbackErrorCopy, sendDisabledReason } from '../options/feedbackModel';
import NoProfileWayOut from '../options/NoProfileWayOut';
import { unlinkConfirmLine } from '../tickets/AccountLinkPanel';
import { SENT_LINE, confirmAccountLink, fetchAccountLinks, linkErrorLine, linkedLine, requestAccountLink, unlinkAccount, type LinkedAccount } from '../../api/accountLink';
import { toDancerError } from '../../api/errors';
import { submitFeedback } from '../../api/rpc';
import type { FeedbackKind, MyDancerEdit } from '../../api/types';
import { trackDancerEvent } from '../../analytics/events';
import { loadGigPosterFonts } from '../../shell/gigPosterFlag';

/**
 * Layout C (brief dancer-layout-c-s2): Me carries the old Options rows under "Settings", in this
 * order. The rows themselves (labels, hrefs, organiser logic) are optionsRows; only the pick and the
 * order live here. Share my page and My page are on Home (slice S1); Sign out is in Account settings (S3).
 */
export const ME_SETTINGS_ORDER = ['account', 'areas', 'switch-organiser', 'feedback', 'help', 'install', 'terms', 'privacy'] as const;
type MeSettingsRowId = (typeof ME_SETTINGS_ORDER)[number];
export type MeSettingsRow = { id: MeSettingsRowId; label: string; href?: string; sublabel?: string };

export const meSettingsRows = (otherRoles: readonly string[]): MeSettingsRow[] => {
  const opts = optionsRows({ other_roles: [...otherRoles], is_active: true });
  return ME_SETTINGS_ORDER.map((id) => {
    if (id === 'account') return { id, label: ACCOUNT_SETTINGS_LABEL, href: ACCOUNT_SETTINGS_PATH };
    const r = opts.find((o) => o.id === id)!;
    return { id, label: r.label, href: r.href, sublabel: r.sublabel };
  });
};

/** The preview twin (TICKET_TEASER) draws these two rows as its locked ghosts; everything else stays live. */
export type MeSettingsGhost = (row: { id: 'feedback' | 'install'; label: string }) => ReactNode;

/** The preview Me's "Settings" head, its rows, then the "Back to the Bachata Calendar website" card. */
export const MeSettings = ({ otherRoles, ghost }: { otherRoles: readonly string[]; ghost: MeSettingsGhost }) => (
  <>
    <div data-testid="me-settings">
      <SectionTitle as="p" testId="me-settings-head" className="me-poster-h">Settings</SectionTitle>
      <Card className="me-poster-list">
        {meSettingsRows(otherRoles).map((row) => {
          const testId = `me-set-${row.id}`;
          if (row.id === 'feedback' || row.id === 'install') {
            return <div key={row.id} data-testid={testId} data-locked="true">{ghost({ id: row.id, label: row.label })}</div>;
          }
          return /^https?:/.test(row.href ?? '') ? (
            <LinkRow key={row.id} href={row.href} external label={row.label} testId={testId} />
          ) : (
            <LinkRow key={row.id} to={row.href} label={row.label} sublabel={row.sublabel} testId={testId} />
          );
        })}
      </Card>
    </div>
    <Card className="me-poster-back">
      <LinkRow to={SITE_HOME_PATH} label={<>&larr; Back to the Bachata Calendar website</>} testId="me-back-to-site" />
    </Card>
  </>
);

const TicketsEmailEntry = lazyWithRetry(() => import('../tickets/TicketsEmailEntry'));

type Page = 'me' | 'settings' | 'link' | 'feedback' | 'install';
/** Per page load: history state outlives a reload, and a reload must show Me again. */
const BOOT = Math.random();

/** Sub-pages are history entries on the same URL, so the phone's Back returns to Me. */
const useMePage = () => {
  const { pathname, search, state } = useLocation();
  const navigate = useNavigate();
  const s = (state as { cream?: { boot: number; page: Page } } | null)?.cream;
  const page: Page = s?.boot === BOOT ? s.page : 'me';
  useEffect(() => { window.scrollTo?.(0, 0); }, [page]);
  return {
    page,
    push: (next: Page) => navigate(`${pathname}${search}`, { state: { cream: { boot: BOOT, page: next } } }),
    back: () => navigate(-1),
    navigate,
  };
};

/** Typed text kept for this tab across leave, Back, reload and any failure; cleared only by a success. */
const useDraft = (key: string) => {
  const [value, setValue] = useState(() => {
    try { return sessionStorage.getItem(key) ?? ''; } catch { return ''; }
  });
  const set = useCallback((v: string) => {
    setValue(v);
    try { sessionStorage.setItem(key, v); } catch { /* private mode: memory only */ }
  }, [key]);
  return [value, set] as const;
};

/** The app's test and analytics hooks on the show-only home (its file is frozen, so they are set from here). */
const HOOKS: ReadonlyArray<[selector: string, testId: string]> = [
  ['.warn', 'me-paused'],
  ['.badge', 'me-card'],
  ['.badge .name', 'me-name'],
  ['.badge .role', 'me-role-city'],
  ['.meter span:last-child', 'me-strength-pct'],
  ['.badge .next', 'me-next-step'],
  ['.badge .btn', 'me-main-action'],
  ['.send .two .btn:first-child', 'me-public-page'],
  ['.badge .face img', 'me-photo'],
];
const tagHome = (root: HTMLElement, hidden: boolean) => {
  for (const [selector, testId] of HOOKS) root.querySelector(selector)?.setAttribute('data-testid', testId);
  root.querySelector('.warn')?.setAttribute('role', 'status');
  root.querySelector('.badge .face img')?.setAttribute('data-face', 'photo');
  const why = root.querySelector('.send > p:not(.msg)');
  if (hidden) why?.setAttribute('data-testid', 'me-public-page-reason');
  else why?.removeAttribute('data-testid');
  for (const row of root.querySelectorAll('.card:not(.extra) .row')) {
    if (row.textContent?.startsWith('Edit my profile')) row.setAttribute('data-testid', 'me-edit');
    else row.removeAttribute('data-testid');
  }
};

const isOnline = () => typeof navigator === 'undefined' || navigator.onLine !== false;

/** The cream Me screen and its sub-pages: data, saves and navigation for the show-only parts in ../cream. */
const CreamMe = ({ p }: { p: MyDancerEdit }) => {
  const { page, push, back, navigate } = useMePage();
  const { pathname } = useLocation();
  const action = mainAction(p);
  const hidden = !p.is_active;
  const hasName = Boolean(p.display_name?.trim() || p.first_name?.trim());
  const [badPhoto, setBadPhoto] = useState<string | null>(null);
  const [share, setShare] = useState('');
  const root = useRef<HTMLElement>(null);
  useLayoutEffect(() => { if (page === 'me' && root.current) tagHome(root.current, hidden); });

  // One lock for Send, Done, Unlink and feedback: a second tap while in flight does nothing.
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const once = async (work: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try { await work(); } finally { lock.current = false; setBusy(false); }
  };

  /* ---- linked accounts: as today, the entry shows only once the list answers (flag off = hidden) ---- */
  const linkingOn = BUYER_ONBOARDING_ENABLED && POSTPAY_TICKETS_TAB_ENABLED;
  const ownList = linkingOn && !flags.severalEmails;
  const [links, setLinks] = useState<LinkedAccount[] | null>(null);
  const [linksState, setLinksState] = useState<'loading' | 'ok' | 'off' | 'failed'>('loading');
  const applyLinks = useCallback((r: Awaited<ReturnType<typeof fetchAccountLinks>>) => {
    if (r.ok) { setLinks(r.value ?? []); setLinksState('ok'); }
    else if (r.code === 'disabled') setLinksState('off');
    else setLinksState((prev) => (prev === 'ok' ? prev : 'failed'));
  }, []);
  const loadLinks = useCallback(() => fetchAccountLinks().then(applyLinks), [applyLinks]);
  useEffect(() => { if (ownList) void fetchAccountLinks().then(applyLinks); }, [ownList, applyLinks]);
  const [email, setEmail] = useDraft(`cream-me:${p.profile_id}:email`);
  const [step, setStep] = useState<1 | 2>(1);
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [unlinking, setUnlinking] = useState<LinkedAccount | null>(null);
  const linkOff = () => { setLinksState('off'); back(); };

  const sendCode = () => once(async () => {
    const to = email.trim();
    if (!isEmail(to)) { setMessage(linkErrorLine('invalid_email')); return; }
    setMessage('Sending\u2026');
    const r = await requestAccountLink(to);
    if (r.code === 'disabled') { linkOff(); return; }
    if (!r.ok) { setMessage(linkErrorLine(r.code)); return; }
    setEmail(to);
    setStep(2);
    setCode('');
    setMessage(SENT_LINE);
  });

  const checkCode = () => once(async () => {
    const typed = code.trim();
    if (!/^\d{6}$/.test(typed)) { setMessage('Type the 6 numbers from the email.'); return; }
    setMessage('Checking\u2026');
    const r = await confirmAccountLink(typed);
    if (r.code === 'disabled') { linkOff(); return; }
    if (!r.ok) { setMessage(linkErrorLine(r.code)); return; }
    setMessage(linkedLine(email.trim()));
    setStep(1);
    setEmail('');
    setCode('');
    await loadLinks();
  });

  const unlink = (userId: string) => once(async () => {
    const r = await unlinkAccount(userId);
    if (r.code === 'disabled') { linkOff(); return; }
    if (!r.ok) { setMessage(linkErrorLine(r.code)); return; }
    setUnlinking(null);
    setMessage('');
    // Drop the row now: a failed re-read must not leave an unlinked email listed.
    setLinks((prev) => prev?.filter((x) => x.userId !== userId) ?? prev);
    await loadLinks();
  });

  /* The show-only link screen reports every change here; its "Send a new code" arrives as that message. */
  const setLink = (v: Partial<LinkState>) => {
    if (v.message === 'We sent a new code.') { void sendCode(); return; }
    if (v.email !== undefined) setEmail(v.email);
    if (v.code !== undefined) setCode(v.code);
    if (v.step !== undefined) setStep(v.step);
    setMessage('');
  };

  /* ---- feedback (submit_feedback_v1): the text clears only after a send ---- */
  const [text, setText] = useDraft(`cream-me:${p.profile_id}:feedback`);
  const latestText = useRef(text);
  const [kind, setKind] = useState<FeedbackKind>('general');
  const [fbMessage, setFbMessage] = useState('');
  const sendFeedback = () => once(async () => {
    const why = sendDisabledReason(text, false);
    if (why) { setFbMessage(why); return; }
    if (!isOnline()) { setFbMessage(FEEDBACK_OFFLINE); return; }
    latestText.current = text;
    setFbMessage('Sending\u2026');
    try {
      await submitFeedback(text.trim(), kind, pathname);
      trackDancerEvent('feedback_sent', { channel: 'in_app' });
      // Words typed while it was sending are not the ones that were sent: keep them.
      if (latestText.current === text) setText('');
      setFbMessage(FEEDBACK_THANKS);
    } catch (e) {
      setFbMessage(feedbackErrorCopy(e, isOnline()));
    }
  });

  const doShare = async () => {
    const url = shareUrlFor(p.profile_id);
    const out = await shareOrCopy(url, 'My dancer page');
    setShare(out === 'copied' ? 'Link copied' : out === 'manual' ? `Copy this link: ${url}` : '');
  };

  const open = (next: Page) => { setShare(''); setMessage(''); setFbMessage(''); setUnlinking(null); push(next); };

  const onEnter = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement)) return;
    void (step === 1 ? sendCode() : checkCode());
  };

  const rows = meSettingsRows(p.other_roles);
  const android = typeof navigator !== 'undefined' && detectPlatform(navigator.userAgent, navigator.maxTouchPoints) === 'android';

  return (
    <section
      ref={root}
      data-testid="dancer-screen-me"
      className="cream-me"
      data-page={page}
      data-link={ownList && linksState === 'ok' ? 'on' : 'off'}
      data-settings={DANCER_LAYOUT_C_ENABLED ? 'on' : 'off'}
      data-platform={android ? 'android' : undefined}
      data-busy={busy || undefined}
      // A photo that will not load falls back to the initial, as PersonAvatar does today.
      onErrorCapture={() => setBadPhoto(p.avatar_url)}
    >
      <div className="me">
        {page !== 'me' && <button type="button" className="back" onClick={back}>&larr; Back</button>}
        <div className="screen" aria-live={page === 'link' || page === 'feedback' ? 'polite' : undefined} onKeyDown={page === 'link' ? onEnter : undefined}>
          {page === 'me' && (
            <>
              <MeHome
                card={{ name: profileName(p), line: roleCityLine(p), photo: p.avatar_url && p.avatar_url !== badPhoto ? p.avatar_url : undefined }}
                hidden={hidden}
                pct={p.strength.pct}
                next={nextStepCopy(p)}
                action={action.label}
                done={action.isEdit}
                shareNote={share}
                onMain={() => navigate(action.href)}
                onPublic={() => navigate(`/dancers/${p.profile_id}`)}
                onShare={() => void doShare()}
                onEdit={() => navigate('/app/me/edit')}
                onLink={() => open('link')}
                onSettings={() => open('settings')}
                onAccount={() => navigate(APP_ACCOUNT_SETTINGS_PATH)}
              />
              {!hasName && <p className="note">People will not find your page by name until you add one.</p>}
              {/* Layout C moved My page to Home; without it the row stays here. */}
              {!DANCER_LAYOUT_C_ENABLED && (
                <div className="card extra">
                  <button type="button" className="row" data-testid="me-my-page" onClick={() => navigate('/app/page')}>
                    <span>My page: how it looks and who visited</span><span>&rsaquo;</span>
                  </button>
                </div>
              )}
              {ownList && linksState === 'failed' && (
                <div data-testid="account-link-failed">
                  <p className="note">Couldn&rsquo;t check your linked accounts.</p>
                  <button type="button" className="btn line" onClick={() => void loadLinks()}>Try again</button>
                </div>
              )}
              {linkingOn && flags.severalEmails && <Suspense fallback={null}><TicketsEmailEntry onLinked={() => undefined} /></Suspense>}
            </>
          )}
          {page === 'settings' && (
            <div className="settings" data-testid="me-settings">
              <h1>Settings</h1>
              <div className="card">
                {rows.map((row) => {
                  const id = row.id;
                  const inner = <><span>{row.label}{row.sublabel && <small>{row.sublabel}</small>}</span><span>&rsaquo;</span></>;
                  if (id === 'feedback' || id === 'install') {
                    return <button key={id} type="button" className="row" data-testid={`me-set-${id}`} onClick={() => open(id)}>{inner}</button>;
                  }
                  return /^https?:/.test(row.href ?? '') ? (
                    <a key={id} className="row" data-testid={`me-set-${id}`} href={row.href} target="_blank" rel="noreferrer">{inner}</a>
                  ) : (
                    <a
                      key={id}
                      className="row"
                      data-testid={`me-set-${id}`}
                      href={row.href}
                      onClick={(e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); navigate(row.href!); }}
                    >
                      {inner}
                    </a>
                  );
                })}
              </div>
              <button type="button" className="btn line" data-testid="me-back-to-site" onClick={() => navigate(SITE_HOME_PATH)}>
                &larr; Back to the Bachata Calendar website
              </button>
            </div>
          )}
          {page === 'link' && (
            <>
              {links && links.length > 0 && (
                <div className="links" data-testid="account-link-list">
                  <b>Linked accounts</b>
                  <div className="card">
                    {links.map((l) => (
                      <div className="row" key={l.userId}>
                        <span>{l.email}</span>
                        <button type="button" className="chip" onClick={() => { setMessage(''); setUnlinking(l); }}>Unlink</button>
                      </div>
                    ))}
                  </div>
                  {unlinking && (
                    <div className="card warn">
                      <b>{unlinkConfirmLine(unlinking.email)}</b>
                      <button type="button" className="btn" disabled={busy} onClick={() => void unlink(unlinking.userId)}>Unlink</button>
                      <button type="button" className="btn line" disabled={busy} onClick={() => { setUnlinking(null); setMessage(''); }}>Keep</button>
                    </div>
                  )}
                </div>
              )}
              <LinkScreen v={{ step, email, code, linked: '', sure: false, message }} set={setLink} onSend={() => void sendCode()} onCheck={() => void checkCode()} onUnlink={() => undefined} />
            </>
          )}
          {page === 'feedback' && (
            <FeedbackScreen
              kind={FEEDBACK_KIND_CHIPS.find((c) => c.kind === kind)!.label}
              onKind={(label) => setKind(FEEDBACK_KIND_CHIPS.find((c) => c.label === label)?.kind ?? 'general')}
              text={text}
              onText={(v) => { latestText.current = v; setText(v); setFbMessage(''); }}
              message={fbMessage}
              onSend={() => void sendFeedback()}
            />
          )}
          {page === 'install' && <InstallScreen />}
        </div>
      </div>
    </section>
  );
};

/**
 * /app/me in the cream look (docs/briefs/cream-me.md). Everything is read from the server's own shape:
 * strength, next step and role/city line come from ./model (the same mapping Edit uses).
 */
const MeScreen = () => {
  const q = useMyDancerEdit();
  const gate = QueryGate({ q, id: 'me' });
  useEffect(() => { loadGigPosterFonts(); }, []);
  if (gate) {
    // Layout C: Options (where the no-profile way out lived) is gone, so Me keeps it: never trapped.
    const code = q.isError ? toDancerError(q.error).code : null;
    const stuck = DANCER_LAYOUT_C_ENABLED && (code === 'no_profile' || code === 'profile_mismatch');
    return <>{gate}{stuck && <NoProfileWayOut />}</>;
  }
  return <CreamMe p={q.data!} />;
};

export default MeScreen;
