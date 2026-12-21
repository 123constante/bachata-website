import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { D2_COPY } from '../r4HomeV2Model';

const css = readFileSync(join(__dirname, '..', 'r4HomeMatch.css'), 'utf8');
const rule = (sel: string) => {
  const m = css.match(new RegExp(`^${sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`, 'm'));
  return m ? m[1] : '';
};

describe('spec-17 draft-no-photo hero and More row', () => {
  it('uses the spec copy', () => {
    expect(D2_COPY.liveBig).toBe('Put it live to sell tickets');
    expect(D2_COPY.coverSub).toBe('Add a cover photo first.');
    expect(D2_COPY.cover).toBe('Add a cover photo');
    expect(D2_COPY.more).toBe('More: drafts, events, your profile');
  });
  it('hero sizes: big 28/33.6 margin 8, sub 16/21.6 margin 10, button 60 tall radius 16 margin 26 17px', () => {
    expect(rule('.r4mh .r4d2-big')).toMatch(/margin: 8px 0 0;.*font-size: 28px;.*line-height: 1\.2;.*font-weight: 800/);
    expect(rule('.r4mh .r4d2-sub')).toMatch(/margin-top: 10px;.*font-size: 16px;.*line-height: 21\.6px/);
    expect(rule('.r4mh .r4d2-main')).toMatch(/min-height: 60px;.*margin-top: 26px;.*border-radius: 16px;.*font-size: 17px/);
  });
  it('More row is an 18.9px text row, margin-top 26px, no min-height or negative margin', () => {
    const r = rule('.r4mh .r4d2-dmore');
    expect(r).toMatch(/margin: 26px 0 0;/);
    expect(r).toMatch(/font-size: 14px;.*line-height: 18\.9px;.*font-weight: 600;.*color: #6b5f57/);
    expect(r).not.toMatch(/min-height/);
    expect(r).not.toMatch(/-12\.5px/);
  });
  it('shell: section top lands at y 78 (header 64 + 14), so margin-top is -20px',
    () => {
      expect(rule('.r4mh')).toMatch(/padding: 22px 0 20px; margin: -20px 0 -24px;/);
    });
  it('top bar sits outside .r4mh, so it sets Inter itself (mockup header text widths)', () => {
    expect(css).toMatch(/\.r4hb-hdr, \.r4hb-hdr \* \{ font-family: "Inter Variable"/);
  });
});
