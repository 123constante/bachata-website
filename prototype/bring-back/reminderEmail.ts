// The reminder emails ("Save your spot"). Pure text: this is the shape that moves to admin
// supabase/functions/_shared/photoNudge.ts. Tables and inline styles only, so mail apps keep the layout.
export type Reminder = { nth: 1 | 2; photoOnly: boolean };

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const HEAD = "font-family:'Bricolage Grotesque',Arial,Helvetica,sans-serif;font-weight:800";
const BODY = "font-family:'Inter Tight',Arial,Helvetica,sans-serif";

/** Four across, three down; the seventh square is the reader's empty spot. */
function wall(faces: string[]) {
  const cells = faces.slice(0, 11).map((src) =>
    `<img src="${escapeHtml(src)}" width="100%" alt="" style="display:block;width:100%;aspect-ratio:1;object-fit:cover">`);
  cells.splice(6, 0, `<div style="${HEAD};aspect-ratio:1;box-sizing:border-box;border:3px dashed #e23a24;background:#fffaf0;color:#e23a24;font-size:17px;display:flex;align-items:center;justify-content:center">YOU?</div>`);
  const rows = [0, 4, 8].map((i) =>
    `<tr>${cells.slice(i, i + 4).map((c) => `<td width="25%" style="padding:1px">${c}</td>`).join('')}</tr>`);
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="table-layout:fixed;background:#151311">${rows.join('')}</table>`;
}

export function reminderEmail(firstName: string, { nth, photoOnly }: Reminder, resumeUrl: string, stopUrl: string, faces: string[]) {
  const name = firstName ? `, ${firstName}` : '';
  const subject = photoOnly ? 'Your spot only needs a photo' : nth === 1 ? `${firstName ? `${firstName}, there` : 'There'} is a space with your name on it` : 'Last call: your spot is still open';
  const headline = photoOnly ? ['ONE', 'PHOTO', 'TO GO'] : nth === 1 ? ['SAVE', 'YOUR', 'SPOT'] : ['LAST', 'CALL'];
  const title = `Come and join us${name}.`;
  const line = photoOnly
    ? 'Everything is ready except your photo. It takes about a minute.'
    : nth === 1 ? 'The dancers are in. Your face is the one missing. It takes about 2 minutes.'
      : 'Your spot is still open. This is our last reminder.';
  const button = photoOnly ? 'Add my photo' : 'Take my spot';
  const why = 'You get this because you started a Bachata Calendar profile.';
  const html = [
    `<div style="${BODY};background:#f2eadb;color:#151311;max-width:480px;margin:0 auto">`,
    `<div style="${HEAD};letter-spacing:2px;font-size:12px;padding:12px 16px">BACHATA CALENDAR</div>`,
    `<div style="${HEAD};background:#e23a24;color:#fffaf0;padding:18px 16px;font-size:54px;line-height:0.95">${headline.join('<br>')}</div>`,
    wall(faces),
    `<div style="padding:18px 16px">`,
    `<div style="${HEAD};font-size:27px;line-height:1.1;margin:0 0 8px">${escapeHtml(title)}</div>`,
    `<p style="margin:0 0 18px;font-size:16px;line-height:1.4">${line}</p>`,
    `<a href="${escapeHtml(resumeUrl)}" style="${HEAD};display:block;text-align:center;background:#e23a24;color:#fffaf0;border:2px solid #151311;border-radius:4px;box-shadow:4px 4px 0 #151311;text-decoration:none;padding:15px;font-size:18px">${button}</a>`,
    `</div>`,
    `<p style="margin:0;padding:14px 22px 26px;font-size:12px;color:#6b6257;text-align:center">${why}<br><a href="${escapeHtml(stopUrl)}" style="color:#6b6257;text-decoration:underline">Stop these reminders</a></p>`,
    `</div>`,
  ].join('\n');
  const text = [title, line, '', `${button}: ${resumeUrl}`, '', why, `Stop these reminders: ${stopUrl}`].join('\n');
  return { subject, html, text };
}
