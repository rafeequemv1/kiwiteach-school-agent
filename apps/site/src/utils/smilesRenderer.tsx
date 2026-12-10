import type React from 'react';
import { useEffect, useRef } from 'react';

/** smiles-drawer 2.0.1, served from this site; loaded the first time a molecule is drawn. */
const SMILES_DRAWER_SRC = '/vendor/smiles-drawer-2.0.1.min.js';
/** The part of smiles-drawer's global `SmiDrawer` class this file uses. */
type SmiDrawerClass = new (
  options: Record<string, number>,
  reactionOptions: Record<string, never>,
) => { draw(smiles: string, target: HTMLCanvasElement, theme: string): void };

declare global {
  interface Window {
    SmiDrawer?: SmiDrawerClass;
  }
}

let smilesDrawer: Promise<SmiDrawerClass> | null = null;
function loadSmilesDrawer(): Promise<SmiDrawerClass> {
  smilesDrawer ??= new Promise((resolve, reject) => {
    const existing = window.SmiDrawer;
    if (existing) return resolve(existing);
    const script = document.createElement('script');
    script.src = SMILES_DRAWER_SRC;
    script.onload = () =>
      window.SmiDrawer ? resolve(window.SmiDrawer) : reject(new Error('missing'));
    script.onerror = () => {
      smilesDrawer = null;
      reject(new Error('load failed'));
    };
    document.head.appendChild(script);
  });
  return smilesDrawer;
}

interface SmilesRendererProps {
  smiles: string;
  width?: number;
  height?: number;
  theme?: 'light' | 'dark' | 'oldschool';
}

const SmilesRenderer: React.FC<SmilesRendererProps> = ({
  smiles,
  width = 150,
  height = 150,
  theme = 'light',
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvasRef.current || !smiles) return;

    let cancelled = false;
    loadSmilesDrawer()
      .then((SmiDrawer) => {
        if (cancelled || !canvasRef.current) return;
        try {
          const options = {
            width,
            height,
            bondThickness: 1,
            bondLength: 15,
            fontSizeLarge: 10,
            fontSizeSmall: 8,
            padding: 5,
          };

          const drawer = new SmiDrawer(options, {});
          drawer.draw(smiles, canvasRef.current, theme);
        } catch (err) {
          console.error('Error drawing SMILES:', err);
        }
      })
      .catch(() => console.warn('SmilesDrawer could not load'));
    return () => {
      cancelled = true;
    };
  }, [smiles, width, height, theme]);

  if (!smiles) return null;

  return (
    <div
      className="inline-block bg-white rounded-lg p-1 border border-slate-100 shadow-xs overflow-hidden"
      style={{ width, height }}
    >
      <canvas ref={canvasRef} width={width} height={height} className="block mx-auto" />
    </div>
  );
};

/**
 * Utility to check if a string contains a SMILES tag and split it.
 * Format expected: "some text [SMILES:C1=CC=CC=C1] more text"
 */
export const renderWithSmiles = (text: string, size = 120): React.ReactNode[] => {
  if (!text) return [];

  const parts = text.split(/(\[SMILES:.*?\])/g);
  return parts.map((part, i) => {
    if (part.startsWith('[SMILES:') && part.endsWith(']')) {
      const smiles = part.slice(8, -1);
      return <SmilesRenderer key={i} smiles={smiles} width={size} height={size} />;
    }
    return <span key={i} dangerouslySetInnerHTML={{ __html: part }} />;
  });
};

export default SmilesRenderer;
