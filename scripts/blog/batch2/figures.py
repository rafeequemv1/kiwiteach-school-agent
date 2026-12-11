"""Draw the batch-2 SVG figures into apps/site/public/blog/images/<slug>/.

Usage (from the repo root):  python3 scripts/blog/batch2/figures.py
Every fact drawn here is cited in the matching post.
"""
import html
import os

OUT = os.path.join(os.path.dirname(__file__), '..', '..', '..', 'apps', 'site', 'public', 'blog', 'images')
FONT = "font-family='Inter, Segoe UI, Arial, sans-serif'"
GREY = '#71717a'


def esc(s):
    return html.escape(s, quote=True)


def svg(name, w, h, title, desc, body):
    path = os.path.join(OUT, name)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    s = (f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 {w} {h}' width='{w}' height='{h}' "
         f"role='img' aria-labelledby='t d' {FONT}><title id='t'>{esc(title)}</title>"
         f"<desc id='d'>{esc(desc)}</desc><rect width='{w}' height='{h}' fill='#ffffff'/>{body}</svg>")
    with open(path, 'w', encoding='utf-8') as f:
        f.write(s)


def text(x, y, s, size=16, weight=400, fill='#27272a', anchor='middle'):
    return (f"<text x='{x}' y='{y}' font-size='{size}' font-weight='{weight}' fill='{fill}' "
            f"text-anchor='{anchor}'>{esc(s)}</text>")


def lines(x, y, arr, size=15, weight=400, fill='#27272a', gap=None, anchor='middle'):
    gap = gap or size * 1.3
    return ''.join(text(x, y + i * gap, s, size, weight, fill, anchor) for i, s in enumerate(arr))


def box(x, y, w, h, fill, stroke, r=14):
    return (f"<rect x='{x}' y='{y}' width='{w}' height='{h}' rx='{r}' fill='{fill}' "
            f"stroke='{stroke}' stroke-width='2'/>")


def line(x1, y1, x2, y2, color='#a1a1aa', width=2.5):
    return f"<line x1='{x1}' y1='{y1}' x2='{x2}' y2='{y2}' stroke='{color}' stroke-width='{width}'/>"


def learning_corners():
    W, H = 1200, 560
    b = text(600, 44, 'A classroom of 40 with five learning corners', 26, 700, '#18181b')
    b += box(60, 70, 1080, 440, '#fafafa', '#a1a1aa', 6)
    corners = [
        (80, 90, 'Books', '#eff6ff', '#2563eb'), (470, 90, 'Maths', '#f0fdf4', '#16a34a'),
        (860, 90, 'Art', '#fdf4ff', '#c026d3'), (80, 380, 'Dramatic play', '#fff7ed', '#ea580c'),
        (860, 380, 'Tinkering', '#fefce8', '#ca8a04'),
    ]
    for x, y, name, fill, stroke in corners:
        b += box(x, y, 260, 110, fill, stroke, 10) + text(x + 130, y + 48, name, 21, 700, '#18181b')
        b += text(x + 130, y + 78, 'about 4 children', 15, 400, GREY)
    for r in range(3):
        for col in range(5):
            x, y = 380 + col * 90, 230 + r * 48
            b += f"<rect x='{x}' y='{y}' width='70' height='30' rx='4' fill='#e4e4e7'/>"
    b += text(600, 395, 'Desks: seat-task group', 16, 600, '#3f3f46')
    b += box(470, 420, 260, 70, '#ffffff', '#18181b', 8) + text(600, 462, 'Board and teacher', 17, 600)
    b += text(600, 540, 'Corner size from the NCF for Foundational Stage 2022 (NCERT); layout is an example', 14, 400, GREY)
    svg('learning-corners-in-large-classrooms/classroom-corners-plan.svg', W, H,
        'Classroom plan with five learning corners',
        'Books, maths and art corners along the top wall, dramatic play and tinkering corners at the bottom, '
        'each for about four children, with desks in the middle for the group doing a seat task.', b)


def science_day():
    W, H = 1200, 400
    ev = [('28 Feb 1928', ['Raman announces', 'the Raman Effect']), ('1930', ['Nobel Prize', 'in Physics']),
          ('1986', ['28 February designated', 'National Science Day']), ('28 Feb 1987', ['First National', 'Science Day'])]
    b = text(600, 50, 'From the Raman Effect to National Science Day', 27, 700, '#18181b')
    b += line(120, 160, 1080, 160, '#d4d4d8', 4)
    for i, (d, lab) in enumerate(ev):
        x = 150 + i * 300
        last = i == len(ev) - 1
        st = '#2563eb' if not last else '#16a34a'
        b += f"<circle cx='{x}' cy='160' r='14' fill='{st}'/>" + text(x, 122, d, 21, 700, '#18181b')
        b += box(x - 125, 200, 250, 100, '#eff6ff' if not last else '#f0fdf4', st) + lines(x, 242, lab, 17)
    b += text(600, 365, 'Source: Press Information Bureau, Government of India', 14, 400, GREY)
    svg('national-science-day-experiments-and-quiz/science-day-timeline.svg', W, H,
        'Timeline: from the Raman Effect to National Science Day',
        'Raman announces the Raman Effect on 28 February 1928; Nobel Prize in Physics in 1930; '
        '28 February designated National Science Day in 1986; first National Science Day on 28 February 1987.', b)


