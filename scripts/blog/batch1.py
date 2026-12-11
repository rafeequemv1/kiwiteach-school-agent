import json, sys
def c(*ns): return ''.join(f'<sup><a href="#source-{n}">[{n}]</a></sup>' for n in ns)
REV = '4 December 2026'
DATE = '2026-12-04T09:00:00+05:30'
posts = []

IMG = '/blog/images'
def fig(slug, file, alt, caption, w, h, store):
    src = f'{IMG}/{slug}/{file}'
    store.append(dict(src=src, alt=alt, caption=caption, width=w, height=h))
    return (f'<figure class="post-figure"><img src="{src}" alt="{alt}" width="{w}" height="{h}" loading="lazy" decoding="async">'
            f'<figcaption>{caption}</figcaption></figure>')
def cover(slug, alt):
    return dict(cover_image_url=f'{IMG}/{slug}/cover.jpg', og_image_url=f'{IMG}/{slug}/cover.jpg', cover_alt=alt)

# ---------------------------------------------------------------- Republic Day
rd_sources = [
 dict(title='Constitution of India (Interesting Facts)', publisher='Press Information Bureau, Government of India', date='25 November 2021', url='https://pib.gov.in/FactsheetDetails.aspx?Id=148584'),
 dict(title='The Journey of India as a Republic', publisher='Press Information Bureau, Government of India', date='25 January 2026', url='https://www.pib.gov.in/FeaturesDeatils.aspx?NoteId=157078&ModuleId=2&reg=3&lang=1'),
 dict(title='Frequently Asked Questions (FAQs) about the Indian National Flag', publisher='Ministry of Home Affairs, Government of India', url='https://www.mha.gov.in/files/national_flag_emblem_anthem_documents/FAQ_18072023.pdf'),
]
quiz = [
 ('On which date did the Constitution of India come into force?', '26 January 1950', '1,2'),
 ('On which date did the Constituent Assembly adopt the Constitution?', '26 November 1949', '1'),
 ('What is 26 November celebrated as every year?', 'Constitution Day (Samvidhan Divas)', '1'),
 ('Which day did Indians observe across the country on 26 January 1930?', 'Purna Swaraj Day', '2'),
 ('When did the Constituent Assembly meet for the first time?', '9 December 1946', '2'),
 ('Whose name was announced as the first President of India at the last sitting of the Constituent Assembly on 24 January 1950?', 'Dr Rajendra Prasad', '1'),
 ('How many members of the Constituent Assembly signed the Constitution on 24 January 1950?', '284', '1'),
 ('How many women were members of the Constituent Assembly?', '15', '1'),
 ('How many Articles, Parts and Schedules did the Constitution have when it came into force?', '395 Articles, 22 Parts and 8 Schedules', '1'),
 ('Under whose guidance did artists of Shantiniketan illustrate the original Constitution?', 'Acharya Nandalal Bose', '1'),
 ('Which two words were added to the Preamble by the 42nd Amendment Act in 1976?', 'Socialist and Secular', '2'),
 ('Which ceremony marks the formal close of Republic Day celebrations, and on what date?', 'Beating the Retreat, on 29 January, at Vijay Chowk', '2'),
 ('On what date was the National Flag adopted in its present form?', '22 July 1947', '1'),
 ('What is the ratio of the length to the height (width) of the National Flag?', '3:2', '3'),
 ('Where are the original copies of the Constitution kept?', 'In special nitrogen-filled cases in the Library of the Parliament of India', '1'),
]
def cites(s): return c(*[int(x) for x in s.split(',')])
quiz_q = '\n'.join(f'<li>{q}</li>' for q,a,s in quiz)
quiz_a = '\n'.join(f'<li>{a} {cites(s)}</li>' for q,a,s in quiz)
rd_imgs = []
RD = 'republic-day-activities-for-school'
rd = f'''
<p>Republic Day is the day the Constitution of India came into force: 26 January 1950.{c(1,2)} Republic Day 2027 falls on a Tuesday. Below are classroom activities for primary to senior classes, a 15-question quiz with answers, and the flag rules every school should follow. Every fact in this post is linked to an official source at the end.</p>

<h2>Why 26 January?</h2>
<p>The date was chosen on purpose. The demand for <em>Purna Swaraj</em> (complete independence) became a formal political objective in 1929, and on 26 January 1930 Indians across the country observed Purna Swaraj Day.{c(2)} Twenty years later, the Constitution, adopted on 26 November 1949, was brought into force on that same date.{c(1,2)} That is why 26 November is observed as Constitution Day (Samvidhan Divas) and 26 January as Republic Day.{c(1)}</p>

{fig(RD, 'republic-day-timeline.svg', 'Timeline from Purna Swaraj Day on 26 January 1930 to the Constitution coming into force on 26 January 1950', 'From Purna Swaraj Day (1930) to Republic Day (1950). Dates from the Press Information Bureau.', 1200, 420, rd_imgs)}

<h2>Key facts to share with students</h2>
<ul>
<li>The Constituent Assembly first met on 9 December 1946, in the Constitution Hall, now the Central Hall of Parliament House.{c(2)}</li>
<li>It held eleven sessions spread over 165 days, with 114 days spent on the Draft Constitution.{c(2)}</li>
<li>There were 15 women members, including Sarojini Naidu, Rajkumari Amrit Kaur, Hansaben Jivraj Mehta, Sucheta Kripalani and G. Durgabai.{c(1)}</li>
<li>When it came into force, the Constitution had 395 Articles, 22 Parts and 8 Schedules.{c(1)}</li>
<li>It was not printed: it was handwritten in English and Hindi and illustrated by artists of Shantiniketan under Acharya Nandalal Bose, with 22 illustrations in all.{c(1)}</li>
<li>284 members signed it on 24 January 1950, the Assembly's last sitting, when Dr Rajendra Prasad's name was announced as the first President.{c(1)}</li>
<li>In 1950 India became a Sovereign Democratic Republic; the 42nd Amendment Act of 1976 added the words "Socialist" and "Secular".{c(2)}</li>
<li>The celebrations formally close with Beating the Retreat at Vijay Chowk on 29 January.{c(2)}</li>
</ul>

<h2>12 Republic Day activities for school</h2>
<h3>Primary (Classes 1 to 5)</h3>
<ol>
<li><strong>Flag colours craft.</strong> Children make a flag from paper strips in the right order, saffron at the top, and you use it to teach that the flag must never be shown upside down.{c(3)}</li>
<li><strong>"Our class rules" charter.</strong> The class agrees five rules, everyone signs, and you link it to the 284 members who signed the Constitution.{c(1)}</li>
<li><strong>Constitution picture walk.</strong> Show that each part of the original Constitution opens with an illustration,{c(1)} then ask children to draw one scene from their own town's history.</li>
<li><strong>Republic Day bingo.</strong> Use words such as <em>Constitution, Preamble, Republic, flag, Assembly, Samvidhan</em>. Make shuffled cards with the free <a href="/tools/bingo-card-generator">bingo card generator</a>.</li>
</ol>
{fig(RD, 'bingo-generator-screenshot.webp', 'KiwiTeach bingo card generator showing 4 by 4 Republic Day bingo cards with words such as Preamble, Samvidhan and Swaraj', 'Republic Day bingo cards made with the free bingo card generator. Each card is shuffled differently.', 1600, 950, rd_imgs)}
<h3>Middle school (Classes 6 to 8)</h3>
<ol start="5">
<li><strong>Timeline wall.</strong> Students build a timeline from 26 January 1930 to 26 January 1950 using the dates in this post, each card with its source.</li>
<li><strong>Women of the Constituent Assembly.</strong> Groups research one of the 15 women members{c(1)} and present a one-minute profile.</li>
<li><strong>Mock Constituent Assembly.</strong> The class debates one question (for example, "Should homework be limited?") using a chair, a drafting committee and a final vote.</li>
<li><strong>Preamble reading.</strong> Read the Preamble aloud from your NCERT textbook and ask students what each key word means in school life.</li>
</ol>
<h3>Secondary (Classes 9 to 12)</h3>
<ol start="9">
<li><strong>Then and now.</strong> Students compare the 1950 Constitution (395 Articles, 8 Schedules){c(1)} with today's and explain why a constitution needs to be amendable.</li>
<li><strong>Quiz bowl.</strong> Run the 15-question quiz below as a team round. Print it, or make an answer-key version with the free <a href="/tools/multiple-choice-quiz-maker">multiple choice quiz maker</a>.</li>
<li><strong>Art integration.</strong> Inspired by Nandalal Bose's illustrations,{c(1)} students design a cover for one Part of the Constitution.</li>
<li><strong>Flag etiquette briefing.</strong> Senior students teach juniors the flag rules below before the school assembly.</li>
</ol>

<h2>National Flag rules for schools</h2>
<p>The display of the National Flag is governed by the Flag Code of India, 2002 and the Prevention of Insults to National Honour Act, 1971.{c(3)} Points that matter most on a school day:</p>
<ul>
<li>An educational institution may hoist or display the National Flag on all days or occasions, in keeping with its dignity and honour.{c(3)}</li>
<li>The flag must be rectangular, with a length-to-height ratio of 3:2.{c(3)}</li>
<li>It must not be displayed upside down (the saffron band must not be at the bottom), must not touch the ground, and must not be used as a festoon, rosette or bunting for decoration.{c(3)}</li>
<li>A damaged or dishevelled flag must not be displayed.{c(3)}</li>
<li>Paper flags waved by students should not be discarded on the ground; they should be disposed of in private, keeping the flag's dignity in mind.{c(3)} A collection box at the school gate makes this easy.</li>
</ul>

<h2>Printable Republic Day quiz (15 questions)</h2>
<ol>
{quiz_q}
</ol>
<h3>Answer key</h3>
<ol>
{quiz_a}
</ol>
<p>Want it as a printable test with an OMR sheet? Paste the questions into the <a href="/tools/multiple-choice-quiz-maker">quiz maker</a>, or use the <a href="/tools/question-paper-generator">question paper maker</a> for a written paper.</p>
'''
posts.append(dict(
 id='editorial-republic-day-activities', slug='republic-day-activities-for-school',
 title='Republic Day activities for school (with a printable quiz and answers)',
 excerpt='12 Republic Day activities for primary to senior classes, a 15-question quiz with answers, and the National Flag rules for schools. Every fact is linked to a Government of India source.',
 category='Classroom ideas', author_name='KiwiTeach Editorial', published_at=DATE, reviewed_at=REV,
 meta_title='Republic Day Activities for School + Quiz with Answers (2027) | KiwiTeach',
 meta_description='12 Republic Day activities for Classes 1 to 12, a printable 15-question quiz with answers, and National Flag rules for schools. Fact-checked against PIB and MHA sources.',
 keywords='republic day activities for school, republic day quiz for students, republic day quiz with answers, 26 january activities, flag code for schools',
 faqs=[
  dict(question='Why is Republic Day celebrated on 26 January?', answer='The Constitution came into force on 26 January 1950. The date was chosen because Indians had observed Purna Swaraj Day on 26 January 1930 (Press Information Bureau, "The Journey of India as a Republic", 2026).'),
  dict(question='What is the difference between Constitution Day and Republic Day?', answer='The Constituent Assembly adopted the Constitution on 26 November 1949, observed as Constitution Day (Samvidhan Divas). It came into force on 26 January 1950, celebrated as Republic Day (PIB factsheet, 2021).'),
  dict(question='What should students do with paper flags after the function?', answer='The Ministry of Home Affairs says paper flags should not be discarded on the ground but disposed of in private, keeping in mind the dignity of the National Flag.'),
 ],
 content=rd.strip(), sources=rd_sources, images=rd_imgs, **cover(RD, 'Cover image: 25 Republic Day activities for school, 26 January')))

