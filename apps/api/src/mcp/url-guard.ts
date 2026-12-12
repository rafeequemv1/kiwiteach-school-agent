import { ApiError } from '../errors';

/**
 * The SSRF guard for teachers' MCP servers. A server URL must be https, on
 * the default port or a plain high port, with no user name or password, and
 * its host must be a public name or address: never loopback, private,
 * link-local, carrier-grade NAT, multicast or reserved ranges, never
 * "localhost" or a single-label or internal name. Names are also resolved
 * (DNS over HTTPS) and refused if any address is not public. Requests then go
 * out with redirects refused, so a public server cannot bounce us inward.
 */

const refused = (message: string) => new ApiError(400, 'mcp_url_refused', message);

const BLOCKED_SUFFIXES = [
  '.localhost',
  '.local',
  '.localdomain',
  '.internal',
  '.intranet',
  '.lan',
  '.home',
  '.corp',
  '.private',
  '.arpa',
  '.test',
  '.invalid',
  '.example',
];

function ipv4Parts(host: string): number[] | null {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return null;
  const parts = m.slice(1).map(Number);
  return parts.every((n) => n <= 255) ? parts : null;
}

/** True for an IPv4 address that is not on the public internet. */
export function isPrivateIpv4(host: string): boolean {
  const p = ipv4Parts(host);
  if (!p) return false;
  const [a = 0, b = 0, c = 0] = p;
  return (
    a === 0 || // "this network"
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
    (a === 169 && b === 254) || // link-local, cloud metadata
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0 && (c === 0 || c === 2)) || // IETF, TEST-NET-1
    (a === 192 && b === 88 && c === 99) || // 6to4 relay
    (a === 198 && (b === 18 || b === 19)) || // benchmarking
    (a === 198 && b === 51 && c === 100) || // TEST-NET-2
    (a === 203 && b === 0 && c === 113) || // TEST-NET-3
    a >= 224 // multicast, reserved, broadcast
  );
}

/** Expands an IPv6 address (without brackets) to eight 16-bit groups, or null. */
function ipv6Groups(host: string): number[] | null {
  let text = host.toLowerCase();
  const v4 = /(\d+\.\d+\.\d+\.\d+)$/.exec(text);
  if (v4?.[1]) {
    const p = ipv4Parts(v4[1]);
    if (!p) return null;
    const [a = 0, b = 0, c = 0, d = 0] = p;
    text = `${text.slice(0, -v4[1].length)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const halves = text.split('::');
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(':') : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  const fill = halves.length === 2 ? 8 - head.length - tail.length : 0;
  if (fill < 0) return null;
  const all = [...head, ...Array<string>(fill).fill('0'), ...tail];
  if (all.length !== 8 || !all.every((g) => /^[0-9a-f]{1,4}$/.test(g))) return null;
  return all.map((g) => Number.parseInt(g, 16));
}

/** True for an IPv6 address that is not on the public internet. */
export function isPrivateIpv6(host: string): boolean {
  const g = ipv6Groups(host.replace(/^\[|\]$/g, ''));
  if (!g) return false;
  const [g0 = 0, g1 = 0, , , , g5 = 0, g6 = 0, g7 = 0] = g;
  const zeroTo = (n: number) => g.slice(0, n).every((x) => x === 0);
  if (zeroTo(8)) return true; // ::
  if (zeroTo(7) && g7 === 1) return true; // ::1
  // IPv4-mapped (::ffff:a.b.c.d) and IPv4-compatible (::a.b.c.d): judge the IPv4 address.
  if (zeroTo(5) && (g5 === 0xffff || g5 === 0)) {
    return isPrivateIpv4(`${g6 >> 8}.${g6 & 255}.${g7 >> 8}.${g7 & 255}`);
  }
  if (g0 === 0x64 && g1 === 0xff9b) return true; // NAT64
  if ((g0 & 0xfe00) === 0xfc00) return true; // unique local fc00::/7
  if ((g0 & 0xffc0) === 0xfe80) return true; // link-local fe80::/10
  if ((g0 & 0xffc0) === 0xfec0) return true; // site-local (deprecated)
  if ((g0 & 0xff00) === 0xff00) return true; // multicast
  if (g0 === 0x2001 && g1 === 0x0db8) return true; // documentation
  if (g0 === 0x2002) return true; // 6to4 can wrap any IPv4 address
  if (g0 === 0x2001 && g1 === 0) return true; // Teredo
  return false;
}

const isIpLiteral = (host: string) => ipv4Parts(host) !== null || host.startsWith('[');

/** True when a host (as URL.hostname gives it) must never be reached. */
export function isBlockedHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  if (!host) return true;
  if (host.startsWith('[')) return isPrivateIpv6(host) || ipv6Groups(host.slice(1, -1)) === null;
  if (ipv4Parts(host)) return isPrivateIpv4(host);
  // Something like 1.2.3 or 0x7f.1 that URL did not turn into an address.
  if (/^[\d.]+$/.test(host) || /^0x/i.test(host)) return true;
  if (host === 'localhost' || !host.includes('.')) return true;
  return BLOCKED_SUFFIXES.some((s) => host.endsWith(s));
}

/**
 * The URL, if it is an https URL on a public host; throws mcp_url_refused
 * otherwise. Does not resolve names (see assertPublicHost).
 */
export function checkMcpUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw refused('That is not a web address.');
  }
  if (url.protocol !== 'https:') throw refused('Only https:// addresses can be connected.');
  if (url.username || url.password) throw refused('Put the token in the token field instead.');
  if (url.port && Number(url.port) < 1024 && url.port !== '443') {
    throw refused('That port cannot be used.');
  }
  if (isBlockedHost(url.hostname)) throw refused('That address is not on the public internet.');
  url.hash = '';
  return url;
}

export type Resolver = (host: string) => Promise<string[]>;

/** A and AAAA records through Cloudflare's DNS over HTTPS. */
export const dohResolver =
  (fetcher: typeof fetch): Resolver =>
  async (host) => {
    const out: string[] = [];
    for (const type of ['A', 'AAAA']) {
      const res = await fetcher(
        `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=${type}`,
        { headers: { accept: 'application/dns-json' }, signal: AbortSignal.timeout(3000) },
      );
      if (!res.ok) throw new Error(`dns ${res.status}`);
      const json = (await res.json()) as { Answer?: { type: number; data: string }[] };
      for (const a of json.Answer ?? []) {
        if (a.type === 1 || a.type === 28) out.push(a.data);
      }
    }
    return out;
  };

/** Refuses a host name that resolves to nothing, or to any address that is not public. */
export async function assertPublicHost(url: URL, resolve: Resolver): Promise<void> {
  const host = url.hostname;
  if (isIpLiteral(host)) return; // checked by checkMcpUrl
  let addresses: string[];
  try {
    addresses = await resolve(host);
  } catch {
    throw new ApiError(502, 'mcp_unreachable', 'Could not look up that server. Try again later.');
  }
  if (addresses.length === 0) throw refused('That server name does not exist.');
  for (const a of addresses) {
    if (a.includes(':') ? isPrivateIpv6(a) : !ipv4Parts(a) || isPrivateIpv4(a)) {
      throw refused('That address is not on the public internet.');
    }
  }
}
