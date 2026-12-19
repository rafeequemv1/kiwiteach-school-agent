/**
 * The NEET (UG) 2026 syllabus as finalised by the NMC's Under Graduate Medical
 * Education Board: Public Notice U-14023/19/NEET (UG Exam)/UGMEB, 22 December
 * 2025, attached by NTA to its public notice of 8 January 2026. Unit numbers
 * and titles are as printed; `topics` is a short list of each unit's headings.
 * `chapters` are the NCERT chapters (our chapter pages, /neet/pyq/<subject>/<slug>)
 * that teach the unit. Recheck when NMC notifies the 2027 syllabus.
 */

export const SYLLABUS_SOURCE = {
  year: 2026,
  nmcNotice: 'U-14023/19/NEET (UG Exam)/UGMEB',
  nmcDate: '22 December 2025',
  ntaDate: '8 January 2026',
  ntaPdf: 'https://nta.ac.in/Download/Notice/Notice_20260108180635.pdf',
  nmcSite: 'https://www.nmc.org.in/',
  ntaSite: 'https://neet.nta.nic.in/',
  /** When we last looked for a newer syllabus. */
  checked: '19 December 2026',
};

export type SyllabusUnit = {
  unit: number;
  title: string;
  topics: string;
  /** "<subject>/<slug>" of the NCERT chapters that teach it. */
  chapters: string[];
  /** Shown instead of chapter links when the unit has none of its own. */
  note?: string;
};

export type SyllabusSubject = {
  key: 'physics' | 'chemistry' | 'biology';
  name: string;
  /** Headings the notice groups units under, by first unit. */
  groups?: { from: number; name: string }[];
  units: SyllabusUnit[];
};