# ---------------------------------------------------------------- Question paper
qp_sources = [
 dict(title='Science (086) Sample Question Paper, Class X, 2026-27', publisher='Central Board of Secondary Education', url='https://cbseacademic.nic.in/web_material/SQP/ClassX_2026_27/Science-SQP.pdf'),
 dict(title='Mathematics Standard (041) Sample Question Paper, Class X, 2026-27', publisher='Central Board of Secondary Education', url='https://cbseacademic.nic.in/web_material/SQP/ClassX_2026_27/MathsStandard-SQP.pdf'),
 dict(title='Science curriculum, Secondary (Class IX-X), 2026-27', publisher='Central Board of Secondary Education', url='https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart1/Science_SecP1_2026-27.pdf'),
 dict(title='Secondary curriculum 2026-27, Part 1 (assessment scheme)', publisher='Central Board of Secondary Education', url='https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart1/Curriculum_SecP1_2026-27.pdf'),
 dict(title='Sample Question Papers, Class X, 2026-27 (index of all subjects)', publisher='Central Board of Secondary Education', url='https://cbseacademic.nic.in/sqp_classx_2026-27.html'),
]
qp_imgs = []
QP = 'how-to-make-a-question-paper'
qp = f'''
<p>A good question paper starts with a plan, not with questions. This guide shows how to build a CBSE-style paper in four steps: blueprint, questions, marking scheme and review. It uses CBSE's own 2026-27 sample papers as the model.{c(1,2,5)} CBSE says there is no change in the question paper design and assessment pattern for 2026-27,{c(1)} so the same structure works for unit tests, pre-boards and half-yearly exams this year.</p>

{fig(QP, 'question-paper-flowchart.svg', 'Flowchart of four steps to make a question paper: blueprint, write questions, marking scheme, review', 'The four steps, with the CBSE Science 2026-27 competency split.', 1200, 470, qp_imgs)}

<h2>What a CBSE Class 10 paper looks like in 2026-27</h2>
<p>For Class 10, the board examination carries 80 marks and internal assessment 20 marks in major subjects.{c(4)} Two sample papers show two different layouts.</p>
<h3>Mathematics Standard: five sections by question type</h3>
<div class="table-wrap"><table>
<thead><tr><th>Section</th><th>Questions</th><th>Type</th><th>Marks each</th><th>Total</th></tr></thead>
<tbody>
<tr><td>A</td><td>1-20</td><td>18 MCQs and 2 assertion-reason</td><td>1</td><td>20</td></tr>
<tr><td>B</td><td>21-25</td><td>Very short answer</td><td>2</td><td>10</td></tr>
<tr><td>C</td><td>26-31</td><td>Short answer</td><td>3</td><td>18</td></tr>
<tr><td>D</td><td>32-35</td><td>Long answer</td><td>5</td><td>20</td></tr>
<tr><td>E</td><td>36-38</td><td>Case study-based</td><td>4</td><td>12</td></tr>
<tr><td colspan="4"><strong>38 questions, 3 hours</strong></td><td><strong>80</strong></td></tr>
</tbody></table></div>
<p>There is no overall choice; internal choice is given in 2 questions each in Sections B, C and D, and in the 2-mark sub-parts of Section E.{c(2)}</p>
<h3>Science: three sections by subject</h3>
<p>The Science paper has 39 questions in three sections: Section A is Biology, Section B is Chemistry and Section C is Physics, for 80 marks in 3 hours.{c(1)} CBSE's design for Science sets the weight of each competency and the question types:{c(3)}</p>
<div class="table-wrap"><table>
<thead><tr><th>Competency</th><th>Share of 80 marks</th></tr></thead>
<tbody>
<tr><td>Demonstrate knowledge and understanding</td><td>50%</td></tr>
<tr><td>Application of knowledge/concepts</td><td>30%</td></tr>
<tr><td>Formulate, analyse, evaluate and create</td><td>20%</td></tr>
</tbody></table></div>
<p>Question types are very short answer (including objective and assertion-reasoning), short answer, long answer, and source-, case- or passage-based questions, with an internal choice of about 33%.{c(3)}</p>

<h2>Step 1: Make a blueprint</h2>
<p>A blueprint is a grid that fixes, before you write anything, how many marks go to each chapter, each question type and each competency. Draw rows for chapters and columns for question types, then fill in marks until three totals agree: chapters, question types and the paper's maximum marks.</p>
<p>For the competency split, CBSE's suggested verbs help you decide what each question really tests:{c(3)}</p>
<ul>
<li><strong>Knowledge and understanding:</strong> state, name, list, identify, define, describe, outline, summarise.</li>
<li><strong>Application:</strong> calculate, illustrate, show, adapt, explain, distinguish.</li>
<li><strong>Analyse, evaluate, create:</strong> interpret, analyse, compare, contrast, examine, evaluate, discuss, construct.</li>
</ul>
<p>A quick check: in a 40-mark unit test following the Science split, about 20 marks test knowledge, 12 test application and 8 test higher-order thinking (50%, 30% and 20% of 40).</p>

{fig(QP, 'blueprint-example.svg', 'Example blueprint grid for a 40-mark unit test with 20 marks for knowledge, 12 for application and 8 for analysis', 'An example blueprint for a 40-mark test using the 50/30/20 split. Every row and column must add up.', 1200, 460, qp_imgs)}

<h2>Step 2: Write the questions</h2>
<ul>
<li>Write each question to fit its cell in the blueprint: the right chapter, marks and verb.</li>
<li>For MCQs, give one clearly correct answer and make the other options mistakes students really make.</li>
<li>For case-based questions, write a short real-life passage first, then 3 or 4 sub-questions that need the passage to answer.</li>
<li>Where you give internal choice, keep both options at the same chapter, marks and difficulty.</li>
</ul>

<h2>Step 3: Write the marking scheme with the paper</h2>
<p>CBSE publishes a marking scheme with every sample paper.{c(5)} Do the same: for each answer, write the expected points and the marks for each point. Writing the scheme at the same time shows up questions that are unclear or that have more than one right answer.</p>

<h2>Step 4: Review before printing</h2>
<ul>
<li>Do the totals match the maximum marks, with choices counted only once?</li>
<li>Does the competency split match your plan?</li>
<li>Can a good student finish in the time allowed? Try writing the answers yourself and time it.</li>
<li>Are diagrams clear, numbering continuous and instructions the same as the board paper's?</li>
</ul>

<h2>Do it in a few minutes</h2>
<p>The free <a href="/tools/question-paper-generator">question paper maker</a> lets you set sections, question types, marks and internal choice, checks that the marks add up, and downloads the paper as PDF or Word. For MCQ tests with an answer key, use the <a href="/tools/multiple-choice-quiz-maker">quiz maker</a> and print an <a href="/tools/omr-sheet-generator">OMR sheet</a> to go with it.</p>
{fig(QP, 'question-paper-maker-screenshot.webp', 'KiwiTeach question paper maker with paper header fields on the left and a preview of a Class 10 Science paper with Section A multiple choice questions on the right', 'The free question paper maker checks that section marks add up to the maximum marks.', 1600, 950, qp_imgs)}
'''
posts.append(dict(
 id='editorial-how-to-make-question-paper', slug='how-to-make-a-question-paper',
 title='How to make a question paper: blueprint, sections and marks (CBSE 2026-27)',
 excerpt="A step-by-step guide to setting a CBSE-style question paper: the 2026-27 Class 10 Maths and Science formats, a blueprint, competency weights and a review checklist, with links to CBSE's own papers.",
 category='Assessment', author_name='KiwiTeach Editorial', published_at='2026-12-04T09:10:00+05:30', reviewed_at=REV,
 meta_title='How to Make a Question Paper: CBSE Blueprint & Format 2026-27 | KiwiTeach',
 meta_description="Set a CBSE-style question paper step by step: the 2026-27 Class 10 Maths and Science formats, a blueprint, 50/30/20 competency weights and a checklist. Sources: CBSE sample papers.",
 keywords='how to make a question paper, question paper blueprint, cbse question paper format 2026-27, class 10 question paper design, how to set a question paper',
 faqs=[
  dict(question='How many questions are in the CBSE Class 10 Maths Standard paper for 2026-27?', answer='The 2026-27 sample paper has 38 compulsory questions in five sections (A to E) for 80 marks in 3 hours.'),
  dict(question='What is the competency split in CBSE Class 10 Science?', answer="CBSE's 2026-27 Science design gives 50% to knowledge and understanding, 30% to application, and 20% to formulate, analyse, evaluate and create."),
  dict(question='How are Class 10 marks divided between the board exam and internal assessment?', answer='For major subjects, the board examination is 80 marks and internal assessment is 20 marks, according to the CBSE Secondary curriculum 2026-27.'),
 ],
 content=qp.strip(), sources=qp_sources, images=qp_imgs, **cover(QP, 'Cover image: how to make a question paper, with a sample paper showing sections A to C')))

