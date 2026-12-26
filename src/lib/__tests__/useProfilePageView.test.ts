// B65 (hunt_w3_b65_fixed): every profile page counts its own opens, not only the dancer page.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('profile routes count a page view', () => {
  it.each([
    ['DancerProfile', 'dancer'],
    ['TeacherProfile', 'teacher'],
    ['DJProfile', 'dj'],
    ['OrganiserProfile', 'organiser'],
    ['VendorDetail', 'vendor'],
  ])('%s calls useProfilePageView as %s', (page, type) => {
    const src = readFileSync(`src/pages/${page}.tsx`, 'utf8');
    expect(src).toMatch(new RegExp(`^  useProfilePageView\\(.+, ['"]${type}['"]\\);`, 'm'));
  });
});
