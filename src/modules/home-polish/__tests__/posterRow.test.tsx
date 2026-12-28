// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PosterRow, nextPosterSel, type PosterSel } from '../PosterRow';

afterEach(cleanup);

const geo = { status: 'idle' as const, request: () => {}, clear: () => {} };

describe('nextPosterSel', () => {
  it('selects one at a time; tapping the selected word returns to All', () => {
    expect(nextPosterSel('all', 'near')).toBe('near');
    expect(nextPosterSel('date', 'near')).toBe('near');
    expect(nextPosterSel('near', 'near')).toBe('all');
    expect(nextPosterSel('near', 'date')).toBe('date');
    expect(nextPosterSel('near', 'all')).toBe('all');
    expect(nextPosterSel('all', 'all')).toBe('all');
  });
});

describe('PosterRow', () => {
  it('renders All, Pick date, Near me with exactly one pressed', () => {
    render(<MemoryRouter><PosterRow geo={geo} sel="near" onSelect={() => {}} /></MemoryRouter>);
    const labels = screen.getAllByRole('button').map((b) => b.textContent);
    expect(labels).toEqual(['All', 'Pick date', 'Near me']);
    expect(screen.getAllByRole('button').filter((b) => b.getAttribute('aria-pressed') === 'true')).toHaveLength(1);
  });
  it('tap reports the next selection', () => {
    const onSelect = vi.fn<[PosterSel], void>();
    render(<MemoryRouter><PosterRow geo={geo} sel="near" onSelect={onSelect} /></MemoryRouter>);
    fireEvent.click(screen.getByText('Near me'));
    expect(onSelect).toHaveBeenLastCalledWith('all');
    fireEvent.click(screen.getByText('Pick date'));
    expect(onSelect).toHaveBeenLastCalledWith('date');
  });
});
