import { env, exports } from 'cloudflare:workers';
import type { KbFile, KnowledgeBase } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { documentText, docxText } from '../src/knowledge/docx';
import { sniffKbFile } from '../src/knowledge/files';
import { callAs, type ErrorJson, seed, sessionCookie, sessionFor, TEST_ORIGIN } from './support';
import { makeDocx, makeZip } from './zip-fixture';

/** Word chapter text in the knowledge base: .docx (unzipped in the Worker) and old .doc. */

type FileJson = { file: KbFile } & ErrorJson;
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const DOC = 'application/msword';
const operator = seed.users.outsider;

beforeAll(async () => {
  await env.DB.prepare(
    `insert into platform_roles (user_id, role) values (?, 'operator') on conflict do nothing`,
  )
    .bind(operator)
    .run();
});

async function upload(query: Record<string, string>, body: BodyInit, type: string) {
  const res = await exports.default.fetch(
    new Request(`${TEST_ORIGIN}/api/admin/knowledge/files/upload?${new URLSearchParams(query)}`, {
      method: 'POST',
      headers: {
        cookie: sessionCookie(await sessionFor(operator)),
        origin: TEST_ORIGIN,
        'content-type': type,
      },
      body,
    }),
  );
  return { status: res.status, body: (await res.json()) as FileJson };
}

async function place() {
  const base = await callAs<{ base: KnowledgeBase }>(operator, '/api/admin/knowledge/bases', {
    method: 'POST',
    body: { name: 'Word chapters', exam: 'NEET' },
  });
  const chapter = await callAs<{ id: string }>(operator, '/api/admin/content/chapters', {
    method: 'POST',
    body: { kbId: base.body.base.id, className: 'Class 11', subjectName: 'Biology', name: 'Cells' },
  });
  return { kbId: base.body.base.id, chapterId: chapter.body.id };
}

describe('docx reader', () => {
  it('reads paragraphs, tabs, breaks and entities from document.xml', () => {
    const xml =
      '<w:body><w:p><w:r><w:t>A &amp; B</w:t><w:tab/><w:t>C</w:t></w:r></w:p>' +
      '<w:p/><w:p><w:r><w:t>x</w:t><w:br/><m:t>y&#178;</m:t></w:r></w:p></w:body>';
    expect(documentText(xml)).toBe('A & B\tC\n\nx\ny²');
  });

  it('reads stored and deflated .docx files and refuses other zips', async () => {
    for (const method of [0, 8] as const) {
      const bytes = await makeDocx(['The cell is the unit of life.', 'Mitochondria'], method);
      expect(await docxText(bytes.buffer as ArrayBuffer)).toBe(
        'The cell is the unit of life.\nMitochondria',
      );
    }
    const zip = await makeZip({ 'a.txt': 'hello' });
    await expect(docxText(zip.buffer as ArrayBuffer)).rejects.toThrow(/not a Word document/);
    await expect(docxText(new ArrayBuffer(10))).rejects.toThrow();
  });

  it('checks the first bytes of Word files', async () => {
    const docx = await makeDocx(['x']);
    expect(sniffKbFile(DOCX, docx)).toBe(true);
    expect(sniffKbFile(DOCX, new TextEncoder().encode('not a zip'))).toBe(false);
    const ole = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0]);
    expect(sniffKbFile(DOC, ole)).toBe(true);
    expect(sniffKbFile(DOC, docx)).toBe(false);
  });
});

describe('Word files in the knowledge base', () => {
  it('uploads a .docx and reads its text', async () => {
    const q = { ...(await place()), fileName: 'cells.docx' };
    const bytes = await makeDocx(['Cell theory', 'All living things are made of cells.']);
    const res = await upload(q, bytes, DOCX);
    expect(res.status).toBe(200);
    expect(res.body.file).toMatchObject({ status: 'ready', contentType: DOCX });
    const text = await callAs<{ text: string }>(
      operator,
      `/api/admin/knowledge/files/${res.body.file.id}/text`,
    );
    expect(text.body.text).toBe('Cell theory\nAll living things are made of cells.');
  });

  it('uploads an old .doc and reads its text runs', async () => {
    const q = { ...(await place()), fileName: 'old.doc' };
    const words = 'Photosynthesis makes sugar from light and water.';
    const utf16 = new Uint8Array(words.length * 2);
    for (let i = 0; i < words.length; i++) utf16[i * 2] = words.charCodeAt(i);
    const bytes = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0, ...utf16]);
    const res = await upload(q, bytes, DOC);
    expect(res.status).toBe(200);
    expect(res.body.file.status).toBe('ready');
    const text = await callAs<{ text: string }>(
      operator,
      `/api/admin/knowledge/files/${res.body.file.id}/text`,
    );
    expect(text.body.text).toContain('Photosynthesis makes sugar');
  });

  it('refuses a Word file whose bytes are not one, and keeps a broken one as failed', async () => {
    const q = { ...(await place()), fileName: 'fake.docx' };
    const wrong = await upload(q, new TextEncoder().encode('plain text'), DOCX);
    expect(wrong.status).toBe(415);
    expect(wrong.body.error.code).toBe('kb_file_type');
    const zip = await makeZip({ 'other.xml': '<x/>' });
    const broken = await upload(q, zip, DOCX);
    expect(broken.status).toBe(200);
    expect(broken.body.file.status).toBe('failed');
  });

  it('is for operators only', async () => {
    const res = await exports.default.fetch(
      new Request(
        `${TEST_ORIGIN}/api/admin/knowledge/files/upload?kbId=x&chapterId=y&fileName=a.docx`,
        {
          method: 'POST',
          headers: {
            cookie: sessionCookie(await sessionFor(seed.users.aTeacher)),
            origin: TEST_ORIGIN,
            'content-type': DOCX,
          },
          body: await makeDocx(['x']),
        },
      ),
    );
    expect(res.status).toBe(403);
  });
});
