// The two reminder emails. Pure text: this is the shape that moves to admin supabase/functions/_shared/photoNudge.ts.
export type Reminder = { nth: 1 | 2; photoOnly: boolean };

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function reminderEmail(firstName: string, { nth, photoOnly }: Reminder, resumeUrl: string, stopUrl: string) {
  const hi = firstName ? `Hi ${firstName},` : 'Hi,';
  const subject = photoOnly ? 'Your dancer profile only needs a photo' : nth === 1 ? 'Finish your dancer profile' : 'Your dancer profile is still not finished';
  const what = photoOnly ? 'your dancer profile only needs a photo.' : nth === 1 ? 'your dancer profile is not finished yet. Carry on where you stopped.' : 'your dancer profile is still not finished. Carry on where you stopped.';
  const last = nth === 2 ? ' This is our last reminder.' : '';
  const button = photoOnly ? 'Add my photo' : 'Finish my profile';
  const html = [
    `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.4;color:#111">`,
    `<p style="margin:0 0 16px">${escapeHtml(hi)} ${what}${last}</p>`,
    `<p style="margin:0 0 20px"><a href="${escapeHtml(resumeUrl)}" style="display:inline-block;background:#111;color:#fff;text-decoration:none;padding:12px 20px;border-radius:6px;font-weight:bold">${button}</a></p>`,
    `<p style="margin:0;font-size:13px;color:#555">About your Bachata Calendar profile. <a href="${escapeHtml(stopUrl)}" style="color:#555">Stop these emails</a></p>`,
    `</div>`,
  ].join('\n');
  const text = [`${hi} ${what}${last}`, '', `${button}: ${resumeUrl}`, '', 'About your Bachata Calendar profile.', `Stop these emails: ${stopUrl}`].join('\n');
  return { subject, html, text };
}
