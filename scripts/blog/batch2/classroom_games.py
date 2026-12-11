from common import NCF_FS, OFSTED_EIF, c, fig, post

SLUG = 'classroom-games-no-materials'
imgs = []
sources = [NCF_FS, OFSTED_EIF]


def games(start, items):
    lis = '\n'.join(f'<li><strong>{name}.</strong> {how}</li>' for name, how in items)
    return f'<ol start="{start}">\n{lis}\n</ol>'


warm_ups = [
    ('Teacher says', 'The classic: students follow an action only when you begin with "Teacher says". Anyone who moves without it sits down. Use subject words: "Teacher says show me a right angle with your arms."'),
    ('Stand up if…', '"Stand up if the answer is even: 7 × 4." Fast, silent and every student answers.'),
    ('Mirror pairs', 'Partners face each other; one moves slowly, the other mirrors. Swap after 30 seconds. Good after a long sitting period.'),
    ('Count to 20', 'The class counts to 20, one voice at a time, with no order agreed. If two people speak at once, start again. Builds listening.'),
    ('Clap the pattern', 'You clap a rhythm, the class repeats it. Make it longer each round. Works as an attention signal too.'),
    ('Four corners', 'Label the room\'s corners A, B, C and D. Read a multiple-choice question; students walk to their answer. In a crowded room, point to a corner instead of walking.'),
]
language = [
    ('Word chain', 'Each student says a word that starts with the last letter of the previous word: plant, tiger, river…'),
    ('Twenty questions', 'One student thinks of a word from the chapter; the class may ask 20 yes-or-no questions to guess it.'),
    ('Hot seat', 'A student sits facing the class with their back to the board. You write a word on the board; the class gives clues without saying it.'),
    ('Story in a sentence each', 'Go along a row: each student adds one sentence to a class story. Set a rule, such as "every sentence uses a past tense verb".'),
    ('Odd one out', 'Say four words, such as "evaporation, condensation, melting, magnet". Students say which does not belong and why. Accept any answer they can justify.'),
    ('Alphabet race', 'Pick a topic (animals, Indian rivers, verbs). Rows race to name one item for each letter, A to Z, on the board.'),
    ('Spell it round', 'Spell a word one letter per student along a row. The student after the last letter says the next word.'),
]
maths = [
    ('Buzz', 'Count round the class, saying "buzz" instead of any multiple of 7 (or any number containing 7). Change the number for each table.'),
    ('Fizz-buzz', 'Say "fizz" for multiples of 3, "buzz" for multiples of 5 and "fizz-buzz" for multiples of both.'),
    ('Guess my number', '"I am thinking of a number between 1 and 100." Students ask questions like "Is it more than 50?" or "Is it a multiple of 3?" Count the questions; aim to beat the record.'),
    ('Make the target', 'Write four digits on the board and a target number. Students combine the digits with +, −, × and ÷ to reach it.'),
    ('Number line human', 'Ten students each hold up a number written on their palm or a slate; the class directs them into order. Use decimals or fractions for older classes.'),
    ('Estimate it', '"How many steps from the door to the board?" Everyone estimates, then one student counts.'),
]
revision = [
    ('Thumbs up, thumbs down', 'Read a statement: "A spider is an insect." Students show thumbs up for true, down for false. You see every answer at once.'),
    ('Quiz-quiz-trade', 'Each student writes one question from the chapter. They pair up, ask each other, swap questions and find a new partner.'),
    ('Back-to-back drawing', 'One partner describes a diagram (the water cycle, a circuit); the other draws it without looking. Compare with the book.'),
    ('Board race', 'Two teams send one player each to the board. You ask a question; the first correct answer scores. Rotate players so everyone has a turn.'),
    ('Brain dump', 'Two minutes: students write everything they remember about yesterday\'s lesson, then check with the textbook.'),
    ('Just a minute', 'A student talks for one minute on a topic without stopping or repeating. Use 30 seconds for younger classes.'),
]
quiet = [
    ('Silent line-up', 'Students line up by birthday, or by the last digit of their roll number, without speaking.'),
    ('I spy (subject version)', '"I spy something in this room that is a cuboid."'),
    ('Heads down, thumbs up', 'Five students walk round and each gently presses one thumb; they return to the front and the class guesses who chose them.'),
    ('Wink murderer', 'One secret "detective" tries to spot the student who is winking at others. Everyone else stays silent.'),
    ('Sound detective', 'Everyone closes their eyes for 30 seconds and lists every sound they hear, then compares lists.'),
]

