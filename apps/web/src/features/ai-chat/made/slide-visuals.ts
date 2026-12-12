import {
  leftRail,
  numberBadge,
  SLIDE_H,
  SLIDE_W,
  type SlidePiece,
  shape,
  splitCompare,
  THEME,
  text,
  titleBanner,
  titleMetrics,
} from './slide-shapes';

/**
 * The old app's diagram layouts (presentation/model.ts): a process as
 * numbered boxes with arrows, a comparison as a two-column table and a
 * concept with its parts as a small map around a hub.
 */

type Outline = { title: string; bullets: string[] };

export function tableLayout({ title, bullets }: Outline): SlidePiece[] {
  const { boxH } = titleMetrics(title);
  const rows = bullets.slice(0, 6).map(splitCompare);
  const paired = rows.some(([, right]) => right);
  const top = 22 + boxH + 16;
  const headerH = 40;
  const rowH = Math.max(
    40,
    Math.min(58, Math.floor((SLIDE_H - top - headerH - 28) / Math.max(1, rows.length))),
  );
  const leftW = 360;
  const rightW = 520;
  const out: SlidePiece[] = [
    leftRail(),
    ...titleBanner(title),
    shape('rect', 40, top, leftW, headerH, {
      fill: THEME.deep,
      stroke: THEME.deep,
      strokeWidth: 0,
    }),
    shape('rect', 40 + leftW, top, rightW, headerH, {
      fill: THEME.accent,
      stroke: THEME.accent,
      strokeWidth: 0,
    }),
    text('body', paired ? 'Term' : 'Item', 52, top + 6, leftW - 24, 28, {
      size: 16,
      bold: true,
      color: THEME.pale,
    }),
    text('body', paired ? 'Meaning' : 'Detail', 52 + leftW, top + 6, rightW - 24, 28, {
      size: 16,
      bold: true,
      color: THEME.pale,
    }),
  ];
  rows.forEach(([left, right], i) => {
    const y = top + headerH + i * rowH;
    const stripe = i % 2 === 0;
    out.push(
      shape('rect', 40, y, leftW, rowH, {
        fill: stripe ? THEME.soft : 'none',
        strokeWidth: 1.25,
      }),
      shape('rect', 40 + leftW, y, rightW, rowH, {
        fill: stripe ? THEME.pale : 'none',
        strokeWidth: 1.25,
      }),
      text('body', left, 52, y + 8, leftW - 24, rowH - 16, {
        size: left.length > 36 ? 14 : 16,
        bold: true,
        color: THEME.deep,
      }),
      text('body', right || ' ', 52 + leftW, y + 8, rightW - 24, rowH - 16, {
        size: right.length > 48 ? 13 : 15,
      }),
    );
  });
  return out;
}

export function flowLayout({ title, bullets }: Outline): SlidePiece[] {
  const items = bullets.slice(0, 5);
  const n = items.length;
  const { boxH } = titleMetrics(title);
  const out: SlidePiece[] = [leftRail(), ...titleBanner(title)];
  const box = { fill: 'none', strokeWidth: 2 };
  if (n >= 4) {
    // Four or five steps go down the slide.
    const rowH = Math.min(64, Math.floor((SLIDE_H - (22 + boxH + 36) - 16) / n) - 12);
    let y = 22 + boxH + 28;
    items.forEach((label, i) => {
      out.push(
        ...numberBadge(i + 1, 88, y + rowH / 2 - 16, 32, 15),
        shape('roundrect', 160, y, 640, rowH, box),
        text('body', label, 176, y + 8, 608, rowH - 16, {
          size: label.length > 42 ? 16 : 18,
          bold: true,
          color: THEME.deep,
        }),
      );
      if (i < n - 1) out.push(shape('arrow', 100, y + rowH + 2, 8, 10, { strokeWidth: 2.5 }));
      y += rowH + 12;
    });
    return out;
  }
  // Up to three steps go across.
  const gap = 18;
  const arrowW = 28;
  const boxW = Math.max(120, Math.floor((880 - (arrowW + gap) * (n - 1)) / Math.max(1, n)));
  const flowH = 150;
  const y = 22 + boxH + 48;
  items.forEach((label, i) => {
    const x = 40 + i * (boxW + arrowW + gap);
    out.push(
      ...numberBadge(i + 1, x + boxW / 2 - 14, y - 22, 28, 14),
      shape('roundrect', x, y, boxW, flowH, box),
      text('body', label, x + 10, y + 28, boxW - 20, flowH - 48, {
        size: label.length > 28 ? 15 : 17,
        align: 'center',
        bold: true,
        color: THEME.deep,
      }),
    );
    if (i < n - 1) {
      out.push(shape('arrow', x + boxW + 4, y + flowH / 2 - 8, arrowW + gap - 8, 16));
    }
  });
  return out;
}

