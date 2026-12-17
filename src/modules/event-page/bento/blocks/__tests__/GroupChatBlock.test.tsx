// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

const h = vi.hoisted(() => ({ click: vi.fn() }));
vi.mock('@/lib/eventLinkClicks', () => ({ recordEventLinkClick: h.click }));

import { GroupChatBlock } from '../GroupChatBlock';

const WA = 'https://chat.whatsapp.com/abc123';
const TG = 'https://t.me/somegroup';

describe('GroupChatBlock', () => {
  beforeEach(() => h.click.mockClear());
  afterEach(cleanup);

  it('renders nothing without a url', () => {
    const { container } = render(<GroupChatBlock url={null} eventId="e1" />);
    expect(container.firstChild).toBeNull();
  });

  it('shows the Group chat title and the small outline pill, no arrow, no old card', () => {
    const { container } = render(<GroupChatBlock url={WA} eventId="e1" />);
    expect(screen.getByRole('heading', { name: 'Group chat' })).toBeTruthy();
    const a = screen.getByRole('link');
    expect(a.textContent).toBe('Join the event\u2019s group chat');
    expect(a.getAttribute('data-platform')).toBe('whatsapp');
    expect(a.style.border).toContain('1.5px');
    expect(container.textContent).not.toContain('\u2192');
    expect(screen.queryByText('Say hi in the group')).toBeNull();
    expect(screen.queryByText(/Who\u2019s coming/)).toBeNull();
    expect(a.className).toContain('min-h-[44px]');
  });

  it('other platforms get the same button with a brass border and their own logo', () => {
    render(<GroupChatBlock url={TG} eventId="e1" />);
    const a = screen.getByRole('link');
    expect(a.textContent).toBe('Join the event\u2019s group chat');
    expect(a.getAttribute('data-platform')).toBe('telegram');
    expect(a.style.borderColor.toLowerCase()).toMatch(/179, 138, 78|#b38a4e/);
    expect(a.querySelector('svg')).not.toBeNull();
  });

  it('click records the link click as today and opens a new tab', () => {
    render(<GroupChatBlock url={WA} eventId="e1" />);
    const a = screen.getByRole('link');
    expect(a.getAttribute('href')).toBe(WA);
    expect(a.getAttribute('target')).toBe('_blank');
    expect(a.getAttribute('rel')).toBe('noopener noreferrer');
    expect(a.getAttribute('aria-label')).toBe('Join the group chat on WhatsApp (opens in a new tab)');
    fireEvent.click(a);
    expect(h.click).toHaveBeenCalledWith({ eventId: 'e1', linkType: 'whatsapp', targetUrl: WA, source: 'bento_group_chat' });
  });
});
