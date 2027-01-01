// @vitest-environment jsdom
/** The leave guard when a page and a part inside it both report: the clean one never hides the other's unsaved edits. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { isFormDirty, isLeaveDirty, requestLeave, useLeaveGuard, useRegisterLeaveAsk } from '../shared/leaveGuard';

const ask = vi.fn();
function Part({ dirty }: { dirty: boolean }) { useLeaveGuard(dirty); return null; }
function Page({ dirty, part }: { dirty: boolean; part: boolean | null }) {
  useRegisterLeaveAsk(ask);
  useLeaveGuard(dirty);
  return part === null ? null : <Part dirty={part} />;
}
const warned = () => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; };
const leaves = () => { ask.mockClear(); const go = vi.fn(); requestLeave(go); return { went: go.mock.calls.length === 1, asked: ask.mock.calls.length === 1 }; };
const check = (dirty: boolean) => {
  expect(isFormDirty()).toBe(dirty);
  expect(isLeaveDirty()).toBe(dirty);
  expect(warned()).toBe(dirty);
  expect(leaves()).toEqual({ went: !dirty, asked: dirty });
};
afterEach(cleanup);

describe('a page and a part inside it', () => {
  it.each([[false, false], [true, false], [false, true], [true, true]])('page dirty %s, part dirty %s: asks when either is', (page, part) => {
    render(<Page dirty={page} part={part} />);
    check(page || part);
  });
  it('the part gets unsaved edits while the page stays clean, and the page drawing again changes nothing', () => {
    const v = render(<Page dirty={false} part={false} />);
    check(false);
    v.rerender(<Page dirty={false} part />);
    check(true);
    v.rerender(<Page dirty={false} part />);
    check(true);
    v.rerender(<Page dirty={false} part={false} />);
    check(false);
  });
  it('both dirty, then one is saved: the other still asks', () => {
    const v = render(<Page dirty part />);
    v.rerender(<Page dirty part={false} />);
    check(true);
    v.rerender(<Page dirty part />);
    v.rerender(<Page dirty={false} part />);
    check(true);
  });
  it('the dirty part closes: nothing is left to ask about', () => {
    const v = render(<Page dirty={false} part />);
    v.rerender(<Page dirty={false} part={null} />);
    check(false);
    v.unmount();
    expect([isFormDirty(), warned()]).toEqual([false, false]);
  });
});
