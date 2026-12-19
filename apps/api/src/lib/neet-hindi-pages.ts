/**
 * Hindi versions of three NEET guides, at /hi/neet/...: what NEET is
 * (/hi/neet/what-is-neet), the exam pattern (/hi/neet/exam-pattern) and the
 * syllabus (/hi/neet/syllabus). They state the same official facts as the
 * English pages, from the same constants (PATTERN, NEET_SYLLABUS) and the same
 * counts from our papers, so the two languages cannot drift apart. Each page
 * and its English page point to each other with hreflang links.
 *
 * Unit titles are KiwiTeach's Hindi rendering of the NMC syllabus, which is
 * published in English; each is shown with the English title beside it.
 * Chapter names stay in English, as on the chapter pages they link to.
 */
import { DOCS } from './neet-docs';
import { NEET_SYLLABUS, SYLLABUS_SOURCE, type SyllabusUnit } from './neet-syllabus';
import { type ChapterYear, chapterList } from './pyq-chapter-page';
import { escapeHtml } from './pyq-page';
import { PATTERN, type PaperCount } from './pyq-pattern-page';
import { NEET_SUBJECTS, ORIGIN, pageShell } from './pyq-subject-page';

type Faq = { q: string; a: string };

const NTA_NEET_PAGE = 'https://nta.gov.in/exams/neet/';
const CHECKED_HI = '19 दिसंबर 2026';

const SUBJECT_HI: Record<string, string> = {
  physics: 'भौतिकी',
  chemistry: 'रसायन विज्ञान',
  biology: 'जीव विज्ञान',
};

const LANGUAGES_HI: Record<string, string> = {
  English: 'अंग्रेज़ी',
  Hindi: 'हिंदी',
  Assamese: 'असमिया',
  Bengali: 'बांग्ला',
  Gujarati: 'गुजराती',
  Kannada: 'कन्नड़',
  Malayalam: 'मलयालम',
  Marathi: 'मराठी',
  Odia: 'ओड़िया',
  Punjabi: 'पंजाबी',
  Tamil: 'तमिल',
  Telugu: 'तेलुगु',
  Urdu: 'उर्दू',
};

/** Hindi unit titles, by "<subject>/<unit number>". */
export const UNIT_TITLES_HI: Record<string, string> = {
  'physics/1': 'भौतिकी और मापन',
  'physics/2': 'गतिकी (काइनेमैटिक्स)',
  'physics/3': 'गति के नियम',
  'physics/4': 'कार्य, ऊर्जा और शक्ति',
  'physics/5': 'घूर्णी गति',
  'physics/6': 'गुरुत्वाकर्षण',
  'physics/7': 'ठोसों और द्रवों के गुण',
  'physics/8': 'ऊष्मागतिकी',
  'physics/9': 'गैसों का अणुगति सिद्धांत',
  'physics/10': 'दोलन और तरंगें',
  'physics/11': 'स्थिरवैद्युतिकी',
  'physics/12': 'विद्युत धारा',
  'physics/13': 'धारा के चुंबकीय प्रभाव और चुंबकत्व',
  'physics/14': 'विद्युत चुंबकीय प्रेरण और प्रत्यावर्ती धारा',
  'physics/15': 'विद्युत चुंबकीय तरंगें',
  'physics/16': 'प्रकाशिकी',
  'physics/17': 'द्रव्य और विकिरण की द्वैत प्रकृति',
  'physics/18': 'परमाणु और नाभिक',
  'physics/19': 'इलेक्ट्रॉनिक युक्तियाँ',
  'physics/20': 'प्रायोगिक कौशल',
  'chemistry/1': 'रसायन विज्ञान की कुछ मूल अवधारणाएँ',
  'chemistry/2': 'परमाणु संरचना',
  'chemistry/3': 'रासायनिक आबंधन और आण्विक संरचना',
  'chemistry/4': 'रासायनिक ऊष्मागतिकी',
  'chemistry/5': 'विलयन',
  'chemistry/6': 'साम्यावस्था',
  'chemistry/7': 'अपचयोपचय (रेडॉक्स) अभिक्रियाएँ और वैद्युतरसायन',
  'chemistry/8': 'रासायनिक बलगतिकी',
  'chemistry/9': 'तत्वों का वर्गीकरण और गुणधर्मों में आवर्तिता',
  'chemistry/10': 'p-ब्लॉक तत्व',
  'chemistry/11': 'd- और f-ब्लॉक तत्व',
  'chemistry/12': 'उपसहसंयोजन यौगिक',
  'chemistry/13': 'कार्बनिक यौगिकों का शोधन और अभिलक्षणन',
  'chemistry/14': 'कार्बनिक रसायन के कुछ मूल सिद्धांत',
  'chemistry/15': 'हाइड्रोकार्बन',
  'chemistry/16': 'हैलोजन युक्त कार्बनिक यौगिक',
  'chemistry/17': 'ऑक्सीजन युक्त कार्बनिक यौगिक',
  'chemistry/18': 'नाइट्रोजन युक्त कार्बनिक यौगिक',
  'chemistry/19': 'जैव-अणु',
  'chemistry/20': 'प्रायोगिक रसायन से संबंधित सिद्धांत',
  'biology/1': 'जीव जगत में विविधता',
  'biology/2': 'जंतुओं और पौधों में संरचनात्मक संगठन',
  'biology/3': 'कोशिका: संरचना और कार्य',
  'biology/4': 'पादप कार्यिकी',
  'biology/5': 'मानव कार्यिकी',
  'biology/6': 'जनन',
  'biology/7': 'आनुवंशिकी और विकास',
  'biology/8': 'जीव विज्ञान और मानव कल्याण',
  'biology/9': 'जैव प्रौद्योगिकी और उसके अनुप्रयोग',
  'biology/10': 'पारिस्थितिकी और पर्यावरण',
};

