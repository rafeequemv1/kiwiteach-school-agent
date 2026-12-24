/**
 * Sign-up calls to action for the server-built exam pages (pageShell).
 *
 * Each page gets one message that fits what the reader came for: a question
 * page offers the whole paper, a paper page the timed test, a cutoff page a way
 * to see where their own score lands, an admit-card page something useful to do
 * while they wait. It shows as a card part-way down the page, a band at the
 * end, and a slim bar on phones. Claims stay to what the product does: every
 * past paper as a free timed test with +4 / −1 marking, answers and an
 * explanation for every question once signed in (the public page shows the
 * first 10), sign in with Google.
 */

export type CtaKind =
  | 'question'
  | 'paper'
  | 'chapter'
  | 'subject'
  | 'cycle'
  | 'rank'
  | 'prep'
  | 'general';

type Exam = 'neet' | 'iiser';

export type Cta = {
  kind: CtaKind;
  exam: Exam;
  title: string;
  text: string;
  points: string[];
  primary: { label: string; href: string };
  secondary: { label: string; href: string };
  bar: string;
};

const CYCLE =
  /\/(admit-card|result|answer-key|exam-date|registration|application-form|counselling|exam-centres|exam-day|eligibility|2026-re-exam|news|exam-city)$/;
const RANK = /\/(cutoff|seats|institutes(\/[a-z]+)?|rank-predictor|marks-vs-rank|colleges)$/;

/** What kind of page a path is, for its call to action. */
export function ctaKind(path: string): CtaKind {
  const p = path.replace(/^\/hi(?=\/)/, '');
  if (/^\/neet\/questions\/[a-z0-9-]+$/.test(p)) return 'question';
  if (/^\/(neet|iiser)\/pyq\/\d{4}(\/[a-z]+)?$/.test(p)) return 'paper';
  if (/^\/(neet|iiser)\/pyq\/[a-z]+\/[a-z0-9-]+$/.test(p)) return 'chapter';
  if (/^\/(neet|iiser)\/pyq\/[a-z]+$/.test(p)) return 'subject';
  if (CYCLE.test(p)) return 'cycle';
  if (RANK.test(p)) return 'rank';
  if (
    /(weightage|syllabus|pattern|analysis|books|strategy|ncert|most-repeated|tests?)(\/|$)/.test(p)
  )
    return 'prep';
  return 'general';
}

export function ctaFor(path: string, lang: 'en' | 'hi' = 'en'): Cta {
  const p = path.replace(/^\/hi(?=\/)/, '');
  const exam: Exam = p.startsWith('/iiser') ? 'iiser' : 'neet';
  const kind = ctaKind(path);
  const year = p.match(/(?:pyq\/|-neet-)(20\d\d)\b/)?.[1];
  const name = exam === 'neet' ? 'NEET' : 'IAT';
  const max = exam === 'neet' ? 720 : 240;
  const papers =
    exam === 'neet' ? 'every NEET paper from 2012 to 2026' : 'every IAT paper from 2017 to 2025';
  const testsHref = exam === 'neet' ? '/neet/pyq' : '/iiser/mock-test';
  const paperHref = year ? `/${exam}/pyq/${year}` : testsHref;
  const signup = {
    label: lang === 'hi' ? 'मुफ़्त अकाउंट बनाएँ' : 'Create free account',
    href: '/signup',
  };

  if (lang === 'hi') {
    return {
      kind,
      exam,
      title: 'असली NEET पेपर, समय के साथ, मुफ़्त',
      text: '2012 से 2026 तक के हर NEET पेपर को टाइम्ड टेस्ट की तरह दें, +4 / −1 अंकन के साथ। साइन इन करने पर हर प्रश्न का उत्तर और व्याख्या।',
      points: ['हर पेपर टाइम्ड टेस्ट के रूप में', 'हर प्रश्न की व्याख्या', 'Google से साइन इन'],
      primary: { label: 'मुफ़्त टेस्ट शुरू करें', href: '/neet/pyq' },
      secondary: signup,
      bar: 'NEET पेपर मुफ़्त टेस्ट के रूप में',
    };
  }

  const points = [
    `${exam === 'neet' ? '17 NEET' : '8 IAT'} papers as timed tests`,
    'Answer and explanation for every question',
    'Free · sign in with Google',
  ];
  const base = { kind, exam, points, secondary: signup };
  const mock = p.match(/^\/iiser\/mock-test(?:\/(\d+))?/);
  if (mock) {
    const n = mock[1] ?? '1';
    return {
      ...base,
      points: ['10 full mocks, 3 hours each', points[1] as string, points[2] as string],
      title: `Sit IAT mock test ${n} as the real exam`,
      text: 'Sixty questions, three hours, +4 / −1 marking. Your score out of 240 at the end, then the answer and explanation for every question.',
      primary: {
        label: 'Start the test free',
        href: `/iiser/mock-test/start#test=iat-full-mock-${n}`,
      },
      bar: `Free IAT mock test ${n}`,
    };
  }
  switch (kind) {
    case 'question':
      return {
        ...base,
        title: year ? `Try the rest of the NEET ${year} paper` : 'Try the whole paper',
        text: `This question is from ${year ? `the NEET ${year} paper` : 'a real NEET paper'}. Attempt the full paper as a timed test with +4 / −1 marking, then check every answer and explanation.`,
        primary: { label: year ? `Start NEET ${year} free` : 'Start a free test', href: paperHref },
        bar: year ? `Take the full NEET ${year} paper free` : 'Take a full NEET paper free',
      };
    case 'paper':
      return {
        ...base,
        title: `Attempt ${name} ${year ?? ''} as the real exam`.replace(/\s+as/, ' as'),
        text: `Every question of this paper as a timed test with +4 / −1 marking. Your score out of ${max} at the end, then the answer and explanation for all of them, not just the first 10.`,
        primary: { label: 'Start the test free', href: paperHref },
        bar: `${name} ${year ?? ''} as a free timed test`.replace(/\s+as/, ' as'),
      };
    case 'chapter':
    case 'subject':
      return {
        ...base,
        title:
          kind === 'chapter'
            ? 'Seen the pattern? Now test yourself'
            : 'Turn chapter-wise reading into scores',
        text: `Reading questions is half the job. Attempt ${papers} as timed tests and see the explanation for every question once you sign in.`,
        primary: { label: 'Start a free test', href: testsHref },
        bar: `Free ${name} past-paper tests`,
      };
    case 'cycle':
      return {
        ...base,
        title: 'The best use of the wait: real papers',
        text: `While the dates come and go, practise on ${papers} as timed tests, with answers and explanations. Free with a KiwiTeach account.`,
        primary: { label: 'Start a free test', href: testsHref },
        bar: `Practise ${name} papers free`,
      };
    case 'rank':
      return {
        ...base,
        title: 'Where would your score land?',
        text: `Take a full ${name} past paper as a timed test and get your score out of ${max}, then compare it with these numbers before the real exam.`,
        primary: { label: 'Check my score free', href: testsHref },
        bar: `Find your ${name} score: free test`,
      };
    default:
      return {
        ...base,
        title: `Practise with every real ${name} paper`,
        text: `${papers.charAt(0).toUpperCase()}${papers.slice(1)}, as timed tests with +4 / −1 marking, answers and an explanation for every question.`,
        primary: { label: 'Start a free test', href: testsHref },
        bar: `Free ${name} past-paper tests`,
      };
  }
}

