import type { Bindings } from '../env';

type MailEnv = Pick<Bindings, 'EMAIL' | 'RESEND_API_KEY'>;
interface Mail {
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}

/**
 * Sends through Resend when RESEND_API_KEY is set, otherwise through the
 * Cloudflare Email Service binding. Throws on failure; callers turn that into
 * email_unavailable. The error never carries the address.
 */
async function deliver(env: MailEnv, mail: Mail): Promise<void> {
  if (!env.RESEND_API_KEY) {
    await env.EMAIL.send({ ...mail, from: { name: 'KiwiTeach', email: mail.from } });
    return;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env.RESEND_API_KEY}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ ...mail, from: `KiwiTeach <${mail.from}>`, to: [mail.to] }),
  });
  if (!res.ok) throw new Error(`resend_failed_${res.status}`);
}

/** Sends a sign-in code. */
export async function sendSignInCode(
  env: MailEnv,
  from: string,
  to: string,
  code: string,
): Promise<void> {
  const text = [
    `Your KiwiTeach sign-in code is ${code}`,
    '',
    'It works for 10 minutes. If you did not ask for it, you can ignore this email.',
  ].join('\n');
  const html = `<p>Your KiwiTeach sign-in code is</p>
<p style="font-size:28px;font-weight:700;letter-spacing:6px;font-family:monospace">${code}</p>
<p>It works for 10 minutes. If you did not ask for it, you can ignore this email.</p>`;
  await deliver(env, {
    from,
    to,
    subject: `${code} is your KiwiTeach sign-in code`,
    text,
    html,
  });
}

const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] ?? ch,
  );

/** Tells someone they were invited to a school; they accept after signing in with this email. */
export async function sendInvite(
  env: MailEnv,
  from: string,
  to: string,
  invite: { schoolName: string; role: string; inviter: string | null; link: string },
): Promise<void> {
  const who = invite.inviter ? `${invite.inviter} invited you` : 'You have been invited';
  const line = `${who} to join ${invite.schoolName} on KiwiTeach as ${invite.role === 'admin' ? 'an admin' : `a ${invite.role}`}.`;
  const text = [
    line,
    '',
    `Sign in with this email address to accept: ${invite.link}`,
    '',
    'The invitation lasts 14 days. If you were not expecting it, you can ignore this email.',
  ].join('\n');
  const html = `<p>${escapeHtml(line)}</p>
<p><a href="${escapeHtml(invite.link)}">Sign in to accept</a> with this email address.</p>
<p>The invitation lasts 14 days. If you were not expecting it, you can ignore this email.</p>`;
  await deliver(env, {
    from,
    to,
    subject: `Join ${invite.schoolName} on KiwiTeach`,
    text,
    html,
  });
}
