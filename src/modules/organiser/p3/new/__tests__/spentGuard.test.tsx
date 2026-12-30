// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import { pushLeaveGuard, useSpentGuard } from '../CreateStepsV2.parts';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

/** A Back that popped the guard: the entry under it carries no mark and shows the same screen. */
const popTo = (url: string, state: unknown = null) => {
  window.history.replaceState(state, '', url);
  window.dispatchEvent(new PopStateEvent('popstate', { state }));
};

const spent = (guardNow: boolean) => {
  window.history.replaceState(null, '', '/create?step=2');
  pushLeaveGuard();
  const on = { current: true };
  const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
  renderHook(() => useSpentGuard(guardNow, on));
  return { on, back };
};

describe('P787: a guard entry with nothing left to guard', () => {
  it('one Back moves on', () => {
    const { on, back } = spent(false);
    popTo('/create?step=2');
    expect(back).toHaveBeenCalledTimes(1);
    expect(on.current).toBe(false);
    popTo('/create?step=2');
    expect(back).toHaveBeenCalledTimes(1);
  });

  it('leaves Back alone while something is guarded', () => {
    const { back } = spent(true);
    popTo('/create?step=2');
    expect(back).not.toHaveBeenCalled();
  });

  it('leaves a Back that reached another step, or landed on the guard itself', () => {
    const { back } = spent(false);
    popTo('/create?step=1');
    popTo('/create?step=2', { p3LeaveGuard: 1 });
    expect(back).not.toHaveBeenCalled();
  });
});
