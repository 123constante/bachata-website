// MOCKUP ONLY. Puts a new part inside the REAL page: one host per matching element, before it or at its end.
import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export function Into({ select, before = false, render }: { select: string; before?: boolean; render: (el: Element) => ReactNode }) {
  const [hosts, setHosts] = useState<{ el: Element; host: HTMLElement }[]>([]);
  useEffect(() => {
    const made = new Map<Element, HTMLElement>();
    const scan = () => {
      let changed = false;
      for (const [el, host] of made) if (!el.isConnected) { host.remove(); made.delete(el); changed = true; }
      document.querySelectorAll(select).forEach((el) => {
        if (made.has(el)) return;
        const host = document.createElement('div');
        if (before) el.before(host); else el.append(host);
        made.set(el, host);
        changed = true;
      });
      if (changed) setHosts([...made].map(([el, host]) => ({ el, host })));
    };
    scan();
    const watch = new MutationObserver(scan);
    watch.observe(document.body, { childList: true, subtree: true });
    return () => { watch.disconnect(); made.forEach((h) => h.remove()); };
  }, [select, before]);
  return <>{hosts.map(({ el, host }, i) => createPortal(render(el), host, String(i)))}</>;
}
