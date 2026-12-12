// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { NewNightSheets } from '../newNightSheets';
import { blankCreate, isUntouched, type CreateDraft } from '../model';
import type { SheetId } from '../NewNightPage';

afterEach(cleanup);

let last: CreateDraft;
let writes = 0;
function Host({ id, init }: { id: SheetId; init?: Partial<CreateDraft> }) {
  const [d, setD] = useState<CreateDraft>({ ...blankCreate('one_date', 'sid'), ...init });
  const [open, setOpen] = useState<SheetId | null>(id);
  last = d;
  return <NewNightSheets sheet={open} draft={d} commit={(f) => { writes += 1; setD(f); }} close={() => setOpen(null)} today="2026-11-02" />;
}
const go = (id: SheetId, init?: Partial<CreateDraft>) => { writes = 0; render(<Host id={id} init={init} />); };

describe('Name sheet', () => {
  it('Done writes the draft', () => {
    go('name');
    fireEvent.change(screen.getByTestId('nns-name'), { target: { value: 'Salsa Sunday' } });
    fireEvent.click(screen.getByTestId('nns-done'));
    expect(last.name).toBe('Salsa Sunday');
    expect(screen.queryByTestId('nns-name')).toBeNull();
  });
  it('Close discards', () => {
    go('name');
    fireEvent.change(screen.getByTestId('nns-name'), { target: { value: 'Typed' } });
    fireEvent.click(screen.getByTestId('nns-close'));
    expect(last.name).toBe('');
    expect(writes).toBe(0);
  });
  it('unchanged Done does not dirty the draft', () => {
    go('name', { name: 'Same' });
    fireEvent.click(screen.getByTestId('nns-done'));
    expect(writes).toBe(0);
  });
  it('limits the name to 120 and shows the weekly note', () => {
    go('name', { kind: 'weekly', firstDate: '2026-11-06' });
    expect(screen.getByTestId('nns-name').getAttribute('maxlength')).toBe('120');
    expect(screen.getByText('The name is the same for every Friday.')).toBeTruthy();
  });
});

describe('When sheet', () => {
  it('Done writes kind, repeat and first date', () => {
    go('date');
    fireEvent.click(screen.getByText('Every week'));
    fireEvent.change(screen.getByTestId('nns-date'), { target: { value: '2026-11-06' } });
    fireEvent.click(screen.getByTestId('nns-done'));
    expect(last.kind).toBe('weekly');
    expect(last.firstDate).toBe('2026-11-06');
    expect(last.repeat.weekdays).toEqual([5]);
  });
  it('Close discards', () => {
    go('date');
    fireEvent.click(screen.getByText('Every month'));
    fireEvent.click(screen.getByTestId('nns-close'));
    expect(last.kind).toBe('one_date');
    expect(writes).toBe(0);
  });
  it('unchanged Done does not dirty the draft', () => {
    go('date', { firstDate: '2026-11-06' });
    fireEvent.click(screen.getByTestId('nns-done'));
    expect(writes).toBe(0);
  });
  it('a past date is refused with the wizard copy', () => {
    go('date');
    fireEvent.change(screen.getByTestId('nns-date'), { target: { value: '2026-10-01' } });
    expect(screen.getByTestId('nns-past').textContent).toBe('Pick a first date from today on.');
    expect((screen.getByTestId('nns-done') as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('Description sheet', () => {
  it('shows both AI buttons disabled while unnamed, hides them once named', () => {
    go('words');
    expect((screen.getByTestId('nns-aiwrite') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId('nns-aitidy') as HTMLButtonElement).disabled).toBe(true);
    cleanup();
    go('words', { name: 'Named' });
    expect(screen.queryByTestId('nns-aiwrite')).toBeNull();
  });
  it('Done writes, unchanged Done is quiet', () => {
    go('words');
    fireEvent.change(screen.getByTestId('nns-words'), { target: { value: 'Hi https://x.co' } });
    expect(screen.getByText(/1 link/)).toBeTruthy();
    cleanup(); go('words');
    fireEvent.click(screen.getByTestId('nns-done'));
    expect(writes).toBe(0);
    cleanup(); go('words');
    fireEvent.change(screen.getByTestId('nns-words'), { target: { value: 'Hello' } });
    fireEvent.click(screen.getByTestId('nns-done'));
    expect(last.description).toBe('Hello');
  });
  it('the x button SAVES, like Done', () => {
    go('words');
    fireEvent.change(screen.getByTestId('nns-words'), { target: { value: 'Pasted post' } });
    fireEvent.click(screen.getByTestId('nns-close'));
    expect(last.description).toBe('Pasted post');
    expect(screen.queryByTestId('nns-words')).toBeNull();
  });
  it('Escape on the Description sheet SAVES; on Name it discards', () => {
    go('words');
    fireEvent.change(screen.getByTestId('nns-words'), { target: { value: 'Kept' } });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(last.description).toBe('Kept');
    cleanup(); go('name');
    fireEvent.change(screen.getByTestId('nns-name'), { target: { value: 'Lost' } });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(last.name).toBe('');
  });
});

describe('sheet dialog names and type switch', () => {
  it('the dialog is named by its visible title', () => {
    for (const [id, t] of [['name', 'Name'], ['date', 'When'], ['words', 'Description']] as const) {
      go(id);
      expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe(t);
      cleanup();
    }
  });
  it('switching type resets the old type\'s untouched sessions; a blank draft stays untouched', () => {
    go('date');
    fireEvent.click(screen.getByText('Every week'));
    fireEvent.click(screen.getByTestId('nns-done'));
    expect(last.kind).toBe('weekly');
    expect(JSON.stringify(last.sessions)).toBe(JSON.stringify(blankCreate('weekly', last.seriesId).sessions));
    expect(isUntouched(last)).toBe(true);
  });
  it('sessions the person changed are kept on a type switch', () => {
    const base = blankCreate('one_date', 'sid');
    const changed = base.sessions.map((s) => ({ ...s, title: 'My own party' }));
    go('date', { sessions: changed });
    fireEvent.click(screen.getByText('Every week'));
    fireEvent.click(screen.getByTestId('nns-done'));
    expect(last.sessions[0].title).toBe('My own party');
  });
});
