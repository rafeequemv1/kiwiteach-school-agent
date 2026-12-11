from common import c, fig, post

SLUG = 'indian-and-international-place-value-system'
imgs = []
sources = [
    dict(title='Ganita Prakash, Grade 7, Chapter 1: Large Numbers Around Us (reprint 2026-27)', publisher='NCERT', url='https://ncert.nic.in/textbook/pdf/gegp101.pdf'),
]

compare = [
    ('1,000', 'One thousand', '1,000', 'One thousand'),
    ('10,000', 'Ten thousand', '10,000', 'Ten thousand'),
    ('1,00,000', 'One lakh', '100,000', 'One hundred thousand'),
    ('10,00,000', 'Ten lakh', '1,000,000', 'One million'),
    ('1,00,00,000', 'One crore', '10,000,000', 'Ten million'),
    ('10,00,00,000', 'Ten crore', '100,000,000', 'One hundred million'),
    ('1,00,00,00,000', 'One arab (one hundred crore)', '1,000,000,000', 'One billion'),
]
compare_rows = '\n'.join(f'<tr><td>{a}</td><td>{b}</td><td>{x}</td><td>{y}</td></tr>' for a, b, x, y in compare)

practice = [
    ('Write 4050678 with commas in the Indian system and read it.', '40,50,678: forty lakh fifty thousand six hundred seventy-eight.'),
    ('Write 4050678 with commas in the international system and read it.', '4,050,678: four million fifty thousand six hundred seventy-eight.'),
    ('Write in figures: one lakh twenty-three thousand four hundred fifty-six.', '1,23,456'),
    ('How many zeros are there in one crore?', 'Seven (1,00,00,000).'),
    ('How many lakhs make one million?', 'Ten.'),
    ('How many crores make one billion?', 'One hundred (one arab).'),
    ('What is the place value of 7 in 3,47,25,190?', '7 is in the lakhs place, so its place value is 7,00,000 (seven hundred thousand).'),
    ('Write 2,50,00,000 in the international system.', '25,000,000 (twenty-five million).'),
    ('Which is larger: 9 million or 85 lakh?', '9 million = 90 lakh, so 9 million is larger.'),
    ('Read 9876501234 in both systems.', 'Indian: 9,87,65,01,234, 987 crore 65 lakh 1 thousand 234. International: 9,876,501,234, 9 billion 876 million 501 thousand 234.'),
]
practice_q = '\n'.join(f'<li>{q}</li>' for q, a in practice)
practice_a = '\n'.join(f'<li>{a}</li>' for q, a in practice)

