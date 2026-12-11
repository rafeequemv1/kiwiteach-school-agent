import {
  normalizeOptionImageUrls,
  type OptionImageUrlMap,
  optionImageUrlAt,
} from './optionImageUrls';

export type StemFigureSource = {
  figureDataUrl?: string | null;
  figure_url?: string | null;
  stemImageUrls?: OptionImageUrlMap | null;
  stem_image_urls?: OptionImageUrlMap | null;
  /** DB values include figure, option_board, option_images, stem_image, diagram, and none. */
  visualType?: string | null;
  visual_type?: string | null;
};

export type FigureLayoutSource = {
  figureLayout?: FigureLayout | string | null;
  figure_layout?: FigureLayout | string | null;
};

function firstStemFallback(q: StemFigureSource): string {
  const url = String(q.figure_url || '').trim();
  if (url) return url;
  return String(q.figureDataUrl || '').trim();
}

export type FigureLayout = 'auto' | 'grid_2x2' | 'column';
export type FigureGridKind = 'single' | 'row' | 'grid_2x2' | 'column';

export type FigureSlot = { index: number; label: string; src: string };

export function normalizeFigureLayout(raw: unknown): FigureLayout {
  const s = String(raw || '')
    .trim()
    .toLowerCase();
  if (s === 'grid_2x2' || s === '2x2' || s === 'grid') return 'grid_2x2';
  if (s === 'column' || s === 'col' || s === 'stack') return 'column';
  return 'auto';
}

export function resolveFigureLayout(q: FigureLayoutSource | null | undefined): FigureLayout {
  return normalizeFigureLayout(q?.figureLayout ?? q?.figure_layout);
}

/** Auto: 1 = single, 2 = side-by-side, 3–4 = 2×2. Toggle overrides. */
export function resolveFigureGridKind(
  count: number,
  layout: FigureLayout | null | undefined,
): FigureGridKind {
  const n = Math.max(0, Math.min(4, Math.round(Number(count) || 0)));
  if (n <= 0) return 'single';
  const mode = normalizeFigureLayout(layout);
  if (mode === 'column') return n === 1 ? 'single' : 'column';
  if (mode === 'grid_2x2') {
    if (n === 1) return 'single';
    if (n === 2) return 'row';
    return 'grid_2x2';
  }
  if (n === 1) return 'single';
  if (n === 2) return 'row';
  return 'grid_2x2';
}

export function figureGridClassName(kind: FigureGridKind): string {
  if (kind === 'column') return 'grid grid-cols-1 gap-2';
  if (kind === 'row') return 'grid grid-cols-2 gap-2';
  if (kind === 'grid_2x2') return 'grid grid-cols-2 gap-2';
  return 'grid grid-cols-1 gap-2';
}

export function resolveStemImageMap(q: StemFigureSource): OptionImageUrlMap {
  const map = normalizeOptionImageUrls(q.stemImageUrls || q.stem_image_urls);
  const fallback = firstStemFallback(q);
  if (fallback && !String(map['0'] || '').trim()) {
    return { ...map, '0': fallback };
  }
  return map;
}

function stemSlotLabel(index: number): string {
  return index < 26 ? String.fromCharCode(65 + index) : String(index + 1);
}

export function resolveStemImageSlots(q: StemFigureSource): FigureSlot[] {
  const map = resolveStemImageMap(q);
  let last = -1;
  for (let i = 0; i < 200; i++) {
    if (String(map[String(i)] || '').trim()) last = i;
  }
  const slots: FigureSlot[] = [];
  for (let i = 0; i <= last; i++) {
    const src = String(map[String(i)] || '').trim();
    if (src) slots.push({ index: i, label: stemSlotLabel(i), src });
  }
  return slots;
}

/** Admin Fig grid: always A–D, plus any later stem images stored past slot D. */
export function allStemSlotUrls(q: StemFigureSource): Array<string | null> {
  const map = resolveStemImageMap(q);
  let last = 3;
  for (let i = 4; i < 200; i++) {
    if (String(map[String(i)] || '').trim()) last = i;
  }
  return Array.from({ length: last + 1 }, (_, i) => String(map[String(i)] || '').trim() || null);
}

/** option_board is one combined 2×2 image — never split into extra stem slots. */
export function resolveStemImageSlotsForDisplay(q: StemFigureSource): FigureSlot[] {
  const slots = resolveStemImageSlots(q);
  const visual = q.visualType || q.visual_type;
  if (visual === 'option_board') return slots.slice(0, 1);
  return slots;
}

