import { ClassName } from '@kiwiteach/shared';
import * as z from 'zod';
import { ApiError } from '../../errors';
import { classesQuery, loadClass } from '../../lib/roster';
import { createClass, importStudents, moveStudents, rosterStudents } from '../../lib/roster-write';
import { blankCard, writeTool } from './types';

/** Making classes and putting students in them from the chat; each runs after approval. */

export const createClassTool = writeTool({
  name: 'create_class',
  kind: 'write',
  permission: 'students.manage',
  description:
    'Creates a class (e.g. "9A", "Class 10 B") with its own join code for students. Check list_classes first so you do not make one that exists. The teacher must approve it first.',
  parameters: {
    type: 'object',
    properties: { name: { type: 'string', description: 'Class name, e.g. 9A' } },
    required: ['name'],
  },
  args: z.object({ name: ClassName }),
  async propose({ db, schoolId }, args) {
    const same = await classesQuery(db, schoolId)
      .where('k.name', '=', args.name)
      .executeTakeFirst();
    if (same) {
      throw new ApiError(409, 'class_name_taken', 'A class with that name already exists.');
    }
    return { args, card: blankCard(args.name, { classes: [args.name] }) };
  },
  async execute({ db, schoolId }, args) {
    const made = await createClass(db, schoolId, args.name);
    return {
      kind: 'change',
      tool: 'create_class',
      name: made.name,
      count: null,
      day: made.joinCode,
      at: null,
      id: made.id,
    };
  },
});

const AddArgs = z.object({
  classId: z.uuid(),
  /** New students for the roster. */
  students: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        rollNumber: z
          .union([z.string(), z.number()])
          .transform((v) => String(v).trim().slice(0, 40) || null)
          .nullish(),
      }),
    )
    .max(50)
    .default([]),
  /** Students already on the roster, moved into this class. */
  studentIds: z.array(z.uuid()).max(50).default([]),
});

export const addStudentsTool = writeTool({
  name: 'add_students',
  kind: 'write',
  permission: 'students.manage',
  description:
    'Adds students to a class: new students by name (and roll number if given), and/or students already on the roster (studentIds from list_students) moved into this class. One or a list. Get the class id from list_classes. The teacher must approve it first.',
  parameters: {
    type: 'object',
    properties: {
      classId: { type: 'string' },
      students: {
        type: 'array',
        description: 'New students',
        items: {
          type: 'object',
          properties: { name: { type: 'string' }, rollNumber: { type: 'string' } },
          required: ['name'],
        },
      },
      studentIds: {
        type: 'array',
        items: { type: 'string' },
        description: 'Students already on the roster, to move into this class',
      },
    },
    required: ['classId'],
  },
  args: AddArgs,
  async propose({ db, schoolId }, args) {
    const klass = await loadClass(db, schoolId, args.classId);
    const studentIds = [...new Set(args.studentIds)];
    const moving = await rosterStudents(db, schoolId, studentIds);
    if (args.students.length === 0 && moving.length === 0) {
      throw new ApiError(400, 'invalid_input', 'Name at least one student.');
    }
    return {
      args: { ...args, studentIds },
      card: blankCard(klass.name, {
        classes: [klass.name],
        change: {
          added: args.students.map((s) => (s.rollNumber ? `${s.name} (${s.rollNumber})` : s.name)),
          moved: moving.map((s) => s.name),
        },
      }),
    };
  },
  async execute({ db, schoolId }, args) {
    const klass = await loadClass(db, schoolId, args.classId);
    const { added } = args.students.length
      ? await importStudents(db, schoolId, args.classId, args.students)
      : { added: 0 };
    const moved = await moveStudents(db, schoolId, args.studentIds, args.classId);
    return {
      kind: 'change',
      tool: 'add_students',
      name: klass.name,
      count: added + moved,
      day: null,
      at: null,
      id: klass.id,
    };
  },
});
