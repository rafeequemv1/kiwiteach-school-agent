from common import c, fig, post

SLUG = 'national-science-day-experiments-and-quiz'
imgs = []
sources = [
    dict(title="National Science Day to be celebrated with theme 'Empowering Indian Youth for Global Leadership in Science & Innovation for Viksit Bharat'", publisher='Press Information Bureau, Ministry of Science & Technology', date='27 February 2025', url='https://www.pib.gov.in/PressReleasePage.aspx?PRID=2106748'),
    dict(title='National Science Day (28 February), explainer', publisher='Press Information Bureau, Government of India', date='28 February 2024', url='https://www.pib.gov.in/PressNoteDetails.aspx?ModuleId=3&NoteId=151846&reg=48&lang=2'),
    dict(title='National Science Day 2026 Celebrations at IISER Pune', publisher='Press Information Bureau, Ministry of Science & Technology', date='27 February 2026', url='https://www.pib.gov.in/PressReleasePage.aspx?PRID=2233521&reg=48&lang=2'),
    dict(title='Curiosity, Textbook of Science, Grade 6, Chapter 4: Exploring Magnets (reprint 2026-27)', publisher='NCERT', url='https://ncert.nic.in/textbook/pdf/fecu104.pdf'),
    dict(title='Curiosity, Textbook of Science, Grade 6, Chapter 8: A Journey through States of Water (reprint 2026-27)', publisher='NCERT', url='https://ncert.nic.in/textbook/pdf/fecu108.pdf'),
    dict(title='Curiosity, Textbook of Science, Grade 6, Chapter 9: Methods of Separation in Everyday Life (reprint 2026-27)', publisher='NCERT', url='https://ncert.nic.in/textbook/pdf/fecu109.pdf'),
]

quiz = [
    ('On which date is National Science Day celebrated every year?', '28 February', '1'),
    ('Which discovery does National Science Day commemorate?', 'The Raman Effect', '1'),
    ('Who discovered the Raman Effect?', 'Sir C.V. Raman', '1'),
    ('In which year was the Raman Effect discovered?', '1928', '3'),
    ('In which year was C.V. Raman awarded the Nobel Prize for this discovery?', '1930', '1,2'),
    ('In whose laboratory in Kolkata was Raman working when he made the discovery?', 'The Indian Association for the Cultivation of Science', '2'),
    ('In which year did the Government of India designate 28 February as National Science Day?', '1986', '1,2'),
    ('When was the first National Science Day celebrated?', '28 February 1987', '2'),
    ('Which body is the nodal agency that coordinates National Science Day?', 'The National Council for Science & Technology Communication (NCSTC), Department of Science and Technology', '1'),
    ('In simple words, what is the Raman Effect?', 'A change in the wavelength of light that occurs when a light beam is deflected by molecules', '2'),
    ('What was the theme of National Science Day 2025?', 'Empowering Indian Youth for Global Leadership in Science & Innovation for Viksit Bharat', '1'),
    ('On which date did Chandrayaan-3 land near the south pole of the Moon?', '23 August 2023', '2'),
    ('A freely suspended bar magnet comes to rest along which direction?', 'North-south', '4'),
    ('What is the change of water into water vapour called?', 'Evaporation', '5'),
    ('Which method separates lighter husk from heavier grains using wind or blowing air?', 'Winnowing', '6'),
]
def cite(s):
    return c(*[int(x) for x in s.split(',')])


quiz_q = '\n'.join(f'<li>{q}</li>' for q, a, s in quiz)
quiz_a = '\n'.join(f'<li>{a} {cite(s)}</li>' for q, a, s in quiz)

