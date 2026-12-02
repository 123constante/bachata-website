// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { NOT_SWITCHED_ON, PAYOUTS_ASK_OWNER, STRIPE_COPY } from '../../../tickets/ticketModel';
import { SHAPES, STRIPE, type Shape } from './fixtures';
import { dataMock, failed, load, ok, pending, q, show } from './harness';
import { stripeStateOf } from '../../../tickets/ticketModel';

/*
 * Get paid, new look (flag organiserLookTickets) x state x role x flag on/off.
 * Prod shapes (survey 2026-12-02 in the PR body): 50 of 51 pages have no Stripe row (not set up).
 * LOOK ONLY: every command, text and test id is the one the old screens have.
 */
const fl = vi.hoisted(() => ({ on: true }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'organiserLookTickets' ? fl.on : (t as Record<string | symbol, unknown>)[k]) }) };
});
vi.mock('../data', (orig) => dataMock(orig as never));

import { GetPaidRow, GetPaidScreen, GetPaidStart } from '../GetPaid';

beforeEach(() => { fl.on = true; });
afterEach(cleanup);

const shape = (over: Partial<Shape>): Shape => ({ ...SHAPES.bare, ...over });
const SCREEN = '/account/p3/you/get-paid';
const START = '/account/p3/get-paid?o=org-1';
const looks = () => document.querySelectorAll('[data-look="v2"]').length;
const bigButtons = () => [...document.querySelectorAll('button, a')].filter((e) => (e as HTMLElement).style.minHeight === '52px' && (e as HTMLElement).style.background === 'rgb(240, 112, 58)');
const html = () => document.body.innerHTML;

describe('flag OFF = today', () => {
  it.each([['screen', <GetPaidScreen key="a" />, SCREEN], ['start', <GetPaidStart key="b" />, START], ['row', <GetPaidRow key="c" />, SCREEN]] as const)('%s keeps the old classes and no new look', (_n, node, path) => {
    fl.on = false;
    load(shape({ stripe: 'none', role: 'owner' }));
    show(node, path);
    expect(looks()).toBe(0);
    expect(html()).toMatch(/p3-(btn|card)/);
    expect(html()).not.toMatch(/f0703a|rgb\(240, 112, 58\)/);
  });
});

describe.each([['owner'], ['manager'], ['contributor']] as const)('Get paid screen, flag on: %s', (role) => {
  describe.each([['none'], ['started'], ['waiting'], ['connected']] as const)('stripe %s', (stripe) => {
    it('new look, same words, same ids, light tokens, at most ONE big button', () => {
      load(shape({ stripe, role }));
      show(<GetPaidScreen />, SCREEN);
      expect(looks()).toBeGreaterThan(0);
      expect(html()).not.toMatch(/p3-btn|p3-card|C2410C/i);
      expect(screen.getByTestId('tix-getpaid-tag').textContent).toBe(STRIPE_COPY[stripe].tag);
      expect(screen.getByTestId('tix-getpaid-title').textContent).toBe(stripe === 'none' ? 'Connect payments' : STRIPE_COPY[stripe].title(''));
      expect(screen.getByTestId('tix-getpaid-title').tagName).toBe('H2');
      expect((screen.getByTestId('tix-getpaid-title') as HTMLElement).style.color).toBe('rgb(29, 10, 3)');
      expect(bigButtons().length).toBeLessThanOrEqual(1);
      const go = screen.queryByTestId('tix-getpaid-go') as HTMLButtonElement | null;
      if (stripe === 'connected' || role !== 'owner') {
        expect(go).toBeNull();
        if (stripe !== 'connected') expect(screen.getByTestId('tix-getpaid-why').textContent).toBe(PAYOUTS_ASK_OWNER);
      } else {
        expect(go?.textContent).toBe(STRIPE_COPY[stripe].action);
        expect(go?.style.minHeight).toBe('52px');
        fireEvent.click(go as HTMLElement);
        if (stripe === 'waiting') expect((q.stripe as { query: { refetch: () => void } }).query.refetch).toHaveBeenCalled();
        else expect(q.onboard.go).toHaveBeenCalledTimes(1);
      }
    });
  });
  it('error note stays, button stays enabled', () => {
    load(shape({ stripe: 'none', role }));
    q.onboard = { ...q.onboard, note: 'Could not open Stripe. Try again.' };
    show(<GetPaidScreen />, SCREEN);
    if (role === 'owner') {
      expect(screen.getByTestId('tix-getpaid-note').textContent).toBe('Could not open Stripe. Try again.');
      expect((screen.getByTestId('tix-getpaid-go') as HTMLButtonElement).disabled).toBe(false);
    }
  });
});

