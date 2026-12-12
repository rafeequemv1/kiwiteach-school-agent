/**
 * Splits measured blocks into A4 pages, as the old paper preview paginated:
 * each page holds what fits under its header, a section heading never ends a
 * page (it moves on with its first question), and a block taller than a
 * whole page gets a page of its own. Pages may have several columns (the
 * old answer key with explanations had two), filled left to right.
 */

export interface Block {
  height: number;
  /** A heading: keep it on the same page or column as the block after it. */
  keepWithNext?: boolean;
}

/** Page, then column, then block indexes. */
export type Pages = number[][][];

export function paginate(
  blocks: readonly Block[],
  firstCap: number,
  restCap: number,
  columns = 1,
): Pages {
  const pages: Pages = [];
  let page: number[][] = [[]];
  let used = 0;
  const cap = () => (pages.length === 0 ? firstCap : restCap);
  const nextColumn = () => {
    if (page.length < columns) page.push([]);
    else {
      pages.push(page);
      page = [[]];
    }
    used = 0;
  };
  blocks.forEach((block, i) => {
    const after = blocks[i + 1];
    // A heading needs room for itself and the block it introduces.
    const need = block.height + (block.keepWithNext && after ? after.height : 0);
    const column = page.at(-1) as number[];
    if (column.length > 0 && used + need > cap()) nextColumn();
    (page.at(-1) as number[]).push(i);
    used += block.height;
  });
  if (page.some((c) => c.length > 0) || pages.length === 0) pages.push(page);
  // A last page that fills only its first column shares it out (the old key split each page in half).
  const last = pages.at(-1) as number[][];
  if (columns === 2 && last.length === 1 && (last[0]?.length ?? 0) > 1) {
    const left = last[0] as number[];
    const total = left.reduce((n, i) => n + (blocks[i]?.height ?? 0), 0);
    let acc = 0;
    let split = left.length;
    for (let k = 0; k < left.length; k++) {
      acc += blocks[left[k] as number]?.height ?? 0;
      if (acc >= total / 2) {
        split = k + 1;
        break;
      }
    }
    // A heading stays with the block after it.
    while (split > 1 && blocks[left[split - 1] as number]?.keepWithNext) split -= 1;
    if (split < left.length) pages[pages.length - 1] = [left.slice(0, split), left.slice(split)];
  }
  return pages;
}
