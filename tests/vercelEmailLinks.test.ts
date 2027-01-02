// P1068: the pause-return and refund-reminder emails (admin repo) link to /organiser/events/...,
// which the app does not route. vercel.json must send them to the organiser event page.
import { describe, expect, it } from 'vitest';
import vercel from '../vercel.json';

const to = (source: string) => vercel.redirects.find((r) => r.source === source)?.destination;

describe('organiser email links', () => {
  it('sends the event link to the organiser event page', () => {
    expect(to('/organiser/events/:seriesId')).toBe('/account/o/events/:seriesId');
  });
  it('sends the night link to that night', () => {
    expect(to('/organiser/events/:seriesId/nights/:occurrenceId')).toBe('/account/p3/events/:seriesId?night=:occurrenceId');
  });
});
