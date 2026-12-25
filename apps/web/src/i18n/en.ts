import { enAdminNav } from './en-admin-nav';
import { enAdminUi } from './en-admin-ui';
import { enAdminUi2 } from './en-admin-ui2';
import { enAgent } from './en-agent';
import { enAgentActions } from './en-agent-actions';
import { enAgentChatMore } from './en-agent-chat-more';
import { enAgentFiles } from './en-agent-files';
import { enAgentLive } from './en-agent-live';
import { enAgentTools } from './en-agent-tools';
import { enAiOutputs } from './en-ai-outputs';
import { enAiSkills } from './en-ai-skills';
import { enBilling } from './en-billing';
import { enChat } from './en-chat';
import { enClassTestWorkflow } from './en-class-test-workflow';
import { enContent } from './en-content';
import { enExamManage } from './en-exam-manage';
import { enExams } from './en-exams';
import { enExtras } from './en-extras';
import { enFlags } from './en-flags';
import { enForge } from './en-forge';
import { enKnowledge } from './en-knowledge';
import { enMade } from './en-made';
import { enMaterials } from './en-materials';
import { enMcqPaper } from './en-mcq-paper';
import { enMock } from './en-mock';
import { enOmr } from './en-omr';
import { enOnboarding } from './en-onboarding';
import { enPaper } from './en-paper';
import { enPaperTools } from './en-paper-tools';
import { enPeople } from './en-people';
import { enPlatform } from './en-platform';
import { enPlatformTools } from './en-platform-tools';
import { enPractice } from './en-practice';
import { enPracticeMore } from './en-practice-more';
import { enPwaDemo } from './en-pwa-demo';
import { enQuestionDb } from './en-question-db';
import { enQuestions } from './en-questions';
import { enSettings } from './en-settings';
import { enSettingsExtras } from './en-settings-extras';
import { enSkills } from './en-skills';
import { enStudents } from './en-students';
import { enStudy } from './en-study';
import { enExamSyllabus } from './en-syllabus';
import { enTestHistory } from './en-test-history';
import { enUsage } from './en-usage';
import { enWrittenTests } from './en-written-tests';
import { enWsOverview } from './en-ws-overview';
import { enWsSettings } from './en-ws-settings';
import { enWsStudents } from './en-ws-students';
import { enWsTests } from './en-ws-tests';

