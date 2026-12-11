from common import c, fig, post

SLUG = 'how-to-make-a-crossword-puzzle'
imgs = []
sources = [
    dict(title='Curiosity, Textbook of Science, Grade 6, Chapter 8: A Journey through States of Water (reprint 2026-27)', publisher='NCERT', url='https://ncert.nic.in/textbook/pdf/fecu108.pdf'),
    dict(title='Curiosity, Textbook of Science, Grade 6, Chapter 4: Exploring Magnets (reprint 2026-27)', publisher='NCERT', url='https://ncert.nic.in/textbook/pdf/fecu104.pdf'),
]

content = f'''
<p>To make a crossword for your class, type one word and its clue per line ("word - clue") into the free <a href="/tools/crossword-maker">KiwiTeach crossword maker</a>. It links the words into a grid, numbers them, lists the clues under Across and Down, and adds an answer key page, ready to download as a PDF or Word file. This guide covers each step, how to get every word into the grid, how to write clues that test understanding, and a ready-to-paste Class 6 Science example.</p>

<h2>Step by step: make a crossword in the crossword maker</h2>
<ol>
<li><strong>Open the tool</strong> at <a href="/tools/crossword-maker">/tools/crossword-maker</a>. It is free and needs no sign-up. A sample "States of Matter" puzzle is filled in to show the format.</li>
<li><strong>Type a title.</strong> It appears at the top of the puzzle, above lines for the student's name and the date.</li>
<li><strong>Enter one word and clue per line,</strong> for example <code>condensation - Water vapour changing into liquid water</code>. A colon, a tab or a vertical bar (|) also works as the separator, so you can paste two columns from a spreadsheet.</li>
<li><strong>Check the preview.</strong> The tool places the longest word first, then fits the others where they share a letter. Numbered clues appear under Across and Down.</li>
<li><strong>Look for the "could not be linked" note.</strong> A word that shares no letters with the words already in the grid is listed below the clues instead of being placed. Add a word that shares letters with it, or swap it for another.</li>
<li><strong>Keep or remove the answer key.</strong> "Add answer key page" adds a filled-in grid on a separate page. Untick it for the student copy.</li>
<li><strong>Download or print</strong> as PDF or Word.</li>
</ol>
{fig(SLUG, 'crossword-maker-screenshot.webp', 'KiwiTeach crossword maker with a list of words and clues on the left and a numbered crossword grid with Across and Down clues on the right', 'The free crossword maker links your words into a numbered grid and lists the clues under Across and Down.', 1600, 950, imgs)}

<h2>Rules the tool follows (so you are not surprised)</h2>
<ul>
<li><strong>Letters only.</strong> Spaces, hyphens and digits are removed, so "water vapour" becomes WATERVAPOUR. Use one-word answers, or tell students the answer has two words in the clue.</li>
<li><strong>At least two letters.</strong> Shorter entries are skipped.</li>
<li><strong>No repeats.</strong> A word entered twice is used once.</li>
<li><strong>Linked words only.</strong> Every placed word crosses at least one other, so the puzzle is one connected grid.</li>
<li><strong>Your inputs are remembered</strong> in this browser. Use Reset to return to the sample.</li>
</ul>

<h2>How to get every word into the grid</h2>
<ul>
<li><strong>Use 8 to 15 words.</strong> Fewer words make a thin puzzle; many more make a grid too big to print clearly.</li>
<li><strong>Include a few long words</strong> with common letters (E, A, R, T, N, O). They act as the spine that others hang from.</li>
<li><strong>Avoid unusual letter sets.</strong> A word made only of rare letters (Q, X, Z) often cannot be linked.</li>
<li><strong>Read the note.</strong> If a word will not fit, the "could not be linked" list names it. Try a different word for the same idea, or add a word that shares its letters. The tool retries skipped words once more words are on the grid.</li>
</ul>

<h2>Writing clues that test understanding</h2>
<p>A crossword can be more than a spelling exercise. Three kinds of clue, from easy to hard:</p>
<div class="table-wrap"><table>
<thead><tr><th>Clue type</th><th>Example</th><th>Answer</th></tr></thead>
<tbody>
<tr><td>Definition</td><td>Conversion of water into its vapour state</td><td>EVAPORATION</td></tr>
<tr><td>Example</td><td>Droplets on the outside of a glass of ice water are formed by this</td><td>CONDENSATION</td></tr>
<tr><td>Fill the gap</td><td>The end of a freely suspended magnet that points north is its North ____</td><td>POLE</td></tr>
</tbody></table></div>
<p>The science in these clues comes from NCERT <em>Curiosity</em> Grade 6.{c(1,2)} Write each clue from the textbook's own wording so the puzzle doubles as revision.</p>

<h2>A ready-to-paste example: states of water (Class 6 Science)</h2>
<p>All definitions are from <em>Curiosity</em> Grade 6, Chapter 8, "A Journey through States of Water".{c(1)}</p>
<pre><code>evaporation - Conversion of water into its vapour state
condensation - Conversion of water vapour into its liquid state
melting - Conversion of a solid into the liquid state
freezing - Conversion of a liquid into the solid state
vapour - The gaseous state of water
ice - The solid state of water
surahi - A clay pot used in summer to keep water cold
cycle - Water ____: the circulation of water between the Earth's surface and the atmosphere</code></pre>

<h2>Ways to use crosswords in class</h2>
<ol>
<li><strong>Chapter-end revision.</strong> Ten minutes in pairs, then check with the answer key.</li>
<li><strong>Vocabulary before reading.</strong> Give the crossword with a word bank before a new chapter; students meet the key terms first.</li>
<li><strong>Students write the clues.</strong> Give a word list and ask groups to write clues. Use the best clues for the class puzzle.</li>
<li><strong>Homework with a twist.</strong> Print two versions with different clue types for the same words.</li>
</ol>
<p>For other word puzzles, try the <a href="/tools/word-search-maker">word search maker</a>; for recall practice with the same words, use the <a href="/tools/flashcard-maker">flashcard maker</a>.</p>
'''

POST = post(
    id='editorial-how-to-make-a-crossword', slug=SLUG,
    title='How to make a crossword puzzle for your class (free crossword maker)',
    excerpt='A step-by-step guide to the free KiwiTeach crossword maker: type words and clues, get a numbered grid with Across and Down clues and an answer key, plus tips for clues and a ready-made Class 6 Science example.',
    category='Guides', published_at='2027-01-04T09:10:00+05:30',
    meta_title='How to Make a Crossword Puzzle for Your Class (Free Maker) | KiwiTeach',
    meta_description='Make a printable crossword in minutes: type "word - clue" lines, get a numbered grid, Across and Down clues and an answer key. Clue-writing tips and a Class 6 Science example.',
    keywords='how to make a crossword puzzle, crossword maker for teachers, printable crossword, crossword puzzle for students, science crossword class 6',
    faqs=[
        ('How do I make a crossword puzzle for my students?', 'Type one entry per line as "word - clue" in the KiwiTeach crossword maker. It links the words into a numbered grid with Across and Down clues, and you can download it as a PDF or Word file with an answer key.'),
        ('Why is one of my words not in the crossword?', 'A word that shares no letters with the words already placed cannot be linked. The crossword maker lists it under "Could not be linked"; add a word that shares letters with it, or replace it.'),
        ('Can a crossword answer have two words?', 'The crossword maker removes spaces, so "water vapour" becomes WATERVAPOUR. Use one-word answers, or say in the clue that the answer has two words.'),
    ],
    content=content, sources=sources, images=imgs,
    cover_alt='Cover image: how to make a crossword puzzle for your class',
)
