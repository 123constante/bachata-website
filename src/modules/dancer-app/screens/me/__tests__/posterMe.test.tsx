// @vitest-environment jsdom
/**
 * The Me screen in the cream look (docs/briefs/cream-me.md): every real shape, every tap, the six
 * situations. The posterMe.css blocks below stay: the load states and the preview Me still wear it.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const h = vi.hoisted(() => ({
  profile: null as unknown, isPending: false, isError: false, error: null as unknown,
  links: { ok: true, value: [] } as unknown, severalEmails: false,
  request: vi.fn(), confirm: vi.fn(), unlink: vi.fn(), feedback: vi.fn(),
}));
vi.mock('../../../api/useMyDancerEdit', () => ({
  useMyDancerEdit: () => ({ isPending: h.isPending, isError: h.isError, error: h.error, data: h.profile, refetch: () => undefined }),
}));
vi.mock('../../options/NoProfileWayOut', () => ({ default: () => <div data-testid="no-profile-way-out">way out</div> }));
vi.mock('@/lib/buyerOnboardingFlag', () => ({ BUYER_ONBOARDING_ENABLED: true }));
vi.mock('@/lib/postpayTicketsTabFlag', () => ({ POSTPAY_TICKETS_TAB_ENABLED: true }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: { ...real.flags, get severalEmails() { return h.severalEmails; } } };
});
vi.mock('../../../api/accountLink', async (orig) => ({
  ...(await orig<typeof import('../../../api/accountLink')>()),
  fetchAccountLinks: () => Promise.resolve(h.links),
  requestAccountLink: h.request,
  confirmAccountLink: h.confirm,
  unlinkAccount: h.unlink,
}));
vi.mock('../../../api/rpc', async (orig) => ({ ...(await orig<typeof import('../../../api/rpc')>()), submitFeedback: h.feedback }));
vi.mock('../../home/layoutCFlag', () => ({ DANCER_LAYOUT_C_ENABLED: true }));

import MeScreen from '../MeScreen';
import { CITY_LONDON, makeProfile } from '../../../api/fixtures';

const OK = { ok: true, code: '', value: null };
beforeEach(() => {
  h.request.mockReset().mockResolvedValue(OK);
  h.confirm.mockReset().mockResolvedValue(OK);
  h.unlink.mockReset().mockResolvedValue(OK);
  h.feedback.mockReset().mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup(); sessionStorage.clear(); vi.unstubAllGlobals();
  h.isPending = false; h.isError = false; h.error = null; h.links = { ok: true, value: [] }; h.severalEmails = false;
});

const BASE = { first_name: 'Sofia', surname: 'Reyes', based_city_id: CITY_LONDON.id, dance_role: 'Leader' as const };
const SHAPES = {
  complete: { role: 'Leader', p: { ...BASE, avatar_url: 'https://example.test/a.jpg' }, active: true },
  sixtyPct: { role: 'Leader', p: { ...BASE, avatar_url: null }, active: true },
  hidden: { role: 'Follower', p: { ...BASE, dance_role: 'Follower' as const, avatar_url: null, is_active: false }, active: false },
  paused: { role: 'Leader', p: { ...BASE, avatar_url: 'https://example.test/a.jpg', is_active: false }, active: false },
  noPhoto: { role: 'Leader', p: { ...BASE, avatar_url: null }, active: true },
} as const;

const set = (shape: keyof typeof SHAPES) => { h.profile = { ...makeProfile(SHAPES[shape].p as never), city_name: 'London' }; };
const Where = () => {
  const loc = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <span data-testid="where">{loc.pathname}{loc.search}</span>
      <button type="button" data-testid="phone-back" onClick={() => navigate(-1)}>phone back</button>
    </>
  );
};
const draw = (shape: keyof typeof SHAPES = 'complete', look: 'poster' | 'off' = 'poster') => {
  set(shape);
  return render(
    <MemoryRouter initialEntries={['/app/me']}>
      <div className="dancer-app" data-look={look === 'poster' ? 'poster' : undefined}>
        <MeScreen />
      </div>
      <Where />
    </MemoryRouter>,
  );
};
const btn = (name: string | RegExp) => screen.getByRole('button', { name }) as HTMLButtonElement;
const press = (name: string | RegExp) => fireEvent.click(btn(name));
const type = (placeholder: string | RegExp, value: string) => fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });
const where = () => screen.getByTestId('where').textContent;
const openLink = async () => { fireEvent.click(await screen.findByRole('button', { name: /Have tickets under another email/ })); };
const openFeedback = () => { press(/^Settings/); fireEvent.click(screen.getByTestId('me-set-feedback')); };
const deferred = <T,>() => { let done!: (v: T) => void; const promise = new Promise<T>((r) => { done = r; }); return { promise, done }; };

describe.each(Object.keys(SHAPES) as (keyof typeof SHAPES)[])('Me cream look: %s', (shape) => {
  it('renders the same DOM with the gig poster flag on and off', () => {
    const snapshot = (look: 'poster' | 'off') => {
      const { container, unmount } = draw(shape, look);
      const html = container.querySelector('section')!.outerHTML;
      unmount();
      return html;
    };
    expect(snapshot('poster')).toBe(snapshot('off'));
  });

  it('shows the card facts, strength and the public page buttons', () => {
    draw(shape);
    const root = screen.getByTestId('dancer-screen-me');
    expect(root.querySelector('.name')!.textContent).toContain('Sofia');
    expect(root.querySelector('.role')!.textContent).toBe(`${SHAPES[shape].role} \u00b7 London`);
    expect(root.querySelector('.meter')!.textContent).toMatch(/^Profile strength\d+%$/);
    expect(root.querySelector('.next')!.textContent).toBeTruthy();
    const active = SHAPES[shape].active;
    expect(btn('See my public page').disabled).toBe(!active);
    expect(btn('Share my page').disabled).toBe(!active);
    expect(screen.queryByText('Your profile is hidden') === null).toBe(active);
  });
});

describe('Me cream look: other states', () => {
  it('loading shows the state card', () => {
    h.profile = undefined; h.isPending = true;
    render(<MemoryRouter><MeScreen /></MemoryRouter>);
    expect(screen.getByTestId('dancer-state-me')).toBeTruthy();
  });
  it('error shows Try again', () => {
    h.profile = undefined; h.isError = true; h.error = new Error('boom');
    render(<MemoryRouter><MeScreen /></MemoryRouter>);
    expect(screen.getByRole('button', { name: /try again/i })).toBeTruthy();
  });
  it('no profile shows the way out', () => {
    h.profile = undefined; h.isError = true; h.error = new Error('no_profile');
    render(<MemoryRouter><MeScreen /></MemoryRouter>);
    expect(screen.getByTestId('no-profile-way-out')).toBeTruthy();
  });
  it('a photo that will not load falls back to the initial', () => {
    draw('complete');
    fireEvent.error(document.querySelector('.face img')!);
    expect(document.querySelector('.face')!.textContent).toBe('S');
  });
});

describe('Me cream look: taps go where they did', () => {
  it.each([
    ['See my public page', /^\/dancers\//],
    [/^Edit my profile/, /^\/app\/me\/edit/],
  ] as const)('%s', (name, to) => {
    draw('sixtyPct');
    const all = screen.getAllByRole('button', { name });
    fireEvent.click(all[all.length - 1]);
    expect(where()).toMatch(to);
  });
  it('the main button asks for the next extra', () => {
    draw('sixtyPct');
    fireEvent.click(document.querySelector('.badge .btn')!);
    expect(where()).toBe('/app/me/photo');
  });
  it('hidden profile: Open account settings', () => {
    draw('hidden');
    press('Open account settings');
    expect(where()).toBe('/account/settings?from=app');
  });
  it('Settings has the live rows; Back and the phone Back both return to Me', () => {
    draw();
    press(/^Settings/);
    const ids = Array.from(screen.getByTestId('me-settings').querySelectorAll('[data-testid^="me-set-"]')).map((e) => e.getAttribute('data-testid'));
    expect(ids).toEqual(['account', 'areas', 'switch-organiser', 'feedback', 'help', 'install', 'terms', 'privacy'].map((i) => `me-set-${i}`));
    press(/Back$/);
    expect(screen.queryByTestId('me-settings')).toBeNull();
    press(/^Settings/);
    fireEvent.click(screen.getByTestId('me-set-install'));
    expect(screen.getByText(/iPhone or iPad/)).toBeTruthy();
    fireEvent.click(screen.getByTestId('phone-back'));
    expect(screen.getByTestId('me-settings')).toBeTruthy();
  });
});

describe('Share my page', () => {
  it('no share support copies the link', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { userAgent: '', onLine: true, maxTouchPoints: 0, clipboard: { writeText } });
    draw();
    press('Share my page');
    expect(await screen.findByText('Link copied')).toBeTruthy();
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('/dancers/'));
  });
  it('no share and no clipboard shows the link to copy', async () => {
    vi.stubGlobal('navigator', { userAgent: '', onLine: true, maxTouchPoints: 0 });
    draw();
    press('Share my page');
    expect(await screen.findByText(/^Copy this link: .*\/dancers\//)).toBeTruthy();
  });
});

describe('linked accounts', () => {
  it.each([
    ['flag off', { ok: false, code: 'disabled' }],
    ['still loading or failed', { ok: false, code: 'error' }],
  ])('%s: the row is hidden', async (_n, links) => {
    h.links = links;
    draw();
    await waitFor(() => expect(screen.getByTestId('dancer-screen-me').getAttribute('data-link')).toBe('off'));
  });
  it('a failed list read says so and can be retried', async () => {
    h.links = { ok: false, code: 'error' };
    draw();
    await screen.findByTestId('account-link-failed');
    h.links = { ok: true, value: [] };
    press('Try again');
    await waitFor(() => expect(screen.getByTestId('dancer-screen-me').getAttribute('data-link')).toBe('on'));
  });
  it('send: locked while in flight, then check', async () => {
    const d = deferred<typeof OK>();
    h.request.mockReturnValue(d.promise);
    draw();
    await openLink();
    type('you@example.com', 'other@x.test');
    press('Send code');
    press('Send code');
    expect(h.request).toHaveBeenCalledTimes(1);
    d.done(OK);
    await screen.findByPlaceholderText('6-digit code');
    type('6-digit code', '12');
    press('Done');
    expect(await screen.findByText('Type the 6 numbers from the email.')).toBeTruthy();
    expect(h.confirm).not.toHaveBeenCalled();
    type('6-digit code', '123456');
    press('Done');
    expect(await screen.findByText(/^Linked\. Tickets from other@x\.test/)).toBeTruthy();
    expect(h.confirm).toHaveBeenCalledWith('123456');
  });
  it.each([
    ['invalid email', 'nope', null, 'Enter a valid email, like you@example.com.'],
    ['rate limited', 'a@b.test', 'rate_limited', 'You have asked for too many codes. Try again in an hour.'],
    ['no signal', 'a@b.test', 'error', 'Something went wrong. Check your connection and try again.'],
    ['signed out', 'a@b.test', 'not_signed_in', 'You are signed out. Sign in again, then link your other email.'],
  ])('%s keeps the typed email, across Back and reload', async (_n, email, code, line) => {
    if (code) h.request.mockResolvedValue({ ok: false, code, value: null });
    const first = draw();
    await openLink();
    type('you@example.com', email);
    press('Send code');
    expect(await screen.findByText(line)).toBeTruthy();
    first.unmount();
    draw();
    await openLink();
    expect((screen.getByPlaceholderText('you@example.com') as HTMLInputElement).value).toBe(email);
  });
  it('unlink asks first, keeps on Keep, and is locked in flight', async () => {
    h.links = { ok: true, value: [{ userId: 'u1', email: 'a@b.test' }, { userId: 'u2', email: 'c@d.test' }] };
    const d = deferred<typeof OK>();
    h.unlink.mockReturnValue(d.promise);
    draw();
    await openLink();
    expect(screen.getByTestId('account-link-list').textContent).toContain('c@d.test');
    fireEvent.click(screen.getAllByRole('button', { name: 'Unlink' })[0]);
    expect(h.unlink).not.toHaveBeenCalled();
    press('Keep');
    fireEvent.click(screen.getAllByRole('button', { name: 'Unlink' })[0]);
    const confirm = () => screen.getByText(/Its tickets stop showing here/).parentElement!.querySelector('button')!;
    fireEvent.click(confirm());
    fireEvent.click(confirm());
    expect(h.unlink).toHaveBeenCalledTimes(1);
    expect(h.unlink).toHaveBeenCalledWith('u1');
    h.links = { ok: true, value: [{ userId: 'u2', email: 'c@d.test' }] };
    d.done(OK);
    await waitFor(() => expect(screen.getByTestId('account-link-list').textContent).not.toContain('a@b.test'));
  });
});

describe('feedback', () => {
  const box = () => screen.getByPlaceholderText(/What is missing/) as HTMLTextAreaElement;
  it('empty says why and sends nothing', () => {
    draw();
    openFeedback();
    press('Send');
    expect(screen.getByText('Write a message to send it.')).toBeTruthy();
    expect(h.feedback).not.toHaveBeenCalled();
  });
  it('sends the kind once while in flight and keeps words typed meanwhile', async () => {
    const d = deferred<void>();
    h.feedback.mockReturnValue(d.promise);
    draw();
    openFeedback();
    press('An idea');
    type(/What is missing/, 'first');
    press('Send');
    press('Send');
    type(/What is missing/, 'first and more');
    d.done();
    await screen.findByText('Thank you. We read every message.');
    expect(h.feedback).toHaveBeenCalledTimes(1);
    expect(h.feedback).toHaveBeenCalledWith('first', 'idea', '/app/me');
    expect(box().value).toBe('first and more');
  });
  it('a failed send keeps the text, across Back and reload', async () => {
    h.feedback.mockRejectedValue(new Error('boom'));
    const first = draw();
    openFeedback();
    type(/What is missing/, 'please');
    press('Send');
    await waitFor(() => expect(document.querySelector('.msg')!.textContent).toMatch(/.{5,}/));
    expect(box().value).toBe('please');
    first.unmount();
    draw();
    openFeedback();
    expect(box().value).toBe('please');
  });
  it('offline says the message is still there', () => {
    vi.stubGlobal('navigator', { userAgent: '', onLine: false, maxTouchPoints: 0 });
    draw();
    openFeedback();
    type(/What is missing/, 'please');
    press('Send');
    expect(screen.getByText(/You look offline/)).toBeTruthy();
    expect(box().value).toBe('please');
    expect(h.feedback).not.toHaveBeenCalled();
  });
});

describe('me.css', () => {
  it('scopes every rule under .cream-me and never imports the frozen cream.css', () => {
    const css = readFileSync('src/modules/dancer-app/screens/cream/me.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const selectors = css.split('}').map((r) => r.split('{')[0].trim()).filter(Boolean);
    expect(selectors.length).toBeGreaterThan(30);
    for (const group of selectors) for (const sel of group.split(',')) expect(sel.trim().startsWith('.cream-me')).toBe(true);
    expect(css).not.toContain('@import');
  });
});

describe('posterMe.css scope', () => {
  it('scopes every rule under the poster look', () => {
    const css = readFileSync('src/modules/dancer-app/screens/me/posterMe.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const selectors = css.split('}').map((r) => r.split('{')[0].trim()).filter(Boolean);
    expect(selectors.length).toBeGreaterThan(10);
    for (const group of selectors) {
      for (const sel of group.split(',')) expect(sel.trim().startsWith('.dancer-app[data-look="poster"]')).toBe(true);
    }
  });
});

describe('posterMe.css text contrast (WCAG, from gigPoster.css tokens)', () => {
  const tokens = readFileSync('src/modules/dancer-app/theme/gigPoster.css', 'utf8');
  const hex = (n: string) => {
    const m = new RegExp(`--b-${n}:\\s*#([0-9a-f]{6})`, 'i').exec(tokens);
    expect(m, n).not.toBeNull();
    return [0, 2, 4].map((i) => parseInt(m![1].slice(i, i + 2), 16));
  };
  const lum = ([r, g, b]: number[]) => {
    const f = (c: number) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (a: string, b: string) => {
    const [x, y] = [lum(hex(a)), lum(hex(b))].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  it.each([
    ['ink', 'bg'], ['ink', 'stub'], ['mute', 'bg'], ['mute', 'stub'],
  ])('%s on %s is >= 4.5', (fg, bg) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
  it('red text on bg would fail, so the error line uses ink with a red rule', () => {
    const css = readFileSync('src/modules/dancer-app/screens/me/posterMe.css', 'utf8');
    const rule = /account-link-list"\] \.dt-link-bad \{([^}]*)\}/.exec(css)![1];
    expect(rule).toContain('color: var(--b-ink)');
    expect(rule).toContain('border-left: 3px solid var(--b-red)');
    expect(ratio('red', 'bg')).toBeLessThan(4.5); // spec red is a rule colour here, not text
  });
});

describe('no-profile way-out card: every label is ink on paper', () => {
  it('the ink rule exists for link and button label spans', () => {
    const css = readFileSync('src/modules/dancer-app/screens/me/posterMe.css', 'utf8');
    const sel = '.dancer-app[data-look="poster"] [data-testid="no-profile-way-out"] button > span > span';
    const m = css.split('}').map((r) => r.split('{')).find(([s]) => s?.split(',').map((x) => x.trim()).includes(sel));
    expect(m, 'ink rule for the Sign out label').toBeTruthy();
    expect(m![1]).toContain('color: var(--b-ink)');
  });
  it('the REAL NoProfileWayOut puts the Sign out label where that rule matches', async () => {
    const real = await vi.importActual<typeof import('../../options/NoProfileWayOut')>('../../options/NoProfileWayOut');
    const Real = real.default;
    const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query');
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter><div className="dancer-app" data-look="poster"><Real /></div></MemoryRouter>
      </QueryClientProvider>,
    );
    const card = screen.getByTestId('no-profile-way-out');
    const label = Array.from(card.querySelectorAll('button > span > span')).find((el) => /sign out/i.test(el.textContent ?? ''));
    expect(label, 'Sign out label span').toBeTruthy();
    expect(label!.closest('button')!.closest('[data-testid="no-profile-way-out"]')).toBe(card);
  });
});
