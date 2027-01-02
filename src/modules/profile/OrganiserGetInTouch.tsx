import { Fragment } from 'react';
import { PUBLIC_LINK_REL } from '@/lib/organiserLinkLabels';
import { RetryButton } from './RetryButton';

/**
 * Contact: one card, rows in a fixed order -- WhatsApp, Call, Instagram, Website.
 * The whole row is the link. A row with no value is not rendered; no row at all
 * means no section. Email and Facebook are not rows (owner decisions).
 *
 * The phone comes from get_organiser_public_contact_v1 (consent applied there):
 * hidden means neither WhatsApp nor Call, and no number anywhere. When that read
 * FAILS the rows from stored links still show and one line says so with a retry
 * -- a failure is never shown as "no number". Look: organiserPhoneLook.css.
 */
type ContactRowKey = 'whatsapp' | 'call' | 'instagram' | 'website';

export interface ContactRow {
  key: ContactRowKey;
  label: string;
  /** What the row shows under its label. */
  display: string;
  href: string;
}

export interface ContactInput {
  phone: string | null | undefined;
  whatsappHref: string | null | undefined;
  telHref: string | null | undefined;
  instagramUrl: string | null | undefined;
  instagramHandle: string | null | undefined;
  websiteUrl: string | null | undefined;
}

const clean = (v: string | null | undefined): string | null => {
  const t = typeof v === 'string' ? v.trim() : '';
  return t === '' ? null : t;
};

/** The ONE mapping from what the page read to the rows a visitor sees. */
export function buildContactRows(c: ContactInput): ContactRow[] {
  const rows: ContactRow[] = [];
  const phone = clean(c.phone);
  const wa = clean(c.whatsappHref);
  const tel = clean(c.telHref);
  if (phone && wa) rows.push({ key: 'whatsapp', label: 'Message on WhatsApp', display: phone, href: wa });
  if (phone && tel) rows.push({ key: 'call', label: 'Call', display: phone, href: tel });
  const ig = clean(c.instagramUrl);
  if (ig) {
    const handle = clean(c.instagramHandle);
    rows.push({ key: 'instagram', label: 'Instagram', display: handle && handle !== 'Instagram' ? handle : ig.replace(/^https?:\/\/(www\.)?/i, ''), href: ig });
  }
  const site = clean(c.websiteUrl);
  if (site) rows.push({ key: 'website', label: 'Website', display: site.replace(/^https?:\/\//i, '').replace(/\/+$/, ''), href: site });
  return rows;
}

const ICONS: Record<ContactRowKey, string> = {
  whatsapp: 'M.057 24l1.687-6.163a11.867 11.867 0 01-1.587-5.946C.16 5.335 5.495 0 12.05 0a11.817 11.817 0 018.413 3.488 11.824 11.824 0 013.48 8.414c-.003 6.557-5.338 11.892-11.893 11.892a11.9 11.9 0 01-5.688-1.448L.057 24zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884a9.86 9.86 0 001.51 5.26l-.999 3.648 3.488-.967zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z',
  call: 'M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z',
  instagram: 'M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077',
  website: 'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zm6.93 6h-2.95c-.32-1.25-.78-2.45-1.38-3.56 1.84.63 3.37 1.91 4.33 3.56zM12 4.04c.83 1.2 1.48 2.53 1.91 3.96h-3.82c.43-1.43 1.08-2.76 1.91-3.96zM4.26 14C4.1 13.36 4 12.69 4 12s.1-1.36.26-2h3.38c-.08.66-.14 1.32-.14 2 0 .68.06 1.34.14 2H4.26zm.82 2h2.95c.32 1.25.78 2.45 1.38 3.56-1.84-.63-3.37-1.9-4.33-3.56zm2.95-8H5.08c.96-1.66 2.49-2.93 4.33-3.56C8.81 5.55 8.35 6.75 8.03 8zM12 19.96c-.83-1.2-1.48-2.53-1.91-3.96h3.82c-.43 1.43-1.08 2.76-1.91 3.96zM14.34 14H9.66c-.09-.66-.16-1.32-.16-2 0-.68.07-1.35.16-2h4.68c.09.65.16 1.32.16 2 0 .68-.07 1.34-.16 2zm.25 5.56c.6-1.11 1.06-2.31 1.38-3.56h2.95c-.96 1.65-2.49 2.93-4.33 3.56zM16.36 14c.08-.66.14-1.32.14-2 0-.68-.06-1.34-.14-2h3.38c.16.64.26 1.31.26 2s-.1 1.36-.26 2h-3.38z',
};

/** Long addresses break before a dot, slash or underscore. */
const breakable = (text: string) => text.split(/(?=[./_])/).map((part, i) => <Fragment key={i}>{i > 0 && <wbr />}{part}</Fragment>);

export function OrganiserGetInTouch({ rows, contactFailed, retrying = false, onRetry }: {
  rows: ContactRow[];
  /** get_organiser_public_contact_v1 failed: the phone is unknown, not absent. */
  contactFailed: boolean;
  /** The contact refetch is running: Try again shows its pending state. */
  retrying?: boolean;
  onRetry: () => void;
}) {
  if (rows.length === 0 && !contactFailed) return null;
  return (
    <section data-testid="org-get-in-touch">
      <h2 className="org-title">Contact</h2>
      {rows.length > 0 && (
        <ul className="org-c-list">
          {rows.map((r) => (
            <li key={r.key} data-contact-row={r.key} className="org-c-row">
              <a href={r.href} className="org-c-link" aria-label={`${r.label}, ${r.display}`} {...(r.key === 'call' ? {} : { target: '_blank', rel: PUBLIC_LINK_REL })}>
                <span className="org-c-tile"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={ICONS[r.key]} /></svg></span>
                <span className="org-c-text">
                  <span className="org-c-label">{r.label}</span>
                  <span className="org-c-val">
                    {breakable(r.display)}
                    <svg className="org-c-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" /></svg>
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {contactFailed && (
        <div data-testid="org-contact-error" className="org-fail" role="status">
          <p>Contact details didn&rsquo;t load.</p>
          <RetryButton onRetry={onRetry} pending={retrying} />
        </div>
      )}
    </section>
  );
}
