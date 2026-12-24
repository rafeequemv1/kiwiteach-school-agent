import { FileText } from 'lucide-react';
import { t } from '../../i18n';
import { StartLink, StatusText, timeText } from './bits';
import { SourceCredit } from './source-credit';
import { attendHref, paperMinutes, paperPdfHref, statusOf } from './study-model';
import { CARD, START_QUIET, StudyPage } from './study-page';

/** Real papers by year, newest first. */
export function PastPapers() {
  return (
    <StudyPage title={t('section.pastPapers')} intro={t('study.papers.intro')}>
      {({ exam, catalog, status }) => (
        <>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {catalog.papers.map((p) => {
              const title = `${t(`study.exam.${exam}`)} ${p.year}`;
              const mine = statusOf(status, 'pyq', p.year);
              return (
                <li key={p.year} className={`${CARD} grid content-between gap-4 p-4`}>
                  <div className="grid gap-0.5">
                    <h2 className="font-semibold text-xl tracking-tight">{p.year}</h2>
                    <p className="text-kiwi-muted text-sm">
                      {p.papers > 1
                        ? t('study.metaPapers', { papers: p.papers, questions: p.questionCount })
                        : t('study.metaShort', {
                            questions: p.questionCount,
                            time: timeText(paperMinutes(exam, p.questionCount)),
                          })}
                    </p>
                    <StatusText status={mine} />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <StartLink
                      href={attendHref(exam, { year: p.year }, 'past-papers')}
                      title={title}
                      status={mine}
                    />
                    <PdfLink href={paperPdfHref(exam, p.year)} title={title} />
                  </div>
                </li>
              );
            })}
          </ul>
          <SourceCredit exam={exam} />
        </>
      )}
    </StudyPage>
  );
}

/** Opens a printable paper in a new tab. */
export function PdfLink({ href, title }: { href: string; title: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={t('study.pdfOf', { title })}
      className={START_QUIET}
    >
      <FileText aria-hidden="true" className="size-4" />
      {t('study.pdf')}
    </a>
  );
}