export const NEET_SYLLABUS: SyllabusSubject[] = [
  {
    key: 'physics',
    name: 'Physics',
    units: [
      {
        unit: 1,
        title: 'Physics and Measurement',
        topics:
          'SI units, least count, significant figures, errors in measurement, dimensions and dimensional analysis',
        chapters: ['physics/units-and-measurements'],
      },
      {
        unit: 2,
        title: 'Kinematics',
        topics:
          'Motion in a straight line, position–time and velocity–time graphs, vectors, relative velocity, motion in a plane, projectile motion, uniform circular motion',
        chapters: ['physics/motion-in-a-straight-line', 'physics/motion-in-a-plane'],
      },
      {
        unit: 3,
        title: 'Laws of Motion',
        topics:
          "Newton's laws, momentum and impulse, conservation of linear momentum, equilibrium of concurrent forces, friction, circular motion on level and banked roads",
        chapters: ['physics/laws-of-motion'],
      },
      {
        unit: 4,
        title: 'Work, Energy, and Power',
        topics:
          'Work by constant and variable forces, work–energy theorem, power, spring potential energy, conservative forces, vertical circle, elastic and inelastic collisions',
        chapters: ['physics/work-energy-and-power'],
      },
      {
        unit: 5,
        title: 'Rotational Motion',
        topics:
          'Centre of mass, torque, angular momentum and its conservation, moment of inertia, radius of gyration, parallel and perpendicular axes theorems, equilibrium of rigid bodies',
        chapters: ['physics/systems-of-particles-and-rotational-motion'],
      },
      {
        unit: 6,
        title: 'Gravitation',
        topics:
          "Universal law of gravitation, variation of g, Kepler's laws, gravitational potential, escape velocity, satellites",
        chapters: ['physics/gravitation'],
      },
      {
        unit: 7,
        title: 'Properties of Solids and Liquids',
        topics:
          "Elasticity, Hooke's law and moduli, Pascal's law, viscosity, Stokes' law, Bernoulli's principle, surface tension, thermal expansion, calorimetry, latent heat, heat transfer",
        chapters: [
          'physics/mechanical-properties-of-solids',
          'physics/mechanical-properties-of-fluids',
          'physics/thermal-properties-of-matter',
        ],
      },
      {
        unit: 8,
        title: 'Thermodynamics',
        topics:
          'Zeroth, first and second laws, heat, work and internal energy, isothermal and adiabatic processes, reversible and irreversible processes',
        chapters: ['physics/thermodynamics'],
      },
      {
        unit: 9,
        title: 'Kinetic Theory of Gases',
        topics:
          'Equation of state, kinetic interpretation of pressure and temperature, rms speed, degrees of freedom, equipartition of energy, mean free path',
        chapters: ['physics/kinetic-theory'],
      },
      {
        unit: 10,
        title: 'Oscillations and Waves',
        topics:
          'Periodic motion, SHM and its energy, spring and simple pendulum, wave motion, superposition, standing waves in strings and pipes, beats',
        chapters: ['physics/oscillations', 'physics/waves'],
      },
      {
        unit: 11,
        title: 'Electrostatics',
        topics:
          "Coulomb's law, electric field and dipole, Gauss's law, electric potential and potential energy, capacitors, dielectrics, energy stored",
        chapters: [
          'physics/electric-charges-and-fields',
          'physics/electrostatic-potential-and-capacitance',
        ],
      },
      {
        unit: 12,
        title: 'Current Electricity',
        topics:
          "Drift velocity, Ohm's law, resistivity, temperature dependence, cells, emf and internal resistance, Kirchhoff's laws, Wheatstone and metre bridge",
        chapters: ['physics/current-electricity'],
      },
      {
        unit: 13,
        title: 'Magnetic Effects of Current and Magnetism',
        topics:
          "Biot–Savart and Ampere's laws, force on charges and conductors, moving coil galvanometer, magnetic dipole, bar magnet, para-, dia- and ferromagnetism",
        chapters: ['physics/moving-charges-and-magnetism', 'physics/magnetism-and-matter'],
      },
      {
        unit: 14,
        title: 'Electromagnetic Induction and Alternating Currents',
        topics:
          "Faraday's and Lenz's laws, eddy currents, self and mutual inductance, rms values, LCR circuit, resonance, AC power, generator and transformer",
        chapters: ['physics/electromagnetic-induction', 'physics/alternating-current'],
      },
      {
        unit: 15,
        title: 'Electromagnetic Waves',
        topics:
          'Displacement current, characteristics of EM waves, electromagnetic spectrum and uses',
        chapters: ['physics/electromagnetic-waves'],
      },
      {
        unit: 16,
        title: 'Optics',
        topics:
          "Mirrors, refraction, lenses, total internal reflection, prism, microscope and telescope, Huygens' principle, interference (YDSE), single-slit diffraction, polarisation",
        chapters: ['physics/ray-optics-and-optical-instruments', 'physics/wave-optics'],
      },
      {
        unit: 17,
        title: 'Dual Nature of Matter and Radiation',
        topics: "Photoelectric effect, Einstein's equation, matter waves, de Broglie relation",
        chapters: ['physics/dual-nature-of-radiation-and-matter'],
      },
      {
        unit: 18,
        title: 'Atoms and Nuclei',
        topics:
          'Alpha scattering, Bohr model, hydrogen spectrum, nucleus, mass defect, binding energy, fission and fusion',
        chapters: ['physics/atoms', 'physics/nuclei'],
      },
      {
        unit: 19,
        title: 'Electronic Devices',
        topics:
          'Semiconductors, p-n diode and rectifier, LED, photodiode, solar cell, Zener diode, logic gates',
        chapters: ['physics/semiconductor-electronics'],
      },
      {
        unit: 20,
        title: 'Experimental Skills',
        topics:
          "Vernier calipers, screw gauge, pendulum, Young's modulus, surface tension, viscosity, resonance tube, specific heat, metre bridge, galvanometer, focal lengths, prism, diode and Zener curves",
        chapters: [],
        note: 'Lab experiments of Class 11 and 12; questions on them are tagged to the chapter they test.',
      },
    ],
  },
  {
    key: 'chemistry',
    name: 'Chemistry',
    groups: [
      { from: 1, name: 'Physical chemistry' },
      { from: 9, name: 'Inorganic chemistry' },
      { from: 13, name: 'Organic chemistry' },
    ],
    units: [
      {
        unit: 1,
        title: 'Some Basic Concepts in Chemistry',
        topics:
          "Dalton's theory, laws of chemical combination, mole concept, empirical and molecular formulae, stoichiometry",
        chapters: ['chemistry/some-basic-concepts-of-chemistry'],
      },
      {
        unit: 2,
        title: 'Atomic Structure',
        topics:
          "Hydrogen spectrum, Bohr model, de Broglie, Heisenberg uncertainty, quantum numbers, shapes of orbitals, Aufbau, Pauli and Hund's rules",
        chapters: ['chemistry/structure-of-atom'],
      },
      {
        unit: 3,
        title: 'Chemical Bonding and Molecular Structure',
        topics:
          "Ionic and covalent bonds, lattice enthalpy, Fajan's rule, dipole moment, VSEPR, hybridisation, resonance, molecular orbital theory, hydrogen bonding",
        chapters: ['chemistry/chemical-bonding-and-molecular-structure'],
      },
      {
        unit: 4,
        title: 'Chemical Thermodynamics',
        topics:
          "First law, enthalpy, Hess's law, enthalpies of reactions, second law, entropy and Gibbs energy, ΔG° and equilibrium constant",
        chapters: ['chemistry/thermodynamics'],
      },
      {
        unit: 5,
        title: 'Solutions',
        topics:
          "Concentration terms, Raoult's law, ideal and non-ideal solutions, colligative properties, molar mass, van't Hoff factor",
        chapters: ['chemistry/solutions'],
      },
      {
        unit: 6,
        title: 'Equilibrium',
        topics:
          "Physical and chemical equilibrium, Henry's law, Kp and Kc, Le Chatelier's principle, acids and bases, pH, common ion effect, hydrolysis, solubility product, buffers",
        chapters: ['chemistry/equilibrium'],
      },
      {
        unit: 7,
        title: 'Redox Reactions and Electrochemistry',
        topics:
          "Oxidation number, balancing redox reactions, conductance, Kohlrausch's law, galvanic cells, electrode potentials, Nernst equation, batteries and fuel cells",
        chapters: ['chemistry/redox-reactions', 'chemistry/electrochemistry'],
      },
      {
        unit: 8,
        title: 'Chemical Kinetics',
        topics:
          'Rate and factors affecting it, order and molecularity, zero and first-order reactions, half-life, Arrhenius equation, activation energy, collision theory',
        chapters: ['chemistry/chemical-kinetics'],
      },
      {
        unit: 9,
        title: 'Classification of Elements and Periodicity in Properties',
        topics:
          'Modern periodic law, s, p, d and f blocks, trends in radii, ionisation enthalpy, electron gain enthalpy, valence and reactivity',
        chapters: ['chemistry/classification-of-elements-and-periodicity-in-properties'],
      },
      {
        unit: 10,
        title: 'p-Block Elements',
        topics:
          'Groups 13 to 18: electronic configuration, trends in properties, unique behaviour of the first element',
        chapters: ['chemistry/the-p-block-elements'],
      },
      {
        unit: 11,
        title: 'd- and f-Block Elements',
        topics:
          'First-row transition elements and their trends, K2Cr2O7 and KMnO4, lanthanoids and lanthanoid contraction, actinoids',
        chapters: ['chemistry/the-d-and-f-block-elements'],
      },
      {
        unit: 12,
        title: 'Co-ordination Compounds',
        topics:
          "Werner's theory, ligands, coordination number, IUPAC names, isomerism, valence bond and crystal field theory, colour and magnetism, uses",
        chapters: ['chemistry/coordination-compounds'],
      },
      {
        unit: 13,
        title: 'Purification and Characterisation of Organic Compounds',
        topics:
          'Crystallisation, distillation, chromatography, detection and estimation of elements, empirical and molecular formulae',
        chapters: [],
        note: 'Taught in the NCERT chapter Organic Chemistry – Some Basic Principles and Techniques (Unit 14).',
      },
      {
        unit: 14,
        title: 'Some Basic Principles of Organic Chemistry',
        topics:
          'Hybridisation, functional groups, isomerism, IUPAC nomenclature, bond fission, carbocations and free radicals, inductive and electromeric effects, resonance, hyperconjugation, reaction types',
        chapters: ['chemistry/organic-chemistry-some-basic-principles-and-techniques'],
      },
      {
        unit: 15,
        title: 'Hydrocarbons',
        topics:
          'Alkanes and conformations, alkenes (Markovnikov, peroxide effect, ozonolysis), alkynes, benzene and aromaticity, electrophilic substitution, Friedel–Crafts, directive influence',
        chapters: ['chemistry/hydrocarbons'],
      },
      {
        unit: 16,
        title: 'Organic Compounds Containing Halogens',
        topics:
          'Preparation and reactions, nature of the C–X bond, substitution mechanisms, uses and effects of chloroform, iodoform, freons and DDT',
        chapters: ['chemistry/haloalkanes-and-haloarenes'],
      },
      {
        unit: 17,
        title: 'Organic Compounds Containing Oxygen',
        topics:
          'Alcohols, phenols and ethers; aldehydes and ketones (nucleophilic addition, aldol, Cannizzaro, haloform, Clemmensen, Wolff–Kishner); acidity of carboxylic acids',
        chapters: ['chemistry/alcohols-phenols-and-ethers', 'chemistry/aldehydes-and-ketones'],
      },
      {
        unit: 18,
        title: 'Organic Compounds Containing Nitrogen',
        topics:
          'Amines: classification, structure, basic character, identification; diazonium salts',
        chapters: ['chemistry/amines'],
      },
      {
        unit: 19,
        title: 'Biomolecules',
        topics:
          'Carbohydrates, amino acids and proteins, enzymes, vitamins, nucleic acids, hormones',
        chapters: ['chemistry/biomolecules'],
      },
      {
        unit: 20,
        title: 'Principles Related to Practical Chemistry',
        topics:
          "Detection of elements and functional groups, Mohr's salt, potash alum, acetanilide, titrations with KMnO4, qualitative salt analysis, enthalpy and kinetics experiments",
        chapters: [],
        note: 'Lab chemistry of Class 11 and 12; questions on it are tagged to the chapter they test.',
      },
    ],
  },
  {
    key: 'biology',
    name: 'Biology',
    units: [
      {
        unit: 1,
        title: 'Diversity in Living World',
        topics:
          'What is living, taxonomy and binomial nomenclature, five kingdoms, viruses and viroids, plant groups from algae to gymnosperms, animal phyla and chordate classes',
        chapters: [
          'botany/living-world',
          'botany/biological-classification',
          'botany/plant-kingdom',
          'zoology/animal-kingdom',
        ],
      },
      {
        unit: 2,
        title: 'Structural Organisation in Animals and Plants',
        topics:
          'Morphology and anatomy of flowering plants, plant families, animal tissues, organ systems of the frog',
        chapters: [
          'botany/morphology-of-flowering-plants',
          'botany/anatomy-of-flowering-plants',
          'zoology/structural-organisation-in-animals',
        ],
      },
      {
        unit: 3,
        title: 'Cell Structure and Function',
        topics:
          'Cell theory, prokaryotic and eukaryotic cells, organelles, biomolecules, enzymes, cell cycle, mitosis and meiosis',
        chapters: [
          'botany/cell-the-unit-of-life',
          'zoology/biomolecules',
          'botany/cell-cycle-and-cell-division',
        ],
      },
      {
        unit: 4,
        title: 'Plant Physiology',
        topics:
          'Photosynthesis (light reactions, C3 and C4, photorespiration), respiration (glycolysis, TCA cycle, ETS, RQ), plant growth and growth regulators',
        chapters: [
          'botany/photosynthesis-in-higher-plants',
          'botany/respiration-in-plants',
          'botany/plant-growth-and-development',
        ],
      },
      {
        unit: 5,
        title: 'Human Physiology',
        topics:
          'Breathing, body fluids and circulation, excretion, locomotion and movement, neural control, chemical coordination, with their disorders',
        chapters: [
          'zoology/breathing-and-exchange-of-gases',
          'zoology/body-fluids-and-circulation',
          'zoology/excretory-products-and-their-elimination',
          'zoology/locomotion-and-movement',
          'zoology/neural-control-and-coordination',
          'zoology/chemical-coordination-and-integration',
        ],
      },
      {
        unit: 6,
        title: 'Reproduction',
        topics:
          'Sexual reproduction in flowering plants, human reproduction, reproductive health, contraception and assisted reproduction',
        chapters: [
          'botany/sexual-reproduction-in-flowering-plants',
          'zoology/human-reproduction',
          'zoology/reproductive-health',
        ],
      },
      {
        unit: 7,
        title: 'Genetics and Evolution',
        topics:
          'Mendelian inheritance and its deviations, sex determination, linkage, genetic disorders, DNA and RNA, replication, transcription, translation, lac operon, human genome, fingerprinting, evolution and Hardy–Weinberg',
        chapters: [
          'zoology/principles-of-inheritance-and-variation',
          'zoology/molecular-basis-of-inheritance',
          'zoology/evolution',
        ],
      },
      {
        unit: 8,
        title: 'Biology and Human Welfare',
        topics:
          'Pathogens and human diseases, immunology and vaccines, cancer, HIV and AIDS, drug and alcohol abuse, microbes in human welfare',
        chapters: ['zoology/human-health-and-disease', 'zoology/microbes-in-human-welfare'],
      },
      {
        unit: 9,
        title: 'Biotechnology and Its Applications',
        topics:
          'Recombinant DNA technology, insulin and vaccines, gene therapy, Bt crops, transgenic animals, biosafety, biopiracy and patents',
        chapters: [
          'botany/biotechnology-principles-and-processes',
          'botany/biotechnology-and-its-applications',
        ],
      },
      {
        unit: 10,
        title: 'Ecology and Environment',
        topics:
          'Population interactions and attributes, ecosystem productivity, energy flow and pyramids, biodiversity and its conservation',
        chapters: [
          'botany/organisms-and-populations',
          'botany/ecosystem',
          'zoology/biodiversity-and-conservation',
        ],
      },
    ],
  },
];
