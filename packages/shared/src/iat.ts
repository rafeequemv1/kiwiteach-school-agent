/**
 * Official facts about the IISER Aptitude Test (IAT), for the public IISER
 * pages (the site's /iiser hub and the Worker's /iiser/exam-pattern and
 * /iiser/syllabus). Every value comes from an official source named beside
 * it: the IAT 2026 Information Brochure (JAC 2026, IISER Berhampur) and the
 * IISER admissions website for the 2027 cycle. Nothing here comes from
 * coaching sites. When the IAT 2027 brochure is published on
 * www.iiseradmission.in, update BROCHURE (and NEXT_IAT.brochureOut), recheck
 * every value, and change CHECKED.
 */

/** When the values below were last compared with their sources. */
export const IAT_CHECKED = '19 December 2026';

/** The admissions website; announcements appear only there. */
export const IAT_SITE = 'https://www.iiseradmission.in/';

/** What the admissions website says about IAT 2027 (https://www.iiseradmission.in/iat). */
export const NEXT_IAT = {
  year: 2027,
  source: 'https://www.iiseradmission.in/iat',
  examDate: 'Sunday, 6 June 2027',
  mode: 'computer-based test (CBT)',
  questions: 60,
  subjects: ['Biology', 'Chemistry', 'Mathematics', 'Physics'],
  /** JAC 2027 (https://www.iiseradmission.in/contact). */
  organiser: 'IISER Thiruvananthapuram',
  /** The site marks the brochures "Soon" and says the pattern and syllabus "will be released soon". */
  brochureOut: false,
} as const;

/** The IAT 2026 Information Brochure (March 2026), the latest one published. */
export const BROCHURE = {
  year: 2026,
  title: 'IISER Aptitude Test (IAT) 2026 Information Brochure',
  /** Where it was published; the site removed it when it moved to the 2027 cycle. */
  url: 'https://www.iiseradmission.in/assets/pdfs/IB_IAT_2026_ENG.pdf',
  /** A copy of that file as it was on the site (Internet Archive, 14 September 2026). */
  archived:
    'https://web.archive.org/web/20260914053422/https://www.iiseradmission.in/assets/pdfs/IB_IAT_2026_ENG.pdf',
  published: 'March 2026',
  organiser: 'IISER Berhampur',
  /** Section 4. */
  examDate: 'Sunday, 7 June 2026',
  examTime: '9:00 am IST',
  /** Section 19: 60 questions, 15 a subject, 180 minutes, one correct option, +4 / −1 / 0, out of 240. */
  questionsPerSubject: 15,
  subjects: ['Biology', 'Chemistry', 'Mathematics', 'Physics'],
  durationMinutes: 180,
  marks: { correct: 4, wrong: -1, unanswered: 0 },
  /** Sections 20 and 21. */
  languages: ['English', 'Hindi'],
  mode: 'Computer-based test (CBT) only',
  /** Section 23. */
  reportBy: '7:00 am',
  lastEntry: '8:30 am',
  calculator: 'an online non-programmable scientific calculator on the screen',
  /** Section 9: compensatory time for eligible PwD/PwBD candidates. */
  extraTime: 'at least one hour more for a 3-hour exam for eligible PwD/PwBD candidates',
  /** Section 1. */
  institutes: [
    'Berhampur',
    'Bhopal',
    'Kolkata',
    'Mohali',
    'Pune',
    'Thiruvananthapuram',
    'Tirupati',
  ],
  /** Section 2. */
  programmes: [
    '5-year BS-MS (Dual Degree) for science students, at all seven IISERs',
    '5-year BS-MS in Computational and Data Sciences (IISER Kolkata only)',
    '4-year BS in Economic Sciences (IISER Bhopal only)',
    '4-year BS in Economic and Statistical Sciences (IISER Tirupati only)',
    '4-year B.Tech in Chemical Engineering, Data Science and Engineering, and Electrical Engineering and Computer Science (IISER Bhopal only)',
  ],
  /** Section 15: tentative seats, including supernumerary seats. */
  seats: 2343,
  /** Section 25: they admit through IAT, but candidates also apply to them separately. */
  otherInstitutions: [
    'Indian Institute of Science, Bengaluru: 4-year BS (Research)',
    'IIT Madras: 4-year BS',
    'IIT Guwahati: 4-year BS in Biomedical Science and Engineering',
    'Indian Association for the Cultivation of Science, Kolkata: integrated BS-MS',
    'Indian Institute of Engineering Science and Technology, Shibpur: 5-year BS-MS in Chemistry, Physics and Applied Geology',
  ],
  /** Section 3, in short. */
  eligibility:
    'Class 12 (or equivalent) passed in 2024, 2025 or 2026, or appearing in 2026, with at least 60% aggregate marks (55% for SC/ST/PwD); the BS-MS needs at least three of Biology, Chemistry, Mathematics and Physics, and the Kolkata CDS, Bhopal B.Tech and BS Economics, and Tirupati BS programmes need Mathematics.',
  /** Section 26. */
  fee: '₹2,000 (General, EWS, OBC, OBC-NCL) and ₹1,000 (SC, ST, Kashmiri Migrants and Kashmiri Pandit/Hindu families, PwD)',
} as const;

export type SyllabusGroup = { name: string; chapters: readonly string[] };

/**
 * The brochure's "Syllabi for IAT 2026": its headings for each subject (the
 * topic lists under each heading are in the brochure). Biology and
 * Mathematics group their chapters under unit headings; Chemistry and
 * Physics list chapters only.
 */