def game_picker():
    W, H = 1200, 460
    b = text(600, 44, 'Which game does the class need right now?', 26, 700, '#18181b')
    cols = [
        ('Need energy', '#fff7ed', '#ea580c', ['Teacher says', 'Stand up if…', 'Four corners', 'Mirror pairs']),
        ('Need focus', '#eff6ff', '#2563eb', ['Count to 20', 'Clap the pattern', 'Silent line-up', 'Sound detective']),
        ('Need revision', '#f0fdf4', '#16a34a', ['Thumbs up, thumbs down', 'Quiz-quiz-trade', 'Board race', 'Brain dump']),
        ('Need practice', '#fdf4ff', '#c026d3', ['Buzz and fizz-buzz', 'Guess my number', 'Word chain', 'Twenty questions']),
    ]
    for i, (head, fill, stroke, items) in enumerate(cols):
        x = 50 + i * 280
        b += box(x, 80, 260, 300, fill, stroke) + text(x + 130, 122, head, 22, 700, '#18181b')
        b += lines(x + 130, 180, items, 17, 400, '#27272a', 50)
    b += text(600, 420, 'Four examples for each need. All 30 games are in the article.', 15, 400, GREY)
    svg('classroom-games-no-materials/game-picker.svg', W, H, 'Game picker by what the class needs',
        'Four columns: games for energy, for focus, for revision and for practice, with four example games in each.', b)


def comma_placement():
    W, H = 1200, 460
    b = text(600, 44, 'One number, two comma systems', 26, 700, '#18181b')

    def row(y, label, groups, fill, stroke):
        out = text(80, y + 50, label, 20, 700, '#18181b', 'start')
        x = 330
        for digits, name in groups:
            w = 46 * len(digits) + 20
            out += box(x, y, w, 70, fill, stroke, 8) + text(x + w / 2, y + 46, digits, 30, 700, '#18181b')
            out += text(x + w / 2, y + 98, name, 15, 600, GREY)
            x += w + 26
        return out

    b += row(90, 'Indian', [('9', 'arab'), ('87', 'crore'), ('65', 'lakh'), ('01', 'thousand'), ('234', 'ones')],
             '#fff7ed', '#ea580c')
    b += row(250, 'International', [('9', 'billion'), ('876', 'million'), ('501', 'thousand'), ('234', 'ones')],
             '#eff6ff', '#2563eb')
    b += text(600, 435, 'Indian: 3-2-2-2 from the right. International: 3-3-3. Source: NCERT Ganita Prakash Grade 7, Ch. 1',
              15, 400, GREY)
    svg('indian-and-international-place-value-system/comma-placement.svg', W, H,
        'Comma placement in the Indian and international systems',
        '9876501234 written as 9,87,65,01,234 (9 arab 87 crore 65 lakh 1 thousand 234) and as '
        '9,876,501,234 (9 billion 876 million 501 thousand 234).', b)


def exam_gaps():
    W, H = 1200, 380
    papers = [('17 Feb', 'Maths'), ('22 Feb', 'Science'), ('26 Feb', 'English'), ('3 Mar', 'Hindi'),
              ('8 Mar', 'Social Science')]
    gaps = ['4 days', '3 days', '4 days', '4 days']
    b = text(600, 46, 'Class 10, 2027: main papers and the days between them', 26, 700, '#18181b')
    b += line(110, 170, 1090, 170, '#d4d4d8', 4)
    for i, (d, s) in enumerate(papers):
        x = 130 + i * 235
        b += f"<circle cx='{x}' cy='170' r='14' fill='#4f46e5'/>" + text(x, 130, d, 21, 700, '#18181b')
        b += box(x - 95, 205, 190, 60, '#eef2ff', '#4f46e5', 10) + text(x, 242, s, 18, 600)
        if i < len(gaps):
            b += text(x + 117, 160, gaps[i], 15, 600, '#16a34a')
    b += text(600, 320, 'Days between = free days between two papers. All papers start at 10:30 a.m.', 15, 400, '#3f3f46')
    b += text(600, 352, 'Source: CBSE date sheet for the 2027 board examinations, 6 November 2026', 14, 400, GREY)
    svg('board-exam-revision-timetable/class-10-exam-gaps.svg', W, H, 'Class 10 board papers in 2027',
        'Mathematics 17 February, Science 22 February, English 26 February, Hindi 3 March, Social Science 8 March 2027, '
        'with 4, 3, 4 and 4 free days between them.', b)


