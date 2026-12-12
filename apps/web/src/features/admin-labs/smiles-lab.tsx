import { useDeferredValue, useState } from 'react';
import { t } from '../../i18n';
import { Field, QuietButton } from '../../ui';
import { MathText } from '../question-bank/math';
import { Panel, TextArea } from './lab-ui';
import { SmilesSvg } from './smiles-svg';
import { splitSmiles } from './smiles-text';

const EXAMPLES = [
  { name: 'Phenol', smiles: 'Oc1ccccc1' },
  { name: 'Aspirin', smiles: 'CC(=O)Oc1ccccc1C(=O)O' },
  { name: 'p-Nitroanisole', smiles: 'COc1ccc(cc1)[N+](=O)[O-]' },
  { name: 'Glucose', smiles: 'OC[C@H]1OC(O)[C@H](O)[C@@H](O)[C@@H]1O' },
  { name: 'Caffeine', smiles: 'Cn1cnc2c1c(=O)n(C)c(=O)n2C' },
];

const SAMPLE_TEXT =
  'Which is the stronger acid: [SMILES:Oc1ccccc1] or [SMILES:Oc1ccc(cc1)[N+](=O)[O-]]? Its $\\mathrm{p}K_a$ is lower.';

/** Admin → SMILES lab: draw structures from SMILES, and see question text that embeds them. */
export function SmilesLab() {
  const [smiles, setSmiles] = useState(EXAMPLES[0]?.smiles ?? '');
  const [text, setText] = useState(SAMPLE_TEXT);
  const shownSmiles = useDeferredValue(smiles.trim());
  const shownText = useDeferredValue(text);
  return (
    <div className="grid min-w-0 gap-5">
      <Panel title={t('smiles.structure')}>
        <Field
          label={t('smiles.input')}
          hint={t('smiles.inputHint')}
          value={smiles}
          maxLength={500}
          spellCheck={false}
          onChange={(e) => setSmiles(e.target.value)}
        />
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-kiwi-muted">{t('smiles.examples')}</span>
          {EXAMPLES.map((ex) => (
            <QuietButton
              key={ex.smiles}
              className="border border-kiwi-border"
              onClick={() => setSmiles(ex.smiles)}
            >
              {ex.name}
            </QuietButton>
          ))}
        </div>
        {shownSmiles && (
          <div>
            <SmilesSvg smiles={shownSmiles} width={360} height={240} />
          </div>
        )}
      </Panel>
      <Panel title={t('smiles.text')}>
        <TextArea
          label={t('smiles.text')}
          hint={t('smiles.textHint')}
          rows={4}
          maxLength={5000}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <h3 className="font-medium text-sm">{t('smiles.textPreview')}</h3>
        <div className="min-w-0 overflow-x-auto rounded-xl border border-kiwi-border bg-white p-4 text-black leading-relaxed">
          {splitSmiles(shownText).map((part, i) =>
            part.kind === 'text' ? (
              <MathText key={i} text={part.text} />
            ) : (
              <SmilesSvg key={i} smiles={part.smiles} width={160} height={120} />
            ),
          )}
        </div>
      </Panel>
    </div>
  );
}
