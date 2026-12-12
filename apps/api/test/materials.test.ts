import { env, exports } from 'cloudflare:workers';
import type { Material } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { callAs, type ErrorJson, seed, sessionCookie, sessionFor, TEST_ORIGIN } from './support';

type One = { material: Material } & ErrorJson;
type Many = { materials: Material[] } & ErrorJson;

const id = () => crypto.randomUUID();
const kb = id();
const otherKb = id();
const chapter = id();
const otherChapter = id();
const operator = seed.users.outsider;
const reviewer = seed.users.both;
const PDF = new TextEncoder().encode('%PDF-1.4\n% a tiny test file\n%%EOF\n');

beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Licensed', '2026', 0), (?, 'Not granted', '2026', 0)`,
    ).bind(kb, otherKb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, name, class_name, subject_name, created_at)
       values (?, 's', 'c', ?, 'Optics', 'Class 12', 'Physics', '2026'), (?, 's', 'c', ?, 'Waves', 'Class 11', 'Physics', '2026')`,
    ).bind(chapter, kb, otherChapter, otherKb),
    // School A has the licensed collection; school B has neither.
    env.DB.prepare('insert into question_bank_grants (school_id, kb_id) values (?, ?)').bind(
      seed.schoolA,
      kb,
    ),
    env.DB.prepare(
      `insert into platform_roles (user_id, role) values (?, 'operator'), (?, 'reviewer')`,
    ).bind(operator, reviewer),
  ]);
});

async function upload(
  userId: string,
  query: Record<string, string>,
  body: BodyInit,
  type = 'application/pdf',
  extra: Record<string, string> = {},
) {
  const res = await exports.default.fetch(
    new Request(`${TEST_ORIGIN}/api/admin/materials/upload?${new URLSearchParams(query)}`, {
      method: 'POST',
      headers: {
        cookie: sessionCookie(await sessionFor(userId)),
        origin: TEST_ORIGIN,
        'content-type': type,
        ...extra,
      },
      body,
    }),
  );
  return { status: res.status, body: (await res.json()) as One };
}

const download = async (userId: string, path: string) =>
  exports.default.fetch(
    new Request(`${TEST_ORIGIN}${path}`, {
      headers: { cookie: sessionCookie(await sessionFor(userId)) },
    }),
  );

const note = (kbId: string, chapterId: string | null = null) => ({
  kind: 'note',
  kbId,
  chapterId,
  title: 'Lens formula',
  body: 'Use $1/v - 1/u = 1/f$.',
});

describe('study materials: operators only write', () => {
  it('refuses teachers, owners, students and reviewers', async () => {
    for (const userId of [seed.users.aOwner, seed.users.aTeacher, seed.users.aStudent, reviewer]) {
      const create = await callAs(userId, '/api/admin/materials', {
        method: 'POST',
        body: note(kb),
      });
      expect(create.status).toBe(403);
      expect((await callAs(userId, `/api/admin/materials?kbId=${kb}`)).status).toBe(403);
      const put = await upload(userId, { kbId: kb, title: 'Notes', fileName: 'n.pdf' }, PDF);
      expect(put.status).toBe(403);
    }
  });

  it('checks the collection, chapter, type, contents and size of uploads', async () => {
    const base = { kbId: kb, title: 'Notes', fileName: 'n.pdf' };
    expect((await upload(operator, { ...base, kbId: id() }, PDF)).body.error.code).toBe(
      'collection_not_found',
    );
    expect((await upload(operator, { ...base, chapterId: otherChapter }, PDF)).status).toBe(404);
    expect((await upload(operator, base, PDF, 'text/html')).body.error.code).toBe('material_type');
    // A PNG header sent as a PDF.
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2]);
    expect((await upload(operator, base, png)).body.error.code).toBe('material_type');
    expect((await upload(operator, base, png, 'image/png')).status).toBe(200);
    const big = await upload(operator, base, PDF, 'application/pdf', {
      'content-length': String(51 * 1024 * 1024),
    });
    expect(big.status).toBe(413);
  });

  it('edits and deletes, removing the file from storage', async () => {
    const put = await upload(operator, { kbId: kb, title: 'Old', fileName: 'old.pdf' }, PDF);
    const materialId = put.body.material.id;
    const edit = await callAs<One>(operator, `/api/admin/materials/${materialId}`, {
      method: 'PATCH',
      body: { title: 'New title', chapterId: chapter },
    });
    expect(edit.body.material).toMatchObject({ title: 'New title', chapterName: 'Optics' });
    const bad = await callAs<One>(operator, `/api/admin/materials/${materialId}`, {
      method: 'PATCH',
      body: { url: 'https://example.com' },
    });
    expect(bad.body.error.code).toBe('material_kind');
    const key = `study-materials/${kb}/${materialId}`;
    expect(await env.FILES.head(key)).not.toBeNull();
    const del = await callAs(operator, `/api/admin/materials/${materialId}`, { method: 'DELETE' });
    expect(del.status).toBe(200);
    await new Promise((r) => setTimeout(r, 20));
    expect(await env.FILES.head(key)).toBeNull();
  });
});

describe('study materials: schools see their collections only', () => {
  let pdfId = '';
  let hiddenId = '';
  beforeAll(async () => {
    const put = await upload(
      operator,
      { kbId: kb, chapterId: chapter, title: 'Optics notes', fileName: '../optics "1".pdf' },
      PDF,
    );
    expect(put.status).toBe(200);
    pdfId = put.body.material.id;
    const link = await callAs<One>(operator, '/api/admin/materials', {
      method: 'POST',
      body: { kind: 'link', kbId: kb, title: 'NCERT', url: 'https://ncert.nic.in/textbook.php' },
    });
    expect(link.status).toBe(200);
    const hidden = await upload(
      operator,
      { kbId: otherKb, title: 'Waves', fileName: 'w.pdf' },
      PDF,
    );
    hiddenId = hidden.body.material.id;
  });

  it('lists a chapter’s materials and the collection-wide ones for granted staff', async () => {
    const list = await callAs<Many>(
      seed.users.aTeacher,
      `/api/schools/${seed.schoolA}/materials?kbId=${kb}&chapterId=${chapter}`,
    );
    expect(list.status).toBe(200);
    const titles = list.body.materials.map((m) => m.title);
    expect(titles).toEqual(expect.arrayContaining(['Optics notes', 'NCERT']));
    const pdf = list.body.materials.find((m) => m.id === pdfId);
    expect(pdf).toMatchObject({ kind: 'pdf', fileName: 'optics 1.pdf', chapterName: 'Optics' });
    expect(JSON.stringify(list.body)).not.toContain('study-materials/');
  });

  it('answers 404 for a collection the school does not have, and for other schools', async () => {
    const other = await callAs<Many>(
      seed.users.aTeacher,
      `/api/schools/${seed.schoolA}/materials?kbId=${otherKb}`,
    );
    expect(other.status).toBe(404);
    const b = await callAs<Many>(
      seed.users.bTeacher,
      `/api/schools/${seed.schoolB}/materials?kbId=${kb}`,
    );
    expect(b.status).toBe(404);
    // A member of school B asking about school A.
    expect(
      (await callAs(seed.users.bOwner, `/api/schools/${seed.schoolA}/materials?kbId=${kb}`)).status,
    ).toBe(404);
  });

  it('is for staff: students get 403', async () => {
    const res = await callAs(
      seed.users.aStudent,
      `/api/schools/${seed.schoolA}/materials?kbId=${kb}`,
    );
    expect(res.status).toBe(403);
    expect(
      (await download(seed.users.aStudent, `/api/schools/${seed.schoolA}/materials/${pdfId}/file`))
        .status,
    ).toBe(403);
  });

  it('streams files to granted staff only, as an attachment', async () => {
    const res = await download(
      seed.users.aTeacher,
      `/api/schools/${seed.schoolA}/materials/${pdfId}/file`,
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/pdf');
    expect(res.headers.get('content-disposition')).toMatch(/^attachment; filename\*=UTF-8''optics/);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(PDF);

    const hidden = await download(
      seed.users.aTeacher,
      `/api/schools/${seed.schoolA}/materials/${hiddenId}/file`,
    );
    expect(hidden.status).toBe(404);
    await hidden.arrayBuffer();
    const otherSchool = await download(
      seed.users.bTeacher,
      `/api/schools/${seed.schoolB}/materials/${pdfId}/file`,
    );
    expect(otherSchool.status).toBe(404);
    await otherSchool.arrayBuffer();
    const signedOut = await exports.default.fetch(
      new Request(`${TEST_ORIGIN}/api/schools/${seed.schoolA}/materials/${pdfId}/file`),
    );
    expect(signedOut.status).toBe(401);
    await signedOut.arrayBuffer();
  });

  it('follows a grant: taking the collection away hides its materials', async () => {
    await env.DB.prepare('insert into question_bank_grants (school_id, kb_id) values (?, ?)')
      .bind(seed.schoolB, kb)
      .run();
    const now = await callAs<Many>(
      seed.users.bTeacher,
      `/api/schools/${seed.schoolB}/materials?kbId=${kb}`,
    );
    expect(now.status).toBe(200);
    expect(now.body.materials.length).toBeGreaterThan(0);
    await env.DB.prepare('delete from question_bank_grants where school_id = ? and kb_id = ?')
      .bind(seed.schoolB, kb)
      .run();
    const gone = await download(
      seed.users.bTeacher,
      `/api/schools/${seed.schoolB}/materials/${pdfId}/file`,
    );
    expect(gone.status).toBe(404);
    await gone.arrayBuffer();
  });
});
