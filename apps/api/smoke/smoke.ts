/**
 * Browser smoke test: the built site and app, served by the real Worker
 * (wrangler dev, a local D1 database with a small fixture), opened in Chromium.
 *
 * Fails on any page error, any Content-Security-Policy violation, or a broken
 * main flow: public pages, mock tests, PYQ, sign-in by email code, /app,
 * the question bank and question review.
 *
 *   pnpm build && pnpm --filter @kiwiteach/api smoke
 *
 * SMOKE_HOLD=/tmp/session.json keeps it running afterwards, signed in.
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Page } from 'playwright';
import { startWorker, wrangler } from '../spike/worker';
import { aiAgentChecks, aiFailedStepCheck } from './ai-agent';
import { aiChatChecks } from './ai-chat';
import { aiSkillChecks } from './ai-skills';
import { billingChecks, billingVars } from './billing';
import { classTestWorkflowChecks } from './class-test-workflow';
import { contentToolChecks } from './content-tools';
import { mockTestChecks } from './mock-tests';
import { omrChecks } from './omr';
import { onlineExamChecks } from './online-exam';
import { paperPrintChecks } from './paper-print';
import { PRACTICE_CHAPTER, practiceChecks, syllabusReportChecks } from './practice';
import { pwaDemoChecks } from './pwa-demo';
import { settingsChecks } from './settings';
import { waitForCode } from './sign-in-code';
import { classChecks, reportChecks } from './students';

const NOW = '2026-01-01T00:00:00Z';
const DB_ID = '00000000-0000-4000-8000-000000000001';
const TEST_ID = '00000000-0000-4000-8000-000000000002';
const TEST_TITLE = 'Smoke Mock Test';
const TEST_SLUG = 'smoke-mock';
const EMAIL = 'smoke@example.com';
const BANK_CHAPTER = 'Some Basic Concepts of Chemistry';

const PAGES = [
  '/',
  '/pricing',
  '/blog',
  '/features',
  '/tools',
  '/tools/omr-sheet-generator',
  '/neet-pyq',
  '/mock-tests',
  '/mock-tests/iiser',
  '/about',
  '/contact',
  '/login',
  '/signup',
];

// Analytics hosts are allowed by the policy but unreachable in CI.
const IGNORED = /googletagmanager|google-analytics|piqo\.app|charla\.com|net::ERR_/;

function seed(dir: string) {
  const q = (v: string) => `'${v.replace(/'/g, "''")}'`;
  const options = (n: number) =>
    JSON.stringify(['A', 'B', 'C', 'D'].map((key, i) => ({ key, html: `$${n + i}\\,\\text{m}$` })));
  const questions = Array.from(
    { length: 5 },
    (_, i) =>
      `(${q(`00000000-0000-4000-8000-00000000010${i}`)}, ${q(TEST_ID)}, ${i + 1}, ${q(
        `Smoke question ${i + 1}: speed is $v = \\frac{d}{t}$`,
      )}, ${q(options(i))}, 'A', ${q(NOW)}, ${q(NOW)}, 'Class 11', 'Physics')`,
  );
  const sql = `
INSERT INTO b2c_mock_databases (id, slug, name, sort_order, is_active, created_at, updated_at)
  VALUES (${q(DB_ID)}, 'iiser', 'IISER', 1, 1, ${q(NOW)}, ${q(NOW)});
INSERT INTO b2c_mock_tests (id, database_id, title, duration_minutes, question_count, marks_correct,
  marks_wrong, marks_unattempted, access_tier, is_published, sort_order, created_at, updated_at, slug)
  VALUES (${q(TEST_ID)}, ${q(DB_ID)}, ${q(TEST_TITLE)}, 30, 5, 4, -1, 0, 'free', 1, 1,
    ${q(NOW)}, ${q(NOW)}, ${q(TEST_SLUG)});
INSERT INTO b2c_mock_test_questions (id, mock_test_id, sort_order, stem_html, options, correct_key,
  created_at, updated_at, class_name, subject_name) VALUES ${questions.join(',\n')};
INSERT INTO pyq_questions_neet (id, created_at, updated_at, question_text, options, correct_index,
  question_type, subject_name, year, metadata, question_format, sample_key, tags)
  VALUES ('00000000-0000-4000-8000-000000000200', ${q(NOW)}, ${q(NOW)}, 'Smoke PYQ question',
    '["one","two","three","four"]', 0, 'mcq', 'Physics', 2012, '{}', 'text', 0.5, '[]');
INSERT INTO knowledge_bases (id, name, created_at, is_catalog)
  VALUES ('00000000-0000-4000-8000-000000000300', 'Smoke catalog', ${q(NOW)}, 1);
INSERT INTO chapters (id, subject_id, class_id, kb_id, name, class_name, subject_name, chapter_number, created_at)
  VALUES ('00000000-0000-4000-8000-000000000301', 's', 'c', '00000000-0000-4000-8000-000000000300',
    ${q(BANK_CHAPTER)}, 'Class 11', 'Chemistry', 1, ${q(NOW)});
INSERT INTO question_bank_neet (id, chapter_id, question_text, options, correct_index, difficulty,
  question_type, explanation, column_a, column_b, created_at, source, option_image_urls, visual_type,
  sample_key, student_batch, figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
  VALUES
  ('00000000-0000-4000-8000-000000000310', '00000000-0000-4000-8000-000000000301',
    ${q('Water is $\\ce{H2O}$; its molar mass is about $18\\,\\text{g mol}^{-1}$.')},
    '["16","18","20","22"]', 1, 'Easy', 'mcq', ${q('Sum: $2(1) + 16 = 18$.')}, NULL, NULL,
    '2026-01-01T00:00:01Z', 'smoke', '{}', 'none', 0.5, 'regular', 0, 1, '{}', 'auto', '[]'),
  ('00000000-0000-4000-8000-000000000311', '00000000-0000-4000-8000-000000000301',
    'Match List I with List II.', '["A-1, B-2","A-2, B-1","A-1, B-1","A-2, B-2"]', 0, 'Hard', 'match',
    NULL, ${q(JSON.stringify(['$\\ce{NaCl}$', '$\\ce{CO2}$']))}, '["Ionic","Covalent"]',
    '2026-01-01T00:00:02Z', 'smoke', '{}', 'none', 0.5, 'regular', 0, 1, '{}', 'auto', '[]');
INSERT INTO chapters (id, subject_id, class_id, kb_id, name, class_name, subject_name, chapter_number, created_at)
  VALUES ('00000000-0000-4000-8000-000000000302', 's2', 'c', '00000000-0000-4000-8000-000000000300',
    ${q(PRACTICE_CHAPTER)}, 'Class 11', 'Physics', 2, ${q(NOW)});
INSERT INTO question_bank_neet (id, chapter_id, question_text, options, correct_index, difficulty,
  question_type, explanation, topic_tag, created_at, source, option_image_urls, visual_type,
  sample_key, student_batch, figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
  VALUES ${[0, 1, 2]
    .map(
      (i) => `('00000000-0000-4000-8000-00000000032${i}', '00000000-0000-4000-8000-000000000302',
    ${q(`Practice question ${i + 1}`)}, '["one","two","three","four"]', ${i % 4}, 'Easy', 'mcq',
    'Because.', 'Motion', '2026-01-01T00:00:0${i + 3}Z', 'smoke', '{}', 'none', 0.5, 'regular', 0, 1,
    '{}', 'auto', '[]')`,
    )
    .join(',\n')};
`;
  const file = join(dir, 'seed.sql');
  writeFileSync(file, sql);
  wrangler(['d1', 'migrations', 'apply', 'DB', '--local'], dir);
  wrangler(['d1', 'execute', 'DB', '--local', '--file', file], dir);
}

function watch(page: Page, problems: string[]) {
  page.on('pageerror', (e) => problems.push(`${page.url()} page error: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error' || IGNORED.test(m.text()) || m.text().startsWith('Failed to load'))
      return;
    problems.push(`${page.url()} console: ${m.text()}`);
  });
  page.on('response', (r) => {
    const url = new URL(r.url());
    if (r.status() < 400 || url.origin !== new URL(page.url()).origin) return;
    // Expected: signed out, /api/me answers 401; the MCP check's loopback address is refused.
    if (r.status() === 401 && url.pathname === '/api/me') return;
    if (r.status() === 400 && /\/mcp\/servers$/.test(url.pathname)) return;
    problems.push(`${page.url()} HTTP ${r.status()} for ${url.pathname}`);
  });
}

async function check(name: string, fn: () => Promise<void>) {
  const started = Date.now();
  await fn();
  console.log(`ok  ${name} (${Date.now() - started} ms)`);
}

async function main() {
  const dir = mkdtempSync(join(tmpdir(), 'kiwiteach-smoke-'));
  const worker = await (async () => {
    seed(dir);
    return startWorker(dir, billingVars, { userLimit: 3000 });
  })();
  const browser = await chromium.launch();
  const problems: string[] = [];
  try {
    const page = await browser.newPage();
    watch(page, problems);

    for (const path of PAGES) {
      await check(`page ${path}`, async () => {
        const res = await page.goto(worker.base + path, { waitUntil: 'load' });
        if (!res?.ok()) throw new Error(`${path}: HTTP ${res?.status()}`);
        await page.locator('body *').first().waitFor();
        // biome-ignore lint/performance/useDomNodeTextContent: Playwright's locator, not a DOM node; visible text is the point.
        if ((await page.locator('body').innerText()).trim().length < 20) {
          throw new Error(`${path}: page is empty`);
        }
      });
    }

    await check('mock list shows the published test', async () => {
      await page.goto(`${worker.base}/mock-tests/iiser`);
      await page.getByText(TEST_TITLE).first().waitFor();
    });

    await check('guest preview renders the first question with maths', async () => {
      await page.goto(`${worker.base}/mock-tests/iiser/${TEST_SLUG}`);
      await page.getByText('Smoke question 1').first().waitFor();
      await page.locator('.katex').first().waitFor();
    });

    await check('PYQ year counts include the fixture', async () => {
      const res = await page.evaluate(async () =>
        (await fetch('/api/public/pyq/year-counts')).json(),
      );
      if (!JSON.stringify(res).includes('2012')) throw new Error(JSON.stringify(res));
    });

    /** Signs in by email code and lands back on the mock tests page. */
    async function signIn(p: Page, email: string) {
      const before = (worker.logs().match(/is your KiwiTeach sign-in code/g) ?? []).length;
      await p.goto(`${worker.base}/login?return=${encodeURIComponent('/mock-tests/iiser')}`);
      await p.getByRole('textbox').first().fill(email);
      await p
        .getByRole('button', { name: /continue|send|code/i })
        .first()
        .click();
      const code = await waitForCode(worker.logs, before);
      await p.getByRole('textbox').first().fill(code);
      await p
        .getByRole('button', { name: /verify|sign in|continue/i })
        .first()
        .click();
      await p.waitForURL(/\/mock-tests\/iiser$/);
    }

    await check('sign in by email code returns to the page', () => signIn(page, EMAIL));

    await check('signed-in user gets the whole free test', async () => {
      const res = await page.evaluate(
        async (id) => (await fetch(`/api/content/mock-tests/${id}/questions`)).status,
        TEST_ID,
      );
      if (res !== 200) throw new Error(`questions: HTTP ${res}`);
    });

    await check('/app asks student or teacher', async () => {
      await page.goto(`${worker.base}/app/`);
      await page
        .getByRole('button', { name: /teacher/i })
        .first()
        .click();
      await page.waitForURL(/\/app\/ai-chat$/);
    });

    await check('app sections open from the sidebar and by address', async () => {
      await page.getByRole('link', { name: 'Class Tests' }).click();
      await page.waitForURL(/\/app\/paper-tests$/);
      await page.getByRole('heading', { name: 'Class Tests' }).waitFor();
      await page.goto(`${worker.base}/app/reports`);
      await page.getByRole('heading', { name: 'Reports' }).waitFor();
      await page.goto(`${worker.base}/dashboard/students`);
      await page.waitForURL(/\/app\/students$/);
      await page.getByRole('heading', { name: 'Students' }).waitFor();
    });

    await check('question bank shows a chapter with maths and a matching table', async () => {
      await page.goto(`${worker.base}/app/overview`);
      await page.getByLabel('School name').fill('Smoke School');
      await page.getByLabel('Web address').fill('smoke-school');
      await page.getByRole('button', { name: 'Create school' }).click();
      await page.getByText('Smoke School is ready.').waitFor();
      await page.getByTitle('Account menu').click();
      await page.getByRole('menuitem', { name: 'Question bank' }).click();
      await page.waitForURL(/\/app\/question-bank-review$/);
      await page.getByRole('button', { name: new RegExp(BANK_CHAPTER) }).click();
      await page.getByText('2 questions').waitFor();
      const cards = page.getByRole('article');
      if ((await cards.first().locator('.katex').count()) === 0) throw new Error('no maths');
      await cards.nth(1).getByRole('table').waitFor();
      await page.getByRole('button', { name: 'Show explanation' }).click();
      await page.getByText('Sum:').waitFor();
    });

    await check('a question reviewer reviews a question and sees it in My reviews', async () => {
      wrangler(
        [
          'd1',
          'execute',
          'DB',
          '--local',
          '--command',
          `insert into platform_roles (user_id, role) select id, 'reviewer' from users where email = '${EMAIL}'`,
        ],
        dir,
      );
      await page.reload();
      await page
        .getByRole('navigation', { name: 'Question bank views' })
        .getByRole('button', { name: 'Review queue', exact: true })
        .waitFor();
      await page.getByRole('button', { name: new RegExp(BANK_CHAPTER) }).click();
      await page.getByText('2 left to review').waitFor();
      const submit = page.getByRole('button', { name: 'Submit review' });
      if (await submit.isEnabled()) throw new Error('submit enabled before rating');
      await page.getByRole('button', { name: '4 of 5' }).click();
      await page.getByRole('button', { name: 'Medium', exact: true }).click();
      await page.getByRole('button', { name: 'LaTeX' }).click();
      await submit.click({ timeout: 10_000 });
      await page.getByText('1 left to review').waitFor();
      await page
        .getByRole('navigation', { name: 'Question bank views' })
        .getByRole('button', { name: 'My reviews', exact: true })
        .click();
      await page.getByText('Waiting for KiwiTeach').waitFor();
      // The reviewer's difficulty replaces the question's (it was Easy).
      const medium = await page.getByText('Medium', { exact: true }).count();
      if (medium !== 2) throw new Error(`difficulty shown ${medium} times`);
      await page.getByText('LaTeX', { exact: true }).waitFor();
    });

    await check('an operator approves the review and records a payment', async () => {
      wrangler(
        [
          'd1',
          'execute',
          'DB',
          '--local',
          '--command',
          `insert into platform_roles (user_id, role) select id, 'operator' from users where email = '${EMAIL}'`,
        ],
        dir,
      );
      await page.reload();
      await page
        .getByRole('navigation', { name: 'Question bank views' })
        .getByRole('button', { name: 'Review', exact: true })
        .click();
      await page.getByText('Reviews: 1').waitFor();
      await page.getByRole('button', { name: 'Approve' }).click();
      await page.getByText('Reviews: 0').waitFor();
      await page
        .getByRole('navigation', { name: 'Question bank views' })
        .getByRole('button', { name: 'Reviewers & pay', exact: true })
        .click();
      // One review earns ₹1 (₹500 per 300, rounded down).
      await page.getByRole('table').getByRole('button', { name: EMAIL }).click();
      await page.getByText('₹1 is due now.').waitFor();
      const save = page.getByRole('button', { name: 'Record payment' });
      if (await save.isEnabled()) throw new Error('payment saved without confirmation');
      await page.getByLabel(/I have sent ₹1/).check();
      await save.click();
      await page.getByText('₹0 is due now.').waitFor();
      await page.getByText(/^by /).waitFor();
    });

    await check('a teacher reports a question; operators see the report', async () => {
      await page
        .getByRole('navigation', { name: 'Question bank views' })
        .getByRole('button', { name: 'Browse', exact: true })
        .click();
      await page.getByRole('button', { name: new RegExp(BANK_CHAPTER) }).click();
      await page.getByText('2 questions').waitFor();
      await page.getByRole('button', { name: 'Out of syllabus?' }).first().click();
      await page.getByRole('button', { name: 'Reported: out of syllabus' }).waitFor();
      await page
        .getByRole('navigation', { name: 'Question bank views' })
        .getByRole('button', { name: 'Flags', exact: true })
        .click();
      await page.getByText('1 reported questions').waitFor();
    });

    await check('a class test is built, skips the reported question, and prints', async () => {
      await page.goto(`${worker.base}/app/paper-tests`);
      await page.getByText('No tests yet', { exact: false }).waitFor();
      await page.getByRole('button', { name: 'New test' }).first().click();
      await page.getByLabel('Test name').fill('Smoke unit test');
      await page.getByRole('button', { name: new RegExp(BANK_CHAPTER) }).click();
      await page.getByLabel('Questions').fill('2');
      await page.getByRole('button', { name: 'Create test (2 questions)' }).click();
      // One of the two questions was reported, so only one is picked.
      await page.getByText('only 1 of 2 questions were available', { exact: false }).waitFor();
      await page.getByRole('button', { name: 'Print' }).waitFor({ timeout: 10_000 });
      await page.getByText('1 questions ·', { exact: false }).waitFor();
      await page.getByRole('button', { name: 'Print' }).click();
      await page.waitForURL(/\/print$/);
      await page.getByRole('heading', { name: 'Answer key · Smoke unit test' }).waitFor();
      await page
        .getByRole('heading', { name: 'Smoke School' })
        .or(page.getByText('Smoke School'))
        .first()
        .waitFor();
      await page.getByRole('button', { name: 'All tests' }).click();
      await page.getByRole('button', { name: 'Delete test' }).click();
      await page.getByRole('button', { name: 'Yes, delete it' }).click();
      await page.getByText('No tests yet', { exact: false }).waitFor();
    });

    const smoke = {
      page,
      browser,
      base: worker.base,
      chapter: BANK_CHAPTER,
      check,
      watch: (p: Page) => watch(p, problems),
      signIn,
    };
    const { studentContext, classUrl } = await classChecks(smoke);
    await practiceChecks(smoke, studentContext);
    await onlineExamChecks(smoke, studentContext);
    await billingChecks(smoke); // Pro first: class reports need it
    await reportChecks(smoke, classUrl);
    await syllabusReportChecks(smoke, classUrl);
    await aiChatChecks(smoke);
    await aiAgentChecks(smoke);
    await aiSkillChecks(smoke);
    await settingsChecks(smoke);
    await mockTestChecks(smoke);
    await paperPrintChecks(smoke);
    await omrChecks(smoke);
    await contentToolChecks(smoke);
    await classTestWorkflowChecks(smoke);
    await pwaDemoChecks(smoke);
    await aiFailedStepCheck(smoke);
    // SMOKE_HOLD=<file>: keep the app running and save the session there, for manual checks.
    const hold = process.env.SMOKE_HOLD;
    if (hold) {
      await page.context().storageState({ path: hold });
      console.log(`holding ${worker.base} (session in ${hold}); stop with Ctrl+C`);
      await new Promise(() => {});
    }
  } finally {
    await browser.close();
    worker.child.kill();
    rmSync(dir, { recursive: true, force: true });
  }

  if (problems.length > 0) {
    console.error(`\n${problems.length} problem(s):\n${problems.join('\n')}`);
    process.exit(1);
  }
  console.log('\nsmoke test passed');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
