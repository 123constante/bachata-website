import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PageBreadcrumb from '@/components/PageBreadcrumb';

const items = [{ label: 'Parties', path: '/parties' }, { label: 'Night' }];
const render = (extra: object) =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={['/']}><PageBreadcrumb items={items} {...extra} /></MemoryRouter>,
  );

describe('PageBreadcrumb JSON-LD last item', () => {
  it('uses the page canonical when given', () => {
    expect(render({ currentUrl: 'https://salsaxl.bachatacalendar.co.uk' })).toContain('https://salsaxl.bachatacalendar.co.uk');
  });
  it('without it stays www origin + path (unchanged)', () => {
    expect(render({})).toContain('https://www.bachatacalendar.co.uk/');
  });
});
