import { env } from 'cloudflare:workers';
import type {
  CatalogSkillsResponse,
  DbAssistantInfoResponse,
  DbAssistantResponse,
  DbMapResponse,
  LabQuestionsResponse,
  PlatformSkillResponse,
  PlatformSkillsAdminResponse,
} from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { installedInstructions } from '../src/routes/platform-skills';
import { callAs, type ErrorJson, seed, sessionFor } from './support';

/** Admin labs: LaTeX check questions, DB assistant, database map, platform skills. */

type J<T extends z.ZodType> = z.infer<T> & ErrorJson;
const id = () => crypto.randomUUID();
const operator = id();
const reviewer = id();
const teacher = seed.users.aTeacher;
const student = id();
const chapter = id();

beforeAll(async () => {
  await sessionFor(operator);
  await sessionFor(reviewer);
  await sessionFor(student);
  await env.DB.prepare("update users set account_type = 'student' where id = ?")
    .bind(student)
    .run();
  const kb = id();
  await env.DB.batch([
    env.DB.prepare("insert into platform_roles (user_id, role) values (?, 'operator')").bind(
      operator,
    ),
    env.DB.prepare("insert into platform_roles (user_id, role) values (?, 'reviewer')").bind(
      reviewer,
    ),
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Labs set', '2026', 0)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, kb_name, subject_name, name, created_at)
       values (?, 's', 'c', ?, 'Labs set', 'Physics', 'Waves', '2026')`,
    ).bind(chapter, kb),
    ...['$\\frac{1}{2}$', '$\\badcommand{x}$', 'Retired'].map((text, i) =>
      env.DB.prepare(
        `insert into question_bank_neet (id, chapter_id, question_text, options, correct_index, difficulty,
           created_at, source, option_image_urls, visual_type, sample_key, student_batch,
           figure_high_density, concept_index, stem_image_urls, figure_layout, tags, retired_at)
         values (?, ?, ?, '["a","b","c","d"]', 0, 'Easy', ?, 'test', '{}', 'none', 0.5, 'regular', 0, 1,
           '{}', 'auto', '[]', ?)`,
      ).bind(id(), chapter, text, `2026-01-01T00:00:0${i}Z`, i === 2 ? 1 : null),
    ),
  ]);
});

describe('operator only', () => {
  it('refuses every labs and catalog admin route to reviewers and teachers', async () => {
    const calls: [string, string, unknown?][] = [
      ['GET', `/api/admin/labs/questions?chapterId=${chapter}`],
      ['GET', '/api/admin/labs/db-assistant'],
      ['POST', '/api/admin/labs/db-assistant', { question: 'How many schools?' }],
      ['GET', '/api/admin/labs/db-map'],
      ['GET', '/api/admin/platform-skills'],
      ['POST', '/api/admin/platform-skills', { name: 'X', instructions: 'Y' }],
      ['PATCH', `/api/admin/platform-skills/${id()}`, { name: 'X', instructions: 'Y' }],
      ['DELETE', `/api/admin/platform-skills/${id()}`],
    ];
    for (const actor of [reviewer, teacher]) {
      for (const [method, path, body] of calls) {
        const res = await callAs<ErrorJson>(actor, path, { method, body });
        expect(res.status, `${method} ${path}`).toBe(403);
      }
    }
  });
});

describe('LaTeX lab', () => {
  it("lists a chapter's live questions for the check", async () => {
    const res = await callAs<J<typeof LabQuestionsResponse>>(
      operator,
      `/api/admin/labs/questions?chapterId=${chapter}`,
    );
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.questions.map((q) => q.questionText)).toEqual([
      '$\\frac{1}{2}$',
      '$\\badcommand{x}$',
    ]);
    expect(res.body.nextCursor).toBeNull();
  });
});

describe('DB assistant', () => {
  it('lists its fixed tools', async () => {
    const res = await callAs<J<typeof DbAssistantInfoResponse>>(
      operator,
      '/api/admin/labs/db-assistant',
    );
    expect(res.body.tools.map((t) => t.name)).toEqual([
      'school_counts',
      'signups_over_time',
      'question_bank_stats',
      'ai_usage',
      'recent_errors',
    ]);
  });

  it('answers with the fixed tools and books the cost against the platform total', async () => {
    const month = new Date().toISOString().slice(0, 7);
    const spent = async () =>
      (
        await env.DB.prepare('select spent_micros from ai_platform_spend where month = ?')
          .bind(month)
          .first<{ spent_micros: number }>()
      )?.spent_micros ?? 0;
    const before = await spent();
    const res = await callAs<J<typeof DbAssistantResponse>>(
      operator,
      '/api/admin/labs/db-assistant',
      {
        method: 'POST',
        body: {
          question:
            'Schools and bank? [[tool:school_counts {"limit":5}]] [[tool:question_bank_stats]] [[tool:recent_errors {"hours":2}]]',
        },
      },
    );
    expect(res.status).toBe(200);
    expect(res.body.steps.map((s) => s.tool)).toEqual([
      'school_counts',
      'question_bank_stats',
      'recent_errors',
    ]);
    expect(res.body.steps[0]?.args).toEqual({ limit: 5 });
    expect(res.body.steps[0]?.rows.length).toBeGreaterThan(0);
    expect(res.body.steps[1]?.rows).toContainEqual(
      expect.objectContaining({ collection: 'Labs set', live: 2, retired: 1 }),
    );
    expect(res.body.answer).toContain('school_counts');
    expect(res.body.costMicros).toBeGreaterThan(0);
    expect(await spent()).toBeGreaterThan(before);
  });

  it('runs signups and AI usage with defaults when arguments are wrong', async () => {
    const res = await callAs<J<typeof DbAssistantResponse>>(
      operator,
      '/api/admin/labs/db-assistant',
      {
        method: 'POST',
        body: { question: 'x [[tool:signups_over_time {"days":"lots"}]] [[tool:ai_usage]]' },
      },
    );
    expect(res.status).toBe(200);
    expect(res.body.steps[0]?.args).toEqual({ days: 30, by: 'day' });
    expect(res.body.steps[1]?.tool).toBe('ai_usage');
  });
});

describe('database map', () => {
  it('lists every table with who can reach it', async () => {
    const res = await callAs<J<typeof DbMapResponse>>(operator, '/api/admin/labs/db-map');
    const byName = new Map(res.body.tables.map((t) => [t.name, t]));
    expect(byName.get('class_tests')?.access).toBe('school');
    expect(byName.get('ai_skills')?.access).toBe('user');
    expect(byName.get('sessions')?.access).toBe('unreachable');
    expect(byName.get('platform_skills')?.columns).toContain('instructions');
    expect(byName.get('app_errors')?.operatorReads).toBe(true);
  });
});

describe('platform skills', () => {
  let skillId = '';
  const body = {
    name: 'Exit ticket',
    description: 'Three quick questions to end a lesson',
    instructions: 'Write three short exit-ticket questions.',
    tools: ['search_questions'],
  };

  it('lets operators create, edit and list skills, with the built-in formats', async () => {
    const created = await callAs<J<typeof PlatformSkillResponse>>(
      operator,
      '/api/admin/platform-skills',
      { method: 'POST', body },
    );
    expect(created.status).toBe(200);
    expect(created.body.skill).toMatchObject({ name: 'Exit ticket', enabled: true });
    skillId = created.body.skill.id;
    const dup = await callAs<ErrorJson>(operator, '/api/admin/platform-skills', {
      method: 'POST',
      body,
    });
    expect(dup.body.error.code).toBe('skill_name_taken');
    const bad = await callAs<ErrorJson>(operator, '/api/admin/platform-skills', {
      method: 'POST',
      body: { ...body, name: 'Other', tools: ['drop_tables'] },
    });
    expect(bad.status).toBe(400);
    const list = await callAs<J<typeof PlatformSkillsAdminResponse>>(
      operator,
      '/api/admin/platform-skills',
    );
    expect(list.body.skills.map((s) => s.name)).toContain('Exit ticket');
    expect(list.body.builtIns.map((b) => b.key)).toContain('flashcards');
  });

  it('lets teachers install enabled skills only, once, and never students', async () => {
    const catalog = await callAs<J<typeof CatalogSkillsResponse>>(teacher, '/api/ai/skill-catalog');
    expect(catalog.body.skills).toContainEqual(
      expect.objectContaining({ id: skillId, installed: false }),
    );
    const install = () =>
      callAs<{ skill: { id: string; instructions: string } } & ErrorJson>(
        teacher,
        `/api/ai/skill-catalog/${skillId}/install`,
        { method: 'POST' },
      );
    const first = await install();
    expect(first.status).toBe(200);
    expect(first.body.skill.instructions).toContain('Tools this skill uses: search_questions.');
    const again = await install();
    expect(again.body.skill.id).toBe(first.body.skill.id);
    const after = await callAs<J<typeof CatalogSkillsResponse>>(teacher, '/api/ai/skill-catalog');
    expect(after.body.skills.find((s) => s.id === skillId)?.installed).toBe(true);
    const asStudent = await callAs<ErrorJson>(student, `/api/ai/skill-catalog/${skillId}/install`, {
      method: 'POST',
    });
    expect(asStudent.status).toBe(403);

    const off = await callAs<J<typeof PlatformSkillResponse>>(
      operator,
      `/api/admin/platform-skills/${skillId}`,
      { method: 'PATCH', body: { ...body, enabled: false } },
    );
    expect(off.body.skill.enabled).toBe(false);
    const hidden = await callAs<J<typeof CatalogSkillsResponse>>(
      seed.users.bTeacher,
      '/api/ai/skill-catalog',
    );
    expect(hidden.body.skills.some((s) => s.id === skillId)).toBe(false);
    const refused = await callAs<ErrorJson>(
      seed.users.bTeacher,
      `/api/ai/skill-catalog/${skillId}/install`,
      { method: 'POST' },
    );
    expect(refused.status).toBe(404);
  });

  it('deletes a skill and leaves installed copies as plain skills', async () => {
    const res = await callAs<ErrorJson>(operator, `/api/admin/platform-skills/${skillId}`, {
      method: 'DELETE',
    });
    expect(res.status).toBe(200);
    const gone = await callAs<ErrorJson>(operator, `/api/admin/platform-skills/${skillId}`, {
      method: 'DELETE',
    });
    expect(gone.status).toBe(404);
    const mine = await callAs<{ skills: { name: string }[] }>(teacher, '/api/ai/skills');
    expect(mine.body.skills.map((s) => s.name)).toContain('Exit ticket');
  });

  it('keeps installed instructions within the limit', () => {
    const long = installedInstructions('x'.repeat(4000), ['list_chapters']);
    expect(long.length).toBe(4000);
    expect(long.endsWith('list_chapters.')).toBe(true);
  });
});
