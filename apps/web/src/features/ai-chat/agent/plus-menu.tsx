import { useRef } from 'react';
import { t } from '../../../i18n';
import { useMenuKeys } from '../../../use-menu';
import { ChapterPicker } from '../../question-bank/chapter-picker';
import { useBankChapters } from '../../question-bank/use-bank';
import { pathForSection, usePath } from '../../shell/route';
import type { PickedChapter } from '../composer';
import { pickFiles } from './attach-files';
import {
  type AgentSkill,
  Check,
  MenuBack,
  MenuRow,
  MenuShell,
  PRESETS,
  type SkillOption,
  sameSkill,
  skillLabel,
} from './composer-menu';
import { GLYPHS, Glyph } from './glyphs';

export type Menu = 'plus' | 'skills' | 'chapter' | 'presets';

/** The + menu and its submenus: chapter, class test, skills, presets. */
export function PlusMenu({
  menu,
  onMenu,
  schoolId,
  chapter,
  chapterLocked,
  onChapter,
  skill,
  options,
  onSkill,
  onPreset,
  onOpenPaper,
}: {
  menu: Menu;
  onMenu: (menu: Menu | null) => void;
  schoolId: string;
  chapter: PickedChapter | null;
  chapterLocked: boolean;
  onChapter: (chapter: PickedChapter) => void;
  skill: AgentSkill;
  options: SkillOption[];
  onSkill: (skill: AgentSkill) => void;
  onPreset: (prompt: string) => void;
  onOpenPaper: () => void;
}) {
  const [, navigate] = usePath();
  // The submenu last open, so that Back returns focus to its row.
  const from = useRef<Menu | null>(null);
  const back = () => onMenu('plus');
  const keys = useMenuKeys({
    onClose: () => onMenu(null),
    onBack: menu === 'plus' ? undefined : back,
    trigger: (el) => el?.parentElement?.querySelector<HTMLElement>('[data-menu-trigger="plus"]'),
    focusKey: menu,
    initial: (el) =>
      menu === 'plus' && from.current
        ? el.querySelector<HTMLElement>(`[data-menu-row="${from.current}"]:not([disabled])`)
        : null,
  });
  const shell = { ref: keys.ref, onKeyDown: keys.onKeyDown };
  const open = (sub: Menu) => {
    from.current = sub;
    onMenu(sub);
  };

  if (menu === 'skills') {
    return (
      <MenuShell {...shell} label={t('agent.plus.skills')} footer={t('agent.skillsFooter')}>
        <MenuBack label={t('agent.plus.skills')} onBack={back} />
        <div className="max-h-60 overflow-y-auto py-0.5">
          <MenuRow
            icon={<Glyph>{GLYPHS.spark}</Glyph>}
            name={t('agent.auto')}
            active={skill.kind === 'auto'}
            checked={skill.kind === 'auto'}
            trailing={skill.kind === 'auto' ? <Check /> : null}
            onPick={() => {
              keys.restore();
              onSkill({ kind: 'auto' });
            }}
          />
          {options.map((o) => (
            <MenuRow
              key={o.key}
              icon={o.icon}
              name={o.name}
              active={sameSkill(o.pick, skill)}
              checked={sameSkill(o.pick, skill)}
              trailing={sameSkill(o.pick, skill) ? <Check /> : null}
              onPick={() => {
                keys.restore();
                onSkill(o.pick);
              }}
            />
          ))}
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => navigate(pathForSection('skills'))}
            className="w-full px-2 py-1.5 text-center text-[10px] text-kiwi-faint hover:text-kiwi-text focus-visible:text-kiwi-text focus-visible:outline-none"
          >
            {t('agent.skillsMore')} →
          </button>
        </div>
      </MenuShell>
    );
  }

  if (menu === 'presets') {
    return (
      <MenuShell {...shell} label={t('agent.plus.presets')} footer={t('agent.slashFooter')}>
        <MenuBack label={t('agent.plus.presets')} onBack={back} />
        <div className="max-h-72 overflow-y-auto py-0.5">
          {PRESETS.map((p) => (
            <MenuRow
              key={p.id}
              icon={<Glyph>{GLYPHS.clip}</Glyph>}
              name={`/${p.id}`}
              desc={t(p.key)}
              onPick={() => onPreset(t(p.key))}
            />
          ))}
        </div>
      </MenuShell>
    );
  }

  if (menu === 'chapter') {
    return (
      <MenuShell
        {...shell}
        role="dialog"
        label={t('agent.plus.chapter')}
        footer={t('chat.pickChapter')}
      >
        <MenuBack label={t('agent.plus.chapter')} onBack={back} item={false} />
        <ChapterList schoolId={schoolId} onPick={onChapter} />
      </MenuShell>
    );
  }

  return (
    <MenuShell {...shell} label={t('agent.add')} footer={t('agent.plus.footer')}>
      <MenuRow
        icon={<Glyph>{GLYPHS.book}</Glyph>}
        name={t('agent.plus.chapter')}
        desc={chapter ? chapter.name : t('agent.plus.chapterHint')}
        disabled={chapterLocked}
        trailing={chapter ? <Check /> : null}
        submenu="dialog"
        rowId="chapter"
        onPick={() => open('chapter')}
      />
      <MenuRow
        icon={<Glyph>{GLYPHS.paper}</Glyph>}
        name={t('agent.plus.paper')}
        desc={t('agent.plus.paperHint')}
        onPick={onOpenPaper}
      />
      <MenuRow
        icon={<Glyph>{GLYPHS.clip}</Glyph>}
        name={t('agentFiles.attach')}
        desc={t('agentFiles.attachHint')}
        onPick={() => {
          onMenu(null);
          pickFiles();
        }}
      />
      <MenuRow
        icon={<Glyph>{GLYPHS.spark}</Glyph>}
        name={t('agent.plus.skills')}
        desc={skillLabel(skill)}
        submenu="menu"
        rowId="skills"
        onPick={() => open('skills')}
      />
      <MenuRow
        icon={<Glyph>{GLYPHS.bulb}</Glyph>}
        name={t('agent.plus.presets')}
        desc={t('agent.plus.presetsHint')}
        submenu="menu"
        rowId="presets"
        onPick={() => open('presets')}
      />
    </MenuShell>
  );
}

function ChapterList({
  schoolId,
  onPick,
}: {
  schoolId: string;
  onPick: (chapter: PickedChapter) => void;
}) {
  const bank = useBankChapters(schoolId);
  return (
    <div className="max-h-80 overflow-y-auto px-2 py-1.5">
      {bank.isPending ? (
        <p className="text-[12px] text-kiwi-muted">{t('common.loading')}</p>
      ) : !bank.data || bank.data.chapters.length === 0 ? (
        <p className="text-[12px] text-kiwi-muted">{t('chat.noChapters')}</p>
      ) : (
        <ChapterPicker
          bank={bank.data}
          chapterId={null}
          onPick={(c) => onPick({ id: c.id, name: c.name })}
        />
      )}
    </div>
  );
}