content = f'''
<p>In the Indian place value system, after the first three digits commas come every two digits (lakhs, crores); in the international system they come every three digits (millions, billions). So 1,00,000 (one lakh) in the Indian system is written 100,000 (one hundred thousand) in the international system.{c(1)} This guide explains both systems as NCERT teaches them in Class 7 (<em>Ganita Prakash</em>, Chapter 1), with a conversion table, a chart and ten practice questions with answers.</p>

<h2>The two systems side by side</h2>
<p>NCERT's Class 7 textbook calls the international system the American system and shows the two together.{c(1)}</p>
<div class="table-wrap"><table>
<thead><tr><th>Indian system</th><th>Name</th><th>International system</th><th>Name</th></tr></thead>
<tbody>
{compare_rows}
</tbody></table></div>
<p>Source: <em>Ganita Prakash</em> Grade 7, Chapter 1.{c(1)}</p>

<h2>How the commas work</h2>
<p>In the Indian system, digits are grouped from the right in a 3-2-2-2 pattern: thousands, lakhs, crores. In the international system they are grouped 3-3-3: thousands, millions, billions.{c(1)} The textbook reads the same ten-digit number both ways:{c(1)}</p>
<ul>
<li><strong>Indian:</strong> 9,87,65,01,234 is 987 crore 65 lakh 1 thousand 234 (or 9 arab 87 crore 65 lakh 1 thousand 234).</li>
<li><strong>International:</strong> 9,876,501,234 is 9 billion 876 million 501 thousand 234.</li>
</ul>
{fig(SLUG, 'comma-placement.svg', 'The number 9876501234 split into digit groups: 9,87,65,01,234 in the Indian system with groups labelled arab, crore, lakh, thousand and ones; and 9,876,501,234 in the international system with groups labelled billion, million, thousand and ones', 'One number, two ways of placing commas. Example from NCERT Ganita Prakash Grade 7.', 1200, 460, imgs)}

<h2>Lakh, crore and arab</h2>
<ul>
<li>One lakh is 1 followed by 5 zeros: 1,00,000. It is a hundred times a thousand.{c(1)}</li>
<li>One crore is 1 followed by 7 zeros: 1,00,00,000. It is 100 lakh.{c(1)}</li>
<li>One arab is 100 crore, the same as one billion.{c(1)}</li>
<li>The words lakh and crore come from the Sanskrit <em>lakṣha</em> and <em>koṭi</em>. The Indian system of naming numbers is also used in Bhutan, Nepal, Sri Lanka, Pakistan, Bangladesh, the Maldives, Afghanistan and Myanmar.{c(1)}</li>
</ul>

<h2>The place value chart</h2>
<p>Each place is worth ten times the place to its right. These are the first nine places, from the largest to the smallest:</p>
<div class="table-wrap"><table>
<thead><tr><th>System</th><th colspan="9">Places, from left to right</th></tr></thead>
<tbody>
<tr><td>Indian</td><td>Ten crores</td><td>Crores</td><td>Ten lakhs</td><td>Lakhs</td><td>Ten thousands</td><td>Thousands</td><td>Hundreds</td><td>Tens</td><td>Ones</td></tr>
<tr><td>International</td><td>Hundred millions</td><td>Ten millions</td><td>Millions</td><td>Hundred thousands</td><td>Ten thousands</td><td>Thousands</td><td>Hundreds</td><td>Tens</td><td>Ones</td></tr>
</tbody></table></div>
<p>The two systems agree up to ten thousands. They differ from the sixth place from the right: the Indian system calls it lakhs and the international system calls it hundred thousands. In the Indian system the comma after the thousands goes between the ten thousands place and the lakhs place.{c(1)}</p>

<h2>Two conversion shortcuts</h2>
<ul>
<li><strong>Millions to lakhs:</strong> multiply by 10. 4.5 million = 45 lakh, because 10 lakh = 1 million.{c(1)}</li>
<li><strong>Crores to millions:</strong> multiply by 10. 3 crore = 30 million, because 1 crore = 10 million.{c(1)}</li>
</ul>
<p>To move a number between systems, remove the commas and regroup the digits from the right.</p>

<h2>Classroom activities</h2>
<ol>
<li><strong>Number in the news.</strong> Students find a large number in a newspaper (a population or a budget figure) and write it in both systems.</li>
<li><strong>Human place value chart.</strong> Nine students stand in a row, each holding a digit. The class reads the number in Indian and international names, then one student swaps places and the class reads it again.</li>
<li><strong>Comma relay.</strong> Write a 9- or 10-digit number without commas. Teams race to place the commas correctly for one system, then the other.</li>
</ol>
<p>Print blank or filled place value charts in either system, with decimal places too, using the free <a href="/tools/place-value-chart">place value chart tool</a>.</p>

<h2>Practice questions</h2>
<ol>
{practice_q}
</ol>
<h3>Answers</h3>
<ol>
{practice_a}
</ol>
<p>Make a printable test from these questions with the <a href="/tools/multiple-choice-quiz-maker">MCQ quiz maker</a>.</p>
'''

POST = post(
    id='editorial-indian-international-place-value', slug=SLUG,
    title='Indian and international place value systems, explained (with a chart and practice)',
    excerpt='How lakhs and crores compare with millions and billions, where the commas go in each system, a place value chart, and 10 practice questions with answers, based on NCERT Class 7 maths.',
    category='Maths', published_at='2026-12-21T09:10:00+05:30',
    meta_title='Indian and International Place Value System: Chart & Examples | KiwiTeach',
    meta_description='Indian vs international place value system explained: lakh, crore and million, comma placement, a conversion table and 10 practice questions with answers. Based on NCERT Class 7.',
    keywords='indian place value chart, indian and international place value system, lakh crore million billion, comma placement indian system, place value chart class 7',
    faqs=[
        ('How many lakhs are there in one million?', 'Ten. Ten lakh (10,00,000) equals one million (1,000,000), as shown in NCERT Ganita Prakash Grade 7.'),
        ('What is the difference between the Indian and international number systems?', 'The Indian system groups digits 3-2-2-2 from the right (thousands, lakhs, crores); the international system groups them 3-3-3 (thousands, millions, billions).'),
        ('How many zeros are in one crore?', 'Seven. One crore is written 1,00,00,000.'),
    ],
    content=content, sources=sources, images=imgs,
    cover_alt='Cover image: Indian and international place value, 1,00,000 equals 100,000',
)
