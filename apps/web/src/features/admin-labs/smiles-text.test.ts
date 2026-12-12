import { describe, expect, it } from 'vitest';
import { splitSmiles } from './smiles-text';

describe('splitSmiles', () => {
  it('finds structures between text', () => {
    expect(splitSmiles('Compare [SMILES:Oc1ccccc1] and [SMILES:CC(=O)O].')).toEqual([
      { kind: 'text', text: 'Compare ' },
      { kind: 'smiles', smiles: 'Oc1ccccc1' },
      { kind: 'text', text: ' and ' },
      { kind: 'smiles', smiles: 'CC(=O)O' },
      { kind: 'text', text: '.' },
    ]);
  });

  it('keeps bracket atoms inside a structure', () => {
    expect(splitSmiles('[SMILES:C[N+](=O)[O-]]!')).toEqual([
      { kind: 'smiles', smiles: 'C[N+](=O)[O-]' },
      { kind: 'text', text: '!' },
    ]);
  });

  it('leaves text without structures alone', () => {
    expect(splitSmiles('$x^2$ [SMILES: bad]')).toEqual([
      { kind: 'text', text: '$x^2$ [SMILES: bad]' },
    ]);
  });
});
