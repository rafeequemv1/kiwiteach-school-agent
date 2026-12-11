import { describe, expect, it } from 'vitest';
import { layoutMindMap, parseMindMap, parseSlides } from './parse';

describe('slides', () => {
  it('reads titles, bullets and notes, slide by slide', () => {
    const slides = parseSlides(
      '# Atoms\n- Tiny\n---\n# Parts\n- Protons\n- Electrons\nNotes: Draw it\n---\n\n',
    );
    expect(slides).toEqual([
      { title: 'Atoms', bullets: ['Tiny'], notes: '' },
      { title: 'Parts', bullets: ['Protons', 'Electrons'], notes: 'Draw it' },
    ]);
  });
  it('takes a plain first line as the title', () => {
    expect(parseSlides('Recap\n- One')).toEqual([{ title: 'Recap', bullets: ['One'], notes: '' }]);
  });
});

describe('mind map', () => {
  it('builds a tree from an indented list and lays it out', () => {
    const root = parseMindMap('- Atoms\n  - Particles\n    - Protons\n    - Electrons\n  - Models');
    expect(root?.text).toBe('Atoms');
    expect(root?.children.map((c) => c.text)).toEqual(['Particles', 'Models']);
    const { nodes, height } = layoutMindMap(root ?? { text: '', children: [] });
    expect(nodes).toHaveLength(5);
    expect(height).toBe(3 * 40);
    const particles = nodes.find((n) => n.text === 'Particles');
    expect(particles?.y).toBe(40); // between Protons (20) and Electrons (60)
    expect(nodes.find((n) => n.text === 'Electrons')?.branch).toBe(0);
    expect(nodes.find((n) => n.text === 'Models')?.branch).toBe(1);
  });
  it('joins extra top items to the first and ignores non-list lines', () => {
    const root = parseMindMap('Here it is\n- A\n- B\n  - C');
    expect(root?.children.map((c) => c.text)).toEqual(['B']);
    expect(parseMindMap('nothing')).toBeNull();
  });
});
