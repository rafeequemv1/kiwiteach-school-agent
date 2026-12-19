/**
 * Excerpts of official NTA documents shown on the NEET pages: cropped images in
 * apps/site/public/neet/docs with the key lines boxed (the box is ours), each
 * linked to the original PDF. Made from the PDFs with a render-crop-highlight
 * step; regenerate when a new bulletin or notice replaces one.
 */
export type DocFigure = {
  src: string;
  alt: string;
  caption: string;
  href: string;
  width: number;
  height: number;
};

const BULLETIN_2026 =
  'https://cdnbbsr.s3waas.gov.in/s37bc1ec1d9c3426357e69acd5bf320061/uploads/2026/02/202602081576322299.pdf';
const NOTICE = (id: string) => `https://nta.ac.in/Download/Notice/Notice_${id}.pdf`;

export const DOCS = {
  pattern: {
    src: '/neet/docs/neet-2026-pattern.webp',
    alt: 'NTA Information Bulletin NEET (UG) 2026, chapter 4: pattern table (Physics 45, Chemistry 45, Biology 90; 180 questions, 720 marks) and marking scheme (+4, −1, 0)',
    caption:
      'NTA, Information Bulletin NEET (UG)-2026, chapter 4, page 21: the pattern table and marking scheme.',
    href: BULLETIN_2026,
    width: 900,
    height: 686,
  },
  datesFees: {
    src: '/neet/docs/neet-2026-dates-fees.webp',
    alt: 'NTA Information Bulletin NEET (UG) 2026: dates at a glance (application 8 February to 8 March 2026, exam 3 May 2026) and fee table',
    caption: 'NTA, Information Bulletin NEET (UG)-2026, page 2: important dates and fees.',
    href: BULLETIN_2026,
    width: 900,
    height: 677,
  },
  age: {
    src: '/neet/docs/neet-2026-age.webp',
    alt: 'NTA Information Bulletin NEET (UG) 2026, chapter 6: born on or before 31.12.2009 for all categories; no upper age limit',
    caption:
      'NTA, Information Bulletin NEET (UG)-2026, chapter 6, page 25: lower age limit and no upper age limit.',
    href: BULLETIN_2026,
    width: 900,
    height: 562,
  },
  examDay: {
    src: '/neet/docs/neet-2026-exam-day.webp',
    alt: 'NTA Information Bulletin NEET (UG) 2026, chapter 13: exam-day timings, reporting 11:00 AM, last entry 01:30 PM, test 02:00 to 05:00 PM',
    caption: 'NTA, Information Bulletin NEET (UG)-2026, chapter 13, page 47: exam-day timings.',
    href: BULLETIN_2026,
    width: 900,
    height: 569,
  },
  reExam: {
    src: '/neet/docs/nta-2026-05-15-re-exam.webp',
    alt: 'NTA public notice, 15 May 2026: re-examination of NEET (UG) 2026 on 21 June 2026, 2:00 to 5:15 PM, pen and paper, 13 languages',
    caption: 'NTA public notice, 15 May 2026: conduct of the NEET (UG) 2026 re-examination.',
    href: NOTICE('20260516152513'),
    width: 900,
    height: 542,
  },
  answerKey: {
    src: '/neet/docs/nta-2026-06-25-answer-key.webp',
    alt: 'NTA public notice, 25 June 2026: provisional answer key challenge for the 21 June 2026 re-exam, 25 to 28 June 2026, ₹200 per question, refundable for accepted challenges',
    caption: 'NTA public notice, 25 June 2026: answer key challenge for the re-examination.',
    href: NOTICE('20260625183832'),
    width: 850,
    height: 720,
  },
  omr: {
    src: '/neet/docs/nta-2026-07-13-omr.webp',
    alt: 'NTA public notice, 13 July 2026: scanned OMR sheets and recorded responses, response challenge 13 to 15 July 2026, ₹200 per response, non-refundable',
    caption:
      'NTA public notice, 13 July 2026: display of OMR sheets and the recorded-response challenge.',
    href: NOTICE('20260713193549'),
    width: 850,
    height: 485,
  },
} satisfies Record<string, DocFigure>;

/** One excerpt as a figure; the caption says the highlight is ours and links the original. */
export function docFigure(f: DocFigure): string {
  return `<figure class="doc"><a href="${f.href}" rel="nofollow"><img src="${f.src}" alt="${f.alt}" width="${f.width}" height="${f.height}" loading="lazy"></a><figcaption>${f.caption} Highlight added by KiwiTeach. <a href="${f.href}" rel="nofollow">Open the official PDF</a>.</figcaption></figure>`;
}

/** Styles for docFigure, to include once per page. */
export const DOC_CSS =
  '.doc{margin:16px 0;border:1px solid #e4e4e7;border-radius:12px;padding:10px;background:#fafafa}.doc img{display:block;width:100%;height:auto;border-radius:6px}.doc figcaption{font-size:.84rem;color:#52525b;margin-top:8px}';
