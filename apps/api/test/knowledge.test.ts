import { env, exports } from 'cloudflare:workers';
import type { KbFile, KbPromptSet, KnowledgeBase } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { callAs, type ErrorJson, seed, sessionCookie, sessionFor, TEST_ORIGIN } from './support';

type Base = { base: KnowledgeBase } & ErrorJson;
type FileJson = { file: KbFile } & ErrorJson;

const operator = seed.users.outsider;
const reviewer = seed.users.both;
const TEXT = 'Refraction is the bending of light.\nSnell law: $n_1 \\sin i = n_2 \\sin r$.';
const PDF = new TextEncoder().encode(
  '%PDF-1.4\n1 0 obj\nstream\nBT (Lenses form images) Tj (Focal length f) Tj ET\nendstream\n%%EOF\n',
);

beforeAll(async () => {
  await env.DB.prepare(
    `insert into platform_roles (user_id, role) values (?, 'operator'), (?, 'reviewer')
     on conflict do nothing`,
  )
    .bind(operator, reviewer)
    .run();
});

async function upload(userId: string, query: Record<string, string>, body: BodyInit, type: string) {
  const res = await exports.default.fetch(
    new Request(`${TEST_ORIGIN}/api/admin/knowledge/files/upload?${new URLSearchParams(query)}`, {
      method: 'POST',
      headers: {
        cookie: sessionCookie(await sessionFor(userId)),
        origin: TEST_ORIGIN,
        'content-type': type,
      },
      body,
    }),
  );
  return { status: res.status, body: (await res.json()) as FileJson };
}

async function newBase(name = 'NEET Physics') {
  const res = await callAs<Base>(operator, '/api/admin/knowledge/bases', {
    method: 'POST',
    body: { name, exam: 'NEET', description: 'Class 11 and 12' },
  });
  expect(res.status).toBe(200);
  return res.body.base;
}

async function newChapter(kbId: string, name = 'Optics') {
  const res = await callAs<{ id: string }>(operator, '/api/admin/content/chapters', {
    method: 'POST',
    body: { kbId, className: 'Class 12', subjectName: 'Physics', name },
  });
  expect(res.status).toBe(200);
  return res.body.id;
}