content = f'''
<p>National Science Day is celebrated in India every year on 28 February to commemorate C.V. Raman's discovery of the Raman Effect.{c(1)} In 2027, 28 February falls on a Sunday, so most schools will mark it on Friday 26 or Saturday 27 February. Below are 12 simple experiments taken from the NCERT Class 6 science textbook <em>Curiosity</em>, and a 15-question quiz with answers. Every fact is linked to an official source.</p>

<h2>Why 28 February?</h2>
<p>On 28 February 1928, Raman announced the discovery of the effect that bears his name. He was working in the laboratory of the Indian Association for the Cultivation of Science in Kolkata.{c(1,2,3)} He received the Nobel Prize in Physics for it in 1930, the first Indian scientist to receive this distinction.{c(3)} In 1986, the National Council for Science and Technology Communication (NCSTC) asked the Government of India to designate 28 February as National Science Day. The government agreed, and the first National Science Day was celebrated on 28 February 1987.{c(2)}</p>
{fig(SLUG, 'science-day-timeline.svg', 'Timeline: Raman Effect announced on 28 February 1928, Nobel Prize in 1930, National Science Day designated in 1986, first celebrated on 28 February 1987', 'From the Raman Effect (1928) to the first National Science Day (1987). Dates from the Press Information Bureau.', 1200, 400, imgs)}
<p><strong>What is the Raman Effect, in one line for students?</strong> When light passes through a clear substance, a small part of it is scattered with a changed wavelength. That change is the Raman Effect.{c(2)}</p>
<p>Each year has a theme; the 2025 theme was "Empowering Indian Youth for Global Leadership in Science & Innovation for Viksit Bharat".{c(1)} We could not find the 2027 theme on PIB when we wrote this, so check PIB in February before you put it on your banner. NCSTC, under the Department of Science and Technology, coordinates the celebrations, and many research institutions hold open days for students.{c(1)}</p>

<h2>12 simple experiments from the NCERT Class 6 textbook</h2>
<p>All 12 come from <em>Curiosity</em> (Grade 6) and need only everyday materials. Ask students to predict first, then test, then explain. This is the textbook's own pattern.</p>
<h3>Magnets (Chapter 4)</h3>
<ol>
<li><strong>Magnet hunt.</strong> Students predict which classroom objects will stick to a magnet, then test them one by one and record the material of each.{c(4)}</li>
<li><strong>Where is the pull strongest?</strong> Spread iron filings on paper, place a bar magnet over them and tap. Most filings gather near the ends, which are the two poles.{c(4)}</li>
<li><strong>The magnet that points north.</strong> Hang a bar magnet from a thread tied at its middle, let it settle, and mark the line. Turn it and let it settle again: it rests along the same north-south line.{c(4)}</li>
<li><strong>Make a compass.</strong> Stroke an iron sewing needle 30 to 40 times with one pole of a magnet, always in the same direction. Push it through a cork and float the cork in a bowl of water. The needle settles in the same direction each time.{c(4)}</li>
<li><strong>Push or pull?</strong> Bring two magnets together. Unlike poles (north and south) attract; like poles repel.{c(4)}</li>
</ol>
<h3>States of water (Chapter 8)</h3>
<ol start="6">
<li><strong>Ice to water.</strong> Leave an ice cube in a cup and watch it turn into water: two states of the same substance.{c(5)}</li>
<li><strong>The vanishing spoonful.</strong> Put a tablespoon of water on a steel plate and check at intervals. It does not seep through; it changes into water vapour. This is evaporation.{c(5)}</li>
<li><strong>Drops from nowhere.</strong> Add ice cubes to cold water in a glass and wait five minutes. Droplets form on the outside as water vapour in the air meets the cold surface and condenses.{c(5)}</li>
<li><strong>Cap or plate?</strong> Put the same amount of water in a bottle cap and on a plate. The water on the plate, with more area exposed to air, evaporates faster.{c(5)}</li>
<li><strong>Sun or shade?</strong> Put equal water in two identical caps, one in sunlight and one in shade, and check every 15 minutes. The cap in the sun dries first.{c(5)}</li>
</ol>
<h3>Separating mixtures (Chapter 9)</h3>
<ol start="11">
<li><strong>Peanut winnowing.</strong> Rub roasted peanuts between the palms and blow gently: the light skins fly off and the heavier nuts stay. Farmers use the same idea, called winnowing, with a bamboo <em>soop</em>.{c(6)}</li>
<li><strong>Muddy water filter.</strong> Fold filter paper into a cone, set it in a funnel and pour in muddy water. The mud stays on the paper as a residue and clearer water collects below.{c(6)}</li>
</ol>
<p><strong>Safety:</strong> handle sewing needles with care, keep iron filings away from eyes, and wipe up spilt water at once.</p>

<h2>National Science Day quiz (15 questions)</h2>
<ol>
{quiz_q}
</ol>
<h3>Answer key</h3>
<ol>
{quiz_a}
</ol>
<p>Turn the quiz into a printable test with options and an answer key with the free <a href="/tools/multiple-choice-quiz-maker">MCQ quiz maker</a>, or make <a href="/tools/certificate-maker">certificates</a> for the winning team.</p>
'''

POST = post(
    id='editorial-national-science-day', slug=SLUG,
    title='National Science Day 2027: 12 simple experiments and a quiz with answers',
    excerpt='Why India celebrates National Science Day on 28 February, 12 simple experiments from the NCERT Class 6 science textbook, and a 15-question quiz with answers, all fact-checked.',
    category='Classroom ideas', published_at='2026-12-14T09:10:00+05:30',
    meta_title='National Science Day 2027: Experiments & Quiz with Answers | KiwiTeach',
    meta_description='National Science Day (28 February) for schools: the Raman Effect story, 12 simple experiments from NCERT Curiosity Class 6, and a 15-question quiz with answers. Fact-checked against PIB.',
    keywords='national science day activities, national science day quiz, national science day 2027, raman effect for students, simple science experiments for school',
    faqs=[
        ('Why is National Science Day celebrated on 28 February?', "It commemorates the discovery of the Raman Effect. On 28 February 1928, C.V. Raman announced the discovery, for which he was awarded the Nobel Prize in 1930 (Press Information Bureau)."),
        ('When was the first National Science Day celebrated?', 'On 28 February 1987. NCSTC had asked the Government of India in 1986 to designate the day, and the request was accepted (PIB explainer, 2024).'),
        ('What day of the week is National Science Day 2027?', '28 February 2027 is a Sunday, so many schools will hold their activities on Friday 26 or Saturday 27 February.'),
    ],
    content=content, sources=sources, images=imgs,
    cover_alt='Cover image: National Science Day, 28 February, with 12 experiments and a quiz',
)