content = f'''
<p>These 30 classroom games need nothing but your voice, the blackboard and the students themselves. Each one works in a class of 40 or more and takes 2 to 10 minutes. They are grouped by purpose: warm-ups, language, maths, revision and quiet games.</p>

<h2>Why games are worth the time</h2>
<p>For the youngest children the case is official. The National Curriculum Framework for Foundational Stage calls play "a child's work" and says play is central to children's learning and development. It says the word "play" covers question-and-answer sessions, riddles, rhymes and games, not just free play.{c(1)} Its three markers of good play are choice, wonder and joy.{c(1)}</p>
<p>For older students, the most useful games are the ones that make everyone <em>recall</em> what they learned. Ofsted's review of research describes retrieval practice, bringing something you learned back to mind, as far more effective than re-reading. It adds that students should find out whether their answers were right, from the teacher or by checking themselves.{c(2)} So in the revision games below, always end with the correct answers.</p>
{fig(SLUG, 'game-picker.svg', 'Chart sorting the classroom games by noise level and purpose: quiet games and revision games on one side, movement warm-ups on the other', 'Pick a game by what the class needs: energy, focus, revision or practice.', 1200, 460, imgs)}

<h2>Warm-ups and energisers (1 to 6)</h2>
{games(1, warm_ups)}

<h2>Language and vocabulary games (7 to 13)</h2>
{games(7, language)}

<h2>Maths games (14 to 19)</h2>
{games(14, maths)}

<h2>Revision games (20 to 25)</h2>
{games(20, revision)}

<h2>Quiet games for the last five minutes (26 to 30)</h2>
{games(26, quiet)}

<h2>Making games work in a large class</h2>
<ul>
<li><strong>Play in rows, not as individuals.</strong> In a class of 45, row teams keep everyone involved and make turn-taking quick.</li>
<li><strong>Set a time limit and show it.</strong> A projected <a href="/tools/classroom-timer">classroom timer</a> stops a five-minute game from becoming twenty.</li>
<li><strong>Teach the stop signal first.</strong> Practise it before the first game, every time, until it is automatic.</li>
<li><strong>Finish with the answers.</strong> In revision games, end by going through the correct answers so students can check their own.{c(2)}</li>
</ul>
<p>Want a little more structure? Make vocabulary or number bingo with the <a href="/tools/bingo-card-generator">bingo card generator</a>, or quick revision cards with the <a href="/tools/flashcard-maker">flashcard maker</a>.</p>
'''

POST = post(
    id='editorial-classroom-games-no-materials', slug=SLUG,
    title='30 classroom games that need no materials (for large classes)',
    excerpt='Thirty quick classroom games for warm-ups, vocabulary, maths, revision and quiet time that need nothing but your voice and the blackboard, and work in a class of 40 or more.',
    category='Classroom ideas', published_at='2026-12-21T09:00:00+05:30',
    meta_title='30 Classroom Games That Need No Materials (Large Classes) | KiwiTeach',
    meta_description='30 no-prep classroom games for Indian schools: warm-ups, vocabulary, maths, revision and quiet games that work in classes of 40+. Why recall games help, with sources.',
    keywords='classroom games no materials, games for the classroom, no prep classroom games, classroom games for large classes, revision games for students',
    faqs=[
        ('What games can I play in class with no materials?', 'Games such as Teacher says, Buzz, Twenty questions, Word chain, Four corners and Thumbs up, thumbs down need nothing but your voice. All 30 in this list work without any materials.'),
        ('How do classroom games help learning?', "The NCF for Foundational Stage says play is central to young children's learning. For older students, games that make them recall what they learned are a form of retrieval practice, which Ofsted's research review describes as far more effective than re-reading."),
        ('How do I run games in a class of 40 or more?', 'Play in row teams, show a timer, practise a stop signal first and end revision games with the correct answers.'),
    ],
    content=content, sources=sources, images=imgs,
    cover_alt='Cover image: 30 classroom games that need no materials',
)
