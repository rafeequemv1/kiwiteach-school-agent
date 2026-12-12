import type { Slide } from './parse';

/** Maths stays as its LaTeX source in PowerPoint, without the $ signs. */
export const plainText = (text: string) => text.replace(/\$\$?([^$]+)\$\$?/g, '$1');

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

/** Downloads a deck as PowerPoint; pptxgenjs loads only when asked. */
export async function downloadPptx(slides: Slide[], title?: string) {
  const [{ default: PptxGenJS }, images] = await Promise.all([
    import('pptxgenjs'),
    Promise.all(slides.map((s) => (s.image ? imageData(s.image) : Promise.resolve(null)))),
  ]);
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  slides.forEach((s, i) => {
    const slide = pptx.addSlide();
    const image = images[i];
    // With a picture, the text takes the left side and the picture the right.
    const textW = image ? 6.9 : 11.7;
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
        { x: 0.8, y: 2, w: textW, h: 4.8, fontSize: image ? 20 : 22, valign: 'top' },
      );
    }
    if (image) {
      slide.addImage({
        data: image,
        x: 8,
        y: 2,
        w: 4.6,
        h: 4.8,
        sizing: { type: 'contain', w: 4.6, h: 4.8 },
      });
    }
    if (s.notes) slide.addNotes(s.notes);
  });
  const name =
    plainText(title ?? slides[0]?.title ?? 'Slides')
      .replace(/[^\w -]+/g, '')
      .trim() || 'Slides';
  await pptx.writeFile({ fileName: `${name.slice(0, 60)}.pptx` });
}
