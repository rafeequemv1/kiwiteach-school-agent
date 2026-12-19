/**
 * The people behind KiwiTeach, for the About and Team pages, structured data
 * (Organization.founder, Person) and page bylines. Details as given by the
 * founders; add a photo URL here when there is a real one (no placeholders).
 */
export type Founder = {
  id: string;
  name: string;
  role: string;
  /** Alumni of. */
  alumniOf: string;
  alumniUrl: string;
  bio: string;
  url?: string;
  /** Public profiles, for links and schema.org sameAs. */
  sameAs: { label: string; url: string }[];
};

export const FOUNDERS: readonly Founder[] = [
  {
    id: 'rafeeque-mavoor',
    name: 'Rafeeque Mavoor',
    role: 'Co-founder and CEO',
    alumniOf: 'IISER Thiruvananthapuram',
    alumniUrl: 'https://www.iisertvm.ac.in',
    bio: 'An IISER Thiruvananthapuram graduate. He leads KiwiTeach and its exam-prep content: the NEET and IISER past papers, answers and guides on this site.',
    url: 'https://rafeeque.com',
    sameAs: [
      { label: 'rafeeque.com', url: 'https://rafeeque.com' },
      { label: 'X (Twitter)', url: 'https://x.com/rafeequemavoor' },
      { label: 'LinkedIn', url: 'https://www.linkedin.com/in/rafeequemavoor' },
    ],
  },
  {
    id: 'favaz-kozhikkoden',
    name: 'Favaz Kozhikkoden',
    role: 'Co-founder and CTO',
    alumniOf: 'IISER Pune',
    alumniUrl: 'https://www.iiserpune.ac.in',
    bio: 'An IISER Pune graduate. He builds the KiwiTeach platform: the test engine, question bank and the tools teachers and students use every day.',
    sameAs: [],
  },
];

const ORIGIN = 'https://www.kiwiteach.com';

/** schema.org Person nodes, and the founder references for the Organization. */
export function founderNodes(): Record<string, unknown>[] {
  return FOUNDERS.map((f) => ({
    '@type': 'Person',
    '@id': `${ORIGIN}/about#${f.id}`,
    name: f.name,
    jobTitle: f.role,
    worksFor: { '@id': `${ORIGIN}/#organization` },
    alumniOf: { '@type': 'CollegeOrUniversity', name: f.alumniOf, url: f.alumniUrl },
    ...(f.url ? { url: f.url } : {}),
    ...(f.sameAs.length ? { sameAs: f.sameAs.map((s) => s.url) } : {}),
  }));
}

export const FOUNDER_REFS = FOUNDERS.map((f) => ({ '@id': `${ORIGIN}/about#${f.id}` }));
