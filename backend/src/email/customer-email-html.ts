import type { CustomerEmail } from './customer-mailer.js';

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Blank lines make paragraphs, a single line break stays a line break. */
const paragraphs = (message: string) =>
  message
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#333">${escape(p.trim()).replace(/\n/g, '<br>')}</p>`)
    .join('');

/** The email as HTML: the event text, a button to the store, and the unsubscribe line in French and Arabic. */
export function customerEmailHtml({ title, message, unsubscribeUrl }: CustomerEmail, storeUrl: string) {
  const store = storeUrl
    ? `<p style="margin:24px 0"><a href="${escape(storeUrl)}" style="display:inline-block;background:#1f5d3a;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 24px;border-radius:999px">Visiter la boutique &nbsp;·&nbsp; زيارة المتجر</a></p>`
    : '';
  return `<!doctype html>
<html lang="fr"><body style="margin:0;padding:24px;background:#f6f3ea;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px">
<h1 style="margin:0 0 18px;font-size:22px;color:#1f5d3a">${escape(title)}</h1>
${paragraphs(message)}
${store}
<hr style="border:none;border-top:1px solid #eee;margin:24px 0 14px">
<p style="margin:0 0 6px;font-size:12px;color:#777">Vous recevez cet email parce que vous avez choisi de recevoir nos actualités. <a href="${escape(unsubscribeUrl)}" style="color:#777">Se désabonner</a></p>
<p dir="rtl" style="margin:0;font-size:12px;color:#777">تتلقى هذا البريد لأنك اخترت متابعة أخبارنا. <a href="${escape(unsubscribeUrl)}" style="color:#777">إلغاء الاشتراك</a></p>
</div></body></html>`;
}

/** The same email as plain text, which mail filters like to see next to the HTML. */
export function customerEmailText({ title, message, unsubscribeUrl }: CustomerEmail, storeUrl: string) {
  return [
    title,
    '',
    message,
    '',
    storeUrl ? `Boutique / المتجر : ${storeUrl}` : '',
    '',
    '--',
    `Vous recevez cet email parce que vous avez choisi de recevoir nos actualités. Se désabonner : ${unsubscribeUrl}`,
    `إلغاء الاشتراك: ${unsubscribeUrl}`,
  ]
    .filter((line, i, all) => line !== '' || all[i - 1] !== '')
    .join('\n');
}
