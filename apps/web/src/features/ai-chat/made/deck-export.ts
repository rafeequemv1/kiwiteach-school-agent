import { madePlain } from './clean-text';
import type { Slide } from './parse';
import { fileName } from './print';
import { dressDeck } from './slide-layout';
import { SLIDE_W } from './slide-shapes';

/** Maths as readable text in PowerPoint and print-only places (\ce{H2O} as H₂O, no $ signs). */
export const plainText = madePlain;

/** A slide's picture as a data URL for PowerPoint, or null if it cannot be loaded. */
async function imageData(path: string): Promise<string | null> {
  try {
    const res = await fetch(path, { credentials: 'same-origin' });
    const type = res.headers.get('content-type') ?? '';
    if (!res.ok || !type.startsWith('image/')) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

/** Canvas pixels to inches on PowerPoint's wide layout (13.333 in across); 1 px is 1 pt. */
const IN = 13.333 / SLIDE_W;
const inch = (px: number) => Math.round(px * IN * 1000) / 1000;
const hex = (c: string) => c.replace('#', '').toUpperCase();

/**
 * Downloads a deck as PowerPoint, drawn from the same designed pieces as the
 * panel (title slide, Contents, flows, tables, maps, figures, recap), as
 * editable shapes and text. pptxgenjs loads only when asked.
 */
export async function downloadPptx(slides: Slide[], title?: string) {
  const deck = dressDeck(slides);
  const sources = [
    ...new Set(deck.flatMap((d) => d.pieces.flatMap((p) => (p.kind === 'image' ? [p.src] : [])))),
  ];
  const [{ default: PptxGenJS }, loaded] = await Promise.all([
    import('pptxgenjs'),
    Promise.all(sources.map(async (src) => [src, await imageData(src)] as const)),
  ]);
  const images = new Map(loaded);
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  for (const d of deck) {
    const slide = pptx.addSlide();
    slide.background = { color: hex(d.background) };
    for (const p of d.pieces) {
      const box = { x: inch(p.x), y: inch(p.y), w: inch(p.w), h: inch(p.h) };
      if (p.kind === 'shape') {
        const line =
          p.stroke === 'none' || p.strokeWidth === 0
            ? undefined
            : { color: hex(p.stroke), width: p.strokeWidth * 0.75 };
        const fill =
          p.fill === 'none'
            ? undefined
            : {
                color: hex(p.fill),
                ...(p.opacity !== undefined && { transparency: Math.round((1 - p.opacity) * 100) }),
              };
        if (p.shape === 'line' || p.shape === 'arrow') {
          const across = p.shape === 'arrow' && p.w >= p.h;
          const down = p.shape === 'arrow' && !across;
          // A line may run up or left (negative size): PowerPoint takes its box and a flip.
          const w = down ? 0 : p.w;
          const h = across ? 0 : p.h;
          const x = down ? p.x + p.w / 2 : p.x;
          const y = across ? p.y + p.h / 2 : p.y;
          slide.addShape(pptx.ShapeType.line, {
            x: inch(Math.min(x, x + w)),
            y: inch(Math.min(y, y + h)),
            w: inch(Math.abs(w)),
            h: inch(Math.abs(h)),
            ...(w < 0 !== h < 0 && w !== 0 && h !== 0 && { flipH: true }),
            line: {
              color: hex(p.stroke),
              width: p.strokeWidth * 0.75,
              ...(p.shape === 'arrow' && { endArrowType: 'triangle' as const }),
            },
          });
        } else {
          const kind =
            p.shape === 'ellipse'
              ? pptx.ShapeType.ellipse
              : p.shape === 'roundrect'
                ? pptx.ShapeType.roundRect
                : pptx.ShapeType.rect;
          slide.addShape(kind, {
            ...box,
            ...(fill && { fill }),
            ...(line && { line }),
            ...(p.shape === 'roundrect' && { rectRadius: 0.12 }),
          });
        }
      } else if (p.kind === 'image') {
        const data = images.get(p.src);
        if (data) slide.addImage({ data, ...box, sizing: { type: 'contain', w: box.w, h: box.h } });
      } else if (p.text.trim()) {
        const common = {
          ...box,
          fontFace: 'Calibri',
          fontSize: p.size,
          bold: p.bold,
          color: hex(p.color),
          align: p.align,
          margin: 2,
          fit: 'shrink' as const,
        };
        if (p.role === 'bullets') {
          slide.addText(
            p.text.split('\n').map((b) => ({
              text: plainText(b),
              options: { bullet: { indent: 18 }, breakLine: true, paraSpaceAfter: 6 },
            })),
            { ...common, valign: 'top' },
          );
        } else {
          slide.addText(plainText(p.text), {
            ...common,
            valign: p.role === 'caption' ? 'top' : 'middle',
          });
        }
      }
    }
    if (d.slide.notes) slide.addNotes(plainText(d.slide.notes));
  }
  const name = fileName(plainText(title ?? slides[0]?.title ?? ''), 'Slides');
  await pptx.writeFile({ fileName: `${name}.pptx` });
}
