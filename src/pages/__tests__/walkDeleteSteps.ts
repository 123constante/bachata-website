import { fireEvent, screen } from '@testing-library/react';

/** Taps "Continue deleting" with nothing picked until the DELETE field shows; returns the field. */
export const walkToDeleteField = async (): Promise<HTMLInputElement> => {
  await screen.findByRole('heading', { name: 'Why are you leaving?' });
  for (let taps = 0; taps < 3 && !screen.queryByTestId('delete-type-input'); taps++) {
    fireEvent.click(screen.getByRole('button', { name: 'Continue deleting' }));
  }
  return (await screen.findByTestId('delete-type-input')) as HTMLInputElement;
};
