import { lazy } from 'react';

/**
 * Each section is its own chunk, loaded the first time it is opened, so the
 * first page downloads the shell and one section rather than the whole app
 * (KaTeX, the question renderer and PowerPoint export come with the sections
 * that use them). Wrap these in <Suspense>.
 */
export const AiChat = lazy(() => import('../ai-chat/ai-chat').then((m) => ({ default: m.AiChat })));
export const Overview = lazy(() =>
  import('../schools/overview').then((m) => ({ default: m.Overview })),
);
export const ClassTests = lazy(() =>
  import('../class-tests/class-tests').then((m) => ({ default: m.ClassTests })),
);
export const PrintPaper = lazy(() =>
  import('../class-tests/print-paper').then((m) => ({ default: m.PrintPaper })),
);
export const OnlineExams = lazy(() =>
  import('../online-exams/online-exams').then((m) => ({ default: m.OnlineExams })),
);
export const OnlineTests = lazy(() =>
  import('../online-tests/online-tests').then((m) => ({ default: m.OnlineTests })),
);
export const ExamTake = lazy(() =>
  import('../online-tests/exam-take').then((m) => ({ default: m.ExamTake })),
);
export const MockTests = lazy(() =>
  import('../mock-tests/mock-tests').then((m) => ({ default: m.MockTests })),
);
export const MockTake = lazy(() =>
  import('../mock-tests/mock-take').then((m) => ({ default: m.MockTake })),
);
export const StudentHome = lazy(() =>
  import('../study/student-home').then((m) => ({ default: m.StudentHome })),
);
export const PastPapers = lazy(() =>
  import('../study/past-papers').then((m) => ({ default: m.PastPapers })),
);
export const ChapterTests = lazy(() =>
  import('../study/chapter-tests').then((m) => ({ default: m.ChapterTests })),
);
export const MyResults = lazy(() =>
  import('../study/my-results').then((m) => ({ default: m.MyResults })),
);
export const Students = lazy(() =>
  import('../students/students').then((m) => ({ default: m.Students })),
);
export const Reports = lazy(() =>
  import('../reports/reports').then((m) => ({ default: m.Reports })),
);
export const QuestionBank = lazy(() =>
  import('../question-bank/question-bank').then((m) => ({ default: m.QuestionBank })),
);
export const Skills = lazy(() => import('../skills/skills').then((m) => ({ default: m.Skills })));
export const Settings = lazy(() =>
  import('../settings/settings').then((m) => ({ default: m.Settings })),
);
export const Admin = lazy(() => import('../admin/admin').then((m) => ({ default: m.Admin })));
