from common import CBSE_DATESHEET_2027, OFSTED_EIF, c, fig, post

SLUG = 'board-exam-revision-timetable'
imgs = []
sources = [
    CBSE_DATESHEET_2027,
    OFSTED_EIF,
    dict(title='Sample Question Papers, Class X, 2026-27', publisher='Central Board of Secondary Education', url='https://cbseacademic.nic.in/sqp_classx_2026-27.html'),
    dict(title='Sample Question Papers, Class XII, 2026-27', publisher='Central Board of Secondary Education', url='https://cbseacademic.nic.in/sqp_classxii_2026-27.html'),
]


def rows(items):
    return '\n'.join(f'<tr><td>{d}</td><td>{s}</td></tr>' for d, s in items)


class10 = rows([
    ('Wednesday 17 February', 'Mathematics Standard / Mathematics Basic'),
    ('Monday 22 February', 'Science'),
    ('Friday 26 February', 'English (Communicative) / English (Language and Literature)'),
    ('Wednesday 3 March', 'Hindi Course-A / Hindi Course-B'),
    ('Monday 8 March', 'Social Science'),
])
class12 = rows([
    ('Tuesday 16 February', 'Physics'),
    ('Tuesday 23 February', 'Accountancy'),
    ('Thursday 25 February', 'Geography'),
    ('Saturday 27 February', 'Chemistry'),
    ('Friday 5 March', 'English Core / English Elective'),
    ('Tuesday 9 March', 'Mathematics / Applied Mathematics'),
    ('Saturday 13 March', 'Hindi Core / Hindi Elective'),
    ('Tuesday 16 March', 'Economics'),
    ('Friday 19 March', 'Political Science'),
    ('Thursday 25 March', 'Biology'),
    ('Saturday 27 March', 'History'),
    ('Wednesday 31 March', 'Computer Science / Informatics Practices'),
    ('Thursday 1 April', 'Business Studies'),
])