/** Hindi for the notes of units without a chapter of their own, by English note. */
const NOTES_HI: Record<string, string> = {
  'Lab experiments of Class 11 and 12; questions on them are tagged to the chapter they test.':
    'कक्षा 11 और 12 के प्रयोग; इन पर आए प्रश्न उस अध्याय में गिने गए हैं जिसे वे जाँचते हैं।',
  'Taught in the NCERT chapter Organic Chemistry – Some Basic Principles and Techniques (Unit 14).':
    'NCERT के अध्याय Organic Chemistry – Some Basic Principles and Techniques में पढ़ाई जाती है (इकाई 14)।',
  'Lab chemistry of Class 11 and 12; questions on it are tagged to the chapter they test.':
    'कक्षा 11 और 12 का प्रायोगिक रसायन; इस पर आए प्रश्न उस अध्याय में गिने गए हैं जिसे वे जाँचते हैं।',
};

const GROUPS_HI: Record<string, string> = {
  'Physical chemistry': 'भौतिक रसायन',
  'Inorganic chemistry': 'अकार्बनिक रसायन',
  'Organic chemistry': 'कार्बनिक रसायन',
};

const SESSION_HI: Record<string, string> = {
  main: '',
  're-exam': 'पुन: परीक्षा',
  'phase-2': 'दूसरा चरण',
  'aipmt-mains': 'AIPMT मेन्स',
  'aipmt-prelims': 'AIPMT प्रारंभिक',
};

const STYLE = `<style>.box{background:#f4f4f5;border-radius:12px;padding:4px 16px;margin:8px 0 12px}.n{color:#71717a;font-size:.86rem}.scroll{overflow-x:auto}.syl td{vertical-align:top}.syl td:nth-child(3){text-align:right;white-space:nowrap}table.chap td:last-child,table.chap th:last-child{text-align:left}.grp th{text-align:left !important;background:#f4f4f5;font-size:.8rem;color:#52525b}figure.doc{margin:18px 0}figure.doc img{max-width:100%;height:auto;border:1px solid #e4e4e7;border-radius:8px}figure.doc figcaption{font-size:.85rem;color:#52525b;margin-top:6px}body{line-height:1.75}</style>`;

const CHIPS = `<p class="label">हिंदी में और पढ़ें</p>
<div class="row"><a class="chip" href="/hi/neet/what-is-neet">NEET क्या है</a><a class="chip" href="/hi/neet/exam-pattern">परीक्षा पैटर्न</a><a class="chip" href="/hi/neet/syllabus">सिलेबस</a></div>`;

/** The bulletin's pattern page, with a Hindi caption. */
function patternFigure(): string {
  const f = DOCS.pattern;
  return `<figure class="doc"><a href="${f.href}" rel="nofollow"><img src="${f.src}" alt="NTA की सूचना पुस्तिका NEET (UG)-2026 में परीक्षा पैटर्न वाला भाग" width="${f.width}" height="${f.height}" loading="lazy"></a><figcaption>NTA की सूचना पुस्तिका NEET (UG)-2026 का परीक्षा पैटर्न वाला भाग। निशान KiwiTeach ने लगाए हैं; मूल PDF देखने के लिए चित्र पर क्लिक करें।</figcaption></figure>`;
}

