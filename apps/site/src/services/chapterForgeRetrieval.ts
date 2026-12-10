// Type only: the chapter retrieval itself belongs to the signed-in app.
export type RetrievedChapterChunk = {
  chunk_id: string;
  chapter_id: string;
  chapter_name: string;
  chunk_index: number;
  heading: string | null;
  content: string;
  char_start: number | null;
  char_end: number | null;
  page_start: number | null;
  page_end: number | null;
  similarity: number;
  citationKey: string;
  chunk_kind?: string | null;
  figure_index?: number | null;
};
