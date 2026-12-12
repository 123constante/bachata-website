// @vitest-environment jsdom
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';

vi.mock('@/lib/featureFlags', async (orig) => {
  const real = (await orig()) as { flags: Record<string, unknown> };
  return { flags: new Proxy(real.flags, { get: (t, k) => (k === 'organiserPeoplePicker' || k === 'organiserP3' ? false : t[k as string]) }) };
});

import { NightTimeline, timelineRows } from '../SheetSession';
import { NewNightSheets } from '../newNightSheets';
import { blankCreate, type CreateDraft } from '../model';
import { emptyForm, type SessForm } from '../../data/sessions';

afterEach(cleanup);
const S = (o: Partial<SessForm>): SessForm => ({ ...emptyForm('class'), ...o });
const baseDraft = (sessions: SessForm[]): CreateDraft => ({ ...blankCreate('one_date'), sessions });

function Harness({ sessions, busy = false }: { sessions: SessForm[]; busy?: boolean }) {
  const [d, setD] = useState<CreateDraft>(baseDraft(sessions));
  const [idx, setIdx] = useState<number | null>(null);
  return (
    <>
      <NightTimeline sessions={d.sessions} disabled={busy} onOpen={(i) => setIdx(i)} />
      <button type="button" data-testid="add" onClick={() => setIdx(-1)}>add</button>
      <pre data-testid="state">{JSON.stringify(d.sessions)}</pre>
      {idx !== null && idx >= 0 && <NewNightSheets sheet="session" draft={d} commit={(f) => setD(f)} close={() => setIdx(null)} today="2026-11-02" editIndex={idx} />}
    </>
  );
}
const state = () => JSON.parse(screen.getByTestId('state').textContent ?? '[]') as SessForm[];
const CLASS = S({ title: 'Salsa class', start: '20:00', end: '21:00', roomId: 'r1' });
const PARTY = S({ type: 'party', title: 'Late party', start: '21:00', end: '' });

describe('night timeline', () => {
  it('no sessions shows no timeline; blank starting rows stay hidden', () => {
    const { container } = render(<Harness sessions={[]} />);
    expect(container.querySelector('[data-testid="nn-timeline"]')).toBeNull();
    cleanup();
    render(<Harness sessions={[S({ title: 'Class' })]} />);
    expect(screen.queryByTestId('nn-timeline')).toBeNull();
  });
  it('sorts by start, past midnight after the evening; overlapping share a row', () => {
    const rows = timelineRows([
      S({ title: 'after', start: '01:00', end: '02:00' }), S({ title: 'late', start: '22:00', end: '00:30' }),
      S({ title: 'a', start: '20:00', end: '22:30' }), S({ title: 'b', start: '21:00', end: '22:00' }),
    ]);
    // 'late' starts at 22:00, before a's 22:30 end, so it joins the row; the 01:00 one comes after the evening.
    expect(rows.map((r) => r.items.map((x) => x.s.title))).toEqual([['a', 'b', 'late'], ['after']]);
  });
  it('a touched session with no start is shown last and can be opened', () => {
    render(<Harness sessions={[S({ title: 'Flyer class' }), CLASS]} />);
    const blocks = screen.getAllByTestId('nn-block');
    expect(blocks[1].textContent).toContain('Flyer class');
    fireEvent.click(screen.getByTestId('nn-block-0'));
    expect(screen.getByRole('dialog', { name: 'Flyer class' })).toBeTruthy();
  });
  it('shows times, "till late" and the last line', () => {
    render(<Harness sessions={[PARTY, CLASS]} />);
    expect(screen.getByText('to 9pm')).toBeTruthy();
    expect(screen.getByText('till late')).toBeTruthy();
    expect(within(screen.getByTestId('nn-last')).getByText('late')).toBeTruthy();
  });
  it('tap opens the right session; Done changes only it and keeps the room', () => {
    render(<Harness sessions={[PARTY, CLASS]} />);
    fireEvent.click(screen.getByTestId('nn-block-1'));
    expect(screen.getByRole('dialog', { name: 'Salsa class' })).toBeTruthy();
    fireEvent.change(screen.getByTestId('nns-sess-end'), { target: { value: '21:30' } });
    fireEvent.click(screen.getByTestId('nns-done'));
    const s = state();
    expect(s[1]).toMatchObject({ title: 'Salsa class', end: '21:30', roomId: 'r1' });
    expect(s[0]).toEqual(PARTY);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('a problem keeps the typed input and the sheet open', () => {
    render(<Harness sessions={[CLASS]} />);
    fireEvent.click(screen.getByTestId('nn-block-0'));
    fireEvent.change(screen.getByTestId('nns-sess-end'), { target: { value: '19:00' } });
    fireEvent.click(screen.getByTestId('nns-done'));
    expect(screen.getByTestId('nns-sess-bad')).toBeTruthy();
    expect((screen.getByTestId('nns-sess-end') as HTMLInputElement).value).toBe('19:00');
    expect(state()[0].end).toBe('21:00');
  });
  it('Remove removes only that session; Close changes nothing', () => {
    render(<Harness sessions={[PARTY, CLASS]} />);
    fireEvent.click(screen.getByTestId('nn-block-1'));
    fireEvent.change(screen.getByTestId('nns-sess-title'), { target: { value: 'changed' } });
    fireEvent.click(screen.getByTestId('nns-close'));
    expect(state()).toEqual([PARTY, CLASS]);
    fireEvent.click(screen.getByTestId('nn-block-1'));
    fireEvent.click(screen.getByTestId('nns-remove'));
    expect(state()).toEqual([PARTY]);
  });
  it('busy blocks opening', () => {
    render(<Harness sessions={[CLASS]} busy />);
    expect((screen.getByTestId('nn-block-0') as HTMLButtonElement).disabled).toBe(true);
  });
});
