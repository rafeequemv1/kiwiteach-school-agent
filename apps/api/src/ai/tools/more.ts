import { createTestFolderTool, listTestFolders, moveTestsToFolderTool } from './folders';
import { citeChapterTool, examsByTopicTool, paperResultsTool } from './insights';
import { rememberNoteTool } from './memory';
import {
  assignTestClassesTool,
  duplicateClassTestTool,
  reorderTestQuestionsTool,
  setTestStatusTool,
} from './test-manage';
import type { AgentTool } from './types';

/** Tools ported from the old School Agent: folders, copies, status, OMR results, citations, memory. */
export const MORE_TOOLS: readonly AgentTool[] = [
  listTestFolders,
  paperResultsTool,
  examsByTopicTool,
  citeChapterTool,
  createTestFolderTool,
  moveTestsToFolderTool,
  duplicateClassTestTool,
  setTestStatusTool,
  assignTestClassesTool,
  reorderTestQuestionsTool,
  rememberNoteTool,
];
