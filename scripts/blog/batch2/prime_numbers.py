from common import GP6_CH5, c, fig, post

SLUG = 'prime-and-composite-numbers-class-6'
imgs = []
sources = [GP6_CH5]

practice = [
    ('Which of these are prime: 23, 51, 37, 26?', '23 and 37. (51 = 3 × 17 and 26 = 2 × 13 are composite.)'),
    ('How many prime numbers are there between 21 and 30?', 'Two: 23 and 29.'),
    ('Is 1 prime, composite or neither?', 'Neither. It has only one factor.'),
    ('Is there an even prime number other than 2?', 'No. Every other even number has 2 as a factor, so it has more than two factors.'),
    ('List all the twin primes below 50.', '(3, 5), (5, 7), (11, 13), (17, 19), (29, 31), (41, 43).'),
    ('Are 18 and 35 co-prime? Are 15 and 39?', '18 and 35 are co-prime (no common factor other than 1). 15 and 39 are not: both are divisible by 3.'),
    ('Write the prime factorisation of 84.', '84 = 2 × 2 × 3 × 7.'),
    ('Write the prime factorisation of 360.', '360 = 2 × 2 × 2 × 3 × 3 × 5.'),
    ('Without dividing, is 5836 divisible by 4?', 'Yes. The number formed by the last two digits, 36, is divisible by 4.'),
    ('Without dividing, is 7128 divisible by 8?', 'Yes. The number formed by the last three digits, 128, is divisible by 8 (128 = 8 × 16).'),
]
practice_q = '\n'.join(f'<li>{q}</li>' for q, a in practice)
practice_a = '\n'.join(f'<li>{a}</li>' for q, a in practice)

