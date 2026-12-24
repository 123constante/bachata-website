// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { PageTransition } from '../PageTransition';

afterEach(cleanup);

describe('PageTransition', () => {
  it('leaves no filter on the page once it has entered', async () => {
    render(<PageTransition><p>Page</p></PageTransition>);
    const box = screen.getByText('Page').parentElement as HTMLElement;
    // Any filter, blur(0px) included, would pin position:fixed children to this box.
    await waitFor(() => {
      expect(box.style.opacity).toBe('1');
      expect(box.style.filter).toBe('none');
    });
  });
});
