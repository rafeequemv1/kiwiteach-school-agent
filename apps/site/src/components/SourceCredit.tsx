import { paperSources } from '@kiwiteach/shared/paper-source';

/** Small print: who set the past papers on show, linked to their official website. */
export function SourceCredit({ exam, year }: { exam: string; year: number | null }) {
  const sources = paperSources(exam, year);
  if (sources.length === 0) return null;
  return (
    <p className="mt-6 text-xs text-muted-foreground">
      Source:{' '}
      {sources.map((s, i) => (
        <span key={s.short}>
          {i > 0 ? ', ' : ''}
          <a href={s.url} title={s.papers} target="_blank" rel="noopener" className="underline">
            {s.short}
          </a>
        </span>
      ))}
    </p>
  );
}
