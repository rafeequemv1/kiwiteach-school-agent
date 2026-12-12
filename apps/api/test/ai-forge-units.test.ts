import { describe, expect, it } from 'vitest';
import { maxAttempts, windowOf } from '../src/forge/chunk';
import { chapterFigureList, figurePath } from '../src/forge/figures';
import { groundedPassage, parseForgeReply } from '../src/forge/parse';

/** The strict reader of the model's questions, the grounding check and figure paths. */

const chapter = { id: 'ch1', text: 'Violet light bends the most in a glass prism, red the least.' };
const good = {
  question: 'Which colour bends the most in a prism?',
  options: ['Red', 'Green', 'Violet', 'Yellow'],
  answer: 'C',
  explanation: 'Violet has the largest refractive index.',
  difficulty: 'easy',
  style: 'mcq',
  passage: 'Violet light bends the most in a glass prism',
};

const reply = (questions: unknown[]) => JSON.stringify({ questions });

describe('parseForgeReply', () => {
  it('keeps a valid question, with a checked passage', () => {
    const out = parseForgeReply(`Here you go:\n${reply([good])}`, 5, chapter, ['mcq']);
    expect(out.unreadable).toBe(false);
    expect(out.questions).toHaveLength(1);
    expect(out.questions[0]).toMatchObject({
      correctIndex: 2,
      difficulty: 'Easy',
      chapterId: 'ch1',
      topic: 'mcq',
      passage: good.passage,
    });
  });

  it('drops questions that break a rule', () => {
    const bad = [
      { ...good, options: ['a', 'b', 'c'] },
      { ...good, question: 'Another one about prisms?', answer: 'E' },
      { ...good, question: 'A third one about prisms?', options: ['x', 'x', 'y', 'z'] },
      { ...good, question: 'A fourth one about prisms?', explanation: '' },
      { ...good, question: 'A fifth one about prisms?', difficulty: 'Tricky' },
      good,
      { ...good }, // the same stem again
    ];
    const out = parseForgeReply(reply(bad), 10, chapter, ['mcq']);
    expect(out.questions).toHaveLength(1);
    expect(out.rejected).toBe(6);
  });

  it('refuses a reply that is not JSON with a questions list, and caps the count', () => {
    expect(parseForgeReply('Sorry, I cannot.', 5, chapter, ['mcq']).unreadable).toBe(true);
    expect(parseForgeReply('{"items": []}', 5, chapter, ['mcq']).unreadable).toBe(true);
    const many = Array.from({ length: 6 }, (_, i) => ({
      ...good,
      question: `Prism question ${i}?`,
    }));
    expect(parseForgeReply(reply(many), 4, chapter, ['mcq']).questions).toHaveLength(4);
  });

  it('reads LaTeX the model did not escape for JSON', () => {
    const raw = `{"questions": [{"question": "What is $\\frac{1}{2} + \\theta$ here?", "options": ["$\\alpha$", "b", "c", "d"], "answer": "A", "explanation": "Because $\\beta$.", "difficulty": "Hard"}]}`;
    const out = parseForgeReply(raw, 5, chapter, ['mcq']);
    expect(out.questions[0]?.text).toBe('What is $\\frac{1}{2} + \\theta$ here?');
    expect(out.questions[0]?.options[0]).toBe('$\\alpha$');
  });

  it('shows a passage only if the chapter has it', () => {
    expect(groundedPassage('Violet light bends the most', chapter.text)).toBeTruthy();
    expect(groundedPassage('Blue light never bends at all', chapter.text)).toBeNull();
    expect(groundedPassage('short', chapter.text)).toBeNull();
  });
});

describe('chunks', () => {
  it('moves through a long chapter and limits attempts', () => {
    const text = 'x'.repeat(30_000);
    expect(windowOf(text, 0).length).toBeLessThanOrEqual(12_000);
    expect(windowOf('short', 3)).toBe('short');
    expect(maxAttempts(3)).toBe(3);
    expect(maxAttempts(30)).toBe(13);
  });
});

describe('figure paths', () => {
  it('accepts only images in the public buckets', () => {
    expect(figurePath('/files/question-figures/a b.png')).toBe('/files/question-figures/a%20b.png');
    expect(
      figurePath('https://x.supabase.co/storage/v1/object/public/chapters/k/fig.jpg?t=1'),
    ).toBe('/files/chapters/k/fig.jpg');
    expect(figurePath('k/fig.webp', 'chapters')).toBe('/files/chapters/k/fig.webp');
    expect(figurePath('/files/private/a.png')).toBeNull();
    expect(figurePath('/files/chapters/../secret.png')).toBeNull();
    expect(figurePath('/files/chapters/doc.pdf')).toBeNull();
    expect(figurePath('https://evil.example/a.png')).toBeNull();
    expect(figurePath(42)).toBeNull();
  });

  it('reads the old figures_metadata shapes', () => {
    expect(chapterFigureList(null)).toEqual([]);
    expect(chapterFigureList('not json')).toEqual([]);
    expect(
      chapterFigureList(JSON.stringify({ figures: [{ storagePath: 'k/1.png', alt: 'Eye' }] })),
    ).toEqual([{ url: '/files/chapters/k/1.png', caption: 'Eye', source: 'chapter' }]);
  });
});