describe('knowledge bases', () => {
  it('only operators reach them', async () => {
    for (const userId of [seed.users.aOwner, seed.users.aTeacher, seed.users.aStudent, reviewer]) {
      expect((await callAs(userId, '/api/admin/knowledge/bases')).status).toBe(403);
      const made = await callAs(userId, '/api/admin/knowledge/bases', {
        method: 'POST',
        body: { name: 'Mine' },
      });
      expect(made.status).toBe(403);
      expect(
        (await upload(userId, { kbId: 'x', chapterId: 'y', fileName: 'a.txt' }, TEXT, 'text/plain'))
          .status,
      ).toBe(403);
      expect((await callAs(userId, '/api/admin/knowledge/prompt-sets')).status).toBe(403);
    }
  });

  it('creates, renames and lists with counts', async () => {
    const base = await newBase();
    expect(base).toMatchObject({
      name: 'NEET Physics',
      exam: 'NEET',
      chapterCount: 0,
      isCatalog: false,
    });
    await newChapter(base.id);
    const edit = await callAs<Base>(operator, `/api/admin/knowledge/bases/${base.id}`, {
      method: 'PATCH',
      body: { name: 'NEET Physics 2027', exam: '' },
    });
    expect(edit.body.base).toMatchObject({
      name: 'NEET Physics 2027',
      exam: null,
      chapterCount: 1,
    });
    const list = await callAs<{ bases: KnowledgeBase[] }>(operator, '/api/admin/knowledge/bases');
    expect(list.body.bases.find((b) => b.id === base.id)?.chapterCount).toBe(1);
    const kbName = await env.DB.prepare('select kb_name from chapters where kb_id = ?')
      .bind(base.id)
      .first<{ kb_name: string }>();
    expect(kbName?.kb_name).toBe('NEET Physics 2027');
  });

  it('uploads text and PDFs, reads their text, and deletes them', async () => {
    const base = await newBase('Uploads');
    const chapter = await newChapter(base.id);
    const other = await newBase('Other');
    const q = { kbId: base.id, chapterId: chapter, fileName: 'notes.txt' };
    expect((await upload(operator, q, TEXT, 'text/html')).body.error.code).toBe('kb_file_type');
    expect((await upload(operator, { ...q, kbId: other.id }, TEXT, 'text/plain')).status).toBe(404);
    expect((await upload(operator, q, new Uint8Array([0, 1, 2]), 'text/plain')).status).toBe(415);
    expect((await upload(operator, q, PDF, 'text/plain')).status).toBe(200);
    const txt = await upload(operator, q, TEXT, 'text/plain');
    expect(txt.body.file).toMatchObject({ status: 'ready', textChars: TEXT.length });
    const pdf = await upload(operator, { ...q, fileName: 'optics.pdf' }, PDF, 'application/pdf');
    expect(pdf.body.file.status).toBe('ready');
    const text = await callAs<{ text: string }>(
      operator,
      `/api/admin/knowledge/files/${pdf.body.file.id}/text`,
    );
    expect(text.body.text).toContain('Lenses form images');
    const again = await callAs<FileJson>(
      operator,
      `/api/admin/knowledge/files/${pdf.body.file.id}/extract`,
      { method: 'POST' },
    );
    expect(again.body.file.status).toBe('ready');
    const files = await callAs<{ files: KbFile[] }>(
      operator,
      `/api/admin/knowledge/bases/${base.id}/files?chapterId=${chapter}`,
    );
    expect(files.body.files).toHaveLength(3);
    const download = await exports.default.fetch(
      new Request(`${TEST_ORIGIN}/api/admin/knowledge/files/${txt.body.file.id}/download`, {
        headers: { cookie: sessionCookie(await sessionFor(operator)) },
      }),
    );
    expect(await download.text()).toBe(TEXT);
    const key = `knowledge/${base.id}/${txt.body.file.id}`;
    expect(await env.FILES.head(`${key}.txt`)).not.toBeNull();
    const del = await callAs(operator, `/api/admin/knowledge/files/${txt.body.file.id}`, {
      method: 'DELETE',
    });
    expect(del.status).toBe(200);
    await new Promise((r) => setTimeout(r, 20));
    expect(await env.FILES.head(key)).toBeNull();
  });

  it('deletes a collection without questions, but not one with questions', async () => {
    const base = await newBase('Doomed');
    const chapter = await newChapter(base.id);
    await upload(
      operator,
      { kbId: base.id, chapterId: chapter, fileName: 'a.txt' },
      TEXT,
      'text/plain',
    );
    const keep = await newBase('Kept');
    const keptChapter = await newChapter(keep.id);
    await env.DB.prepare(
      `insert into test_bank_questions (id, chapter_id, question_text, created_at, source, option_image_urls,
        visual_type, sample_key, student_batch, figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
       values (?, ?, 'Q', '2026', 'manual', '{}', 'none', 0.5, 'regular', 0, 0, '{}', 'auto', '[]')`,
    )
      .bind(crypto.randomUUID(), keptChapter)
      .run();
    const refused = await callAs<ErrorJson>(operator, `/api/admin/knowledge/bases/${keep.id}`, {
      method: 'DELETE',
    });
    expect(refused.body.error.code).toBe('kb_has_questions');
    const del = await callAs(operator, `/api/admin/knowledge/bases/${base.id}`, {
      method: 'DELETE',
    });
    expect(del.status).toBe(200);
    const left = await env.DB.prepare(
      'select (select count(*) from chapters where kb_id = ?1) + (select count(*) from kb_files where kb_id = ?1) as n',
    )
      .bind(base.id)
      .first<{ n: number }>();
    expect(left?.n).toBe(0);
  });
});

describe('generation prompt sets', () => {
  it('drafts, publishes, keeps history and reverts', async () => {
    const made = await callAs<{ set: KbPromptSet }>(operator, '/api/admin/knowledge/prompt-sets', {
      method: 'POST',
      body: { name: 'Strict NEET' },
    });
    const setId = made.body.set.id;
    const path = `/api/admin/knowledge/prompt-sets/${setId}`;
    const v1 = await callAs<{ version: number }>(operator, `${path}/draft`, {
      method: 'PATCH',
      body: { prompts: { general: 'Version one' } },
    });
    expect(v1.body.version).toBe(1);
    expect((await callAs(operator, `${path}/publish`, { method: 'POST' })).status).toBe(200);
    await callAs(operator, `${path}/draft`, {
      method: 'PATCH',
      body: { prompts: { general: 'Version two', notes: 'Short notes' } },
    });
    await callAs(operator, `${path}/publish`, { method: 'POST' });
    const noDraft = await callAs<ErrorJson>(operator, `${path}/publish`, { method: 'POST' });
    expect(noDraft.body.error.code).toBe('prompt_draft_not_found');
    await callAs(operator, `${path}/revert`, { method: 'POST', body: { version: 1 } });
    const sets = await callAs<{ sets: KbPromptSet[]; defaults: Record<string, string> }>(
      operator,
      '/api/admin/knowledge/prompt-sets',
    );
    const set = sets.body.sets.find((s) => s.id === setId);
    expect(set?.published).toMatchObject({ version: 3, prompts: { general: 'Version one' } });
    expect(sets.body.defaults.general).toBeTruthy();
    const history = await callAs<{ versions: { version: number; status: string }[] }>(
      operator,
      `${path}/history`,
    );
    expect(history.body.versions.map((v) => v.status)).toEqual([
      'published',
      'archived',
      'archived',
    ]);
    const tooLong = await callAs(operator, `${path}/draft`, {
      method: 'PATCH',
      body: { prompts: { general: 'x'.repeat(4001) } },
    });
    expect(tooLong.status).toBe(400);
    expect((await callAs(reviewer, `${path}/history`)).status).toBe(403);
  });
});
