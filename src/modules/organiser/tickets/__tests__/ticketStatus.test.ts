import { describe, expect, it } from 'vitest';
import { ORDER_STATUS_WORD, TICKET_STATUS_WORD, orderStatusWord, ticketStatusWord } from '../ticketStatus';
import { ORDER_TAG, orderTag, orderTagFor, TICKET_STATUSES } from '../ticketModel';

describe('ticket status words', () => {
  it.each([
    ['draft', 'Not on sale', 'draft'], ['paused', 'Not on sale', 'draft'], ['on_sale', 'On sale', 'live'],
    ['sold_out', 'Sold out', 'party'], ['closed', 'Ended', 'neutral'],
    ['nonsense', 'Ended', 'neutral'], [null, 'Ended', 'neutral'], ['toString', 'Ended', 'neutral'],
  ])('%s -> %s', (raw, label, tone) => {
    const w = ticketStatusWord(raw);
    expect(w.label).toBe(label);
    expect(w.tone).toBe(tone);
    expect(w.reason.length).toBeGreaterThan(5);
  });
  it('covers every status the model knows', () => { for (const s of TICKET_STATUSES) expect(TICKET_STATUS_WORD[s]).toBeDefined(); });
});

describe('order status words', () => {
  it.each([
    ['paid', 'Paid'], ['pending', 'Waiting'], ['refunded', 'Refunded'], ['part_refunded', 'Part refunded'], ['disputed', 'Disputed'], ['expired', 'Expired'],
  ])('%s -> %s', (raw, label) => { expect(orderStatusWord(raw).label).toBe(label); expect(ORDER_STATUS_WORD[raw as keyof typeof ORDER_STATUS_WORD].reason).toBeTruthy(); });
  it('unknown value keeps the raw word, neutral', () => { expect(orderStatusWord('weird')).toMatchObject({ label: 'weird', tone: 'neutral' }); });
});

describe('orderTag is byte-identical to before', () => {
  it('the old three', () => {
    expect(orderTag('paid')).toEqual({ label: 'Paid', tone: 'live' });
    expect(orderTag('refunded')).toEqual({ label: 'Refunded', tone: 'neutral' });
    expect(orderTag('disputed')).toEqual({ label: 'Disputed', tone: 'party' });
    expect(Object.keys(ORDER_TAG).sort()).toEqual(['disputed', 'paid', 'refunded']);
  });
  it('others fall through as before', () => {
    expect(orderTag('pending')).toEqual({ label: 'pending', tone: 'neutral' });
    expect(orderTag('expired')).toEqual({ label: 'expired', tone: 'neutral' });
  });
  it('part refund', () => {
    expect(orderTagFor({ status: 'paid', totalPence: 1000, refundedPence: 400 })).toEqual({ label: 'Part refunded', tone: 'neutral' });
    expect(orderTagFor({ status: 'paid', totalPence: 1000, refundedPence: 1000 }).label).toBe('Paid');
    expect(orderTagFor({ status: 'paid', totalPence: 1000, refundedPence: 0 }).label).toBe('Paid');
    expect(orderTagFor({ status: 'refunded', totalPence: 1000, refundedPence: 400 }).label).toBe('Refunded');
  });
});