export function mindmapLayout({ title, bullets }: Outline): SlidePiece[] {
  const items = bullets.slice(0, 6);
  const { boxH } = titleMetrics(title);
  const out: SlidePiece[] = [leftRail(), ...titleBanner(title)];
  const hubW = 220;
  const hubH = 88;
  const hubX = (SLIDE_W - hubW) / 2;
  const hubY = Math.min(22 + boxH + 118, SLIDE_H - hubH - 120);
  const nodeW = 168;
  const nodeH = 64;
  const mid = hubX + (hubW - nodeW) / 2;
  const slots = [
    { x: mid, y: hubY - 92 },
    { x: hubX + hubW + 36, y: hubY + 12 },
    { x: mid, y: hubY + hubH + 28 },
    { x: hubX - nodeW - 36, y: hubY + 12 },
    { x: hubX + hubW + 8, y: hubY - 88 },
    { x: hubX - nodeW - 8, y: hubY - 88 },
  ] as const;
  const cx = hubX + hubW / 2;
  const cy = hubY + hubH / 2;
  // Connectors run from the hub's centre to each part's; the white boxes hide their ends.
  items.forEach((_, i) => {
    const s = slots[i];
    if (s) {
      out.push(
        shape('line', cx, cy, s.x + nodeW / 2 - cx, s.y + nodeH / 2 - cy, { strokeWidth: 2.5 }),
      );
    }
  });
  out.push(
    shape('ellipse', hubX, hubY, hubW, hubH, { fill: THEME.soft, strokeWidth: 2.5 }),
    text('body', title.length > 28 ? 'Topic' : title, hubX + 12, hubY + 22, hubW - 24, hubH - 36, {
      size: 16,
      bold: true,
      align: 'center',
      color: THEME.deep,
    }),
  );
  items.forEach((label, i) => {
    const s = slots[i];
    if (!s) return;
    out.push(
      shape('roundrect', s.x, s.y, nodeW, nodeH, { fill: '#ffffff', strokeWidth: 2 }),
      text('body', label, s.x + 8, s.y + 10, nodeW - 16, nodeH - 20, {
        size: label.length > 24 ? 13 : 15,
        align: 'center',
        bold: true,
        color: THEME.deep,
      }),
    );
  });
  return out;
}

export function contentsLayout({ title, bullets }: Outline): SlidePiece[] {
  const items = bullets.slice(0, 10);
  const { boxH } = titleMetrics(title);
  const out: SlidePiece[] = [
    leftRail(),
    ...titleBanner(title, THEME.soft, THEME.accent, THEME.deep),
  ];
  const cols = items.length > 6 ? 2 : 1;
  const perCol = Math.ceil(items.length / cols);
  const colW = cols === 2 ? 420 : 860;
  const rowH = Math.min(52, Math.max(36, Math.floor((SLIDE_H - (22 + boxH + 40)) / perCol) - 6));
  items.forEach((label, i) => {
    const col = Math.floor(i / perCol);
    const row = i % perCol;
    const x = 40 + col * (colW + 20);
    const y = 22 + boxH + 20 + row * (rowH + 6);
    out.push(...numberBadge(i + 1, x, y + rowH / 2 - 14, 28, 14));
    if (row < perCol - 1 && i + 1 < items.length) {
      out.push(
        shape('line', x + 14, y + rowH / 2 + 14, 0, Math.max(8, rowH - 22), {
          strokeWidth: 2,
        }),
      );
    }
    out.push(
      shape('roundrect', x + 40, y, colW - 48, rowH, { fill: 'none', strokeWidth: 1.6 }),
      text('body', label, x + 52, y + 6, colW - 72, rowH - 12, {
        size: label.length > 48 ? 14 : 16,
        bold: true,
        color: THEME.title,
      }),
    );
  });
  return out;
}
