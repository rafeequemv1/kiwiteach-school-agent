import * as z from 'zod';
import type { RouteSpec } from './contract';
import { ExamInfo } from './online-exams';
import { PracticeReport, ReportNote } from './report-extras';

/**
 * Students: a school's classes and roster, joining a class with its code, and
 * reports on how students did in online tests.
 */

const Ok = z.object({ ok: z.literal(true) });
const Name = z.string().trim().min(1).max(200);
const Optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional();

/** Most rows one import may add. */
export const MAX_IMPORT_ROWS = 500;

// Classes

export const ClassName = z.string().trim().min(1).max(100);
export const SchoolClass = z.object({
  id: z.string(),
  name: z.string(),
  joinCode: z.string(),
  studentCount: z.number(),
  /** Students on the roster who have joined with an account. */
  joinedCount: z.number(),
});
export type SchoolClass = z.infer<typeof SchoolClass>;
export const ClassesResponse = z.object({ classes: z.array(SchoolClass) });
export const ClassBody = z.strictObject({ name: ClassName });
export const ClassParams = z.object({ schoolId: z.uuid(), classId: z.uuid() });
export const ClassResponse = z.object({ class: SchoolClass });

// Roster

export const StudentFields = z.strictObject({
  name: Name,
  rollNumber: Optional(40),
  email: z
    .union([z.email().max(320), z.literal('')])
    .transform((v) => (v === '' ? null : v.toLowerCase()))
    .nullable()
    .optional(),
  phone: Optional(30),
  classId: z.uuid().nullable().optional(),
});
export type StudentFields = z.input<typeof StudentFields>;

export const RosterStudent = z.object({
  id: z.string(),
  name: z.string(),
  rollNumber: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  classId: z.string().nullable(),
  /** Has joined with a KiwiTeach account (so their online tests are linked). */
  joined: z.boolean(),
});
export type RosterStudent = z.infer<typeof RosterStudent>;

export const StudentsQuery = z.object({
  classId: z.uuid().optional(),
  q: z.string().trim().max(100).optional(),
});
export const StudentsResponse = z.object({
  students: z.array(RosterStudent),
  /** True when there were more than the 1,000 shown. */
  truncated: z.boolean(),
});
export const StudentParams = z.object({ schoolId: z.uuid(), studentId: z.uuid() });
export const StudentResponse = z.object({ student: RosterStudent });

export const ImportStudentsBody = z.strictObject({
  classId: z.uuid().nullable(),
  students: z
    .array(StudentFields.omit({ classId: true }))
    .min(1)
    .max(MAX_IMPORT_ROWS),
});
export const ImportStudentsResponse = z.object({
  added: z.number(),
  /** Rows skipped because their roll number is already on the roster. */
  skipped: z.array(z.object({ row: z.number(), name: z.string() })),
});

// Joining with a code

export const CodeLookupResponse = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('exam') }),
  z.object({
    kind: z.literal('class'),
    className: z.string(),
    schoolName: z.string(),
    /** Already in this class. */
    joined: z.boolean(),
  }),
  /** A school's staff code: joining makes a teacher a member of the school. */
  z.object({ kind: z.literal('staff'), schoolName: z.string(), joined: z.boolean() }),
]);
/** `className` is null when the code was a school's staff code. */
export const JoinClassResponse = z.object({
  className: z.string().nullable(),
  schoolName: z.string(),
});

export const AssignedExamsResponse = z.object({ exams: z.array(ExamInfo), now: z.number() });

// Reports

export const SubjectTally = z.object({
  correct: z.number(),
  wrong: z.number(),
  unattempted: z.number(),
  /** Questions with part of the right options; missing: none. */
  partial: z.number().optional(),
});
export type SubjectTally = z.infer<typeof SubjectTally>;

export const ReportExam = z.object({
  id: z.string(),
  name: z.string(),
  opensAt: z.number(),
  maxScore: z.number(),
  /** A printed class test graded from its OMR sheets; online exam when missing. */
  kind: z.enum(['online', 'paper']).optional(),
});
export const ClassReportResponse = z.object({
  class: SchoolClass,
  exams: z.array(ReportExam),
  students: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      rollNumber: z.string().nullable(),
      joined: z.boolean(),
      /** Exam id → score; missing when the student did not take it. */
      scores: z.record(z.string(), z.number()),
    }),
  ),
});
export type ClassReportResponse = z.infer<typeof ClassReportResponse>;

export const StudentReportResponse = z.object({
  student: RosterStudent,
  className: z.string().nullable(),
  attempts: z.array(
    z.object({
      examId: z.string(),
      examName: z.string(),
      kind: z.enum(['online', 'paper']).optional(),
      submittedAt: z.number(),
      score: z.number(),
      maxScore: z.number(),
      correct: z.number(),
      wrong: z.number(),
      unattempted: z.number(),
      subjects: z.record(z.string(), SubjectTally),
      attemptNo: z.number().default(1),
      /** The student's best attempt at this exam: the one subject totals count. */
      counted: z.boolean().default(true),
    }),
  ),
  practice: PracticeReport.nullable().default(null),
  note: ReportNote.nullable().default(null),
});
export type StudentReportResponse = z.infer<typeof StudentReportResponse>;

export const studentRoutes = {
  classes: { method: 'GET', path: '/api/schools/:schoolId/classes', response: ClassesResponse },
  createClass: {
    method: 'POST',
    path: '/api/schools/:schoolId/classes',
    body: ClassBody,
    response: ClassResponse,
  },
  renameClass: {
    method: 'PATCH',
    path: '/api/schools/:schoolId/classes/:classId',
    body: ClassBody,
    response: ClassResponse,
  },
  deleteClass: {
    method: 'DELETE',
    path: '/api/schools/:schoolId/classes/:classId',
    response: Ok,
  },
  newClassCode: {
    method: 'POST',
    path: '/api/schools/:schoolId/classes/:classId/code',
    response: ClassResponse,
  },
  students: {
    method: 'GET',
    path: '/api/schools/:schoolId/students',
    query: StudentsQuery,
    response: StudentsResponse,
  },
  addStudent: {
    method: 'POST',
    path: '/api/schools/:schoolId/students',
    body: StudentFields,
    response: StudentResponse,
  },
  importStudents: {
    method: 'POST',
    path: '/api/schools/:schoolId/students/import',
    body: ImportStudentsBody,
    response: ImportStudentsResponse,
  },
  updateStudent: {
    method: 'PATCH',
    path: '/api/schools/:schoolId/students/:studentId',
    body: StudentFields,
    response: StudentResponse,
  },
  deleteStudent: {
    method: 'DELETE',
    path: '/api/schools/:schoolId/students/:studentId',
    response: Ok,
  },
  classReport: {
    method: 'GET',
    path: '/api/schools/:schoolId/reports/classes/:classId',
    response: ClassReportResponse,
  },
  studentReport: {
    method: 'GET',
    path: '/api/schools/:schoolId/reports/students/:studentId',
    response: StudentReportResponse,
  },
  lookupCode: { method: 'GET', path: '/api/codes/:code', response: CodeLookupResponse },
  joinClass: { method: 'POST', path: '/api/codes/:code/join', response: JoinClassResponse },
  assignedExams: {
    method: 'GET',
    path: '/api/assigned-exams',
    response: AssignedExamsResponse,
  },
} as const satisfies Record<string, RouteSpec>;
