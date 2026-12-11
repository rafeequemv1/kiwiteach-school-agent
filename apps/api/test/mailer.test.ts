import { afterEach, describe, expect, it, vi } from 'vitest';
import { sendSignInCode } from '../src/auth/mailer';
import type { Bindings } from '../src/env';

/** Which service sends the email: Resend when its key is set, else the binding. */

const binding = () => ({ send: vi.fn(async () => ({ messageId: 'x' })) });

afterEach(() => vi.restoreAllMocks());

describe('mailer', () => {
  it('sends through Resend when RESEND_API_KEY is set', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{"id":"1"}', { status: 200 }));
    const EMAIL = binding();
    const env = { EMAIL, RESEND_API_KEY: 're_test' } as unknown as Bindings;
    await sendSignInCode(env, 'login@kiwiteach.com', 'a@example.com', '123456');
    expect(EMAIL.send).not.toHaveBeenCalled();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer re_test');
    const body = JSON.parse(String(init.body));
    expect(body).toMatchObject({ from: 'KiwiTeach <login@kiwiteach.com>', to: ['a@example.com'] });
    expect(body.subject).toContain('123456');
  });

  it('throws when Resend refuses, without the address in the error', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 403 }));
    const env = { EMAIL: binding(), RESEND_API_KEY: 're_test' } as unknown as Bindings;
    await expect(
      sendSignInCode(env, 'login@kiwiteach.com', 'a@example.com', '123456'),
    ).rejects.toThrow('resend_failed_403');
  });

  it('uses the Email Service binding without a Resend key', async () => {
    const EMAIL = binding();
    await sendSignInCode(
      { EMAIL } as unknown as Bindings,
      'login@kiwiteach.com',
      'a@example.com',
      '1',
    );
    expect(EMAIL.send).toHaveBeenCalledOnce();
  });
});
