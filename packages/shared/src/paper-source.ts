/**
 * Who set each past paper, for the credit shown wherever its questions appear:
 * CBSE held the AIPMT and NEET until 2018, NTA has held NEET since 2019, and
 * the IISERs' Joint Admissions Committee holds the IAT.
 */
export interface PaperSource {
  body: string;
  short: string;
  /** The body's official website for the exam. */
  url: string;
  /** The papers it set, as the exam was called then. */
  papers: string;
}

const CBSE = {
  body: 'the Central Board of Secondary Education (CBSE)',
  short: 'CBSE',
  url: 'https://www.cbse.gov.in/',
};
const NTA = {
  body: 'the National Testing Agency (NTA)',
  short: 'NTA',
  url: 'https://neet.nta.nic.in/',
};
const IISER = {
  body: 'the Joint Admissions Committee of the IISERs',
  short: 'IISER',
  url: 'https://www.iiseradmission.in/',
};

/** The archive of JEE (Advanced) papers names the exam office of the IITs as their owner. */
const JEE = {
  body: 'the Joint Admission Board of the IITs, JEE (Advanced)',
  short: 'JEE (Advanced), jeeadv.ac.in',
  url: 'https://jeeadv.ac.in/archive.html',
};

const JEE_MAIN = {
  body: 'the National Testing Agency (NTA)',
  short: 'NTA, jeemain.nta.nic.in',
  url: 'https://jeemain.nta.nic.in/',
};

/** NTA's first NEET. */
const NTA_FROM = 2019;
/** Years in which the paper was called the All India Pre-Medical Test. */
const AIPMT_YEARS = [2012, 2014, 2015];

/** The source of one year's paper, or with no year every source of the exam's papers. */
export function paperSources(exam: string, year: number | null): PaperSource[] {
  if (exam === 'iiser-iat') {
    return [{ ...IISER, papers: `IISER Aptitude Test${year ? ` ${year}` : ' papers'}` }];
  }
  if (exam === 'jee-advanced') {
    return [{ ...JEE, papers: `JEE (Advanced)${year ? ` ${year}` : ' and IIT-JEE papers'}` }];
  }
  if (exam === 'jee-main') {
    return [{ ...JEE_MAIN, papers: `JEE (Main)${year ? ` ${year}` : ' papers'}` }];
  }
  if (exam === 'jee-main-paper-2') {
    return [{ ...JEE_MAIN, papers: `JEE (Main) Paper 2${year ? `, ${year}` : ' papers'}` }];
  }
  if (exam !== 'neet') return [];
  if (year === null) {
    return [
      { ...CBSE, papers: 'AIPMT and NEET papers up to 2018' },
      { ...NTA, papers: 'NEET (UG) papers from 2019' },
    ];
  }
  if (year >= NTA_FROM) return [{ ...NTA, papers: `NEET (UG) ${year}` }];
  return [{ ...CBSE, papers: `${AIPMT_YEARS.includes(year) ? 'AIPMT' : 'NEET (UG)'} ${year}` }];
}

/** For a line with little room: "Source: NTA". */
export const shortSource = (exam: string, year: number | null) =>
  `Source: ${paperSources(exam, year)
    .map((s) => s.short)
    .join(', ')}`;
