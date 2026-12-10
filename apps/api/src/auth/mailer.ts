import type { Bindings } from '../env';

/** Sends a sign-in code through the Cloudflare Email Service binding. */
export async function sendSignInCode(
  env: Pick<Bindings, 'EMAIL'>,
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
  await env.EMAIL.send({
    from: { name: 'KiwiTeach', email: from },
    to,
    subject: `${code} is your KiwiTeach sign-in code`,
    text,
    html,
  });
}