# ---------------------------------------------------------------- Rubric
rb_sources = [
 dict(title='How to Create and Use Rubrics for Formative Assessment and Grading (book page), by Susan M. Brookhart', publisher='ASCD', url='https://www.ascd.org/books/how-to-create-and-use-rubrics-for-formative-assessment-and-grading'),
 dict(title='Creating and Using Rubrics', publisher='Eberly Center for Teaching Excellence, Carnegie Mellon University', url='https://www.cmu.edu/teaching/assessment/assesslearning/rubrics.html'),
 dict(title='Secondary curriculum 2026-27, Part 1 (internal assessment)', publisher='Central Board of Secondary Education', url='https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart1/Curriculum_SecP1_2026-27.pdf'),
]
rb_imgs = []
RB = 'how-to-write-a-rubric'
rb = f'''
<p>A rubric is "a coherent set of criteria for student work that describes levels of performance quality."{c(1)} Done well, it makes marking faster and fairer and shows students what good work looks like before they start. This guide shows how to write one in five steps, with a ready example.</p>

<h2>Why rubrics matter for CBSE internal assessment</h2>
<p>CBSE's 2026-27 secondary curriculum asks teachers to make sure that "simple, transparent rubrics are developed and shared with students in advance" for Multiple Assessment, which covers observation, oral presentations, discussions, quizzes, experiments, projects, fieldwork and similar tasks.{c(3)} Portfolios are also to be "assessed using clearly defined rubrics shared in advance".{c(3)} Multiple Assessment and Portfolio are each 25 percent of the weight of Internal Assessment.{c(3)}</p>

<h2>The three parts of a rubric</h2>
<p>Carnegie Mellon University's teaching centre describes a rubric as having three parts:{c(2)}</p>
<ul>
<li><strong>Criteria:</strong> the aspects of performance you will assess (for example argument, evidence, clarity).</li>
<li><strong>Descriptors:</strong> what each criterion looks like in the work.</li>
<li><strong>Performance levels:</strong> a rating scale for the level of mastery on each criterion.</li>
</ul>

{fig(RB, 'rubric-anatomy.svg', 'Diagram of a rubric grid labelling the criteria rows, performance level columns and descriptor cells', 'The three parts of a rubric, as described by Carnegie Mellon University.', 1200, 520, rb_imgs)}

<h2>How to write a rubric in 5 steps</h2>
{fig(RB, 'rubric-steps.svg', 'Flowchart of five steps to write a rubric, from starting with the learning to sharing it with students', 'The five steps at a glance.', 1200, 260, rb_imgs)}
<h3>1. Start from the learning, not the task</h3>
<p>Ask what the task is meant to show. For a science project that might be "plans a fair test", "records and presents data" and "draws a conclusion from evidence". Criteria such as "neatness" or "has a cover page" describe the task, not the learning, so keep them out or give them very little weight.</p>
<h3>2. Choose 3 to 5 criteria</h3>
<p>Fewer criteria make a rubric quicker to use and easier for students to remember. Each criterion should describe something different, so the same strength or mistake isn't counted twice.</p>
<h3>3. Pick the number of levels</h3>
<p>Four levels (for example Beginning, Developing, Proficient, Excellent) work well for most school tasks: there's no middle level to settle on, and each step is easy to tell apart. Give each level a mark value.</p>
<h3>4. Write descriptors that describe, not judge</h3>
<p>"Conclusion is good" judges. "Conclusion states whether the hypothesis was supported and refers to the data" describes. Write the top level first, then change one thing at a time for each lower level.</p>
<h3>5. Share it, then use it</h3>
<p>Give students the rubric when you set the task, as CBSE asks.{c(3)} Have them assess a sample answer with it, and let them use it to check their own drafts. CMU's teaching centre notes that rubrics help students understand expectations, monitor their progress and recognise their strengths and weaknesses.{c(2)}</p>

<h2>Example: science investigation rubric (16 marks)</h2>
<div class="table-wrap"><table>
<thead><tr><th>Criterion</th><th>Excellent (4)</th><th>Proficient (3)</th><th>Developing (2)</th><th>Beginning (1)</th></tr></thead>
<tbody>
<tr><td>Planning a fair test</td><td>Names the variable changed, measured and kept the same, and explains why</td><td>Names all three variables</td><td>Names some variables; the test is not fully fair</td><td>No clear plan</td></tr>
<tr><td>Recording data</td><td>Complete table with units and a correct graph</td><td>Complete table with units</td><td>Table with gaps or missing units</td><td>Data not recorded</td></tr>
<tr><td>Conclusion</td><td>States whether the hypothesis was supported, using the data, and gives a reason</td><td>States a conclusion that matches the data</td><td>States a conclusion not linked to the data</td><td>No conclusion</td></tr>
<tr><td>Evaluation</td><td>Suggests a specific improvement and says how it would make results more reliable</td><td>Suggests a specific improvement</td><td>Suggests a general improvement</td><td>No evaluation</td></tr>
</tbody></table></div>
<p>This is our example, not an official CBSE rubric. Adapt the criteria to your syllabus.</p>

<h2>Make one in two minutes</h2>
<p>The free <a href="/tools/rubric-generator">rubric maker</a> has templates for essays, presentations, projects, lab reports, group work and more. Edit the criteria and levels, set the weights, and download as PDF, Word or CSV. To turn rubric scores into report comments, try the <a href="/tools/report-card-comments-generator">report card comment generator</a>.</p>
{fig(RB, 'rubric-maker-screenshot.webp', 'KiwiTeach rubric maker showing a lab report rubric with criteria rows and four levels from Excellent to Beginning', 'A lab report rubric in the free rubric maker, ready to download as PDF, Word or CSV.', 1600, 950, rb_imgs)}
'''
posts.append(dict(
 id='editorial-how-to-write-a-rubric', slug='how-to-write-a-rubric',
 title='How to write a rubric: 5 steps, an example and free templates',
 excerpt='What a rubric is, why CBSE now asks for rubrics shared in advance, and how to write one in five steps, with a ready science investigation rubric and free templates.',
 category='Assessment', author_name='KiwiTeach Editorial', published_at='2026-12-04T09:20:00+05:30', reviewed_at=REV,
 meta_title='How to Write a Rubric: 5 Steps + Example & Free Templates | KiwiTeach',
 meta_description="How to write a rubric in 5 steps: criteria, levels and descriptors, with a science investigation example and free templates. Covers CBSE's 2026-27 rubric guidance.",
 keywords='how to write a rubric, how to create a rubric, rubric example, rubric for project, cbse rubric internal assessment, rubric template',
 faqs=[
  dict(question='What is a rubric?', answer='Susan Brookhart defines a rubric as "a coherent set of criteria for student work that describes levels of performance quality" (ASCD).'),
  dict(question='Does CBSE require rubrics?', answer='The CBSE secondary curriculum 2026-27 asks that simple, transparent rubrics be developed and shared with students in advance for Multiple Assessment, and that portfolios be assessed using clearly defined rubrics shared in advance.'),
  dict(question='How many levels should a rubric have?', answer="There is no fixed rule. Four levels suit most school tasks because there's no middle level to settle on and each step is easy to tell apart. Choose the number that lets you describe real differences in students' work."),
 ],
 content=rb.strip(), sources=rb_sources, images=rb_imgs, **cover(RB, 'Cover image: how to write a rubric, with a rubric grid')))

