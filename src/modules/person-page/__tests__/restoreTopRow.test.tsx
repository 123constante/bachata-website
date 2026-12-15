// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TopRow } from '../restore/TopRow';
import { shareLink } from '../frame/share';

const URL_ = 'https://example.com/dancers/example-dancer';
const mount = () =>
  render(
    <MemoryRouter initialEntries={['/dancers/example-dancer']}>
      <TopRow backHref="/dancers" shareUrl={URL_} shareTitle="Example dancer" />
    </MemoryRouter>,
  );
const setNav = (share: unknown, writeText: unknown) => {
  Object.defineProperty(navigator, 'share', { value: share, configurable: true });
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
};
afterEach(() => { cleanup(); Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); });

describe('restore TopRow', () => {
  it('sheet works: nothing extra shown', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    setNav(share, vi.fn());
    mount();
    fireEvent.click(screen.getByRole('button', { name: /share/i }));
    await waitFor(() => expect(share).toHaveBeenCalledWith({ title: 'Example dancer', url: URL_ }));
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByTestId('copy-box')).toBeNull();
  });
  it('sheet closed shows nothing and does not copy', async () => {
    const write = vi.fn();
    setNav(vi.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'AbortError' })), write);
    mount();
    fireEvent.click(screen.getByRole('button', { name: /share/i }));
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
    expect(write).not.toHaveBeenCalled();
    expect(screen.queryByTestId('copy-box')).toBeNull();
  });
  it('no sheet: copies and shows the copied line', async () => {
    const write = vi.fn().mockResolvedValue(undefined);
    setNav(undefined, write);
    mount();
    fireEvent.click(screen.getByRole('button', { name: /share/i }));
    expect(await screen.findByText(/Link copied\. Paste it anywhere/)).toBeTruthy();
    expect(write).toHaveBeenCalledWith(URL_);
  });
  it('both fail: drawn box with the link', async () => {
    setNav(undefined, vi.fn().mockRejectedValue(new Error('no')));
    mount();
    fireEvent.click(screen.getByRole('button', { name: /share/i }));
    expect(await screen.findByTestId('copy-box')).toBeTruthy();
    expect(screen.getByRole('status')).toBe(screen.getByTestId('copy-box'));
    expect(screen.getByText('example.com/dancers/example-dancer')).toBeTruthy();
    expect(screen.getByText('Copy this link')).toBeTruthy();
  });
  it('copy box goes away when the page address changes', async () => {
    setNav(undefined, vi.fn().mockRejectedValue(new Error('no')));
    const { rerender } = mount();
    fireEvent.click(screen.getByRole('button', { name: /share/i }));
    expect(await screen.findByTestId('copy-box')).toBeTruthy();
    rerender(
      <MemoryRouter initialEntries={['/dancers/other-dancer']}>
        <TopRow backHref="/dancers" shareUrl="https://example.com/dancers/other-dancer" shareTitle="Other dancer" />
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.queryByTestId('copy-box')).toBeNull());
  });
  it('Back falls to backHref with no history', () => {
    setNav(undefined, vi.fn());
    mount();
    expect(screen.getByRole('link', { name: /back/i }).getAttribute('href')).toBe('/dancers');
  });
  it('shareLink reports outcomes', async () => {
    setNav(vi.fn().mockRejectedValue(new Error('boom')), vi.fn().mockResolvedValue(undefined));
    expect(await shareLink('t', URL_)).toBe('copied');
  });
});
