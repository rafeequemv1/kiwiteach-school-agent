import type { ApprovalCard, MadeResult } from '@kiwiteach/shared';
import { t } from '../../../i18n';

/** Card and result lines for the folder, copy, status, classes, order and memory tools. */

type Change = Extract<MadeResult, { kind: 'change' }>;

const statusLabel = (status: string | null | undefined) =>
  ['draft', 'ready', 'scheduled', 'done'].includes(status ?? '')
    ? t(`testStatus.${status as 'draft' | 'ready' | 'scheduled' | 'done'}`)
    : (status ?? '');

const topOr = (folder: string | null | undefined) => folder || t('agent.folder.top');

/** The approval card's line, or null for a tool this file does not describe. */
export function describeMore(card: ApprovalCard): string | null {
  const ch = card.change ?? {};
  const name = card.name;
  switch (card.tool) {
    case 'create_test_folder':
      return ch.folder
        ? t('agent.createFolder.inside', { name, folder: ch.folder })
        : t('agent.createFolder', { name });
    case 'move_tests_to_folder':
      return t('agent.moveTests', { tests: (ch.tests ?? []).join(', '), folder: topOr(ch.folder) });
    case 'duplicate_class_test':
      return t('agent.duplicate', { name, copy: ch.rename ?? '', folder: topOr(ch.folder) });
    case 'set_test_status':
      return t('agent.setStatus', { name, status: statusLabel(ch.status) });
    case 'assign_test_classes':
      return card.classes.length
        ? t('agent.assignClasses', { name, classes: card.classes.join(', ') })
        : t('agent.assignClasses.none', { name });
    case 'reorder_test_questions':
      return t('agent.reorder', { name, order: (ch.order ?? []).join(', ') });
    case 'remember_note':
      return t('agent.remember', { note: ch.note ?? name });
    default:
      return null;
  }
}

/** The result's line under its name, or null for a tool this file does not describe. */
export function madeMore(r: Change): string | null {
  switch (r.tool) {
    case 'create_test_folder':
      return t('agent.made.create_test_folder');
    case 'move_tests_to_folder':
      return t('agent.made.move_tests_to_folder', { count: r.count ?? 0 });
    case 'duplicate_class_test':
      return t('agent.made.duplicate_class_test', { count: r.count ?? 0 });
    case 'set_test_status':
      return t('agent.made.set_test_status', { status: statusLabel(r.day) });
    case 'assign_test_classes':
      return t('agent.made.assign_test_classes', { count: r.count ?? 0 });
    case 'reorder_test_questions':
      return t('agent.made.reorder_test_questions');
    case 'remember_note':
      return t('agent.made.remember_note');
    default:
      return null;
  }
}

/** Tools whose result opens the test it changed or made. */
export const OPENS_TEST = new Set<string>([
  'duplicate_class_test',
  'set_test_status',
  'assign_test_classes',
  'reorder_test_questions',
]);
