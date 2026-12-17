// @vitest-environment jsdom
/** P497: a first name needs a letter at every name step (the three cards; Auth.tsx uses the same rule). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { FIRST_NAME_NO_LETTER, firstNameProblem } from '@/modules/dancer-app/firstNameRule';
import { NameCard } from '@/modules/dancer-app/screens/onboarding/steps';
import { PosterName } from '@/modules/dancer-app/screens/onboarding/PosterSteps';
import { NameNeon } from '@/modules/dancer-app/screens/onboarding/neon/NeonAuthSteps';

afterEach(cleanup);

const EMPTY = 'Enter your first name to continue.';
const profile = { first_name: '', display_name: '' } as never;
const CASES: Array<[string, string, string | null]> = [
  ['empty', '', EMPTY],
  ['hyphen', '-', FIRST_NAME_NO_LETTER],
  ['dot', '.', FIRST_NAME_NO_LETTER],
  ['em dash', '\u2014', FIRST_NAME_NO_LETTER],
  ['Jo', 'Jo', null],
  ['non-latin', '\u0410\u043d\u043d\u0430', null],
  ['padded', '  Jo  ', null],
];

describe('firstNameProblem', () => {
  it.each(CASES)('%s', (_n, v, want) => expect(firstNameProblem(v, EMPTY)).toBe(want));
});

const cards: Array<[string, () => JSX.Element, () => HTMLElement, () => HTMLButtonElement]> = [
  ['NameCard', () => <NameCard profile={profile} busy={false} error={null} onSubmit={onSubmit} />,
    () => document.getElementById('ob-first')!, () => screen.getByRole('button', { name: /continue/i }) as HTMLButtonElement],
  ['PosterName', () => <PosterName profile={profile} busy={false} error={null} onSubmit={onSubmit} draftUser={null as never} />,
    () => screen.getByLabelText('First name'), () => screen.getByRole('button', { name: /continue/i }) as HTMLButtonElement],
  ['NameNeon', () => <NameNeon profile={profile} busy={false} error={null} onSubmit={onSubmit} />,
    () => screen.getByLabelText('First name'), () => screen.getByRole('button', { name: /continue/i }) as HTMLButtonElement],
];
const onSubmit = vi.fn();

describe.each(cards)('%s', (_name, make, input, button) => {
  it.each(CASES)('%s', (_n, v, want) => {
    onSubmit.mockClear();
    render(make());
    fireEvent.change(input(), { target: { value: v } });
    expect((input() as HTMLInputElement).value).toBe(v);
    expect(button().disabled).toBe(want !== null);
    if (want) expect(screen.getByText(want)).toBeTruthy();
    else expect(screen.queryByText(FIRST_NAME_NO_LETTER)).toBeNull();
    fireEvent.keyDown(input(), { key: 'Enter' });
    expect(onSubmit).toHaveBeenCalledTimes(want === null ? 1 : 0);
  });
});
