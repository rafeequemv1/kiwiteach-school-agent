import { describe, expect, it } from 'vitest';
import { openSecret, sealSecret } from '../src/mcp/secret';
import { assertPublicHost, checkMcpUrl, isBlockedHost } from '../src/mcp/url-guard';

/** The SSRF guard for MCP server addresses, and the token encryption. */

describe('mcp url guard', () => {
  it.each([
    'http://mcp.example.com/',
    'ftp://mcp.example.com/',
    'https://localhost/mcp',
    'https://app.localhost/',
    'https://127.0.0.1/',
    'https://127.1/',
    'https://2130706433/',
    'https://0x7f000001/',
    'https://0x7f.0.0.1/',
    'https://017700000001/',
    'https://0.0.0.0/',
    'https://10.1.2.3/',
    'https://172.16.0.1/',
    'https://172.31.255.255/',
    'https://192.168.1.10/',
    'https://169.254.169.254/latest/meta-data',
    'https://100.64.0.1/',
    'https://224.0.0.1/',
    'https://255.255.255.255/',
    'https://[::1]/',
    'https://[::]/',
    'https://[::ffff:127.0.0.1]/',
    'https://[::ffff:7f00:1]/',
    'https://[::ffff:10.0.0.1]/',
    'https://[fd00::1]/',
    'https://[fe80::1]/',
    'https://[2002:7f00:1::]/',
    'https://[64:ff9b::a00:1]/',
    'https://intranet/',
    'https://db.internal/',
    'https://printer.local/',
    'https://mcp.example.com.localhost./',
    'https://user:pass@mcp.example.com/',
    'https://mcp.example.com:22/',
    'not a url',
  ])('refuses %s', (url) => {
    expect(() => checkMcpUrl(url)).toThrow(expect.objectContaining({ code: 'mcp_url_refused' }));
  });

  it.each([
    'https://mcp.example.com/mcp',
    'https://8.8.8.8/',
    'https://[2606:4700:4700::1111]/mcp',
    'https://mcp.example.com:8443/mcp',
    'https://172.32.0.1/',
  ])('accepts %s', (url) => {
    expect(checkMcpUrl(url).protocol).toBe('https:');
  });

  it('judges hosts as URL gives them', () => {
    expect(isBlockedHost(new URL('https://0177.0.0.1/').hostname)).toBe(true);
    expect(isBlockedHost('tools.example.org')).toBe(false);
  });

  it('refuses names that resolve to private addresses (DNS rebinding)', async () => {
    const url = new URL('https://mcp.example.com/');
    await expect(assertPublicHost(url, async () => ['10.0.0.7'])).rejects.toMatchObject({
      code: 'mcp_url_refused',
    });
    await expect(
      assertPublicHost(url, async () => ['93.184.216.34', '::ffff:192.168.0.1']),
    ).rejects.toMatchObject({ code: 'mcp_url_refused' });
    await expect(assertPublicHost(url, async () => [])).rejects.toMatchObject({
      code: 'mcp_url_refused',
    });
    await expect(
      assertPublicHost(url, async () => {
        throw new Error('dns down');
      }),
    ).rejects.toMatchObject({ code: 'mcp_unreachable' });
    await expect(
      assertPublicHost(url, async () => ['93.184.216.34', '2606:2800:220:1::1']),
    ).resolves.toBeUndefined();
  });
});

describe('mcp token encryption', () => {
  const secret = 'test-only-secret-that-is-at-least-32-chars';
  const owner = { userId: 'u1', schoolId: 's1', serverId: 'm1' };

  it('opens only for the same key, owner and row', async () => {
    const sealed = await sealSecret(secret, owner, 'tok-123');
    expect(sealed).not.toContain('tok-123');
    expect(await openSecret(secret, owner, sealed)).toBe('tok-123');
    expect(await openSecret(secret, { ...owner, userId: 'u2' }, sealed)).toBeNull();
    expect(await openSecret(secret, { ...owner, serverId: 'm2' }, sealed)).toBeNull();
    expect(await openSecret(`${secret}x`, owner, sealed)).toBeNull();
    expect(await openSecret(secret, owner, `${sealed.slice(0, -3)}AAA`)).toBeNull();
    expect(await sealSecret(secret, owner, 'tok-123')).not.toBe(sealed);
  });
});