function hiShell(o: {
  path: string;
  englishPath: string;
  crumb: string;
  title: string;
  description: string;
  body: string;
  faqs: Faq[];
  sources: string;
  citation: string;
}): string {
  const url = `${ORIGIN}${o.path}`;
  const crumbs = [
    { name: 'होम', item: `${ORIGIN}/` },
    { name: 'NEET', item: `${ORIGIN}/neet` },
    { name: o.crumb, item: url },
  ];
  const ld = [
    {
      '@type': 'WebPage',
      '@id': `${url}#webpage`,
      url,
      name: o.title,
      description: o.description,
      inLanguage: 'hi-IN',
      isPartOf: { '@id': `${ORIGIN}/#website` },
      publisher: { '@id': `${ORIGIN}/#organization` },
      citation: o.citation,
      translationOfWork: { '@id': `${ORIGIN}${o.englishPath}#webpage` },
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: crumbs.map((c, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: c.name,
        item: c.item,
      })),
    },
    {
      '@type': 'FAQPage',
      mainEntity: o.faqs.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    },
  ];
  const main = `${o.body}
<h2>अक्सर पूछे जाने वाले प्रश्न</h2>
${o.faqs.map((f) => `<h3>${f.q}</h3>\n<p>${f.a}</p>`).join('\n')}
<h2>आधिकारिक स्रोत</h2>
${o.sources}
<p class="n">This page in English: <a href="${o.englishPath}" hreflang="en">${ORIGIN}${o.englishPath}</a></p>
${CHIPS}
<p style="margin-top:24px"><a class="cta" href="/neet/pyq">असली NEET प्रश्नपत्र टाइम्ड टेस्ट की तरह हल करें →</a></p>
${STYLE}`;
  return pageShell({
    title: o.title,
    description: o.description,
    url,
    crumbs,
    ld,
    nav: NEET_SUBJECTS,
    main,
    lang: 'hi',
    alternates: { en: `${ORIGIN}${o.englishPath}`, hi: url },
  });
}

const bulletinSource = `<p>NTA, <a href="${PATTERN.bulletin}" rel="nofollow">सूचना पुस्तिका NEET (UG)-2026</a> (Information Bulletin)। ताज़ा सूचनाएँ <a href="${PATTERN.ntaSite}" rel="nofollow">neet.nta.nic.in</a> पर आती हैं। अंतिम जाँच: ${CHECKED_HI}; NEET 2027 की सूचना पुस्तिका अभी जारी नहीं हुई है।</p>`;

export const WHAT_IS_FAQS_HI: Faq[] = [
  {
    q: 'NEET का फुल फॉर्म क्या है?',
    a: 'National Eligibility cum Entrance Test (Undergraduate), यानी राष्ट्रीय पात्रता सह प्रवेश परीक्षा (स्नातक), जिसे NEET (UG) कहते हैं।',
  },
  {
    q: 'NEET परीक्षा किस लिए होती है?',
    a: 'भारत में MBBS, BDS, BAMS, BSMS, BUMS, BHMS और B.Sc. नर्सिंग में दाखिले के लिए। विदेश में मेडिकल की पढ़ाई करना चाहने वाले भारतीय नागरिकों और OCI कार्डधारकों को भी NEET पास करना होता है।',
  },
  {
    q: 'NEET कौन करवाता है?',
    a: 'राष्ट्रीय परीक्षा एजेंसी (NTA), जो शिक्षा मंत्रालय के अधीन एक स्वायत्त संस्था है। परीक्षा राष्ट्रीय आयुर्विज्ञान आयोग (NMC) की अधिसूचना के अनुसार होती है।',
  },
  {
    q: 'NEET 2027 कब है?',
    a: `NTA ने अभी सटीक तारीख घोषित नहीं की है (जाँच: ${CHECKED_HI})। NTA के NEET पेज के अनुसार सामान्य कार्यक्रम यह है: फ़रवरी 2027 में सूचना पुस्तिका, फ़रवरी–मार्च 2027 में रजिस्ट्रेशन, मई 2027 के पहले रविवार (2 मई 2027) को एक पाली में परीक्षा, और जून 2027 में आंसर की और परिणाम।`,
  },
  {
    q: 'NEET में कितने प्रश्न आते हैं?',
    a: '180 अनिवार्य बहुविकल्पीय प्रश्न: भौतिकी 45, रसायन विज्ञान 45 और जीव विज्ञान 90। कुल 720 अंक, 3 घंटे का समय।',
  },
];