/** Every string the UI shows. Add a language by copying this file with the same keys. */
export const en = {
  'app.name': 'KiwiTeach',
  'home.schools': 'Your schools',
  'home.noSchools': 'You are not in a school yet. Create one, or ask your school to invite you.',
  'home.loadFailed': 'We could not load your schools.',
  'role.owner': 'Owner',
  'role.admin': 'Admin',
  'role.teacher': 'Teacher',
  'role.student': 'Student',
  'createSchool.title': 'Create a school',
  'createSchool.name': 'School name',
  'createSchool.slug': 'Web address',
  'createSchool.slugHint': 'Lowercase letters, numbers and hyphens, 3 to 48 characters.',
  'createSchool.submit': 'Create school',
  'createSchool.creating': 'Creating…',
  'createSchool.created': '{name} is ready.',
  'error.slug_taken': 'That web address is taken. Try another.',
  'error.school_limit': 'You have reached the limit of 10 schools.',
  'error.rate_limited': 'Too many requests. Please wait a minute and try again.',
  'error.code_invalid': 'That code is wrong or has expired. Ask for a new one.',
  'error.code_rate_limited':
    'A code was sent a moment ago. Please wait 30 seconds before asking again.',
  'error.email_unavailable': 'We could not send the email right now. Please try again shortly.',
  'error.google_token_invalid': 'Google sign-in did not work. Please try again.',
  'error.google_unavailable': 'Google sign-in is not available right now.',
  'error.generic': 'Something went wrong. Please try again.',
  'common.loading': 'Loading…',
  'accountType.title': 'How will you use KiwiTeach?',
  'accountType.student': 'I am a student',
  'accountType.studentHint': 'Practice papers, mock tests and your results.',
  'accountType.teacher': 'I am a teacher',
  'accountType.teacherHint': 'Tests, question bank, classes and the AI assistant.',
  'common.retry': 'Try again',
  'common.cancel': 'Cancel',
  'common.unavailable': 'KiwiTeach is not reachable right now.',
  'shell.teacherWorkspace': 'Teacher workspace',
  'shell.studentWorkspace': 'Student workspace',
  'shell.toWebsite': 'Go to the KiwiTeach website',
  'shell.collapse': 'Collapse sidebar',
  'shell.expand': 'Expand sidebar',
  'shell.collapseShortcut': 'Ctrl B',
  'shell.resize': 'Drag to resize, double-click to reset',
  'shell.openMenu': 'Open menu',
  'shell.closeMenu': 'Close menu',
  'shell.newChat': 'New chat',
  'shell.newChatShortcut': 'Ctrl K',
  'shell.workspace': 'Workspace',
  'shell.searchChats': 'Search chats',
  'shell.chats': 'Chats',
  'shell.noChats': 'No chats yet.',
  'shell.account': 'Account',
  'shell.accountMenu': 'Account menu',
  'shell.studentView': 'Student view',
  'shell.studentViewOn': 'You are seeing KiwiTeach as a student',
  'shell.studentViewLeave': 'Leave student view',
  'shell.darkTheme': 'Dark theme',
  'shell.lightTheme': 'Light theme',
  'shell.website': 'KiwiTeach website',
  'shell.logOut': 'Log out',
  'shell.loggingOut': 'Logging out…',
  'shell.navigation': 'Main navigation',
  'comingSoon.badge': 'Coming soon',
  'comingSoon.body':
    'This part of KiwiTeach is moving to the new platform. It will appear here as soon as it is ready; nothing you need to do.',
  'comingSoon.availableNow': 'Available now',
  'section.aiChat': 'AI chat',
  'section.aiChat.about':
    'Ask the teaching assistant to draft lessons, papers and follow-ups in plain language.',
  'section.overview': 'Overview',
  'section.overview.about': 'Your schools, classes and tests at a glance.',
  'section.paperTests': 'Class Tests',
  'section.paperTests.about': 'Create, schedule and print class tests.',
  'section.onlineExams': 'Online Tests',
  'section.onlineExams.about': 'Schedule and manage online tests for your classes.',
  'section.students': 'Students',
  'section.students.about': 'Manage student records and classes.',
  'section.reports': 'Reports',
  'section.reports.about': 'Performance reports and insights for your classes.',
  'section.skills': 'Skills',
  'section.skills.about': 'Add skills that teach the assistant how your school works.',
  'section.settings': 'Settings',
  'section.settings.about': 'Your account, branding and workspace settings.',
  'section.admin': 'Admin',
  'section.admin.about': 'Knowledge, question bank, prompts and users.',
  'bank.views': 'Question bank views',
  'bank.view.browse': 'Browse',
  'bank.view.content': 'Content',
  'section.review': 'Question bank',
  'section.review.about': 'Browse the questions your school can use, chapter by chapter.',
  'bank.school': 'School',
  'bank.collection': 'Question set',
  'bank.class': 'Class',
  'bank.subject': 'Subject',
  'bank.all': 'All',
  'bank.chapters': 'Chapters',
  'bank.findChapter': 'Find a chapter',
  'bank.allChapters': '← All chapters',
  'bank.noChapters': 'No chapters match.',
  'bank.pickChapter': 'Pick a chapter to see its questions.',
  'bank.noSchool':
    'The question bank belongs to a school. Create one on the Overview page, or ask your school to invite you as a teacher.',
  'bank.noCollections':
    'Your school has no question sets yet. Contact KiwiTeach to add the NEET question bank to your school.',
  'bank.difficulty': 'Difficulty',
  'bank.kind': 'Type',
  'bank.kind.mcq': 'Multiple choice',
  'bank.kind.assertion': 'Assertion and reason',
  'bank.kind.matching': 'Matching',
  'bank.kind.statements': 'Statements',
  'bank.kind.numeric': 'Number answer',
  'bank.kind.multi': 'One or more right',
  'bank.kind.other': 'Other',
  'bank.oldSyllabus': 'Old syllabus',
  'bank.visual': 'Figures',
  'bank.visual.figure': 'Figure',
  'bank.visual.options': 'Options figures',
  'bank.visual.text': 'Text only',
  'bank.count': '{count} questions',
  'bank.countOne': '1 question',
  'bank.noQuestions': 'No questions match these filters.',
  'bank.loadMore': 'Show more',
  'bank.loadFailed': 'We could not load the question bank.',
  'bank.showExplanation': 'Show explanation',
  'bank.hideExplanation': 'Hide explanation',
  'bank.answer': 'Answer',
  'bank.answerIs': 'Answer: {value}',
  'bank.explanationFigure': 'Diagram for the explanation',
  'bank.figure': 'Figure {label}',
  'bank.enlargeLabel': 'Enlarge: {label}',
  'bank.figureClose': 'Close figure',
  'bank.figureSmaller': 'Smaller',
  'bank.figureLarger': 'Larger',
  'bank.questionNumber': 'Question {n}',
  'section.onlineTests': 'Class tests',
  'section.onlineTests.about': 'Take and review the online tests your class assigns.',
  'section.mockTests': 'Mock tests',
  'section.mockTests.about': 'Practise with full mock tests and see your score.',
  'review.difficulty': 'Difficulty',
  'review.cancel': 'Cancel',
  'review.save': 'Save changes',
  'review.saving': 'Saving…',
  'review.questionText': 'Question',
  'review.options': 'Options, one per line',
  'review.correctOption': 'Correct option',
  'review.explanation': 'Explanation',
  'admin.status': 'Status',
  'admin.reviewer': 'Reviewer',
  'admin.loadFailed': 'We could not load the reviews.',
  'admin.editQuestion': 'Edit question',
  'error.review_not_found': 'That review no longer exists.',
  'error.question_not_found': 'That question no longer exists.',
  'error.reviewer_not_found': 'That reviewer no longer exists.',
  'tests.noSchool': 'Join or create a school to make class tests.',
  'tests.new': 'New test',
  'tests.loadFailed': 'We could not load your tests.',
  'tests.empty': 'No class tests yet. Build one from the question bank in a minute.',
  'tests.meta': '{count} questions · {date} · {by}',
  'tests.someone': 'a former member',
  'tests.untitled': 'Untitled test',
  'tests.pickChapters': 'Click chapters to add them to the test.',
  'tests.name': 'Test name',
  'tests.namePlaceholder': 'e.g. Unit test 1: Optics',
  'tests.noChapters': 'No chapters yet. Pick some from the list.',
  'tests.chosen': 'Chapters in this test',
  'tests.inBank': '{count} in the bank',
  'tests.questions': 'Questions',
  'tests.anyDifficulty': 'Any difficulty',
  'tests.removeChapter': 'Remove {chapter}',
  'tests.create': 'Create test ({count} questions)',
  'tests.creating': 'Picking questions…',
  'tests.shortfall': '{chapter}: only {found} of {wanted} questions were available.',
  'tests.notFound': 'This test could not be found.',
  'tests.back': 'All tests',
  'tests.showAnswers': 'Show answers',
  'tests.print': 'Print',
  'tests.delete': 'Delete test',
  'tests.deleteConfirm': 'Yes, delete it',
  'tests.noQuestions': 'This test has no questions left.',
  'tests.replace': 'Replace',
  'tests.remove': 'Remove',
  'tests.paperMeta': 'Questions: {count}',
  'tests.answerKey': 'Answer key',
  'tests.explanations': 'Explanations',
  'error.test_not_found': 'This test no longer exists.',
  'error.no_questions': 'No questions match those choices. Try other chapters or any difficulty.',
  'error.no_fresh_questions':
    'Every matching question was used before. Switch off “Fresh questions only” to use questions again.',
  'error.no_replacement': 'No other question in this chapter fits. Remove it instead, or keep it.',
  'error.chapter_not_found': 'One of those chapters is no longer available to your school.',
  'error.already_reviewed': 'Someone reviewed this question a moment ago. On to the next one.',
  'link.neetPyq': 'NEET previous year papers',
  'link.mockTests': 'Free mock tests',
  ...enAdminNav,
  ...enAdminUi2,
  ...enQuestions,
  ...enExams,
  ...enStudents,
  ...enChat,
  ...enAgent,
  ...enWsSettings,
  ...enWsStudents,
  ...enWsTests,
  ...enPlatform,
  ...enPractice,
  ...enPracticeMore,
  ...enWsOverview,
  ...enSettings,
  ...enMock,
  ...enSettingsExtras,
  ...enSkills,
  ...enMade,
  ...enPaper,
  ...enPaperTools,
  ...enOmr,
  ...enBilling,
  ...enContent,
  ...enMaterials,
  ...enAgentTools,
  ...enAgentLive,
  ...enAgentActions,
  ...enAgentChatMore,
  ...enClassTestWorkflow,
  ...enPwaDemo,
  ...enAiSkills,
  ...enKnowledge,
  ...enQuestionDb,
  ...enPeople,
  ...enUsage,
  ...enOnboarding,
  ...enFlags,
  ...enTestHistory,
  ...enStudy,
  ...enExamSyllabus,
  ...enAiOutputs,
  ...enExamManage,
  ...enPlatformTools,
  ...enAgentFiles,
  ...enForge,
  ...enAdminUi,
  ...enExtras,
  ...enWrittenTests,
  ...enMcqPaper,
} as const;

export type MessageKey = keyof typeof en;
