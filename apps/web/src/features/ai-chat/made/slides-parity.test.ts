import { describe, expect, it } from 'vitest';
import { parseInline } from '../markdown';
import { cleanBlock, madePlain, stripLinks } from './clean-text';
import { layoutMindMap, wrapLabel } from './mind-map-layout';
import { parseMindMap, parseSlides, serializeSlides } from './parse';
import { parseFlashcards } from './parse-skills';
import { dressDeck, layoutFor, withContents } from './slide-layout';

const NEWTON =
  '![Sir Isaac Newton](https://upload.wikimedia.org/wikipedia/commons/thumb/0/0d/Isaac_Newton_by_Kneller_1689.jpg/800px-Isaac_Newton_by_Kneller_1689.jpg)';

describe('pictures and links in slides (the production bug)', () => {
  it('never keeps an outside markdown picture as a bullet', () => {
    const [slide] = parseSlides(`# Newton's laws\n- ${NEWTON}\n- Force is $F = ma$`);
    expect(slide?.bullets).toEqual(['Force is $F = ma$']);
    expect(slide?.image).toBeUndefined();
    expect(JSON.stringify(slide)).not.toContain('upload.wikimedia');
  });
  it('takes a /files/ markdown picture anywhere on the slide as its picture', () => {
    const [slide] = parseSlides(
      '# Eye\n- The lens ![The human eye](/files/chapters/k/eye_1.png) focuses',
    );
    expect(slide).toMatchObject({
      image: '/files/chapters/k/eye_1.png',
      caption: 'The human eye',
      bullets: ['The lens focuses'],
    });
  });
  it('reads an Image line with a caption and keeps it when saved', () => {
    const slides = parseSlides('# Eye\nImage: /files/chapters/k/eye.png (The human eye)\n- Lens');
    expect(slides[0]).toMatchObject({
      image: '/files/chapters/k/eye.png',
      caption: 'The human eye',
    });
    expect(parseSlides(serializeSlides(slides))[0]).toEqual(slides[0]);
  });
  it('drops bare addresses and keeps link words', () => {
    expect(stripLinks('See [NCERT](https://ncert.nic.in/a_b) or https://x.org/a_b_c now.')).toBe(
      'See NCERT or now.',
    );
    expect(cleanBlock(`Q: Who?\n${NEWTON}\nA: Newton`)).toBe('Q: Who?\n\nA: Newton');
    expect(parseFlashcards(`Q: Who? ${NEWTON}\nA: Newton`).cards[0]?.front).toBe('Who?');
  });
  it('never reads underscores in plain text as maths', () => {
    const items = parseInline(stripLinks(`Isaac_Newton_by_Kneller ${NEWTON} $x_1$ \\ce{H2O}`));
    const maths = items.filter((i) => i.kind === 'math').map((i) => (i as { text: string }).text);
    expect(maths).toEqual(['$x_1$', '$\\ce{H2O}$']);
    expect(items[0]).toEqual({ kind: 'text', text: 'Isaac_Newton_by_Kneller ' });
  });
  it('writes chemistry and maths as text for PowerPoint', () => {
    expect(madePlain('Water is $\\ce{H2O}$; \\ce{SO4^{2-}}, $\\alpha \\times 2$')).toBe(
      'Water is H₂O; SO₄²⁻, α × 2',
    );
  });
});

describe('designed decks (the old School Agent layouts)', () => {
  const deck = parseSlides(
    [
      '# Atoms\n- What everything is made of',
      '# How an atom becomes an ion\nLayout: flow\n- Meets an electron\n- Electron joins\n- Negative ion',
      '# Particles compared\n- Proton : charge +1\n- Neutron : no charge\n- Electron : charge -1',
      '# Parts of an atom\n- Nucleus\nImage: /files/chapters/k/atom.png',
      '# Recap\n- Atoms are tiny',
    ].join('\n---\n'),
  );
  it('adds a Contents slide after the title listing the teaching slides', () => {
    const withC = withContents(deck);
    expect(withC[1]).toMatchObject({
      title: 'Contents',
      layout: 'contents',
      bullets: ['How an atom becomes an ion', 'Particles compared', 'Parts of an atom'],
    });
    expect(withContents(withC)).toHaveLength(withC.length);
  });
  it('gives each slide the old layouts', () => {
    expect(dressDeck(deck).map((d) => d.layout)).toEqual([
      'intro',
      'contents',
      'flow',
      'table',
      'body',
      'recap',
    ]);
    const figure = dressDeck(deck)[4];
    expect(
      figure?.pieces.some((p) => p.kind === 'image' && p.src === '/files/chapters/k/atom.png'),
    ).toBe(true);
  });
  it('falls back to bullets when an asked layout does not fit', () => {
    expect(layoutFor({ title: 'X', bullets: ['one'], notes: '', layout: 'table' }, 2, 5)).toBe(
      'body',
    );
  });
});

describe('mind map', () => {
  it('wraps long labels and hides collapsed branches', () => {
    expect(wrapLabel('Protons in the nucleus with the neutrons')).toEqual([
      'Protons in the nucleus',
      'with the neutrons',
    ]);
    const root = parseMindMap('- Atoms\n  - Particles\n    - Protons\n    - Electrons\n  - Models');
    if (!root) throw new Error('no map');
    expect(layoutMindMap(root).nodes).toHaveLength(5);
    const folded = layoutMindMap(root, new Set(['0.0']));
    expect(folded.nodes.map((n) => n.text)).toEqual(['Atoms', 'Particles', 'Models']);
    expect(folded.nodes[1]?.collapsed).toBe(true);
  });
});