export function hiWhatIsNeetPage(): string {
  const languages = PATTERN.mediums.map((m) => LANGUAGES_HI[m] ?? m).join(', ');
  const body = `<h1>NEET क्या है? मेडिकल प्रवेश परीक्षा की पूरी जानकारी एक पेज में</h1>
<div class="box"><p><strong>NEET (UG)</strong>, यानी राष्ट्रीय पात्रता सह प्रवेश परीक्षा (National Eligibility cum Entrance Test), भारत में <strong>MBBS, BDS, आयुष (BAMS, BSMS, BUMS, BHMS) और B.Sc. नर्सिंग</strong> में दाखिले की एकमात्र प्रवेश परीक्षा है। इसे <strong>राष्ट्रीय परीक्षा एजेंसी (NTA)</strong> साल में एक बार पेन-पेपर मोड में करवाती है: <strong>3 घंटे में 180 प्रश्न</strong>, भौतिकी, रसायन विज्ञान और जीव विज्ञान से।</p></div>
<h2>NEET एक नज़र में</h2>
<table class="chap"><tbody>
<tr><td>आयोजक</td><td>राष्ट्रीय परीक्षा एजेंसी (NTA), शिक्षा मंत्रालय</td></tr>
<tr><td>कोर्स</td><td>MBBS, BDS, BAMS, BSMS, BUMS, BHMS, B.Sc. नर्सिंग; कुछ वेटरनरी और नर्सिंग सीटों के लिए भी</td></tr>
<tr><td>प्रश्नपत्र</td><td>180 अनिवार्य बहुविकल्पीय प्रश्न: भौतिकी 45, रसायन विज्ञान 45, जीव विज्ञान 90; 720 अंक; सही उत्तर पर +4, गलत पर −1 (<a href="/hi/neet/exam-pattern">पैटर्न</a>)</td></tr>
<tr><td>मोड और समय</td><td>पेन-पेपर (OMR), एक पाली, 3 घंटे; आम तौर पर मई का पहला रविवार</td></tr>
<tr><td>सिलेबस</td><td>NMC द्वारा अधिसूचित: भौतिकी की 20 इकाइयाँ, रसायन विज्ञान की 20, जीव विज्ञान की 10 (<a href="/hi/neet/syllabus">सिलेबस</a>)</td></tr>
<tr><td>पात्रता</td><td>परीक्षा वर्ष की 31 दिसंबर तक कम से कम 17 वर्ष की आयु, कोई ऊपरी आयु सीमा नहीं; भौतिकी, रसायन विज्ञान, जीव विज्ञान/जैव प्रौद्योगिकी और अंग्रेज़ी के साथ 12वीं (<a href="/neet/eligibility" hreflang="en">विस्तार से, अंग्रेज़ी में</a>)</td></tr>
<tr><td>भाषाएँ</td><td>13: ${languages}</td></tr>
<tr><td>परिणाम</td><td>neet.nta.nic.in पर स्कोर कार्ड और ऑल इंडिया रैंक; काउंसलिंग MCC और राज्य करते हैं</td></tr>
</tbody></table>
${patternFigure()}
<h2>संक्षिप्त इतिहास</h2>
<p>NEET ने ऑल इंडिया प्री-मेडिकल टेस्ट (AIPMT) और राज्यों की अलग-अलग मेडिकल प्रवेश परीक्षाओं की जगह ली। KiwiTeach पर <a href="/neet/pyq">2012 के AIPMT से NEET 2026 तक के सभी प्रश्नपत्र</a>, 2026 की पुन: परीक्षा सहित, मुफ़्त टाइम्ड टेस्ट के रूप में व्याख्या के साथ उपलब्ध हैं।</p>
<h2>तैयारी कैसे शुरू करें</h2>
<p>पहले <a href="/hi/neet/syllabus">सिलेबस</a> पढ़ें, फिर <a href="/neet/chapter-weightage">अध्यायवार वेटेज</a> में देखें कि किन अध्यायों से सबसे ज़्यादा प्रश्न आते हैं, और <a href="/neet/pyq/physics">अध्यायवार पिछले प्रश्न</a> हल करें।</p>`;
  return hiShell({
    path: '/hi/neet/what-is-neet',
    englishPath: '/neet/what-is-neet',
    crumb: 'NEET क्या है',
    title: 'NEET क्या है? फुल फॉर्म, कौन करवाता है, कोर्स, पैटर्न, पात्रता | KiwiTeach',
    description:
      'NEET (UG) क्या होता है, NTA की सूचना पुस्तिका से: MBBS, BDS, आयुष और नर्सिंग के लिए राष्ट्रीय पात्रता सह प्रवेश परीक्षा; NTA करवाती है; 3 घंटे में 180 प्रश्न, 720 अंक; पात्रता, सिलेबस, भाषाएँ और NEET 2027 की तारीख।',
    body,
    faqs: WHAT_IS_FAQS_HI,
    sources: `<p>NTA, <a href="${PATTERN.bulletin}" rel="nofollow">सूचना पुस्तिका NEET (UG)-2026</a> और <a href="${NTA_NEET_PAGE}" rel="nofollow">NTA का NEET (UG) पेज</a>। अंतिम जाँच: ${CHECKED_HI}।</p>`,
    citation: PATTERN.bulletin,
  });
}

