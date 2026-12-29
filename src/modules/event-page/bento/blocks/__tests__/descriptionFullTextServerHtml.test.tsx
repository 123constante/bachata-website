// @vitest-environment jsdom
/** About closes to a few lines on screen only: the whole text is always in the server HTML. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { DescriptionBlock } from '../DescriptionBlock';

const body = `${'A long line about the night. '.repeat(120)}\n- a list line\nThe very last words.`;

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('About text', () => {
  it('server HTML holds the full text, start to end', () => {
    const host = document.createElement('div');
    host.innerHTML = renderToString(<DescriptionBlock body={body} />);
    expect(host.querySelector('p')?.textContent).toBe(body);
  });

  it('Read more removes the line limit and Show less puts it back', () => {
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(400);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(100);
    const { container } = render(<DescriptionBlock body={body} />);
    const text = container.querySelector('p')!;
    expect(text.style.overflow).toBe('hidden');
    fireEvent.click(screen.getByRole('button', { name: 'Read more' }));
    expect(text.style.overflow).toBe('');
    expect(text.textContent).toBe(body);
    fireEvent.click(screen.getByRole('button', { name: 'Show less' }));
    expect(text.style.overflow).toBe('hidden');
  });

  it('text that fits has no button, and no text means no box', () => {
    render(<DescriptionBlock body="Short." />);
    expect(screen.queryByRole('button')).toBeNull();
    cleanup();
    expect(render(<DescriptionBlock body="   " />).container.textContent).toBe('');
  });
});
