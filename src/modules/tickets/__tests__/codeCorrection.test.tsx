// @vitest-environment jsdom
/** hunt wave 3, B39: correcting a full code never sends itself; the panels then show their button. */
import { useRef, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CodeBoxes, emptyDigits } from '../CodeBoxes';
import { SignInBox } from '@/components/auth/SignInBox';
import { SignInPanel } from '@/components/auth/SignInPanel';

const type = (box: number, value: string) => fireEvent.change(screen.getByLabelText(`Digit ${box}`), { target: { value } });
const typeAll = (code: string) => code.split('').forEach((d, i) => type(i + 1, d));
afterEach(cleanup);

function Boxes({ onComplete, clears = false }: { onComplete: (c: string) => void; clears?: boolean }) {
  const [digits, setDigits] = useState(() => emptyDigits(8));
  const boxes = useRef<Array<HTMLInputElement | null>>([]);
  return <CodeBoxes digits={digits} onDigits={setDigits} onComplete={(c) => { onComplete(c); if (clears) setDigits(emptyDigits(8)); }} busy={false} bad={false} shake={false} boxes={boxes} />;
}

describe('CodeBoxes: only a first fill or a paste sends itself', () => {
  it.each([
    ['typing over the digit', () => type(3, '3')],
    ['Backspace, then the digit', () => { type(3, ''); type(3, '3'); }],
  ])('changing one digit of a full code by %s does not send it', (_n, fix) => {
    const onComplete = vi.fn();
    render(<Boxes onComplete={onComplete} />);
    typeAll('12435678');
    expect(onComplete.mock.calls).toEqual([['12435678']]);
    fix();
    expect(onComplete).toHaveBeenCalledTimes(1);
  });
  it('a paste over a full code sends itself', () => {
    const onComplete = vi.fn();
    render(<Boxes onComplete={onComplete} />);
    typeAll('12435678');
    type(1, '12345678');
    expect(onComplete).toHaveBeenLastCalledWith('12345678');
  });
  it('boxes emptied by the host send themselves again on the last digit', () => {
    const onComplete = vi.fn();
    render(<Boxes onComplete={onComplete} clears />);
    typeAll('12435678');
    typeAll('12345678');
    expect(onComplete.mock.calls).toEqual([['12435678'], ['12345678']]);
  });
});

describe.each([['SignInBox'], ['SignInPanel']] as const)('%s: a refused code corrected digit by digit', (which) => {
  function Host({ onCode, error }: { onCode: (c: string) => void; error: string | null }) {
    const [digits, setDigits] = useState(() => emptyDigits(8));
    const boxes = useRef<Array<HTMLInputElement | null>>([]);
    const p = {
      step: 'code' as const, title: 'T', reason: '', email: 'a@b.co', onEmail: vi.fn(), onSend: vi.fn(), error, busy: false, digits, onDigits: setDigits, onCode, boxes,
      wait: 0, onResend: vi.fn(), resending: false, onOtherEmail: vi.fn(), locked: false, retry: false,
    };
    return <MemoryRouter>{which === 'SignInBox' ? <SignInBox {...p} open onClose={vi.fn()} night={null} /> : <SignInPanel {...p} place="page" />}</MemoryRouter>;
  }
  it('no try is spent until the button is tapped, and the refused code itself offers no button', () => {
    const onCode = vi.fn();
    const view = render(<Host onCode={onCode} error={null} />);
    typeAll('12435678');
    view.rerender(<Host onCode={onCode} error="That code is wrong." />);
    const button = () => screen.queryByRole('button', { name: 'Try again' });
    expect(button()).toBeNull();
    type(3, '3');
    expect(onCode).toHaveBeenCalledTimes(1);
    expect(button()).not.toBeNull();
    type(3, '4');
    expect(button()).toBeNull();
    type(3, '3');
    type(4, '4');
    fireEvent.click(button()!);
    expect(onCode.mock.calls).toEqual([['12435678'], ['12345678']]);
    expect(button()).toBeNull();
  });
});
