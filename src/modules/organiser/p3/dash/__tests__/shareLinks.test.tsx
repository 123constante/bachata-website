// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { captionOf, nightLinkOf, pageLinkOf, shareText, whatsappHref } from '../shareLinks';

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('share links', () => {
  it('builds real routes, no fictional domain', () => {
    expect(pageLinkOf('https://x.test', 'p 1')).toBe('https://x.test/organisers/p%201');
    expect(nightLinkOf('https://x.test', 'ritmo')).toBe('https://x.test/event/ritmo');
    expect(nightLinkOf('https://x.test', '')).toBeNull();
    expect(whatsappHref('a b')).toBe('https://wa.me/?text=a%20b');
    expect(captionOf('Ritmo', 'Friday', 'https://x.test/event/r')).toContain('https://x.test/event/r');
  });

  it('native share first, then clipboard, then WhatsApp', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { share });
    expect(await shareText('t', 'x', 'u')).toBe('shared');
    vi.stubGlobal('navigator', { share: vi.fn().mockRejectedValue(new Error('no')), clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
    expect(await shareText('t', 'x', 'u')).toBe('copied');
    const open = vi.fn();
    vi.stubGlobal('navigator', {});
    vi.stubGlobal('open', open);
    expect(await shareText('t', 'x', 'u')).toBe('whatsapp');
    expect(open.mock.calls[0][0]).toContain('https://wa.me/?text=');
  });
});
