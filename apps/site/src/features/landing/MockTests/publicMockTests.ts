import entries from './publicMockTests.json';

/**
 * The mock tests the public site shows at /neet/mock-tests. The tests themselves
 * live in the database (b2c_mock_tests, shared with the in-app mock tests);
 * a test appears on the site only once it is listed here, by its database
 * slug and its own slug or id, e.g. { "database": "neet", "test": "neet-full-mock-01" }.
 * Empty for now: /neet/mock-tests shows its empty state, and any old
 * /neet/mock-tests/<database>[/<test>] address is not a site page.
 */
export type PublicMockTest = { database: string; test: string };

export const PUBLIC_MOCK_TESTS = entries as PublicMockTest[];

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function isPublicMockDatabase(dbSlug: string): boolean {
  return PUBLIC_MOCK_TESTS.some((e) => same(e.database, dbSlug));
}

/** `idOrSlug` is a test's slug or id, as in its URL. */
export function isPublicMockTest(dbSlug: string, idOrSlug: string): boolean {
  return PUBLIC_MOCK_TESTS.some((e) => same(e.database, dbSlug) && same(e.test, idOrSlug));
}

/** Whether a listed test (from the API) is one the site shows. */
export function isListedMockTest(dbSlug: string, test: { id: string; slug: string }): boolean {
  return isPublicMockTest(dbSlug, test.slug) || isPublicMockTest(dbSlug, test.id);
}
