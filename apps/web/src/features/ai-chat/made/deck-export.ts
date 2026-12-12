import type { Slide } from './parse';

/** Maths stays as its LaTeX source in PowerPoint, without the $ signs. */
export const plainText = (text: string) => text.replace(/\$\$?([^$]+)\$\$?/g, '$1');

/** Downloads a deck as PowerPoint; pptxgenjs loads only when asked. */
export async function downloadPptx(slides: Slide[], title?: string) {
  const { default: PptxGenJS } = await import('pptxgenjs');
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  for (const s of slides) {
    const slide = pptx.addSlide();
    slide.addShape('rect', { x: 0, y: 0, w: '100%', h: 0.12, fill: { color: '6366F1' } });
    slide.addText(plainText(s.title), {
      x: 0.8,
      y: 0.6,
      w: 11.7,
      h: 1.2,
      fontSize: 36,
      bold: true,
    });
    if (s.bullets.length > 0) {
      slide.addText(
        s.bullets.map((b) => ({ text: plainText(b), options: { bullet: true, breakLine: true } })),
        { x: 0.8, y: 2, w: 11.7, h: 4.8, fontSize: 22, valign: 'top' },
      );
    }
    if (s.notes) slide.addNotes(s.notes);
  }
  const name =
    plainText(title ?? slides[0]?.title ?? 'Slides')
      .replace(/[^\w -]+/g, '')
      .trim() || 'Slides';
  await pptx.writeFile({ fileName: `${name.slice(0, 60)}.pptx` });
}