/** The pattern in Hindi, with the same counts from our papers as /neet/exam-pattern. */
export function hiPatternPage(opts: { index: ChapterYear[]; papers: PaperCount[] }): string {
  const P = PATTERN;
  const total = P.subjects.reduce((n, s) => n + s.questions, 0);
  const marks = P.subjects.reduce((n, s) => n + s.marks, 0);
  const subjectHi = ['भौतिकी', 'रसायन विज्ञान', 'जीव विज्ञान (वनस्पति विज्ञान और जंतु विज्ञान)'];
  const chapters = chapterList(opts.index);
  const top = (subjects: string[]) =>
    chapters
      .filter((c) => subjects.includes(c.subject))
      .slice(0, 3)
      .map((c) => `<a href="/neet/pyq/${c.subject}/${c.slug}">${escapeHtml(c.name)}</a>`)
      .join(', ');
  const classShare = (subjects: string[]) => {
    const list = chapters.filter((c) => subjects.includes(c.subject));
    const all = list.reduce((n, c) => n + c.total, 0);
    const c12 = list.filter((c) => c.cls === 12).reduce((n, c) => n + c.total, 0);
    return all ? Math.round((c12 / all) * 100) : 0;
  };
  const history = [...opts.papers]
    .sort((a, b) => a.year - b.year || a.session.localeCompare(b.session))
    .map((p) => {
      const label = SESSION_HI[p.session] ?? p.session;
      return `<tr><td><a href="/neet/pyq/${p.year}">${p.year}</a>${label ? ` <span class="n">${escapeHtml(label)}</span>` : ''}</td><td>${p.questions}</td></tr>`;
    })
    .join('');
  const languages = P.mediums.map((m) => LANGUAGES_HI[m] ?? m).join(', ');
  const body = `<h1>NEET परीक्षा पैटर्न ${P.year}: ${total} प्रश्न, ${marks} अंक, 3 घंटे</h1>
<div class="box"><p><strong>NEET (UG) ${P.year}</strong> में <strong>${total} अनिवार्य बहुविकल्पीय प्रश्न</strong> होते हैं, जिन्हें <strong>180 मिनट</strong> में हल करना होता है: भौतिकी 45, रसायन विज्ञान 45 और जीव विज्ञान 90 (वनस्पति विज्ञान और जंतु विज्ञान)। हर प्रश्न में चार विकल्प होते हैं, जिनमें एक सही या सबसे उपयुक्त उत्तर होता है। सही उत्तर पर <strong>+4</strong>, गलत उत्तर पर <strong>−1</strong> और छोड़े गए प्रश्न पर 0 अंक मिलते हैं; अधिकतम ${marks} अंक। परीक्षा पेन-पेपर मोड में एक पाली में, 13 भाषाओं में होती है।</p></div>
<p class="n">स्रोत: NTA, सूचना पुस्तिका NEET (UG)-${P.year}। NEET 2027 का पैटर्न अभी घोषित नहीं हुआ है (जाँच: ${CHECKED_HI})।</p>
<h2>विषयवार प्रश्न और अंक</h2>
<table class="chap"><thead><tr><th>विषय</th><th>प्रश्न</th><th>अंक</th></tr></thead><tbody>${P.subjects
    .map(
      (s, i) =>
        `<tr><td>${subjectHi[i] ?? escapeHtml(s.name)}</td><td>${s.questions}</td><td>${s.marks}</td></tr>`,
    )
    .join(
      '',
    )}<tr><td><strong>कुल</strong></td><td><strong>${total}</strong></td><td><strong>${marks}</strong></td></tr></tbody></table>
${patternFigure()}
<h2>अंक योजना (मार्किंग स्कीम)</h2>
<ul>
<li>सही या सबसे उपयुक्त उत्तर: <strong>+4</strong></li>
<li>गलत उत्तर: <strong>−1</strong></li>
<li>उत्तर नहीं दिया: <strong>0</strong></li>
</ul>
<p>अगर किसी प्रश्न में एक से अधिक विकल्प सही निकलते हैं, तो किसी भी सही विकल्प को चुनने वाले सभी उम्मीदवारों को +4 मिलते हैं। अगर सभी विकल्प सही हों, तो प्रश्न का उत्तर देने वाले सभी को +4 मिलते हैं। अगर कोई विकल्प सही न हो, या प्रश्न गलत हो या हटा दिया जाए, तो सभी उम्मीदवारों को +4 मिलते हैं, चाहे उन्होंने उत्तर दिया हो या नहीं।</p>
<h2>परीक्षा का विवरण, ${P.year}</h2>
<table class="chap"><tbody>
<tr><td>मोड</td><td>पेन-पेपर (OMR), एक दिन, एक पाली</td></tr>
<tr><td>अवधि</td><td>3 घंटे (180 मिनट); लिखने में शारीरिक कठिनाई वाले PwD/PwBD उम्मीदवारों को एक घंटा अतिरिक्त, स्क्राइब के साथ या बिना</td></tr>
<tr><td>तारीख और समय (2026)</td><td>3 मई 2026 (रविवार), दोपहर 2:00 से शाम 5:00 बजे तक (IST)</td></tr>
<tr><td>भाषाएँ</td><td>${languages}। हिंदी चुनने पर अंग्रेज़ी–हिंदी पुस्तिका मिलती है; क्षेत्रीय भाषा चुनने पर अंग्रेज़ी और वह भाषा। किसी अंतर की स्थिति में अंग्रेज़ी संस्करण अंतिम माना जाता है।</td></tr>
</tbody></table>
<h2>नेगेटिव मार्किंग: अनुमान लगाना कब फ़ायदेमंद है?</h2>
<p>+4 और −1 के साथ, चार विकल्पों में से आँख बंद करके लगाया गया अनुमान औसतन <strong>+0.25 अंक</strong> देता है (+4 की संभावना 4 में 1, −1 की 4 में 3)। एक विकल्प हटा देने पर यह लगभग <strong>+0.67</strong> हो जाता है, और दो हटाने पर <strong>+1.5</strong>। यानी बिना सोचे अनुमान से लगभग कुछ नहीं मिलता, पर विकल्प हटाकर लगाया गया अनुमान आम तौर पर फ़ायदेमंद होता है।</p>
<h2>किन अध्यायों से सबसे ज़्यादा अंक</h2>
<p>हमारे पास मौजूद सभी NEET प्रश्नपत्रों के आधार पर सबसे ज़्यादा पूछे गए अध्याय: भौतिकी में ${top(['physics'])}; रसायन विज्ञान में ${top(['chemistry'])}; जीव विज्ञान में ${top(['botany', 'zoology'])}। कक्षा 12 के अध्यायों से भौतिकी के लगभग ${classShare(['physics'])}%, रसायन विज्ञान के ${classShare(['chemistry'])}% और जीव विज्ञान के ${classShare(['botany', 'zoology'])}% प्रश्न आते हैं। पूरी जानकारी के लिए <a href="/neet/chapter-weightage">अध्यायवार वेटेज</a> और <a href="/hi/neet/syllabus">इकाईवार सिलेबस</a> देखें।</p>
<h2>प्रश्नपत्र समय के साथ कैसे बदला</h2>
<p>हर प्रश्नपत्र में प्रश्नों की संख्या, हमारी प्रतियों के अनुसार। 2021–2024 के प्रश्नपत्रों में 200 प्रश्न थे, वनस्पति विज्ञान और जंतु विज्ञान अलग खंड थे और हर खंड में प्रश्न चुनने की छूट थी, इसलिए उम्मीदवार तब भी 180 प्रश्न ही हल करते थे; 2025 से सभी 180 प्रश्न अनिवार्य हैं।</p>
<table class="chap"><thead><tr><th>प्रश्नपत्र</th><th>प्रश्न</th></tr></thead><tbody>${history}</tbody></table>`;
  return hiShell({
    path: '/hi/neet/exam-pattern',
    englishPath: '/neet/exam-pattern',
    crumb: 'परीक्षा पैटर्न',
    title: `NEET परीक्षा पैटर्न ${P.year}: ${total} प्रश्न, ${marks} अंक, 3 घंटे, मार्किंग स्कीम | KiwiTeach`,
    description: `NTA की सूचना पुस्तिका से NEET (UG) ${P.year} का पैटर्न: ${total} अनिवार्य बहुविकल्पीय प्रश्न (भौतिकी 45, रसायन विज्ञान 45, जीव विज्ञान 90), ${marks} अंक, 180 मिनट, सही पर +4 और गलत पर −1, पेन-पेपर मोड, 13 भाषाएँ।`,
    body,
    faqs: [
      {
        q: 'क्या NEET में नेगेटिव मार्किंग होती है?',
        a: 'हाँ: हर गलत उत्तर पर −1, हर सही उत्तर पर +4, और छोड़े गए प्रश्न पर 0।',
      },
      {
        q: `NEET ${P.year} में कितने प्रश्न हल करने होते हैं?`,
        a: `सभी ${total}। ${P.year} के पैटर्न में कोई वैकल्पिक प्रश्न नहीं है।`,
      },
      {
        q: 'क्या NEET 2027 का पैटर्न बदला है?',
        a: `अभी घोषित नहीं हुआ है (जाँच: ${CHECKED_HI})। NTA हर साल की सूचना पुस्तिका में पैटर्न बताती है; 2027 की पुस्तिका आने पर हम यह पेज अपडेट करेंगे।`,
      },
    ],
    sources: bulletinSource,
    citation: P.bulletin,
  });
}

