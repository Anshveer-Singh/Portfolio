import { Resolver } from 'node:dns/promises';
import { Resend } from 'resend';
import { profile } from '@/lib/data';
import { emailProblem, mailbox } from '@/lib/email';
import { clientIp, crossOrigin, rateLimited } from '@/lib/guard';
import { noticeMail, thanksMail } from '@/lib/mail';

const HOUR = 60 * 60 * 1000;
const VIA = { chat: 'Sent from the AI chat', form: 'Sent from the contact form' };
const no = (error, status, field) => Response.json({ error, field }, { status });

let resend;

/** False only when the domain certainly takes no mail; a slow or failing lookup never blocks a real person. */
async function takesMail(host) {
  const dns = new Resolver({ timeout: 1500, tries: 2 });
  const gone = (e) => e.code === 'ENOTFOUND' || e.code === 'ENODATA';
  try {
    return (await dns.resolveMx(host)).some((r) => r.exchange && r.exchange !== '.');
  } catch (e) {
    if (!gone(e)) return true;
  }
  // With no mail record, mail goes to the domain's own address, if it has one.
  try {
    return (await dns.resolve4(host)).length > 0;
  } catch (e) {
    return !gone(e);
  }
}

export async function POST(request) {
  if (!process.env.RESEND_API_KEY) {
    console.error('Resend Error: RESEND_API_KEY is not set');
    return no('Email is not configured on this server.', 503);
  }
  if (crossOrigin(request)) return no('Forbidden', 403);
  const ip = clientIp(request);
  if (rateLimited(`try:${ip}`, 30, HOUR)) return no('Too many tries. Please email me directly instead.', 429);

  const input = await request.json().catch(() => null);
  if (!input || typeof input !== 'object') return no('That message could not be read.', 400);
  if (input.company) return Response.json({ success: true });

  const problem = emailProblem(input.email);
  if (problem) return no(problem, 400, 'email');
  if (typeof input.message !== 'string' || !input.message.trim()) return no('Write a message first.', 400, 'message');
  const email = input.email.trim();
  const host = email.slice(email.lastIndexOf('@') + 1);
  if (!(await takesMail(host))) return no(`${host} doesn’t accept email. Check the address.`, 400, 'email');

  // Only messages that get this far count, so a typo doesn't use one up.
  if (rateLimited(`send:${ip}`, 3, HOUR)) return no('Too many messages. Please email me directly instead.', 429);

  resend ??= new Resend(process.env.RESEND_API_KEY);
  const subject = String(input.subject || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 150) || 'New message';
  try {
    const { error } = await resend.emails.send({
      from: 'Anshveer Portfolio <noreply@anshveersingh.in>',
      to: [profile.email],
      replyTo: email,
      ...noticeMail({ email, subject, message: input.message.trim().slice(0, 5000), via: VIA[input.via] ?? 'Sent from your portfolio' }),
    });
    if (error) throw new Error(error.message);
  } catch (e) {
    console.error('Resend Error:', e);
    return no('Could not send right now.', 502);
  }

  // His copy is in. A confirmation that fails must not read as a lost message, and nobody gets more than two a day.
  if (!rateLimited(`thanks:${mailbox(email)}`, 2, 24 * HOUR)) {
    try {
      const { error } = await resend.emails.send({
        from: 'Anshveer Singh <noreply@anshveersingh.in>',
        to: [email],
        replyTo: profile.email,
        ...thanksMail(),
      });
      if (error) throw new Error(error.message);
    } catch (e) {
      console.error('Resend confirmation error:', e);
    }
  }
  return Response.json({ success: true });
}
