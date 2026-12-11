import { type ReportNote as Note, REPORT_NOTE_MAX, routes } from '@kiwiteach/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { t } from '../../i18n';
import { api } from '../../lib/api';
import { Button } from '../../ui';
import { when } from '../online-tests/when';
import { failureText } from '../review/errors';

/** The teacher's note for parents: edited here, printed with the report card. */
export function ReportNote({
  schoolId,
  studentId,
  note,
}: {
  schoolId: string;
  studentId: string;
  note: Note | null;
}) {
  const client = useQueryClient();
  const [body, setBody] = useState(note?.body ?? '');
  const save = useMutation({
    mutationFn: (text: string) =>
      api(routes.saveReportNote, { params: { schoolId, studentId }, body: { body: text } }),
    onSuccess: () =>
      client.invalidateQueries({ queryKey: ['student-report', schoolId, studentId] }),
  });
  const changed = body.trim() !== (note?.body ?? '');
  return (
    <section className="grid gap-2 break-inside-avoid">
      <h2 className="font-semibold">{t('card.note')}</h2>
      <div className="grid gap-2 print:hidden">
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={REPORT_NOTE_MAX}
          rows={5}
          aria-label={t('card.note')}
          placeholder={t('card.notePlaceholder')}
          className="w-full rounded-xl border border-kiwi-border-strong bg-kiwi-surface p-3 text-sm"
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => save.mutate(body)} disabled={!changed || save.isPending}>
            {t(save.isPending ? 'card.saving' : 'card.saveNote')}
          </Button>
          {note && !changed && (
            <span className="text-kiwi-muted text-xs">
              {t('card.noteSaved', { who: note.updatedBy ?? '—', when: when(note.updatedAt) })}
            </span>
          )}
          {save.isError && (
            <span role="alert" className="text-kiwi-danger text-xs">
              {failureText(save.error)}
            </span>
          )}
        </div>
      </div>
      <p className="hidden whitespace-pre-wrap text-sm print:block">
        {note?.body || t('card.noNote')}
      </p>
    </section>
  );
}