content = f'''
<p>CBSE's 2027 board examinations for Class 10 and Class 12 begin on Tuesday 16 February 2027, and every paper starts at 10:30 a.m.{c(1)} That leaves about seven weeks from the end of December. This post gives the 2027 dates for the main subjects, a three-phase revision plan built on what research says about memory, and a daily timetable template students can copy.</p>

<h2>CBSE 2027 board exam dates for the main subjects</h2>
<p>CBSE released the date sheets on 6 November 2026, 101 days before the first paper. Class 10 students will appear in 83 subjects and Class 12 students in 121. More than 26.5 lakh Class 10 students and 19.8 lakh Class 12 students have registered.{c(1)} The tables below list the most common subjects only; check your own subject codes in the full date sheet.{c(1)}</p>
<h3>Class 10 (Secondary School Examination 2027)</h3>
<div class="table-wrap"><table>
<thead><tr><th>Date (2027)</th><th>Subject</th></tr></thead>
<tbody>
{class10}
</tbody></table></div>
<h3>Class 12 (Senior School Certificate Examination 2027)</h3>
<div class="table-wrap"><table>
<thead><tr><th>Date (2027)</th><th>Subject</th></tr></thead>
<tbody>
{class12}
</tbody></table></div>
<p>CBSE says it left gaps between subjects that are commonly taken together, and took the tentative dates of major entrance examinations into account for Class 12.{c(1)}</p>
{fig(SLUG, 'class-10-exam-gaps.svg', 'Calendar strip for February and March 2027 marking the Class 10 main papers: Mathematics on 17 February, Science on 22 February, English on 26 February, Hindi on 3 March and Social Science on 8 March, with the days between each paper shown', 'The Class 10 main papers and the days between them. Dates from the CBSE date sheet of 6 November 2026.', 1200, 380, imgs)}

<h2>Three ideas from research that should shape the timetable</h2>
<p>Ofsted, England's schools inspectorate, summarised the research on memory when it built its inspection framework. Three findings matter for board exam revision:{c(2)}</p>
<ol>
<li><strong>Spread it out.</strong> Spaced or distributed practice, where knowledge is rehearsed for short periods over a longer time, is more effective than massed practice, where you study intensively for a shorter time.{c(2)} In practice: revisit every chapter several times in shorter sessions instead of finishing it once in a long one.</li>
<li><strong>Test yourself, don't re-read.</strong> Retrieval practice, recalling what you learned and bringing it back to mind, is far more effective than re-reading. It works best as testing (questions, flashcards, a practice paper or a concept map), followed by checking whether the answers were right.{c(2)}</li>
<li><strong>Mix topics.</strong> Interleaving mixes practice of different topics (ABCABC instead of AAABBBCCC). There is growing evidence that it improves retention, and the research in mathematics is particularly promising.{c(2)}</li>
</ol>
<p>The research is less clear on exactly how long the gaps between sessions should be,{c(2)} so the plan below uses simple, regular cycles.</p>

<h2>A seven-week plan: 28 December to 15 February</h2>
<div class="table-wrap"><table>
<thead><tr><th>Weeks</th><th>Dates</th><th>Focus</th></tr></thead>
<tbody>
<tr><td>1 to 4</td><td>28 December to 24 January</td><td><strong>Cover and cycle.</strong> Divide each subject's chapters across the four weeks. Every day: one new chapter per subject block, plus a 15-minute quiz on chapters from earlier days.</td></tr>
<tr><td>5 to 6</td><td>25 January to 7 February</td><td><strong>Papers.</strong> One full CBSE sample paper per subject, written in three hours, then marked against the marking scheme.{c(3,4)} Make a "mistakes list" from each paper.</td></tr>
<tr><td>7</td><td>8 to 15 February</td><td><strong>Weak spots.</strong> Work only from the mistakes lists and flashcards. Normal sleep; no new material.</td></tr>
</tbody></table></div>
<p>After the exams begin, use the gap before each paper for that subject. For example, a Class 10 student has four days between Mathematics on 17 February and Science on 22 February.{c(1)}</p>

<h2>Daily timetable template</h2>
{fig(SLUG, 'daily-revision-template.svg', 'Daily revision timetable template with three study blocks of 90 minutes, each split into new learning, self-test and checking, with breaks between blocks', 'A copyable daily template: three blocks, each ending with a self-test and a check.', 1200, 520, imgs)}
<ul>
<li><strong>Three blocks of 90 minutes</strong>, each a different subject, so topics are mixed across the day.</li>
<li><strong>Inside each block:</strong> 50 minutes of study, 25 minutes of self-testing without the book, 15 minutes checking answers and noting mistakes.</li>
<li><strong>Breaks:</strong> 15 to 20 minutes between blocks, away from the phone.</li>
<li><strong>Last 15 minutes of the day:</strong> a quick quiz on what you studied three or four days ago.</li>
</ul>
<p>Adjust the block length to the student: 60 minutes is enough for many, and school days need a shorter evening version.</p>

<h2>How teachers can help</h2>
<ul>
<li><strong>Short weekly tests</strong> that mix old and new chapters. Build them quickly with the <a href="/tools/multiple-choice-quiz-maker">MCQ quiz maker</a>.</li>
<li><strong>Timed pre-boards</strong> in the CBSE format, made with the <a href="/tools/question-paper-generator">question paper maker</a>.</li>
<li><strong>A flashcard set per chapter</strong> of key terms and formulas, printed with the <a href="/tools/flashcard-maker">flashcard maker</a>.</li>
<li><strong>Feedback on every test</strong>, even a quick answer key, because retrieval works best when students learn whether they were right.{c(2)}</li>
</ul>
'''

POST = post(
    id='editorial-board-exam-revision-timetable', slug=SLUG,
    title='Board exam revision timetable for Class 10 and 12 (CBSE 2027, with template)',
    excerpt='The CBSE 2027 dates for the main Class 10 and Class 12 papers, a seven-week revision plan based on research about memory, and a daily timetable template students can copy.',
    category='Exams', published_at='2026-12-28T09:00:00+05:30',
    meta_title='Board Exam Revision Timetable 2027: CBSE Class 10 & 12 Template | KiwiTeach',
    meta_description='CBSE 2027 board exams start 16 February. Main Class 10 and 12 dates, a 7-week revision plan using spaced practice and self-testing, and a daily timetable template.',
    keywords='board exam timetable, revision timetable for class 10, cbse date sheet 2027, class 12 study timetable, board exam preparation plan',
    faqs=[
        ('When do the CBSE 2027 board exams start?', "On Tuesday 16 February 2027. All papers start at 10:30 a.m. (CBSE date sheet circular of 6 November 2026)."),
        ('What is the best way to revise for board exams?', "Spread revision over several short sessions rather than one long one, test yourself instead of re-reading, and mix topics. Ofsted's research review describes spaced practice and retrieval practice as more effective than massed study and re-reading."),
        ('How many hours should a student study per day before the boards?', 'There is no official figure. The template here uses three 90-minute blocks on a holiday; many students do well with shorter 60-minute blocks, and school days need a lighter plan.'),
    ],
    content=content, sources=sources, images=imgs,
    cover_alt='Cover image: board exam revision timetable for CBSE 2027, exams from 16 February',
)
