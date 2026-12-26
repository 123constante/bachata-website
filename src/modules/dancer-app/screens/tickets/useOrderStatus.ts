import { useEffect, useState } from 'react';
import { MAX_ORDER_POLLS, pollDelayMs, type OrderStatusReading } from '@/modules/tickets/ticketCheckoutModel';
import { readOrderStatus } from '@/modules/tickets/ticketCheckoutApi';

/**
 * The order read the thank-you page and the dancer app's Tickets tab share: first read now,
 * then 2, 4, 8 s and every 15 s, at most MAX_ORDER_POLLS repeats, and only while the server
 * says pending (retry_later is the server asking us to wait, and a failed request reads the
 * same way). Coming back online or back to the tab reads again at once, without using up a
 * repeat, also after giving up. Stopped on unmount. `gaveUp` = not settled after the last poll.
 */
export function useOrderStatus(orderId: string | null): { reading: OrderStatusReading | null; gaveUp: boolean } {
  const [reading, setReading] = useState<OrderStatusReading | null>(null);
  const [gaveUp, setGaveUp] = useState(false);
  useEffect(() => {
    setReading(null);
    setGaveUp(false);
    if (!orderId) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let busy = false;
    let settled = false;
    let last = 0;
    const read = async (poll: number) => {
      busy = true;
      last = poll;
      clearTimeout(timer);
      const r = await readOrderStatus(orderId);
      busy = false;
      if (!live) return;
      setReading(r);
      if (r.status !== 'pending' && !(r.retryLater && r.status === 'unknown')) {
        settled = true;
        return;
      }
      if (poll >= MAX_ORDER_POLLS) {
        setGaveUp(true);
        return;
      }
      timer = setTimeout(() => void read(poll + 1), pollDelayMs(poll));
    };
    const wake = () => {
      if (!busy && !settled && document.visibilityState !== 'hidden') void read(last);
    };
    window.addEventListener('online', wake);
    document.addEventListener('visibilitychange', wake);
    void read(0);
    return () => {
      live = false;
      clearTimeout(timer);
      window.removeEventListener('online', wake);
      document.removeEventListener('visibilitychange', wake);
    };
  }, [orderId]);
  return { reading, gaveUp };
}