content = f'''
<p>A prime number has exactly two factors, 1 and itself; a composite number has more than two factors. The number 1 is neither prime nor composite.{c(1)} This topic is Chapter 5, "Prime Time", in the NCERT Class 6 maths textbook <em>Ganita Prakash</em>.{c(1)} Below are the definitions, the Sieve of Eratosthenes, co-primes, prime factorisation and divisibility tests, with ten practice questions and answers.</p>

<h2>Prime and composite numbers</h2>
<p>The textbook starts with packing figs. Twelve figs can be arranged in a rectangle in several ways (2 × 6, 3 × 4 and so on), but 7 figs only as 1 × 7. That is because 12 has more than two factors and 7 has only two: 1 and 7.{c(1)}</p>
<ul>
<li><strong>Prime numbers</strong> have only two factors, 1 and the number itself. The first few are 2, 3, 5, 7, 11, 13, 17 and 19.{c(1)}</li>
<li><strong>Composite numbers</strong> have more than two factors. The first few are 4, 6, 8, 9, 10, 12, 14, 15, 16, 18 and 20.{c(1)}</li>
<li><strong>1</strong> has only one factor, so it is neither prime nor composite.{c(1)}</li>
</ul>
<p>Two quick facts worth checking with the class: 2 is the only even prime, because every other even number has 2 as a factor; and there are 25 primes between 1 and 100.</p>

<h2>The Sieve of Eratosthenes</h2>
<p>This method finds every prime up to 100. It is named after Eratosthenes, a Greek mathematician who lived around 2,200 years ago.{c(1)} The steps, as the textbook gives them:{c(1)}</p>
<ol>
<li>Cross out 1, because it is neither prime nor composite.</li>
<li>Circle 2, then cross out every multiple of 2 after it (4, 6, 8…).</li>
<li>Circle the next number not crossed out, 3, and cross out its multiples (6, 9, 12…).</li>
<li>Circle 5 and cross out its multiples, and keep going.</li>
<li>Continue until every number is circled or crossed out. The circled numbers are the primes; the crossed-out numbers other than 1 are composite.</li>
</ol>
{fig(SLUG, 'sieve-1-to-100.svg', 'A 10 by 10 grid of numbers 1 to 100 with the 25 prime numbers highlighted: 2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89 and 97', 'The Sieve of Eratosthenes on a hundred chart: the 25 primes up to 100 are highlighted.', 1200, 760, imgs)}
<p><strong>Classroom tip:</strong> print a blank 1 to 100 grid for every student with the free <a href="/tools/hundred-chart">hundred chart maker</a> and let them run the sieve with coloured pencils. Then ask the textbook's own questions: which rows have the most primes, and which the fewest?{c(1)}</p>

<h2>Twin primes and co-prime numbers</h2>
<ul>
<li><strong>Twin primes</strong> are pairs of primes with a difference of 2, such as 3 and 5, or 17 and 19.{c(1)}</li>
<li><strong>Co-prime numbers</strong> have no common factor other than 1. For example, 4 and 9 are co-prime, but 15 and 39 are not, because 3 is a factor of both.{c(1)} Co-prime numbers do not have to be prime themselves: 4 and 9 are both composite.</li>
</ul>

<h2>Prime factorisation</h2>
<p>To find the prime factorisation of a number, keep breaking composite factors down until only primes are left. For example, 56 = 4 × 14 = 2 × 2 × 2 × 7, so the prime factors of 56 are 2 and 7.{c(1)} Every number greater than 1 has a prime factorisation; 1 has none.{c(1)}</p>
{fig(SLUG, 'factor-tree-56.svg', 'Factor tree for 56: 56 splits into 4 and 14, 4 splits into 2 and 2, 14 splits into 2 and 7, giving 56 = 2 × 2 × 2 × 7', 'A factor tree for 56, the example used in Ganita Prakash Grade 6.', 1200, 460, imgs)}
<p>Prime factorisation also settles the co-prime question. In the textbook, Anshu wrote 56 = 14 × 4 and 63 = 21 × 3 and wrongly concluded they had no common factor; Guna found 7 in both.{c(1)} Writing 56 = 2 × 2 × 2 × 7 and 63 = 3 × 3 × 7 shows the common prime factor 7 at once.</p>

<h2>Divisibility tests in Class 6</h2>
<div class="table-wrap"><table>
<thead><tr><th>Divisible by</th><th>Test</th><th>Example</th></tr></thead>
<tbody>
<tr><td>10</td><td>The number ends in 0</td><td>8560</td></tr>
<tr><td>5</td><td>The number ends in 0 or 5</td><td>395</td></tr>
<tr><td>2</td><td>The number ends in 0, 2, 4, 6 or 8</td><td>682</td></tr>
<tr><td>4</td><td>The number formed by the last two digits is divisible by 4</td><td>8536 (36 = 4 × 9)</td></tr>
<tr><td>8</td><td>The number formed by the last three digits is divisible by 8</td><td>3128 (128 = 8 × 16)</td></tr>
</tbody></table></div>
<p>The textbook builds these tests from patterns in multiples and leaves divisibility by 3, 6, 7 and 9 for later classes.{c(1)}</p>

<h2>10 practice questions</h2>
<ol>
{practice_q}
</ol>
<h3>Answers</h3>
<ol>
{practice_a}
</ol>
<p>Turn these into a printable MCQ test with an answer key using the free <a href="/tools/multiple-choice-quiz-maker">MCQ quiz maker</a>.</p>
'''

POST = post(
    id='editorial-prime-composite-class-6', slug=SLUG,
    title='Prime and composite numbers (Class 6 Maths, Chapter 5) with 10 practice questions',
    excerpt='Prime and composite numbers as NCERT Ganita Prakash Class 6 teaches them: definitions, the Sieve of Eratosthenes, co-primes, prime factorisation, divisibility tests and 10 practice questions with answers.',
    category='Maths', published_at='2026-12-28T09:10:00+05:30',
    meta_title='Prime and Composite Numbers Class 6 (Prime Time) + Practice | KiwiTeach',
    meta_description='Prime and composite numbers for Class 6 (NCERT Ganita Prakash, Chapter 5 Prime Time): definitions, Sieve of Eratosthenes, co-primes, factorisation and 10 questions with answers.',
    keywords='composite numbers, prime and composite numbers class 6, prime time class 6, sieve of eratosthenes, co-prime numbers, prime factorisation class 6',
    faqs=[
        ('Is 1 a prime number?', 'No. A prime number has exactly two factors. The number 1 has only one factor, so it is neither prime nor composite (NCERT Ganita Prakash Grade 6, Chapter 5).'),
        ('What is the smallest composite number?', '4. Its factors are 1, 2 and 4, so it has more than two factors. 2 and 3 are prime and 1 is neither.'),
        ('How many prime numbers are there between 1 and 100?', 'There are 25: 2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89 and 97.'),
    ],
    content=content, sources=sources, images=imgs,
    cover_alt='Cover image: prime and composite numbers, Class 6 Maths Chapter 5',
)
