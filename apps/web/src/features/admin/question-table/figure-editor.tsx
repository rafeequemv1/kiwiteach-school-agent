import { FIGURE_MAX_BYTES, FIGURE_TYPES } from '@kiwiteach/shared';
import { useEffect, useRef, useState } from 'react';
import { t } from '../../../i18n';
import { QuietButton } from '../../../ui';
import { useFigure } from './use-question-table';

type Crop = { left: number; top: number; right: number; bottom: number };
const NO_CROP: Crop = { left: 0, top: 0, right: 0, bottom: 0 };
const SIDES = ['left', 'top', 'right', 'bottom'] as const;
const ACTION = 'border border-kiwi-border px-2.5 py-1 text-xs';

/** The cropped image as a file the API takes (PNG, or JPEG when the PNG is too big). */
async function cropped(img: HTMLImageElement, crop: Crop): Promise<Blob> {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const sx = Math.round((w * crop.left) / 100);
  const sy = Math.round((h * crop.top) / 100);
  const sw = Math.max(1, w - sx - Math.round((w * crop.right) / 100));
  const sh = Math.max(1, h - sy - Math.round((h * crop.bottom) / 100));
  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no canvas');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, sw, sh);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  const as = (type: string, quality?: number) =>
    new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('no image'))), type, quality),
    );
  const png = await as('image/png');
  return png.size <= FIGURE_MAX_BYTES ? png : as('image/jpeg', 0.85);
}

/**
 * Replace, crop or remove a question's figure (the old FigureEditorModal).
 * Cropping happens here in the browser; the result is stored in R2 by the
 * API. A figure kept on another site cannot be cropped here: upload it again.
 */
export function FigureEditor({
  questionId,
  figureUrl,
}: {
  questionId: string;
  figureUrl: string | null;
}) {
  const { upload, remove } = useFigure(questionId);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [crop, setCrop] = useState<Crop>(NO_CROP);
  const [failure, setFailure] = useState<string | null>(null);
  const img = useRef<HTMLImageElement>(null);
  const current = upload.data?.question.figureUrl ?? (remove.data ? null : figureUrl);
  const src = preview ?? current;

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function save() {
    setFailure(null);
    const el = img.current;
    if (!el) return;
    try {
      const untouched = SIDES.every((s) => crop[s] === 0);
      const blob =
        file && untouched && file.size <= FIGURE_MAX_BYTES ? file : await cropped(el, crop);
      upload.mutate(blob, {
        onSuccess: () => {
          setFile(null);
          setPreview(null);
          setCrop(NO_CROP);
        },
      });
    } catch {
      setFailure(t('figure.cropFailed'));
    }
  }

  const error = failure ?? (upload.error || remove.error ? t('figure.saveFailed') : null);
  return (
    <fieldset className="grid gap-2 rounded-xl border border-kiwi-border p-3">
      <legend className="px-1 font-medium text-kiwi-muted text-xs">{t('figure.title')}</legend>
      {src ? (
        <div className="relative justify-self-start overflow-hidden rounded border border-kiwi-border bg-white">
          <img ref={img} src={src} alt={t('figure.title')} className="block max-h-64 max-w-full" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute border-2 border-brand-600 border-dashed bg-transparent shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]"
            style={{
              left: `${crop.left}%`,
              top: `${crop.top}%`,
              right: `${crop.right}%`,
              bottom: `${crop.bottom}%`,
            }}
          />
        </div>
      ) : (
        <p className="text-kiwi-muted text-sm">{t('figure.none')}</p>
      )}
      {src && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {SIDES.map((side) => (
            <label key={side} className="grid gap-0.5 text-[11px] text-kiwi-muted">
              {t(`figure.crop.${side}`)} {crop[side]}%
              <input
                type="range"
                min={0}
                max={45}
                value={crop[side]}
                onChange={(e) => setCrop((c) => ({ ...c, [side]: Number(e.target.value) }))}
              />
            </label>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <label className={`${ACTION} cursor-pointer rounded-lg hover:bg-kiwi-hover`}>
          {t('figure.replace')}
          <input
            type="file"
            accept={FIGURE_TYPES.join(',')}
            className="sr-only"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setCrop(NO_CROP);
            }}
          />
        </label>
        <QuietButton
          type="button"
          className={ACTION}
          disabled={!src || upload.isPending || (!file && SIDES.every((s) => crop[s] === 0))}
          onClick={save}
        >
          {upload.isPending ? t('review.saving') : t('figure.save')}
        </QuietButton>
        {current && !preview && (
          <QuietButton
            type="button"
            className={`${ACTION} text-rose-600`}
            disabled={remove.isPending}
            onClick={() => remove.mutate()}
          >
            {t('figure.remove')}
          </QuietButton>
        )}
        {error && (
          <p role="alert" className="text-rose-600 text-xs">
            {error}
          </p>
        )}
      </div>
    </fieldset>
  );
}