const fmt = (x: number) => (Math.round(x * 10) / 10).toFixed(1);

/** The NMC syllabus in Hindi, with the same chapters and question counts as /neet/syllabus. */
export function hiSyllabusPage(opts: { index: ChapterYear[] }): string {
  const S = SYLLABUS_SOURCE;
  const chapters = new Map(chapterList(opts.index).map((c) => [`${c.subject}/${c.slug}`, c]));
  const papers = new Set(opts.index.map((r) => `${r.year}/${r.session ?? 'main'}`)).size || 1;
  const years = [...new Set(opts.index.map((r) => r.year))].sort((a, b) => a - b);
  const y0 = years[0] ?? 0;
  const y1 = years[years.length - 1] ?? 0;
  const unitCount = NEET_SYLLABUS.reduce((n, s) => n + s.units.length, 0);
  const asked = (u: SyllabusUnit) =>
    u.chapters.reduce((n, k) => n + (chapters.get(k)?.total ?? 0), 0);
  const unitTitle = (key: string, u: SyllabusUnit) =>
    `${escapeHtml(UNIT_TITLES_HI[`${key}/${u.unit}`] ?? u.title)} <span class="n">(${escapeHtml(u.title)})</span>`;
  const ranked = NEET_SYLLABUS.flatMap((s) => s.units.map((u) => ({ s, u, n: asked(u) })))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, 5);
  const chapterCell = (u: SyllabusUnit) =>
    u.chapters.length
      ? u.chapters
          .map((k) => {
            const c = chapters.get(k);
            return c
              ? `<a href="/neet/pyq/${k}">${escapeHtml(c.name)}</a> <span class="n">(कक्षा ${c.cls})</span>`
              : '';
          })
          .filter(Boolean)
          .join('<br>')
      : `<span class="n">${escapeHtml(NOTES_HI[u.note ?? ''] ?? u.note ?? '')}</span>`;
  const sections = NEET_SYLLABUS.map((s) => {
    const total = s.units.reduce((n, u) => n + asked(u), 0);
    const name = SUBJECT_HI[s.key] ?? s.name;
    const rows = s.units
      .map((u) => {
        const group = s.groups?.find((g) => g.from === u.unit);
        const n = asked(u);
        return `${group ? `<tr class="grp"><th colspan="3">${escapeHtml(GROUPS_HI[group.name] ?? group.name)}</th></tr>` : ''}<tr><td><strong>इकाई ${u.unit}: ${unitTitle(s.key, u)}</strong></td><td>${chapterCell(u)}</td><td>${n || '–'}</td></tr>`;
      })
      .join('');
    return `<h2 id="${s.key}">${name}: ${s.units.length} इकाइयाँ</h2>
<p>NEET ${y0}–${y1} में ${name} के ${total} प्रश्न, यानी हर प्रश्नपत्र में लगभग ${fmt(total / papers)}।${s.key === 'biology' ? ' प्रश्नपत्र में जीव विज्ञान <a href="/neet/pyq/botany">वनस्पति विज्ञान</a> और <a href="/neet/pyq/zoology">जंतु विज्ञान</a> में बँटा होता है।' : ''}</p>
<div class="scroll"><table class="chap syl"><thead><tr><th>इकाई</th><th>NCERT अध्याय</th><th>प्रश्न ${y0}–${y1}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }).join('\n');
  const counts = NEET_SYLLABUS.map((s) => `${SUBJECT_HI[s.key] ?? s.name} ${s.units.length}`).join(
    ', ',
  );
  const body = `<h1>NEET सिलेबस ${S.year}: सभी ${unitCount} इकाइयाँ, उनके अध्याय और प्रश्नों की संख्या</h1>
<div class="box"><p><strong>NEET (UG) ${S.year} का सिलेबस</strong> राष्ट्रीय आयुर्विज्ञान आयोग (NMC) के अंडर ग्रेजुएट मेडिकल एजुकेशन बोर्ड ने तय किया है (सार्वजनिक सूचना ${escapeHtml(S.nmcNotice)}, 22 दिसंबर 2025)। 8 जनवरी 2026 को NTA ने बताया कि NEET (UG) ${S.year} इसी सिलेबस से होगा। इसमें ${unitCount} इकाइयाँ हैं: ${counts}। <strong>NEET 2027 का सिलेबस अभी जारी नहीं हुआ है</strong> (जाँच: ${CHECKED_HI}); जब तक NMC नया सिलेबस अधिसूचित नहीं करता, तैयारी इसी से करें।</p></div>
<p class="label">सीधे जाएँ</p>
<div class="row">${NEET_SYLLABUS.map((s) => `<a class="chip" href="#${s.key}">${SUBJECT_HI[s.key] ?? s.name}</a>`).join('')}<a class="chip" href="/neet/chapter-weightage">अध्यायवार वेटेज</a><a class="chip" href="/hi/neet/exam-pattern">परीक्षा पैटर्न</a></div>
<h2>सबसे ज़्यादा पूछी गई इकाइयाँ, NEET ${y0}–${y1}</h2>
<table class="chap"><thead><tr><th>इकाई</th><th>विषय</th><th>प्रश्न</th></tr></thead><tbody>${ranked
    .map(
      ({ s, u, n }) =>
        `<tr><td><a href="#${s.key}">इकाई ${u.unit}: ${unitTitle(s.key, u)}</a></td><td>${SUBJECT_HI[s.key] ?? s.name}</td><td>${n}</td></tr>`,
    )
    .join('')}</tbody></table>
<p class="n">NEET ${y0}–${y1} के सभी ${papers} प्रश्नपत्रों से गिना गया; हर प्रश्न को एक NCERT अध्याय से जोड़ा गया है। जो अध्याय अब सिलेबस में नहीं हैं, उनके प्रश्न नहीं गिने गए।</p>
${sections}
<p class="n">इकाइयों के क्रमांक आधिकारिक सूचना के अनुसार हैं। इकाइयों के हिंदी नाम KiwiTeach का अनुवाद हैं; आधिकारिक सिलेबस अंग्रेज़ी में है, इसलिए हर इकाई के साथ उसका अंग्रेज़ी नाम भी दिया है। हर इकाई के विषयों की सूची <a href="/neet/syllabus" hreflang="en">अंग्रेज़ी पेज</a> और आधिकारिक PDF में देखें।</p>`;
  return hiShell({
    path: '/hi/neet/syllabus',
    englishPath: '/neet/syllabus',
    crumb: 'सिलेबस',
    title: `NEET सिलेबस ${S.year} हिंदी में (और 2027): सभी ${unitCount} इकाइयाँ, अध्याय और वेटेज | KiwiTeach`,
    description: `NMC का आधिकारिक NEET (UG) ${S.year} सिलेबस हिंदी में: ${counts} इकाइयाँ, हर इकाई के NCERT अध्याय और NEET ${y0}–${y1} में हर इकाई से आए प्रश्नों की संख्या। 2027 का सिलेबस अभी नहीं आया है।`,
    body,
    faqs: [
      {
        q: 'क्या NEET का सिलेबस NCERT जैसा ही है?',
        a: 'NMC का सिलेबस इकाइयों में लिखा है, पुस्तकों के अध्यायों में नहीं, पर हर इकाई NCERT की कक्षा 11 और 12 की पुस्तकों में पढ़ाई जाती है। ऊपर की तालिकाओं में हर इकाई के NCERT अध्याय दिए गए हैं। भौतिकी की इकाई 20 और रसायन विज्ञान की इकाई 20 प्रयोगशाला कार्य से जुड़ी हैं।',
      },
      {
        q: 'क्या NEET 2027 का सिलेबस जारी हो गया है?',
        a: `अभी नहीं (जाँच: ${CHECKED_HI})। ${S.year} का सिलेबस 22 दिसंबर 2025 को अधिसूचित हुआ था। NMC के 2027 का सिलेबस जारी करते ही हम यह पेज अपडेट करेंगे।`,
      },
      {
        q: 'किन इकाइयों से सबसे ज़्यादा प्रश्न आते हैं?',
        a: `NEET ${y0}–${y1} में: ${ranked
          .slice(0, 3)
          .map(
            ({ s, u, n }) =>
              `${UNIT_TITLES_HI[`${s.key}/${u.unit}`] ?? u.title} (${SUBJECT_HI[s.key] ?? s.name}, ${n} प्रश्न)`,
          )
          .join(', ')}।`,
      },
    ],
    sources: `<ul>
<li>NMC (UGMEB) सार्वजनिक सूचना ${escapeHtml(S.nmcNotice)}, 22 दिसंबर 2025: NEET (UG) ${S.year} का सिलेबस, <a href="${S.nmcSite}" rel="nofollow">nmc.org.in</a> पर।</li>
<li>NTA सार्वजनिक सूचना, 8 जनवरी 2026, पूरे सिलेबस के साथ: <a href="${S.ntaPdf}" rel="nofollow">आधिकारिक PDF</a>। अधिक जानकारी <a href="${S.ntaSite}" rel="nofollow">neet.nta.nic.in</a> पर।</li>
</ul>`,
    citation: S.ntaPdf,
  });
}
