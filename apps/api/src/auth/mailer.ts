import { DEFAULT_PLATFORM_BRANDING } from '@kiwiteach/shared';
import type { Bindings } from '../env';

type MailEnv = Pick<Bindings, 'EMAIL' | 'RESEND_API_KEY'>;
interface Mail {
  /** The sender's name: KiwiTeach's platform name (Admin → Branding). */
  fromName: string;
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
async function deliver(env: MailEnv, { fromName, ...mail }: Mail): Promise<void> {
  const name = fromName.replace(/[<>"\r\n]/g, '');
  if (!env.RESEND_API_KEY) {
    await env.EMAIL.send({ ...mail, from: { name, email: mail.from } });
    return;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env.RESEND_API_KEY}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ ...mail, from: `${name} <${mail.from}>`, to: [mail.to] }),
  });
  if (!res.ok) throw new Error(`resend_failed_${res.status}`);
}

/** KiwiTeach's name and support address in emails (Admin → Branding). */
export interface MailBrand {
  name: string;
  supportEmail: string | null;
}
const DEFAULT_BRAND: MailBrand = {
  name: DEFAULT_PLATFORM_BRANDING.name,
  supportEmail: DEFAULT_PLATFORM_BRANDING.supportEmail,
};

/** A closing line naming the support address, when there is one. */
const support = (brand: MailBrand) =>
  brand.supportEmail
    ? {
        text: `Questions? Write to ${brand.supportEmail}.`,
        html: `<p>Questions? Write to ${escapeHtml(brand.supportEmail)}.</p>`,
      }
    : { text: '', html: '' };

/** Sends a sign-in code. */
export async function sendSignInCode(
  env: MailEnv,
  from: string,
  to: string,
  code: string,
  brand: MailBrand = DEFAULT_BRAND,
): Promise<void> {
  const help = support(brand);
  const text = [
    `Your ${brand.name} sign-in code is ${code}`,
    '',
    'It works for 10 minutes. If you did not ask for it, you can ignore this email.',
    ...(help.text ? ['', help.text] : []),
  ].join('\n');
  const html = `<p>Your ${escapeHtml(brand.name)} sign-in code is</p>
<p style="font-size:28px;font-weight:700;letter-spacing:6px;font-family:monospace">${code}</p>
<p>It works for 10 minutes. If you did not ask for it, you can ignore this email.</p>${help.html}`;
  await deliver(env, {
    fromName: brand.name,
    from,
    to,
    subject: `${code} is your ${brand.name} sign-in code`,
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
  brand: MailBrand = DEFAULT_BRAND,
): Promise<void> {
  const help = support(brand);
  const who = invite.inviter ? `${invite.inviter} invited you` : 'You have been invited';
  const line = `${who} to join ${invite.schoolName} on ${brand.name} as ${invite.role === 'admin' ? 'an admin' : `a ${invite.role}`}.`;
  const text = [
    line,
    '',
    `Sign in with this email address to accept: ${invite.link}`,
    '',
    'The invitation lasts 14 days. If you were not expecting it, you can ignore this email.',
    ...(help.text ? ['', help.text] : []),
  ].join('\n');
  const html = `<p>${escapeHtml(line)}</p>
<p><a href="${escapeHtml(invite.link)}">Sign in to accept</a> with this email address.</p>
<p>The invitation lasts 14 days. If you were not expecting it, you can ignore this email.</p>${help.html}`;
  await deliver(env, {
    fromName: brand.name,
    from,
    to,
    subject: `Join ${invite.schoolName} on ${brand.name}`,
    text,
    html,
  });
}
