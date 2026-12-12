import { ChartSpec, type SavedKind } from '@kiwiteach/shared';
import { ChevronLeft, Trash2 } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { t } from '../../../i18n';
import { ChartBlock } from '../made/chart-block';
import { DeckEditor } from '../made/deck-editor';
import { MindMap } from '../made/mind-map';
import { parseSlides } from '../made/parse';
import { skillIcon } from './skill-icon';
import { useDeleteSaved, useSavedOutput, useSavedOutputs, useUpdateSaved } from './use-saved';

/**
 * The Saved tab of the chat's side panel: the slide decks, mind maps and
 * charts the chat made in this school, newest first. A deck opens in the
 * editor; it all comes back after a reload.
 */

const ICON: Record<SavedKind, string> = {
  slides: 'presentation',
  mindmap: 'mindmap',
  chart: 'chart',
};

const date = (seconds: number) =>
  new Date(seconds * 1000).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

export function SavedPanel({ schoolId }: { schoolId: string }) {
  const list = useSavedOutputs(schoolId);
  const remove = useDeleteSaved(schoolId);
  const [open, setOpen] = useState<string | null>(null);
  if (open) return <SavedItem schoolId={schoolId} outputId={open} onBack={() => setOpen(null)} />;
  if (list.isPending) return <p className="text-[12px] text-kiwi-muted">{t('common.loading')}</p>;
  if (list.isError) return <p className="text-[12px] text-kiwi-danger">{t('saved.loadFailed')}</p>;
  const outputs = list.data.outputs;
  if (outputs.length === 0) {
    return <p className="text-center text-[12px] text-kiwi-muted">{t('agent.empty.saved')}</p>;
  }
  return (
    <ul className="grid gap-1.5" aria-label={t('agent.tab.saved')}>
      {outputs.map((o) => (
        <li key={o.id} className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setOpen(o.id)}
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-kiwi-border bg-kiwi-surface p-2 text-left hover:border-kiwi-border-strong hover:bg-kiwi-hover"
          >
            <img src={skillIcon(ICON[o.kind])} alt="" className="size-8 shrink-0 rounded-[8px]" />
            <span className="grid min-w-0">
              <span className="truncate font-semibold text-[12.5px] text-kiwi-text">{o.title}</span>
              <span className="text-[11px] text-kiwi-muted">
                {t(`saved.kind.${o.kind}`)} · {date(o.updatedAt)}
              </span>
            </span>
          </button>
          <button
            type="button"
            aria-label={t('saved.delete', { title: o.title })}
            disabled={remove.isPending}
            onClick={() => {
              if (window.confirm(t('saved.confirmDelete', { title: o.title }))) {
                remove.mutate(o.id);
              }
            }}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-kiwi-muted hover:bg-kiwi-hover hover:text-kiwi-danger"
          >
            <Trash2 aria-hidden="true" className="size-4" />
          </button>
        </li>
      ))}
    </ul>
  );
}

function SavedItem({
  schoolId,
  outputId,
  onBack,
}: {
  schoolId: string;
  outputId: string;
  onBack: () => void;
}) {
  const item = useSavedOutput(schoolId, outputId);
  const update = useUpdateSaved(schoolId);
  const back = (
    <button
      type="button"
      onClick={onBack}
      className="inline-flex w-fit items-center gap-1 text-[12px] text-kiwi-muted hover:text-kiwi-text"
    >
      <ChevronLeft aria-hidden="true" className="size-4" />
      {t('saved.back')}
    </button>
  );
  if (item.isPending) return <div className="grid gap-3">{back}</div>;
  if (item.isError) {
    return (
      <div className="grid gap-3">
        {back}
        <p className="text-[12px] text-kiwi-danger">{t('saved.loadFailed')}</p>
      </div>
    );
  }
  const o = item.data.output;
  let view: ReactNode;
  if (o.kind === 'slides') {
    view = (
      <DeckEditor
        key={o.id}
        schoolId={schoolId}
        title={o.title}
        slides={parseSlides(o.body)}
        onSave={async (title, body) => {
          await update.mutateAsync({ outputId: o.id, title, body });
        }}
      />
    );
  } else if (o.kind === 'mindmap') {
    view = (
      <>
        <h3 className="font-semibold text-[13px] text-kiwi-text">{o.title}</h3>
        <MindMap source={o.body} />
      </>
    );
  } else {
    let chart: ChartSpec | null = null;
    try {
      chart = ChartSpec.parse(JSON.parse(o.body));
    } catch {
      chart = null;
    }
    view = chart ? (
      <ChartBlock chart={chart} large />
    ) : (
      <p className="text-[12px] text-kiwi-muted">{t('made.unreadable')}</p>
    );
  }
  return (
    <div className="grid min-w-0 gap-3">
      {back}
      {view}
    </div>
  );
}
