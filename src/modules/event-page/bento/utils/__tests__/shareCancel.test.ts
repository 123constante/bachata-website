// @vitest-environment jsdom
// B30 (hunt_w3_b30_fixed): closing the share sheet copies nothing, says nothing and counts nothing.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ record: vi.fn(), toast: vi.fn() }));
vi.mock('@/lib/eventLinkClicks', () => ({ recordEventLinkClick: h.record }));
vi.mock('@/hooks/use-toast', () => ({ toast: h.toast }));

import { shareEvent } from '../eventActions';
import { shareText } from '@/modules/organiser/p3/dash/shareLinks';

const writeText = vi.fn();
const open = vi.fn();
const nav = (share: (() => Promise<void>) | undefined) => {
  Object.defineProperty(navigator, 'share', { value: share, configurable: true });
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
};
const abort = () => Promise.reject(Object.assign(new Error('x'), { name: 'AbortError' }));
const broken = () => Promise.reject(new Error('x'));
const run = () => shareEvent({ eventId: 'e1', title: 'T', subtitle: null, source: 's' });

beforeEach(() => {
  writeText.mockReset().mockResolvedValue(undefined);
  open.mockReset();
  h.record.mockReset();
  h.toast.mockReset();
  vi.stubGlobal('open', open);
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('share outcomes', () => {
  it.each([
    ['shared', () => Promise.resolve(), 0, 0, ['s:web_share'], 'shared'],
    ['closed', abort, 0, 0, [], 'closed'],
    ['sheet broken', broken, 1, 0, ['s:clipboard'], 'copied'],
    ['no sheet', undefined, 1, 0, ['s:clipboard'], 'copied'],
  ] as const)('%s', async (_n, share, copies, opens, sources, outcome) => {
    nav(share);
    await run();
    expect(writeText).toHaveBeenCalledTimes(copies);
    expect(open).toHaveBeenCalledTimes(opens);
    expect(h.toast).toHaveBeenCalledTimes(copies);
    expect(h.record.mock.calls.map((c) => c[0].source)).toEqual(sources);
    writeText.mockClear();
    expect(await shareText('t', 'x', 'u')).toBe(outcome);
    expect(writeText).toHaveBeenCalledTimes(copies);
    expect(open).toHaveBeenCalledTimes(opens);
  });

  it('a refused copy still ends at WhatsApp', async () => {
    nav(undefined);
    writeText.mockRejectedValue(new Error('denied'));
    await run();
    expect(open).toHaveBeenCalledTimes(1);
    expect(h.record.mock.calls.map((c) => c[0].source)).toEqual(['s:share_fallback']);
  });
});

// No NEW direct navigator.share: go through person-page/frame/share.ts. The list below is the callers that
// existed when B30 was fixed; shrink it, never grow it.
describe('navigator.share callers', () => {
  const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = join(dir, d.name);
    if (d.isDirectory()) return d.name === '__tests__' ? [] : walk(p);
    return /\.tsx?$/.test(d.name) ? [p] : [];
  });
  it('only the listed files call it', () => {
    const found = walk('src').filter((f) => /navigator\.share\(/.test(readFileSync(f, 'utf8'))).sort();
    expect(found).toEqual([
      'src/modules/ambassador/link/LinkCard.tsx',
      'src/modules/areas/shared/teacherShare.tsx',
      'src/modules/dancer-app/screens/home/homeRaffleWin.tsx',
      'src/modules/organiser/edit-in-place/TeamSheet.tsx',
      'src/modules/organiser/p3/onboarding/OnboardingFlow.tsx',
      'src/modules/organiser/p3/screens/EventPage.tsx',
      'src/modules/organiser/p3/tickets3/TicketEditor.tsx',
      'src/modules/organiser/p3/v2/OrgSheet.tsx',
      'src/modules/organiser/self-signup/SelfSignupPage.tsx',
      'src/modules/person-page/frame/share.ts',
      'src/modules/teacher-claim/AdminPeopleWaitingPage.tsx',
      'src/modules/teacher-claim/AdminTeachersUnclaimedPage.tsx',
    ]);
  });
});
