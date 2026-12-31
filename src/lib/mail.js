import { profile } from './data';

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (v = '') => String(v).replace(/[&<>"']/g, (c) => ESCAPES[c]);

const SITE = 'https://anshveersingh.in';
const SERIF = "'Instrument Serif',Georgia,'Times New Roman',serif";
const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const text = `margin:0 0 18px;font-family:${SANS};font-size:16px;line-height:1.6;color:#c3c9de;`;
const link = 'color:#dfe8ff;text-decoration:underline;';
const mailto = (email) => `mailto:${encodeURIComponent(email).replaceAll('%40', '@')}`;

/** The page's look in a letter: ink, ice and serif, over the two planets. Tables and inline styles, because mail apps need them. */
function letter({ title, preview, body }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>${esc(title)}</title>
<style>:root{color-scheme:dark}@media(max-width:480px){.pad{padding-left:24px!important;padding-right:24px!important}.h{font-size:36px!important}}</style>
</head>
<body style="margin:0;padding:0;background-color:#07070d;" bgcolor="#07070d">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#07070d" style="background-color:#07070d;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">
<tr><td class="pad" style="padding:36px 40px 0;font-family:${SERIF};font-size:20px;color:#dfe8ff;"><a href="${SITE}" style="color:#dfe8ff;text-decoration:none;">${esc(profile.name)}</a></td></tr>
<tr><td class="pad" style="padding:52px 40px 28px;">
<h1 class="h" style="margin:0 0 26px;font-family:${SERIF};font-weight:400;font-size:46px;line-height:1.08;letter-spacing:-0.02em;color:#f4f6fd;">${esc(title)}</h1>
${body}
</td></tr>
<tr><td style="font-size:0;line-height:0;"><img src="${SITE}/mail/planets.jpg" width="600" alt="" style="display:block;width:100%;height:auto;border:0;"></td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

/** To him: who wrote, and what they said. */
export function noticeMail({ email, subject, message, via }) {
  const when = new Intl.DateTimeFormat('en-IN', { timeZone: profile.timezone, dateStyle: 'medium', timeStyle: 'short' }).format(new Date());
  const reply = `${mailto(email)}?subject=${encodeURIComponent(`Re: ${subject}`)}`;
  return {
    subject: `PORTFOLIO: ${subject}`,
    html: letter({
      title: subject,
      preview: message.slice(0, 120),
      body: `<p style="${text}">From <a href="${esc(mailto(email))}" style="${link}">${esc(email)}</a><br><span style="font-size:14px;color:#a0a8c4;">${esc(via)}, ${esc(when)}</span></p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:26px 0;border-top:1px solid #2a2e42;border-bottom:1px solid #2a2e42;font-family:${SANS};font-size:17px;line-height:1.65;color:#f4f6fd;white-space:pre-wrap;word-break:break-word;">${esc(message)}</td></tr></table>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:30px;"><tr><td bgcolor="#dfe8ff" style="border-radius:999px;background-color:#dfe8ff;"><a href="${esc(reply)}" style="display:inline-block;padding:14px 30px;font-family:${SANS};font-size:16px;font-weight:600;color:#07070d;text-decoration:none;">Reply</a></td></tr></table>`,
    }),
    text: `${subject}\nFrom ${email}\n${via}, ${when}\n\n${message}\n`,
  };
}

/**
 * To whoever wrote. It never repeats what they typed: the address is not proven to be theirs,
 * and quoting it would let anyone send their own words to a stranger from this domain.
 */
export function thanksMail() {
  const [github, linkedin] = profile.socials;
  const a = (href, label) => `<a href="${esc(href)}" style="${link}">${esc(label)}</a>`;
  return {
    subject: 'Your message reached me',
    html: letter({
      title: 'Your message reached me.',
      preview: 'Thank you for writing. I’ll reply to you at this address.',
      body: `<p style="${text}">Thank you for writing to me through my portfolio. I’ll read it and reply to you at this address.</p>
<p style="${text}">To add something, reply to this email. It comes straight to me. You can also call me on <span style="white-space:nowrap;">${a(`tel:${profile.phone.replace(/\s/g, '')}`, profile.phone)}</span>.</p>
<p style="margin:34px 0 4px;font-family:${SERIF};font-size:26px;line-height:1.2;color:#f4f6fd;">${esc(profile.name)}</p>
<p style="${text}">${a(SITE, 'Portfolio')} &nbsp;&nbsp; ${a(github.url, github.label)} &nbsp;&nbsp; ${a(linkedin.url, linkedin.label)}</p>
<p style="margin:0;font-family:${SANS};font-size:13px;line-height:1.5;color:#a0a8c4;">If you didn’t write to me, someone typed your address by mistake. You can ignore this email.</p>`,
    }),
    text: `Your message reached me.\n\nThank you for writing to me through my portfolio. I'll read it and reply to you at this address.\n\nTo add something, reply to this email. It comes straight to me. You can also call me on ${profile.phone}.\n\n${profile.name}\n${SITE}\n${github.url}\n${linkedin.url}\n\nIf you didn't write to me, someone typed your address by mistake. You can ignore this email.\n`,
  };
}
