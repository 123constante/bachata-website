// DRAWING COPY of popupHtml in src/modules/home-map/EventMap.tsx: the only change is line 1.
import { deriveCategory, eventScene, CATEGORY_COLORS, CATEGORY_LABEL, formatTimeRange, type MapEvent } from '@/modules/home-map/mapTypes';
import { optimizedImageUrl } from '@/lib/imageCdn';
import { cancelledLabel } from '@/lib/cancelLabel';
function esc(s: string | null | undefined): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}


const PIN_SVG =
  '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-5.7 7-11a7 7 0 1 0-14 0c0 5.3 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/></svg>';


const ARROW_SVG =
  '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

export function popupHtml(e: MapEvent, line1: string | null): string {
  const cat = deriveCategory(e);
  const color = CATEGORY_COLORS[cat];
  const scene = eventScene(e);
  const cover = e.cover_image_url
    ? `<img class="cv-fill" src="${esc(optimizedImageUrl(e.cover_image_url, 640))}" loading="lazy" alt="" data-scene="${scene}" />`
    : '';
  // Container carries the scene gradient up-front only when there's no cover; on
  // an img error the delegated map-container listener adds it (see posterCore).
  const sceneClass = e.cover_image_url ? '' : scene;
  const time = formatTimeRange(e);
  const line = `<div class="rpop-line"><span class="rpop-dot" style="background:${color}"></span><b style="color:${color}">${esc(
    CATEGORY_LABEL[cat],
  )}</b>${time ? ` <span>${esc(time)}</span>` : ''}</div>`;
  const venue = e.venue_name
    ? `<div class="rpop-venue">${PIN_SVG} ${esc(e.venue_name)}${e.area ? `, ${esc(e.area)}` : ''}</div>`
    : '';
  const cancelled = e.is_cancelled
    ? `<div class="rpop-cancel">${esc(cancelledLabel(e.cancellation_reason_label))}</div>`
    : '';
  const href = `/event/${esc(e.event_id)}?occurrenceId=${esc(e.occurrence_id)}`;
  return (
    `<div class="rpop"><div class="rpop-cv cv ${sceneClass}">${cover}<span class="grain"></span></div>` +
    `<div class="rpop-body">${cancelled}<div class="rpop-t">${esc(e.name)}</div>` +
    `${line1 ? `<div style="font-size:12px;font-weight:700;color:#FFA600;margin-bottom:3px">${esc(line1)}</div>` : ''}<div class="rpop-lines">${line}</div>${venue}` +
    `<a class="rpop-cta" href="${href}">View event ${ARROW_SVG}</a></div></div>`
  );
}
