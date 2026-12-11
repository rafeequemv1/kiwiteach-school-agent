from common import OFSTED_EIF, c, fig, post

SLUG = 'how-to-make-flashcards'
imgs = []
sources = [
    OFSTED_EIF,
    dict(title='Ganita Prakash, Grade 7, Chapter 1: Large Numbers Around Us (reprint 2026-27)', publisher='NCERT', url='https://ncert.nic.in/textbook/pdf/gegp101.pdf'),
    dict(title='Curiosity, Textbook of Science, Grade 6, Chapter 9: Methods of Separation in Everyday Life (reprint 2026-27)', publisher='NCERT', url='https://ncert.nic.in/textbook/pdf/fecu109.pdf'),
]

content = f'''
<p>To make printable flashcards, type one card per line as "front - back" into the free <a href="/tools/flashcard-maker">KiwiTeach flashcard maker</a>, then download the PDF and print it double-sided. You get eight cards on each A4 sheet, with the backs lined up behind the fronts. This guide walks through each step, shows two ready-to-paste sets for CBSE classes, and explains how to use flashcards so they actually help students remember.</p>

<h2>Why flashcards work (when they are used for testing)</h2>
<p>A flashcard is useful only when the student tries to answer before turning it over. Ofsted's review of research names flash cards as one way to do retrieval practice. It describes retrieval practice, recalling what you learned and bringing it back to mind, as far more effective than re-reading. It also says students need to know whether they were right, either from the teacher or by checking themselves.{c(1)} The back of the card does that checking.</p>
<p>The same review says spaced practice, short sessions spread over a longer period, beats cramming.{c(1)} So a set of cards used for five minutes on several days is better than one long session.</p>

<h2>Step by step: make a set in the flashcard maker</h2>
<ol>
<li><strong>Open the tool</strong> at <a href="/tools/flashcard-maker">/tools/flashcard-maker</a>. It is free, needs no sign-up and runs in your browser. A sample science vocabulary set is already filled in so you can see the format.</li>
<li><strong>Give the set a title</strong>, for example "Class 7 Maths: Large numbers". The title is printed above each page.</li>
<li><strong>Type or paste your cards, one per line.</strong> Put the front, then a spaced hyphen, then the back: <code>Winnowing - Separating husk from grain using wind</code>. A tab, a vertical bar (|) or a colon also works as the separator, so you can paste two columns straight from a spreadsheet. The card count above the box updates as you type.</li>
<li><strong>Choose single- or double-sided.</strong> "Line up backs for double-sided printing" is ticked by default. The tool then mirrors each row on the back page so that each answer prints behind its question. Untick it to print the answers on a separate sheet instead.</li>
<li><strong>Check the preview</strong> on the right. Pages come in pairs: fronts (page 1), then backs.</li>
<li><strong>Download or print.</strong> Use Download PDF, Word, Copy text or Print. When printing double-sided, choose "flip on long edge".</li>
<li><strong>Cut along the borders.</strong> Each card is about 89 × 60 mm, close to a playing card.</li>
</ol>
{fig(SLUG, 'flashcard-maker-screenshot.webp', 'KiwiTeach flashcard maker with a title field and a list of cards typed as front - back on the left, and a preview of a page of eight flashcards on the right', 'The free flashcard maker: one card per line on the left, a print-ready page of eight cards on the right.', 1600, 950, imgs)}
<p>The tool remembers your last set in this browser, so you can close the tab and continue later. Use Reset to go back to the sample.</p>

<h2>Two ready-to-paste sets</h2>
<h3>Class 7 Maths: large numbers</h3>
<p>All values are from NCERT <em>Ganita Prakash</em> Grade 7, Chapter 1.{c(2)}</p>
<pre><code>1 lakh - 1,00,000 (1 followed by 5 zeros)
1 crore - 1,00,00,000 (1 followed by 7 zeros)
10 lakh - 1 million
1 crore - 10 million
100 crore (1 arab) - 1 billion
Indian comma pattern - 3-2-2-2 from the right
International comma pattern - 3-3-3 from the right
100 lakh - 1 crore</code></pre>
<h3>Class 6 Science: methods of separation</h3>
<p>Definitions from NCERT <em>Curiosity</em> Grade 6, Chapter 9.{c(3)}</p>
<pre><code>Handpicking - Picking out stones or husk by hand, using size, colour and shape
Threshing - Beating stalks to separate the grains
Winnowing - Separating lighter husk from heavier grain using wind or blowing air
Sieving - Separating solids by particle size using a sieve
Sedimentation - Heavier insoluble particles settling at the bottom of a liquid
Decantation - Removing the liquid by tilting the vessel
Filtration - Separating insoluble solids from a liquid
Magnetic separation - Separating magnetic from non-magnetic substances with a magnet</code></pre>

<h2>Five ways to use flashcards in class</h2>
<ol>
<li><strong>Pair quiz.</strong> Partners take turns: one reads the front, the other answers, and the reader checks the back.</li>
<li><strong>Three-pile sort.</strong> Students sort their cards into "know it", "nearly" and "don't know yet". The next session starts with the third pile.</li>
<li><strong>Answer first.</strong> Read the back and ask for the front. It is harder, so save it for later rounds.</li>
<li><strong>Five-minute starter.</strong> Begin the lesson with ten cards from last week, not yesterday, so that practice is spaced out.{c(1)}</li>
<li><strong>Students make their own.</strong> Writing the card is itself a recall exercise. Each student types five cards, and you merge them into a class set.</li>
</ol>

<h2>Tips for good cards</h2>
<ul>
<li>One fact per card. If the back needs more than one line, split it into two cards.</li>
<li>Write the question so it has one clear answer.</li>
<li>Mix chapters in one deck once students know the basics.</li>
<li>For a quick printed test from the same content, paste it into the <a href="/tools/multiple-choice-quiz-maker">MCQ quiz maker</a>; for a puzzle, use the <a href="/tools/crossword-maker">crossword maker</a>.</li>
</ul>
'''

POST = post(
    id='editorial-how-to-make-flashcards', slug=SLUG,
    title='How to make printable flashcards for your class (free flashcard maker)',
    excerpt='A step-by-step guide to the free KiwiTeach flashcard maker: type front and back, print eight cards per A4 sheet double-sided, two ready-made CBSE sets, and how to use flashcards for real recall.',
    category='Guides', published_at='2027-01-04T09:00:00+05:30',
    meta_title='How to Make Printable Flashcards (Free Flashcard Maker) | KiwiTeach',
    meta_description='Make printable flashcards in minutes: one card per line, eight cards per A4 page, backs lined up for double-sided printing. Ready-made CBSE sets and research-based tips.',
    keywords='how to make flashcards, printable flashcards, flashcard maker, double sided flashcards, flashcards for students',
    faqs=[
        ('How do I make double-sided flashcards?', 'In the KiwiTeach flashcard maker, leave "Line up backs for double-sided printing" ticked, download the PDF and print it double-sided with "flip on long edge". Each answer prints behind its question.'),
        ('How many flashcards fit on an A4 page?', 'The KiwiTeach flashcard maker puts eight cards on each A4 page, each about 89 by 60 mm.'),
        ('Do flashcards help students learn?', "Yes, when students try to recall the answer before turning the card. Ofsted's research review lists flash cards as one form of retrieval practice, which it describes as far more effective than re-reading."),
    ],
    content=content, sources=sources, images=imgs,
    cover_alt='Cover image: how to make printable flashcards, with a front and back card',
)