describe('Get paid screen, flag on: other states', () => {
  it('switched off: the words, no button', () => {
    load(shape({ stripe: 'none', role: 'owner' }));
    q.onboard = { ...q.onboard, switchedOff: true };
    show(<GetPaidScreen />, SCREEN);
    expect(screen.getByTestId('tix-getpaid-off').textContent).toBe(NOT_SWITCHED_ON);
    expect(screen.queryByTestId('tix-getpaid-go')).toBeNull();
  });
  it('busy: opening Stripe, disabled', () => {
    load(shape({ stripe: 'none', role: 'owner' }));
    q.onboard = { ...q.onboard, busy: true };
    show(<GetPaidScreen />, SCREEN);
    const go = screen.getByTestId('tix-getpaid-go') as HTMLButtonElement;
    expect(go.disabled).toBe(true);
    expect(go.textContent).toBe('Opening Stripe…');
  });
  it('back from Stripe note', () => {
    load(shape({ stripe: 'started', role: 'owner' }));
    show(<GetPaidScreen />, `${SCREEN}?stripe=refresh`);
    expect(screen.getByTestId('tix-getpaid-back').textContent).toMatch(/ran out/);
  });
  it('loading, error and retry', () => {
    load(shape({}));
    q.home = pending();
    show(<GetPaidScreen />, SCREEN);
    expect(screen.getByTestId('tix-getpaid-loading')).toBeTruthy();
    cleanup();
    load(shape({}));
    const refetch = vi.fn();
    q.home = { ...failed(), refetch };
    show(<GetPaidScreen />, SCREEN);
    fireEvent.click(screen.getByText('Try again'));
    expect(refetch).toHaveBeenCalled();
    expect(screen.getByTestId('tix-getpaid-home-error')).toBeTruthy();
  });
  it('stripe read failed', () => {
    load(shape({}));
    q.stripe = { query: failed(), state: null };
    show(<GetPaidScreen />, SCREEN);
    expect(screen.getByTestId('tix-getpaid-error')).toBeTruthy();
  });
  it('connected owner with sales: money block keeps its ids', () => {
    load(SHAPES.selling);
    show(<GetPaidScreen />, SCREEN);
    expect(screen.getByTestId('tix-money-sold')).toBeTruthy();
    expect(screen.getByTestId('tix-money-gross')).toBeTruthy();
    expect(screen.getByTestId('tix-getpaid-add')).toBeTruthy();
  });
});

describe.each([['owner'], ['manager'], ['contributor']] as const)('Get paid start, flag on: %s', (role) => {
  describe.each([['none', 'Connect Stripe'], ['started', 'Carry on with Stripe'], ['connected', 'Add a ticket']] as const)('stripe %s', (stripe, label) => {
    it('heading, asks, one big button with the same label and command', () => {
      load(shape({ stripe, role }));
      show(<GetPaidStart />, START);
      expect(looks()).toBeGreaterThan(0);
      expect(html()).not.toMatch(/p3-btn|p3-card|C2410C/i);
      const h = screen.getByTestId('getpaid-start-title');
      expect(h.tagName).toBe('H1');
      expect(h.style.color).toBe('rgb(29, 10, 3)');
      expect(bigButtons().length).toBeLessThanOrEqual(1);
      if (stripe === 'connected') {
        expect(screen.queryByTestId('getpaid-start-add') === null).toBe(role === 'contributor');
        return;
      }
      if (role !== 'owner') {
        expect(screen.queryByTestId('getpaid-start-go')).toBeNull();
        expect(screen.getByTestId('getpaid-start-note').textContent).toBe('Owner onlyThe owner connects payments. Tickets stay off sale until then.');
        return;
      }
      expect(screen.getByTestId('getpaid-start-asks').querySelectorAll('li')).toHaveLength(3);
      const go = screen.getByTestId('getpaid-start-go') as HTMLButtonElement;
      expect(go.textContent).toBe(label);
      expect(go.style.minHeight).toBe('52px');
      fireEvent.click(go);
      expect(q.onboard.go).toHaveBeenCalledTimes(1);
    });
  });
  it('return from Stripe: checking line, no button', () => {
    load(shape({ stripe: 'started', role }));
    show(<GetPaidStart />, `${START}&stripe=return`);
    if (role === 'owner') {
      expect(screen.getByTestId('getpaid-start-status').textContent).toBe('Checking with Stripe…');
      expect(screen.queryByTestId('getpaid-start-go')).toBeNull();
    }
  });
  it('waiting: Check again is the one button, Open Stripe a quiet link', () => {
    load(shape({ stripe: 'none', role }));
    q.stripe = { query: { ...ok(STRIPE.waiting), refetch: vi.fn() }, state: stripeStateOf(STRIPE.waiting) };
    show(<GetPaidStart />, START);
    if (role === 'owner') {
      expect(screen.getByTestId('getpaid-start-check').textContent).toBe('Check again');
      expect(screen.getByTestId('getpaid-start-open')).toBeTruthy();
      expect(bigButtons()).toHaveLength(1);
    }
  });
  it('error note stays', () => {
    load(shape({ stripe: 'none', role }));
    q.onboard = { ...q.onboard, note: 'Could not open Stripe. Try again.' };
    show(<GetPaidStart />, START);
    if (role === 'owner') expect(screen.getByTestId('getpaid-start-error-note').textContent).toBe('Could not open Stripe. Try again.');
  });
});

describe('Get paid start, flag on: frame states', () => {
  it('no page, wrong page, loading', () => {
    load(shape({}));
    q.home = pending();
    show(<GetPaidStart />, START);
    expect(screen.getByTestId('getpaid-start-home-loading')).toBeTruthy();
    cleanup();
    load(shape({}));
    show(<GetPaidStart />, '/account/p3/get-paid?o=someone-else');
    expect(screen.getByTestId('getpaid-start-wrong')).toBeTruthy();
    expect(screen.getByTestId('getpaid-start-wrong-home')).toBeTruthy();
  });
});

describe('You-tab row, flag on', () => {
  it.each(['none', 'started', 'waiting', 'connected'] as const)('%s: same ids, tag text, link, 44px+ tall', (stripe) => {
    load(shape({ stripe }));
    show(<GetPaidRow />, '/account/p3/you');
    const row = screen.getByTestId('tix-you-getpaid') as HTMLAnchorElement;
    expect(row.getAttribute('href')).toContain('/get-paid');
    expect(row.textContent).toContain('Get paid');
    expect(screen.getByTestId('tix-you-getpaid-tag').textContent).toBe(STRIPE_COPY[stripe].tag);
    expect(parseInt(row.style.minHeight, 10)).toBeGreaterThanOrEqual(44);
    expect(row.className).not.toMatch(/p3-card/);
  });
});
