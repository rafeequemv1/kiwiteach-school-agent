/**
 * The fixed blocks the fake model (AI_FAKE=1) writes for each drawn format,
 * so tests and the smoke test see the same deck, map, cards, plan and paper.
 */
const BLOCKS: [string, string][] = [
  [
    'Format: slides.',
    [
      '```slides',
      '# Atoms',
      '- What everything is made of',
      '---',
      '# Parts of an atom',
      '- Protons and neutrons in the nucleus',
      '- Electrons around it',
      // An outside picture, as a model wrote one in production: never shown, never text.
      '- ![Sir Isaac Newton](https://upload.wikimedia.org/wikipedia/commons/thumb/0/0d/Isaac_Newton_by_Kneller_1689.jpg/800px-Isaac_Newton_by_Kneller_1689.jpg)',
      'Image: /files/chapters/smoke/atom.png (A model of the atom)',
      'Notes: Draw it on the board',
      '---',
      '# How an atom becomes an ion',
      'Layout: flow',
      '- An atom meets a free electron',
      '- The electron joins the outer shell',
      '- The atom is now a negative ion',
      '---',
      '# The three particles compared',
      'Layout: table',
      '- Proton : charge $+1$, in the nucleus',
      '- Neutron : no charge, in the nucleus',
      '- Electron : charge $-1$, mass $\\frac{1}{1836}$ u',
      '---',
      '# Types of chemical bonds',
      'Layout: mindmap',
      '- Ionic, as in $\\ce{NaCl}$',
      '- Covalent',
      '- Metallic',
      '- Hydrogen bond',
      '---',
      '# Recap',
      '- Mass number $A = Z + N$',
      '- Water is $\\ce{H2O}$; sulphate is \\ce{SO4^{2-}}',
      '```',
    ].join('\n'),
  ],
  [
    'Format: mind map.',
    '```mindmap\n- Atoms\n  - Particles\n    - Protons in the nucleus with the neutrons\n    - Electrons\n  - Models\n    - Bohr model\n    - Rutherford model\n  - Bonds\n    - Ionic\n    - Covalent\n```',
  ],
  [
    'Format: flashcards.',
    '```flashcards\n# Atoms: flash cards\nQ: What is an atom?\nA: The smallest particle of an element that keeps its properties.\nHint: Think of the Greek word "atomos".\n\nQ: Where are protons found?\nA: In the nucleus, with the neutrons.\n\nQ: What is the charge on an electron?\nA: Negative, $-1.6 \\times 10^{-19}$ C.\n```',
  ],
  [
    'Format: lesson plan.',
    '```lessonplan\n# Structure of the atom\nClass: 9 | Subject: Science | Duration: 40 min\n## Objectives\n- Name the three particles of an atom\n- Draw the Bohr model of the first ten elements\n## Materials\n- Chart of the periodic table\n- Chalk and board\n## Activities\n- 5 min | Warm-up | Ask what the smallest thing students can think of is\n- 20 min | Teaching | Explain protons, neutrons and electrons with a drawing\n- 10 min | Practice | Students draw the Bohr model of sodium in pairs\n- 5 min | Closure | Recap the three particles and their charges\n## Assessment\n- Exit ticket: draw the Bohr model of oxygen\n## Homework\n- NCERT exercise questions 1 to 4\n```',
  ],
  [
    'Format: descriptive paper.',
    '```descriptive\n# Structure of the atom: unit test\nClass: 9 | Subject: Science | Time: 45 min\n## Section A: Short answer questions\n1. [2] Define an isotope with one example.\nAnswer: Definition (1); example such as carbon-12 and carbon-14 (1)\n2. [2] Write the electronic configuration of sodium.\nAnswer: 2, 8, 1 (2)\n## Section B: Long answer questions\n3. [5] Describe the Bohr model of the atom and one of its limits.\nAnswer: Fixed orbits (1); energy levels (1); no radiation in an orbit (1); diagram (1); a limit (1)\n```',
  ],
  [
    'Format: similar question.',
    '{"question": "A lens of focal length $20\\,\\text{cm}$ forms a real image twice the size of the object. Where is the object?", "options": ["$30\\,\\text{cm}$", "$40\\,\\text{cm}$", "$10\\,\\text{cm}$", "$60\\,\\text{cm}$"], "answer": "A", "explanation": "With $m = -2$, $1/v - 1/u = 1/f$ gives $u = -30\\,\\text{cm}$."}',
  ],
  [
    'Format: question set.',
    '{"questions": [{"question": "A convex lens of focal length $20\\,\\text{cm}$ forms a real image of the same size. Where is the object?", "options": ["$40\\,\\text{cm}$", "$20\\,\\text{cm}$", "$10\\,\\text{cm}$", "At infinity"], "answer": "A", "explanation": "Same size means $u = 2f$.", "difficulty": "Easy", "topic": "Lenses"}, {"question": "Which colour of light bends the most in a glass prism?", "options": ["Red", "Yellow", "Green", "Violet"], "answer": "D", "explanation": "Violet has the largest refractive index.", "difficulty": "Medium", "topic": "Dispersion"}, {"question": "Total internal reflection needs light to travel from", "options": ["Denser to rarer medium", "Rarer to denser medium", "Vacuum to glass", "Air to water"], "answer": "A", "explanation": "And the angle must exceed the critical angle.", "difficulty": "Hard", "topic": "Reflection"}]}',
  ],
  [
    'Format: study notes.',
    '```markdown\n# Optics: revision notes\n- Lens formula: $1/v - 1/u = 1/f$\n- Magnification $m = v/u$\n## Exam traps\n- Sign convention\n```',
  ],
];

export function fakeBlock(system: string): string {
  const found = BLOCKS.find(([marker]) => system.includes(marker));
  return found ? `\n\n${found[1]}` : '';
}

/**
 * An MCQ paper written as free Markdown, the shape a model wrote live when
 * the school had no question bank, cut off in its last question (as an
 * answer that ran out of tokens is). The fake model writes it for a question
 * asking for a "sample mcq" paper, so the smoke test sees the Paper tab read it.
 */
export const FAKE_MCQ_MARKDOWN = [
  'Here is a sample MCQ question paper.',
  '',
  '## Sample MCQ Question Paper: Light – Reflection and Refraction',
  '**Class: 10 | Subject: Science | Time: 30 minutes | Max Marks: 10**',
  '',
  '### Instructions:',
  '* All questions are compulsory.',
  '* Each question carries 1 mark.',
  '',
  '### Section A: MCQs (10 questions)',
  '',
  '1. Which mirror is used as a rear-view mirror in vehicles?',
  '(A) Plane mirror',
  '(B) Convex mirror',
  '(C) Concave mirror',
  '(D) Cylindrical mirror',
  '',
  '2. The focal length of a spherical mirror of radius of curvature $R$ is:',
  '(A) $f = 2R$',
  '(B) $f = R$',
  '(C) $f = \\frac{R}{2}$',
  '(D) $f = \\frac{R}{4}$',
  '',
  '3. The SI unit of the power of a lens is:',
  '(A) Watt',
  '(B) Dioptre',
  '(C) Metre',
  '(D) Joule',
  '',
  '4. Light travels fastest in:',
  '(A) Water',
  '(B) Glass',
  '(C) Vacuum',
  '(D) Diamond',
  '',
  '5. The refractive index of water is $1.33$. The speed of light in water is about:',
  '(A) $2.25 \\times 10^8$ m/s',
  '(B) $3 \\times 10^8$ m/s',
  '',
].join('\n');