const tick =
  '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M7.6 13.2 4.4 10l-1.1 1.1 4.3 4.3 9-9-1.1-1.1z" fill="currentColor"/></svg>';

/** The card that sits part-way down the page. */
export function ctaCard(c: Cta): string {
  return `<aside class="kt-cta" data-cta="${c.kind}-inline" aria-label="Free practice">
<div class="kt-cta-body"><p class="kt-cta-eyebrow">Free on KiwiTeach</p><p class="kt-cta-title">${c.title}</p><p class="kt-cta-text">${c.text}</p>
<ul class="kt-cta-points">${c.points.map((x) => `<li>${tick}${x}</li>`).join('')}</ul></div>
<div class="kt-cta-actions"><a class="kt-btn kt-btn-primary" href="${c.primary.href}" data-cta="${c.kind}-inline-start">${c.primary.label} →</a><a class="kt-btn kt-btn-ghost" href="${c.secondary.href}" data-cta="${c.kind}-inline-signup">${c.secondary.label}</a></div>
</aside>`;
}

/** The band at the end of the page. */
export function ctaBand(c: Cta, plain = false): string {
  return `<section class="kt-band${plain ? ' plain' : ''}" data-cta="${c.kind}-end" aria-label="Free practice"><div class="kt-band-in">
<div><p class="kt-band-title">${c.title}</p><p class="kt-band-text">${c.text}</p></div>
<div class="kt-cta-actions"><a class="kt-btn kt-btn-light" href="${c.primary.href}" data-cta="${c.kind}-end-start">${c.primary.label} →</a><a class="kt-btn kt-btn-outline" href="${c.secondary.href}" data-cta="${c.kind}-end-signup">${c.secondary.label}</a></div>
</div></section>`;
}

/** The slim bar fixed to the bottom of phone screens. */
export function ctaBar(c: Cta): string {
  return `<div class="kt-bar" data-cta="${c.kind}-bar"><span>${c.bar}</span><a href="${c.primary.href}" data-cta="${c.kind}-bar-start">${c.primary.label.replace(/ free$/i, '')}</a></div>`;
}

/**
 * Puts the card before the page's second section heading (or its first, on a
 * short page), so it comes after the reader has had a first answer.
 */
export function withInlineCta(main: string, card: string): string {
  const heads = [...main.matchAll(/<h2[\s>]/g)].map((m) => m.index ?? 0);
  const at = heads[1] ?? heads[0];
  if (at === undefined) return `${main}\n${card}`;
  return `${main.slice(0, at)}${card}\n${main.slice(at)}`;
}

/**
 * Splits the page's opening (an optional style block, the h1, then a lead
 * paragraph and a button if they follow) from the rest, for the hero band.
 */
export function splitHero(main: string): { style: string; hero: string; rest: string } | null {
  const m = main.match(
    /^\s*(<style>[\s\S]*?<\/style>\s*)?(<h1[^>]*>[\s\S]*?<\/h1>\s*(?:<p class="lead">[\s\S]*?<\/p>\s*)?(?:<a class="cta"[^>]*>[\s\S]*?<\/a>\s*)?)/,
  );
  if (!m) return null;
  return { style: m[1] ?? '', hero: (m[2] ?? '').trim(), rest: main.slice(m[0].length) };
}