export function stemImageUrlAt(q: StemFigureSource, index: number): string {
  return optionImageUrlAt(resolveStemImageMap(q), index);
}

export function choiceImageSlots(optionImages: unknown): FigureSlot[] {
  const slots: FigureSlot[] = [];
  for (let i = 0; i < 4; i++) {
    const src = optionImageUrlAt(optionImages, i);
    if (src) slots.push({ index: i, label: String.fromCharCode(65 + i), src });
  }
  return slots;
}

/** Persist: keep figure_url as slot 0; write the 0–3 map (empty object when none). */
export function stemImagesForPersist(q: StemFigureSource): {
  figure_url: string | null;
  stem_image_urls: OptionImageUrlMap;
} {
  const map = resolveStemImageMap(q);
  const slim: OptionImageUrlMap = {};
  for (let i = 0; i < 200; i++) {
    const src = String(map[String(i)] || '').trim();
    if (src) slim[String(i)] = src;
  }
  return {
    figure_url: slim['0'] || null,
    stem_image_urls: slim,
  };
}

export function figureLayoutForPersist(q: FigureLayoutSource | null | undefined): FigureLayout {
  return resolveFigureLayout(q);
}

export function fourSlotUrls(map: unknown): Array<string | null> {
  return [0, 1, 2, 3].map((i) => {
    const src = optionImageUrlAt(map, i);
    return src || null;
  });
}

/** Stem and choice image boxes used by QuestionPaperItem and the admin PDF preview. */
export const PAPER_STEM_FIGURE_CLASS =
  'max-h-40 w-full max-w-full object-contain mix-blend-multiply';
export const PAPER_STEM_FIGURE_HD_CLASS =
  'max-h-52 w-full max-w-full object-contain mix-blend-multiply';
export const PAPER_STEM_FIGURE_BOARD_CLASS =
  'max-h-128 w-full max-w-full object-contain mix-blend-multiply';
export const PAPER_CHOICE_IMAGE_CLASS =
  'max-h-44 w-full max-w-full rounded border border-zinc-100 bg-white object-contain';

type PaperFigureSizeSource = {
  visualType?: string | null;
  visual_type?: string | null;
  figureHighDensity?: boolean | null;
  figure_high_density?: boolean | null;
};

/** Same stem-figure box the question paper uses: option-board, high-density, or the default. */
export function paperStemFigureClass(q: PaperFigureSizeSource | null | undefined): string {
  const visual = q?.visualType || q?.visual_type;
  if (visual === 'option_board') return PAPER_STEM_FIGURE_BOARD_CLASS;
  if (q?.figureHighDensity || q?.figure_high_density) return PAPER_STEM_FIGURE_HD_CLASS;
  return PAPER_STEM_FIGURE_CLASS;
}

/**
 * Two-column PDF preview boxes. Sized in QdbTablePdfModal so every figure
 * question uses one readable slot instead of stretching or stamping.
 */
export const PDF_PREVIEW_STEM_CLASS = 'qdb-pdf-stem-box';
export const PDF_PREVIEW_STEM_SINGLE_CLASS = 'qdb-pdf-stem-box qdb-pdf-stem-box-single';
export const PDF_PREVIEW_STEM_BOARD_CLASS = 'qdb-pdf-stem-box qdb-pdf-stem-box-board';
export const PDF_PREVIEW_CHOICE_CLASS = 'qdb-pdf-choice-box';

export function pdfPreviewStemClass(
  q: PaperFigureSizeSource | null | undefined,
  slotCount: number,
): string {
  const visual = q?.visualType || q?.visual_type;
  if (visual === 'option_board') return PDF_PREVIEW_STEM_BOARD_CLASS;
  if (slotCount <= 1) return PDF_PREVIEW_STEM_SINGLE_CLASS;
  return PDF_PREVIEW_STEM_CLASS;
}

/** Compact 2×2 option grid unless the question is forced to a column. */
export function optionGridIsCompact(
  fallbackCompact: boolean,
  q?: FigureLayoutSource | null,
): boolean {
  const layout = resolveFigureLayout(q);
  if (layout === 'column') return false;
  if (layout === 'grid_2x2') return true;
  return fallbackCompact;
}