# ---------------------------------------------------------------- Times tables
tt_sources = [
 dict(title='Multiplication tables check: assessment framework', publisher='Standards and Testing Agency, UK Department for Education', url='https://assets.publishing.service.gov.uk/media/62384958e90e0779a5e700c3/2018_MTC_assessment_framework_PDFA_updated_for_2022.pdf'),
]
tt_imgs = []
TT = 'times-tables-tricks'
tt = f'''
<p>Learning tables up to 20 is far easier with patterns than with a hundred and ninety separate facts learned one by one. Below are tricks for every table from 2 to 20. Each one comes with the reason it works, so you can show students it isn't magic. Every trick is checked: you can test it with any calculator.</p>

<h2>How much is there to learn?</h2>
<p>Because 7 × 8 is the same as 8 × 7, every fact learned once gives you two. In the 1-to-10 grid there are 100 products but only 55 different pairs. Once students know the 2, 5 and 10 tables, most of the rest of the grid is already covered.</p>
<p>Fluency matters. In England, for example, the national curriculum expects pupils to know their tables up to 12 × 12 by the end of Year 4, and a statutory check of 25 questions gives 6 seconds for each answer.{c(1)}</p>

<h2>Tricks for tables 2 to 10</h2>
{fig(TT, 'learning-order.svg', 'Flowchart of a learning order for times tables: 2, 5 and 10 first, then 4 and 8, then 3, 6 and 9, then 7', 'Learn the tables in this order and each group builds on the one before.', 1200, 270, tt_imgs)}
<ul>
<li><strong>2 times:</strong> double the number. 2 × 8 = 8 + 8 = 16.</li>
<li><strong>4 times:</strong> double, then double again. 4 × 7: 14, then 28.</li>
<li><strong>8 times:</strong> double three times. 8 × 6: 12, 24, 48.</li>
<li><strong>5 times:</strong> half of 10 times. 5 × 8 = half of 80 = 40. Answers always end in 0 or 5.</li>
<li><strong>10 times:</strong> put a zero on the end. 10 × 7 = 70.</li>
<li><strong>3 times:</strong> double plus one more. 3 × 7 = 14 + 7 = 21.</li>
<li><strong>6 times:</strong> 5 times plus one more. 6 × 7 = 35 + 7 = 42. For an even number, the answer ends in the same digit: 6 × 4 = 24, 6 × 8 = 48.</li>
<li><strong>9 times:</strong> 10 times minus one. 9 × 7 = 70 − 7 = 63. From 9 × 1 to 9 × 10 the digits of the answer add up to 9 (6 + 3 = 9), and the tens digit is one less than the number you multiply by.</li>
<li><strong>7 times:</strong> by the time students reach it, every fact except one is already known from another table (7 × 6 = 6 × 7, 7 × 8 = 8 × 7 …). The only new fact is 7 × 7 = 49. A memory aid for a common slip: "5, 6, 7, 8" gives 56 = 7 × 8.</li>
</ul>

<h2>Tricks for tables 11 to 20</h2>
<p>All of these use one idea: split the number into 10 plus the rest, multiply each part, and add. This works because multiplication spreads over addition: 13 × 7 = 10 × 7 + 3 × 7.</p>
<ul>
<li><strong>11 times (up to 9):</strong> repeat the digit. 11 × 6 = 66. Reason: 10 × 6 + 1 × 6.</li>
<li><strong>12 times:</strong> 10 times plus 2 times. 12 × 7 = 70 + 14 = 84.</li>
<li><strong>13 to 19 times:</strong> 10 times plus the small table. 17 × 6 = 60 + 42 = 102. 14 × 8 = 80 + 32 = 112.</li>
<li><strong>15 times:</strong> 10 times plus half of that. 15 × 8 = 80 + 40 = 120.</li>
<li><strong>19 times:</strong> 20 times minus one. 19 × 6 = 120 − 6 = 114.</li>
<li><strong>20 times:</strong> double, then put a zero on the end. 20 × 7 = 14 → 140.</li>
</ul>

{fig(TT, 'area-model-17x6.svg', 'Area model of 17 times 6 split into a 10 by 6 rectangle worth 60 and a 7 by 6 rectangle worth 42', 'Why splitting works: 17 × 6 is the area of two rectangles, 60 + 42 = 102.', 1200, 440, tt_imgs)}

<h2>Square numbers worth learning by heart</h2>
<p>Squares appear everywhere in later maths, so they are worth memorising: 11 × 11 = 121, 12 × 12 = 144, 13 × 13 = 169, 14 × 14 = 196, 15 × 15 = 225, 16 × 16 = 256, 17 × 17 = 289, 18 × 18 = 324, 19 × 19 = 361, 20 × 20 = 400.</p>

<h2>A 10-minute daily routine</h2>
<ol>
<li><strong>2 minutes:</strong> say one table aloud together, forwards then backwards.</li>
<li><strong>5 minutes:</strong> mixed practice sheet, a fresh set every day.</li>
<li><strong>3 minutes:</strong> mark it together and write the facts students missed on the board. Those become tomorrow's warm-up.</li>
</ol>
<p>Print tables charts and new practice sheets every day with the free <a href="/tools/multiplication-tables">multiplication tables tool</a> (tables 1 to 50, charts up to 20 × 20, answer keys included). For mixed operations, use the <a href="/tools/math-worksheet-generator">maths worksheet generator</a>, and for a game, make number <a href="/tools/bingo-card-generator">bingo cards</a> where you call out "6 × 7" and students mark 42.</p>
{fig(TT, 'multiplication-tables-screenshot.webp', 'KiwiTeach multiplication tables tool showing a printable chart of the tables of 2 to 9', 'Printable tables charts and practice sheets from the free multiplication tables tool.', 1600, 950, tt_imgs)}
'''
posts.append(dict(
 id='editorial-times-tables-tricks', slug='times-tables-tricks',
 title='Times tables tricks: learn tables 2 to 20 faster',
 excerpt='Easy tricks for every multiplication table from 2 to 20, each with the reason it works, plus square numbers and a 10-minute daily practice routine with free printable sheets.',
 category='Maths', author_name='KiwiTeach Editorial', published_at='2026-12-04T09:30:00+05:30', reviewed_at=REV,
 meta_title='Times Tables Tricks: Learn Tables 2 to 20 Faster | KiwiTeach',
 meta_description='Tricks for every multiplication table from 2 to 20, each with the reason it works: doubling, the 9s pattern, 10-plus splitting for 11 to 19, and squares. Free practice sheets.',
 keywords='times tables tricks, tables 2 to 20, multiplication tricks, how to learn tables fast, tables tricks for kids, 13 to 19 tables trick',
 faqs=[
  dict(question='What is the fastest way to learn tables 11 to 20?', answer='Split the number into 10 plus the rest. For example 17 × 6 = 10 × 6 + 7 × 6 = 60 + 42 = 102. Once the 2 to 10 tables are secure, every table up to 20 can be worked out this way.'),
  dict(question='What is the trick for the 9 times table?', answer='Multiply by 10 and subtract the number: 9 × 7 = 70 − 7 = 63. From 9 × 1 to 9 × 10 the digits of each answer add up to 9.'),
  dict(question='How many multiplication facts do students really need to learn?', answer='In the 1-to-10 grid there are 100 products but only 55 different pairs, because 7 × 8 is the same as 8 × 7. Knowing the 2, 5 and 10 tables covers much of the rest.'),
 ],
 content=tt.strip(), sources=tt_sources, images=tt_imgs, **cover(TT, 'Cover image: times tables tricks for tables 2 to 20, showing 17 × 6 = 60 + 42 = 102')))

with open(sys.argv[1], 'w', encoding='utf-8') as f:
    json.dump(posts, f, ensure_ascii=False, indent=2)
    f.write('\n')
print(len(posts), 'posts')
