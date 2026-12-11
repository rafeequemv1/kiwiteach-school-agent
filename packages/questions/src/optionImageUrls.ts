export type OptionImageUrlMap = Record<string, string>;

export function normalizeOptionImageUrls(raw: unknown): OptionImageUrlMap {
  if (!raw) return {};
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return {};
    try {
      return normalizeOptionImageUrls(JSON.parse(trimmed));
    } catch {
      return {};
    }
  }
  if (Array.isArray(raw)) {
    return raw.reduce<OptionImageUrlMap>((acc, value, index) => {
      const url = typeof value === 'string' ? value.trim() : '';
      if (url) acc[String(index)] = url;
      return acc;
    }, {});
  }
  if (typeof raw === 'object') {
    const out: OptionImageUrlMap = {};
    Object.entries(raw as Record<string, unknown>).forEach(([key, value]) => {
      const letter = 'ABCD'.indexOf(
        String(key || '')
          .trim()
          .toUpperCase(),
      );
      const n = Number(key);
      const normalizedKey =
        letter >= 0 ? String(letter) : Number.isInteger(n) && n >= 0 && n <= 25 ? String(n) : key;
      const url = typeof value === 'string' ? value.trim() : '';
      if (url) out[normalizedKey] = url;
    });
    return out;
  }
  return {};
}

/** Primary choice image, then extras stored as "0:1", "0:2" when one option has several pictures. */
export function optionImageUrlsAt(raw: unknown, index: number): string[] {
  const map = normalizeOptionImageUrls(raw);
  const urls: string[] = [];
  const push = (url: string) => {
    const clean = url.trim();
    if (clean && !urls.includes(clean)) urls.push(clean);
  };
  push(String(map[String(index)] || ''));
  const prefix = `${index}:`;
  Object.keys(map)
    .filter((key) => key.startsWith(prefix))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .forEach((key) => {
      push(String(map[key] || ''));
    });
  return urls;
}

export function optionImageUrlAt(raw: unknown, index: number): string {
  return optionImageUrlsAt(raw, index)[0] || '';
}

export function choiceImageGroups(raw: unknown): string[][] {
  return [0, 1, 2, 3].map((index) => optionImageUrlsAt(raw, index));
}

export function hasOptionImageUrls(raw: unknown): boolean {
  return Object.keys(normalizeOptionImageUrls(raw)).length > 0;
}

export function optionImageUrlsToJson(raw: unknown): OptionImageUrlMap | null {
  const map = normalizeOptionImageUrls(raw);
  return Object.keys(map).length > 0 ? map : null;
}