def daily_template():
    W, H = 1200, 520
    b = text(600, 44, 'Daily revision template (holiday version)', 26, 700, '#18181b')
    blocks = [('Block 1', 'Subject A', '9:00 to 10:30'), ('Block 2', 'Subject B', '11:00 to 12:30'),
              ('Block 3', 'Subject C', '3:00 to 4:30')]
    parts = [('50 min', 'Study', '#eef2ff', '#4f46e5'), ('25 min', 'Self-test, no book', '#f0fdf4', '#16a34a'),
             ('15 min', 'Check answers', '#fefce8', '#ca8a04')]
    for i, (name, subj, time) in enumerate(blocks):
        y = 80 + i * 120
        b += text(70, y + 40, name, 20, 700, '#18181b', 'start') + text(70, y + 66, f'{subj}, {time}', 14, 400, GREY, 'start')
        x = 300
        for dur, lab, fill, stroke in parts:
            w = {'50 min': 380, '25 min': 260, '15 min': 200}[dur]
            b += box(x, y + 10, w, 80, fill, stroke, 10) + text(x + w / 2, y + 44, lab, 17, 600)
            b += text(x + w / 2, y + 70, dur, 15, 400, GREY)
            x += w + 10
    b += box(300, 445, 860, 50, '#fafafa', '#d4d4d8', 10)
    b += text(730, 476, 'End of day, 15 min: quiz yourself on what you studied 3 or 4 days ago', 16, 600)
    b += text(70, 476, 'Breaks of 15 to 20 min', 14, 400, GREY, 'start')
    svg('board-exam-revision-timetable/daily-revision-template.svg', W, H, 'Daily revision timetable template',
        'Three 90-minute blocks, each a different subject, split into 50 minutes of study, 25 minutes of self-testing '
        'and 15 minutes of checking, with breaks between blocks and a 15-minute end-of-day quiz on older topics.', b)


def sieve():
    W, H = 1200, 760
    primes = [n for n in range(2, 101) if all(n % d for d in range(2, int(n ** 0.5) + 1))]
    b = text(600, 44, 'The Sieve of Eratosthenes: primes up to 100', 26, 700, '#18181b')
    for n in range(1, 101):
        r, col = divmod(n - 1, 10)
        x, y = 250 + col * 70, 70 + r * 62
        p = n in primes
        b += box(x, y, 62, 54, '#dcfce7' if p else '#f4f4f5', '#16a34a' if p else '#e4e4e7', 6)
        b += text(x + 31, y + 35, str(n), 20, 700 if p else 400, '#14532d' if p else '#a1a1aa')
    b += text(600, 715, '25 primes (green). 1 is neither prime nor composite; every other number is composite.', 16, 600, '#3f3f46')
    b += text(600, 742, 'Method: NCERT Ganita Prakash Grade 6, Chapter 5', 14, 400, GREY)
    svg('prime-and-composite-numbers-class-6/sieve-1-to-100.svg', W, H, 'Sieve of Eratosthenes, 1 to 100',
        'A hundred chart with the 25 primes up to 100 highlighted: ' + ', '.join(map(str, primes)) + '.', b)


def factor_tree():
    W, H = 1200, 460
    b = text(600, 44, 'Factor tree for 56', 26, 700, '#18181b')
    nodes = {'56': (600, 110), '4': (450, 220), '14': (750, 220), '2a': (370, 330), '2b': (530, 330),
             '2c': (670, 330), '7': (830, 330)}
    for a, z in [('56', '4'), ('56', '14'), ('4', '2a'), ('4', '2b'), ('14', '2c'), ('14', '7')]:
        b += line(*nodes[a], *nodes[z], '#a1a1aa', 3)
    for k, (x, y) in nodes.items():
        prime = k in ('2a', '2b', '2c', '7')
        b += (f"<circle cx='{x}' cy='{y}' r='36' fill='{'#dcfce7' if prime else '#eef2ff'}' "
              f"stroke='{'#16a34a' if prime else '#4f46e5'}' stroke-width='3'/>")
        b += text(x, y + 10, k.rstrip('abc'), 28, 700, '#18181b')
    b += text(600, 410, '56 = 2 × 2 × 2 × 7, so the prime factors are 2 and 7', 22, 700, '#18181b')
    b += text(600, 444, 'Example from NCERT Ganita Prakash Grade 6, Chapter 5', 14, 400, GREY)
    svg('prime-and-composite-numbers-class-6/factor-tree-56.svg', W, H, 'Factor tree for 56',
        '56 splits into 4 and 14; 4 splits into 2 and 2; 14 splits into 2 and 7. So 56 = 2 × 2 × 2 × 7.', b)


for draw in (learning_corners, science_day, game_picker, comma_placement, exam_gaps, daily_template, sieve,
             factor_tree):
    draw()
print('figures written to', os.path.normpath(OUT))
