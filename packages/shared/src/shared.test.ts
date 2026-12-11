import { describe, expect, it } from 'vitest';
import { ApiCallError, buildPath, buildQuery, callApi } from './client';
import {
  CreateSchoolBody,
  EmailStartBody,
  EmailVerifyBody,
  MembersQuery,
  routes,
  safeReturnPath,
} from './contract';
import { can, isRole } from './roles';

describe('roles', () => {
  it('denies unknown and missing roles', () => {
    expect(can('unknown', 'school.read')).toBe(false);
    expect(can(undefined, 'school.read')).toBe(false);
    expect(isRole('teacher')).toBe(true);
  });

  it('keeps student permissions narrow', () => {
    expect(can('student', 'school.read')).toBe(true);
    expect(can('student', 'members.read')).toBe(false);
    expect(can('student', 'ai.use')).toBe(false);
  });

  it('lets only owners manage the school', () => {
    expect(can('owner', 'school.manage')).toBe(true);
    expect(can('admin', 'school.manage')).toBe(false);
  });
});

describe('contract', () => {
  it('normalises and checks school slugs', () => {
    expect(CreateSchoolBody.parse({ name: ' Green Valley ', slug: ' Green-Valley ' })).toEqual({
      name: 'Green Valley',
      slug: 'green-valley',
    });
    expect(CreateSchoolBody.safeParse({ name: 'GV', slug: '-bad' }).success).toBe(false);
    expect(CreateSchoolBody.safeParse({ name: 'GV', slug: 'ab' }).success).toBe(false);
  });

  it('fills path parameters safely', () => {
    expect(buildPath(routes.listMembers.path, { schoolId: 'a/b' })).toBe(
      '/api/schools/a%2Fb/members',
    );
    expect(() => buildPath(routes.listMembers.path, {})).toThrow(/schoolId/);
  });

  it('builds query strings and bounds page sizes', () => {
    expect(buildQuery({ limit: 20, cursor: 'a b', role: undefined })).toBe('?limit=20&cursor=a+b');
    expect(buildQuery({})).toBe('');
    expect(MembersQuery.parse({})).toEqual({ limit: 50 });
    expect(MembersQuery.parse({ limit: '10', role: 'teacher' })).toEqual({
      limit: 10,
      role: 'teacher',
    });
    expect(MembersQuery.safeParse({ limit: '500' }).success).toBe(false);
    expect(MembersQuery.safeParse({ limit: '1.5' }).success).toBe(false);
  });
});

describe('callApi', () => {
  const fakeFetch = (status: number, body: unknown) =>
    (async () =>
      new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
      })) as typeof fetch;

  it('validates successful responses', async () => {
    const me = {
      user: {
        id: '6f1c1a52-2c1e-4a43-9a43-0d7c2b7f9d11',
        email: 'a@b.co',
        displayName: null,
        accountType: null,
      },
      schools: [],
      platformRoles: [],
    };
    await expect(callApi(routes.me, { fetch: fakeFetch(200, me) })).resolves.toEqual(me);
    await expect(callApi(routes.me, { fetch: fakeFetch(200, { nope: true }) })).rejects.toThrow();
  });

  it('turns error bodies into ApiCallError', async () => {
    const err = { error: { code: 'forbidden', message: 'No access', requestId: 'r1' } };
    const call = callApi(routes.me, { fetch: fakeFetch(403, err) });
    await expect(call).rejects.toBeInstanceOf(ApiCallError);
    await expect(call).rejects.toMatchObject({ status: 403, code: 'forbidden', requestId: 'r1' });
  });

  it('sends the query string and passes field errors through', async () => {
    let seen = '';
    const capture = (async (input: RequestInfo | URL) => {
      seen = String(input);
      return new Response(JSON.stringify({ members: [], nextCursor: null }), { status: 200 });
    }) as typeof fetch;
    const params = { schoolId: '6f1c1a52-2c1e-4a43-9a43-0d7c2b7f9d11' };
    await callApi(routes.listMembers, { params, query: { limit: 5 }, fetch: capture });
    expect(seen).toBe(`/api/schools/${params.schoolId}/members?limit=5`);

    const err = {
      error: { code: 'invalid_input', message: 'Check the form', details: { slug: ['Too short'] } },
    };
    await expect(
      callApi(routes.createSchool, {
        body: { name: 'Alpha', slug: 'al' },
        fetch: fakeFetch(400, err),
      }),
    ).rejects.toMatchObject({ code: 'invalid_input', details: { slug: ['Too short'] } });
  });
});

describe('sign-in input', () => {
  it('normalises email addresses and accepts only 6-digit codes', () => {
    expect(EmailVerifyBody.parse({ email: '  Asha@School.IN ', code: ' 123456 ' })).toEqual({
      email: 'asha@school.in',
      code: '123456',
    });
    for (const code of ['12345', '1234567', '12a456', '']) {
      expect(EmailVerifyBody.safeParse({ email: 'a@b.co', code }).success, code).toBe(false);
    }
    expect(EmailStartBody.safeParse({ email: 'not an email' }).success).toBe(false);
  });
});

describe('safeReturnPath', () => {
  it('keeps paths on this site', () => {
    expect(safeReturnPath('/app/x?y=1')).toBe('/app/x?y=1');
    expect(safeReturnPath('/schools/1#tab')).toBe('/schools/1#tab');
    // Still encoded, a browser keeps %09 in the path: same site.
    expect(safeReturnPath('/%09/evil.com')).toBe('/%09/evil.com');
  });

  it('refuses anything a browser could read as another site', () => {
    for (const bad of [
      '//evil.com',
      '/\\evil.com',
      '\\\\evil.com',
      '/\t/evil.com',
      '/\n/evil.com',
      '/\r/evil.com',
      '/ /evil.com',
      '/\u0000/evil.com',
      '/\u007f/evil.com',
      decodeURIComponent('/%09/evil.com'),
      decodeURIComponent('/%0a/evil.com'),
      decodeURIComponent('/%0d%0a/evil.com'),
      decodeURIComponent('/%5cevil.com'),
      'https://evil.com',
      'javascript:alert(1)',
      'app',
      '',
      `/${'a'.repeat(600)}`,
      null,
      undefined,
    ]) {
      expect(safeReturnPath(bad), JSON.stringify(bad)).toBe('/app');
    }
  });
});