export const IAT_SYLLABUS: readonly { subject: string; groups: readonly SyllabusGroup[] }[] = [
  {
    subject: 'Biology',
    groups: [
      {
        name: 'Diversity in the Living World',
        chapters: [
          'The living world',
          'Biological classification',
          'Plant kingdom',
          'Animal kingdom',
        ],
      },
      {
        name: 'Structural Organisation in Plants and Animals',
        chapters: [
          'Morphology of flowering plants',
          'Anatomy of flowering plants',
          'Structural organisation in animals',
        ],
      },
      {
        name: 'Cell: Structure and Functions',
        chapters: ['Cell: the unit of life', 'Biomolecules', 'Cell cycle and cell division'],
      },
      {
        name: 'Plant Physiology',
        chapters: [
          'Photosynthesis in higher plants',
          'Respiration in plants',
          'Plant growth and development',
        ],
      },
      {
        name: 'Human Physiology',
        chapters: [
          'Breathing and exchange of gases',
          'Body fluids and circulation',
          'Excretory products and their elimination',
          'Locomotion and movement',
          'Neural control and coordination',
          'Chemical coordination and integration',
        ],
      },
      {
        name: 'Reproduction',
        chapters: [
          'Sexual reproduction in flowering plants',
          'Human reproduction',
          'Reproductive health',
        ],
      },
      {
        name: 'Genetics and Evolution',
        chapters: [
          'Principles of inheritance and variation',
          'Molecular basis of inheritance',
          'Evolution',
        ],
      },
      {
        name: 'Biology in Human Welfare',
        chapters: ['Human health and disease', 'Microbes in human welfare'],
      },
      {
        name: 'Biotechnology',
        chapters: ['Biotechnology: principles and processes', 'Biotechnology and its application'],
      },
      {
        name: 'Ecology',
        chapters: ['Organisms and populations', 'Ecosystem', 'Biodiversity and conservation'],
      },
    ],
  },
  {
    subject: 'Chemistry',
    groups: [
      {
        name: '',
        chapters: [
          'Some Basic Concepts of Chemistry',
          'Structure of the Atom',
          'Classification of Elements and Periodicity in Properties',
          'Chemical Bonding and Molecular Structure',
          'The d- and f-block elements',
          'Coordination compounds',
          'Thermodynamics',
          'Equilibrium',
          'Redox Reactions',
          'Solutions',
          'Electrochemistry',
          'Chemical Kinetics',
          'Organic Chemistry: Some Basic Principles and Techniques',
          'Hydrocarbons',
          'Haloalkanes and haloarenes',
          'Alcohols, phenols, and ethers',
          'Aldehydes, ketones, and carboxylic acids',
          'Organic compounds containing nitrogen',
          'Biomolecules',
        ],
      },
    ],
  },
  {
    subject: 'Mathematics',
    groups: [
      { name: 'Sets and Logic', chapters: ['Sets', 'Relations and functions'] },
      {
        name: 'Basic counting techniques',
        chapters: ['Permutations and Combinations', 'Binomial Theorem'],
      },
      {
        name: 'Complex numbers, linear and quadratic equations',
        chapters: ['Complex Numbers', 'Quadratic Equations', 'Linear Inequalities'],
      },
      { name: 'Trigonometric functions', chapters: [] },
      { name: 'Vectors', chapters: [] },
      { name: 'Matrices and determinants', chapters: ['Matrices', 'Determinants'] },
      { name: 'Coordinate geometry', chapters: ['Straight Lines', 'Conic Sections'] },
      { name: 'Three-dimensional geometry', chapters: [] },
      { name: 'Sequences and series', chapters: [] },
      { name: 'Limit and continuity', chapters: [] },
      { name: 'Differentiation', chapters: ['Differentiation', 'Application of Derivatives'] },
      { name: 'Integration', chapters: ['Integration', 'Applications of Integration'] },
      { name: 'Differential equations', chapters: [] },
      {
        name: 'Statistics, Probability and Linear Programming',
        chapters: ['Statistics', 'Probability'],
      },
    ],
  },
  {
    subject: 'Physics',
    groups: [
      {
        name: '',
        chapters: [
          'Units and Measurements',
          'Motion in a Straight Line',
          'Motion in a Plane',
          'Laws of Motion',
          'Work, Energy and Power',
          'System of Particles and Rotational Motion',
          'Gravitation',
          'Mechanical Properties of Solids',
          'Mechanical Properties of Fluids',
          'Thermal Properties of Matter',
          'Thermodynamics',
          'Kinetic Theory',
          'Oscillations',
          'Waves',
          'Electric Charges and Fields',
          'Electrostatic Potential and Capacitance',
          'Current Electricity',
          'Moving Charges and Magnetism',
          'Magnetism and Matter',
          'Electromagnetic Induction',
          'Alternating Current',
          'Electromagnetic Waves',
          'Ray Optics and Optical Instruments',
          'Wave Optics',
          'Dual Nature of Radiation and Matter',
          'Atoms',
          'Nuclei',
          'Semiconductor Electronics: Materials, Devices and Simple Circuits',
        ],
      },
    ],
  },
];

/** IAT papers on KiwiTeach (we have no 2020 paper). */
export const IAT_PAPER_YEARS: readonly number[] = [2017, 2018, 2019, 2021, 2022, 2023, 2024, 2025];
