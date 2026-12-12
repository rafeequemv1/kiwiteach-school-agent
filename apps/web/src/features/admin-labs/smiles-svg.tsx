import { useEffect, useRef, useState } from 'react';
import { t } from '../../i18n';

/**
 * A chemical structure drawn from SMILES in the browser with smiles-drawer,
 * loaded only when the first structure is drawn. Black on white, as printed.
 */

const BLACK = Object.fromEntries(
  ['C', 'H', 'O', 'N', 'S', 'P', 'F', 'CL', 'BR', 'I', 'B', 'SI', 'SE', 'NA', 'K', 'LI', 'MG']
    .map((el) => [el, '#000000'])
    .concat([['BACKGROUND', '#ffffff']]),
);

const options = (width: number, height: number) => ({
  width,
  height,
  bondThickness: 0.9,
  bondLength: 20,
  shortBondLength: 0.82,
  fontSizeLarge: 9,
  fontSizeSmall: 7,
  padding: 7,
  explicitHydrogens: false,
  terminalCarbons: false,
  themes: { paper: BLACK },
});

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * smiles-drawer adds a <style> element and style attributes, which the
 * app's Content Security Policy refuses. It draws into a detached SVG, the
 * inline styles are dropped (styles.css styles its .element and .sub text),
 * and only then does the drawing join the page.
 */
function drawSafely(
  drawer: { draw(tree: unknown, target: SVGElement, theme?: string): SVGElement },
  tree: unknown,
  target: SVGSVGElement,
  width: number,
  height: number,
) {
  const scratch = document.createElementNS(SVG_NS, 'svg');
  scratch.setAttribute('width', String(width));
  scratch.setAttribute('height', String(height));
  drawer.draw(tree, scratch, 'paper');
  for (const el of scratch.querySelectorAll('style')) el.remove();
  for (const el of scratch.querySelectorAll('[style]')) el.removeAttribute('style');
  const viewBox = scratch.getAttribute('viewBox');
  if (viewBox) target.setAttribute('viewBox', viewBox);
  target.replaceChildren(...scratch.childNodes);
}

const message = (err: unknown) => (err instanceof Error ? err.message : String(err || '?'));

export function SmilesSvg({
  smiles,
  width = 260,
  height = 180,
  onError,
}: {
  smiles: string;
  width?: number;
  height?: number;
  onError?: (error: string | null) => void;
}) {
  const ref = useRef<SVGSVGElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    const svg = ref.current;
    if (!svg) return;
    const fail = (err: unknown) => {
      if (!live) return;
      setError(message(err));
      onError?.(message(err));
    };
    void import('smiles-drawer')
      .then(({ default: SmilesDrawer }) => {
        if (!live) return;
        setLoading(false);
        svg.replaceChildren();
        setError(null);
        onError?.(null);
        const drawer = new SmilesDrawer.SvgDrawer(options(width, height));
        SmilesDrawer.parse(
          smiles,
          (tree) => {
            try {
              if (live) drawSafely(drawer, tree, svg, width, height);
            } catch (err) {
              fail(err);
            }
          },
          fail,
        );
      })
      .catch(fail);
    return () => {
      live = false;
    };
  }, [smiles, width, height, onError]);

  return (
    <span className="inline-grid max-w-full justify-items-center gap-1 rounded-lg border border-kiwi-border bg-white p-1 align-middle">
      <svg
        ref={ref}
        width={width}
        height={height}
        role="img"
        aria-label={smiles}
        className="smiles-svg block max-w-full"
      />
      {loading && !error && <span className="text-kiwi-muted text-xs">{t('smiles.drawing')}</span>}
      {error && (
        <span role="alert" className="max-w-full break-words text-kiwi-danger text-xs">
          {t('smiles.invalid', { detail: error })}
        </span>
      )}
    </span>
  );
}
