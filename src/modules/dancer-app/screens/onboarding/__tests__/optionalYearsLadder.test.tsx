// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const h = vi.hoisted(() => ({ on: true }));
vi.mock('@/lib/featureFlags', async (importOriginal) => {
  const m = await importOriginal<{ flags: Record<string, unknown> }>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'yearsLadder' ? h.on : t[k as string]) }) };
});
import { YearsCard } from '../optional';

afterEach(() => { cleanup(); h.on = true; });
const NOW = new Date().getFullYear();
const mount = () => {
  const onSubmit = vi.fn(); const onSkip = vi.fn();
  render(<YearsCard profile={{} as never} busy={false} error={null} onSubmit={onSubmit} onSkip={onSkip} />);
  return { onSubmit, onSkip };
};
const row = (n: number) => document.querySelector<HTMLElement>(`[role=radio][data-n="${n}"]`)!;
const go = () => screen.getByText('Continue').closest('button') as HTMLButtonElement;

describe('optional YearsCard', () => {
  it('on: Continue disabled until a row; sends now-N', () => {
    const { onSubmit } = mount();
    expect(go().disabled).toBe(true);
    fireEvent.click(row(5));
    fireEvent.click(go());
    expect(onSubmit).toHaveBeenCalledWith({ dance_started_year: NOW - 5 });
  });
  it('on: Skip sends nothing', () => {
    const { onSubmit, onSkip } = mount();
    fireEvent.click(screen.getByTestId('onboarding-skip'));
    expect(onSkip).toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
  });
  it('off: the old bands, no ladder', () => {
    h.on = false;
    mount();
    expect(screen.queryByTestId('years-ladder')).toBeNull();
    expect(document.querySelectorAll('[role=radio]').length).toBeLessThan(10);
  });
});
