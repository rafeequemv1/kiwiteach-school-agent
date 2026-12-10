import type { BlogPost } from './types';

/**
 * Fallback when `blog_posts` is empty or unreachable (offline / RLS / migration).
 * Prefer Supabase rows; keep mock-test articles here for offline SEO demos.
 */
export const FALLBACK_BLOG_POSTS: BlogPost[] = [
  {
    id: 'fallback-neet-mock-tests',
    slug: 'neet-mock-tests',
    title: 'Free NEET mock tests online: how to practise on KiwiTeach',
    excerpt:
      'A practical guide for NEET aspirants in India: guest preview, free full mocks, marking scheme, and how to start on the KiwiTeach mock test hub.',
    category: 'NEET',
    author_name: 'KiwiTeach Editorial',
    published_at: new Date().toISOString(),
    cover_image_url:
      'https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&w=1200&q=80',
    meta_title: 'Free NEET mock tests online (2026) | KiwiTeach',
    meta_description:
      'Practise free NEET mock tests online on KiwiTeach: guest preview of 3 questions, signup for full free papers, +4/−1 marking, and saved reports for Indian aspirants.',
    canonical_path: '/blog/neet-mock-tests',
    keywords:
      'NEET mock test free online, NEET practice test India, free NEET mock, KiwiTeach mock tests, NEET online test',
    faqs: [
      {
        question: 'Are KiwiTeach NEET mocks free?',
        answer:
          'Yes. Free NEET mocks are listed on the mock test hub. Guests can preview three questions; a free signup unlocks the full free paper and saves a report.',
      },
      {
        question: 'Where do I start a NEET mock?',
        answer:
          'Go to /mock-tests, open the NEET database, and choose a free published mock such as NEET Free Full Mock 01.',
      },
      {
        question: 'What marking scheme is used?',
        answer:
          'Default marking is +4 for correct, −1 for wrong, and 0 for unattempted. Each mock stores its own duration and marks metadata.',
      },
    ],
    content: `
<h2>Why timed NEET mocks still matter</h2>
<p>NEET rewards accuracy under pressure. KiwiTeach hosts a public <a href="/mock-tests">mock test hub</a> so students can practise without waiting for a coaching batch assignment.</p>
<h2>Start on the NEET database</h2>
<p>Open <a href="/mock-tests">Mock tests</a>, choose <strong>NEET</strong>, then pick a published free mock. Direct link: <a href="/mock-tests/neet">/mock-tests/neet</a>.</p>
<h2>Guest preview, then free signup</h2>
<p>Attempt the first three questions without an account, then sign up free to unlock the rest and save a report.</p>
`.trim(),
  },
  {
    id: 'fallback-iiser-mock-tests',
    slug: 'iiser-mock-tests',
    title: 'IISER mock tests: aptitude practice on KiwiTeach',
    excerpt:
      'How IISER aspirants can use KiwiTeach free mocks for aptitude-style practice, NCERT-aligned coverage, and timed attempts with saved reports.',
    category: 'IISER',
    author_name: 'KiwiTeach Editorial',
    published_at: new Date().toISOString(),
    cover_image_url:
      'https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=1200&q=80',
    meta_title: 'IISER mock tests online (2026) | KiwiTeach',
    meta_description:
      'Practise free IISER aptitude mock tests online on KiwiTeach: guest preview, signup unlock, timed attempts, and saved score reports for Indian science aspirants.',
    canonical_path: '/blog/iiser-mock-tests',
    keywords:
      'IISER mock test, IISER aptitude test practice, free IISER mock online, KiwiTeach mock tests, IISER entrance practice',
    faqs: [
      {
        question: 'Does KiwiTeach offer IISER mocks?',
        answer:
          'Yes. The mock test hub includes an IISER database with free published mocks and paid placeholders for later unlock.',
      },
      {
        question: 'Do I need an account?',
        answer:
          'You can preview three questions as a guest. A free signup unlocks the rest of free mocks and stores your report.',
      },
      {
        question: 'How do IISER mocks relate to NEET practice?',
        answer:
          'Both live under /mock-tests. You can switch between NEET and IISER databases and also use NEET PYQ year pages for medical entrance practice.',
      },
    ],
    content: `
<h2>IISER aptitude needs calm, timed practice</h2>
<p>Visit the public <a href="/mock-tests">KiwiTeach mock test page</a>, select <strong>IISER</strong>, and choose a free published mock. Direct link: <a href="/mock-tests/iiser">/mock-tests/iiser</a>.</p>
<h2>Three-question guest preview</h2>
<p>Try the first three questions without signing up, then continue with a free student account.</p>
<p>Also see <a href="/blog/neet-mock-tests">free NEET mocks on KiwiTeach</a>.</p>
`.trim(),
  },
  {
    id: 'fallback-ai-tools',
    slug: 'ai-tools-for-teacher-quizzes',
    title: 'AI tools for making quizzes: a practical list for teachers',
    excerpt:
      'Curated platforms and assistants that help you draft, format, and deliver quizzes—with links you can try today.',
    category: 'Technology',
    author_name: 'KiwiTeach Editorial',
    published_at: new Date().toISOString(),
    cover_image_url:
      'https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=1200&q=80',
    meta_title: 'AI tools for teacher-made quizzes (2026) | KiwiTeach',
    meta_description:
      'Compare AI-assisted quiz builders: interactive class tools, form-based tests, and copilots for stems and distractors—plus sensible classroom guardrails.',
    canonical_path: '/blog/ai-tools-for-teacher-quizzes',
    keywords:
      'AI quiz tools, teacher assessment, formative assessment, quiz generator, classroom technology',
    faqs: [
      {
        question: 'Which AI quiz tools work well for live classrooms?',
        answer:
          'Platforms like Kahoot, Quizizz, and Mentimeter support real-time participation and quick checks for understanding. Pick based on your devices, privacy policy, and whether you need proctoring.',
      },
      {
        question: 'Should students know when content was AI-generated?',
        answer:
          'Yes. Be transparent about how you use AI for drafting, and always review items for accuracy, bias, and syllabus fit before students see them.',
      },
      {
        question: 'Can I combine AI drafting with my own question bank?',
        answer:
          'Many teachers use AI to suggest stems or distractors, then edit in a dedicated assessment tool or LMS. Treat AI as a copilot, not the final authority.',
      },
    ],
    content: `
<h2>Start with your goal</h2>
<p>Pick tools based on whether you need <strong>live engagement</strong>, <strong>homework-style forms</strong>, or <strong>AI-assisted drafting</strong> of stems and answer choices. Below are reputable options with official sites—always confirm pricing and school IT policies locally.</p>

<h2>Interactive quizzes & classroom engagement</h2>
<ul>
  <li><a href="https://kahoot.com" target="_blank" rel="noopener noreferrer">Kahoot</a> — game-style quizzes and polls; strong for whole-class energy.</li>
  <li><a href="https://quizizz.com" target="_blank" rel="noopener noreferrer">Quizizz</a> — practice sets, homework mode, and school-friendly workflows.</li>
  <li><a href="https://www.mentimeter.com" target="_blank" rel="noopener noreferrer">Mentimeter</a> — quick polls, word clouds, and Q&amp;A alongside slides.</li>
  <li><a href="https://www.socrative.com" target="_blank" rel="noopener noreferrer">Socrative</a> — exit tickets and short formative checks.</li>
</ul>

<h2>Forms and structured tests</h2>
<ul>
  <li><a href="https://forms.google.com" target="_blank" rel="noopener noreferrer">Google Forms</a> — simple quizzes and branching; pairs well with Google Classroom.</li>
  <li><a href="https://forms.office.com" target="_blank" rel="noopener noreferrer">Microsoft Forms</a> — similar pattern inside Microsoft 365 schools.</li>
</ul>

<h2>AI copilots for drafting and differentiation</h2>
<ul>
  <li><a href="https://www.magicschool.ai" target="_blank" rel="noopener noreferrer">MagicSchool AI</a> — educator-focused assistants for lesson and assessment ideas (review all output).</li>
  <li><a href="https://edpuzzle.com" target="_blank" rel="noopener noreferrer">Edpuzzle</a> — embed questions in video; useful for flipped review.</li>
</ul>

<h2>Using AI responsibly in assessment</h2>
<p>Verify facts, match difficulty to your class, and watch for biased wording. Keep a short <strong>human review</strong> step: one pass for accuracy, one for accessibility and sensitivity, one for alignment with your syllabus—same habits we describe across KiwiTeach workflows.</p>
`.trim(),
  },
];
