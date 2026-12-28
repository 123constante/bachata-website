import { fireEvent, screen } from '@testing-library/react';

/** Step 1 as a person taps it: "How often?", then Next. The kind names what the answers lead to. */
const TAPS = {
  one_date: ['One day only'],
  weekly: ['Repeats', 'Every week'],
  fortnight: ['Repeats', 'Every 2 weeks'],
  monthly: ['Repeats', 'Every month'],
  other_dates: ['Dates I pick'],
} as const;
export type Often = keyof typeof TAPS;

export const nextButton = () => screen.getByTestId('p3-ask-next') as HTMLButtonElement;
export const choice = (label: string) => screen.getByText(label).closest('button') as HTMLButtonElement;
export const picked = () => [...document.querySelectorAll('.p3-ask-choice[aria-pressed="true"] b')].map((b) => b.textContent);

export async function howOften(often: Often) {
  await screen.findByTestId('p3-ask-next');
  for (const label of TAPS[often]) fireEvent.click(choice(label));
  fireEvent.click(nextButton());
}
