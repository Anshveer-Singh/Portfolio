import { profile } from './data';

const EMAIL_RE = /^[^\s@,;<>"()]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9-]{2,}$/i;

/** Slips of the finger that would send the reply nowhere, or to a stranger. */
const SLIPS = {
  'gmial.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmaill.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.cm': 'gmail.com',
  'gmail.in': 'gmail.com',
  'hotmial.com': 'hotmail.com',
  'hotmail.con': 'hotmail.com',
  'outlok.com': 'outlook.com',
  'outlook.con': 'outlook.com',
  'yaho.com': 'yahoo.com',
  'yahoo.con': 'yahoo.com',
  'iclod.com': 'icloud.com',
  'icloud.con': 'icloud.com',
};

/** One spelling per mailbox: Gmail ignores dots, and most hosts ignore +tags. */
export function mailbox(email) {
  const at = email.lastIndexOf('@');
  let name = email.slice(0, at).toLowerCase().split('+')[0];
  let host = email.slice(at + 1).toLowerCase();
  if (host === 'googlemail.com') host = 'gmail.com';
  if (host === 'gmail.com') name = name.replaceAll('.', '');
  return `${name}@${host}`;
}

/** What is wrong with a sender's address, in words, or '' if nothing is. Runs in the form and again on the server. */
export function emailProblem(value) {
  const email = typeof value === 'string' ? value.trim() : '';
  if (!email) return 'Add your email so I can reply.';
  if (email.length > 254 || !EMAIL_RE.test(email)) return 'That email address doesn’t look complete.';
  const at = email.lastIndexOf('@');
  const host = email.slice(at + 1).toLowerCase();
  if (mailbox(email) === mailbox(profile.email) || host === 'anshveersingh.in') return 'That’s my address. Use yours, so I can reply to you.';
  if (Object.hasOwn(SLIPS, host)) return `Did you mean ${email.slice(0, at)}@${SLIPS[host]}?`;
  return '';
}
