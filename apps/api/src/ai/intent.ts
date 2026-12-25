/**
 * Whether a question is about the school's own data or asks to do something
 * in the app, so the model is offered tools. Tools cost tokens and time, so
 * a plain teaching question ("explain osmosis") gets a plain answer; a
 * question that names the school's things (tests, exams, classes, students,
 * results, the bank) or asks to make, change or show one goes through the
 * agent loop, where the model still decides whether to call a tool. English
 * and common Hinglish words, like the old app's intent check.
 */
const SCHOOL_DATA =
  /\b(question ?bank|bank|chapters?|class ?tests?|tests?|papers?|online ?exams?|exams?|calendar|schedul\w*|publish\w*|classes|sections?|students?|roll ?(no|number)s?|results?|scores?|marks|accuracy|weak(est)?|strong(est)?|toppers?|average|performance|attendance|participation|analytics|stats|statistics|folders?|omr|remember|how many|kitne|kitna|banao|bana ?do|dikhao|dikha ?do|batao|bata ?do|kaun|kab)\b/i;

/** Asking for questions or a paper: the agent makes it from the school's question bank. */
const QUESTION_SET =
  /\b\d+\s*(questions?|qs|mcqs?)\b|\b(mcqs?|quiz\w*|worksheets?|question ?sets?)\b|\b(neet|jee|iiser|iat)\b[^.?!]{0,40}\bquestions?\b|\bquestions?\b[^.?!]{0,40}\b(neet|jee|iiser|iat|data ?base)\b/i;

/** "Show me hard questions from…", "how is Ravi doing", "do we have…": the school's own data. */
const OWN_DATA =
  /\b(show|find|search|list|pull|get)\b[^.?!]{0,30}\bquestions?\b|\bhow (is|are)\b[^.?!]{0,40}\bdoing\b|\b(do we have|our school|my school|my class(es)?|my students|hamare|hamari|mere|meri)\b/i;

/** Doing something in the app: make, change, remove, show, plot… */
const VERBS =
  'make|create|build|generate|prepare|set ?up|add|enrol\\w*|enroll\\w*|put|move|assign|schedule|reschedule|postpone|prepone|shift|cancel|publish|unpublish|release|hide|delete|remove|drop|rename|edit|change|update|modify|replace|swap|duplicate|copy|plot|chart|graph|draw|compare|list|show|display|find|get|open|view|check|report|flag|give me|send|share|conduct|take';
/** The school's things a teacher acts on ("class 10" alone is a grade, not one of them). */
const OBJECTS =
  'tests?|exams?|papers?|quiz\\w*|worksheets?|class(es)?(?!\\s*\\d+\\b)|sections?|students?|roster|results?|marks|scores?|grades|ranks?|toppers?|chapters?|materials?|study materials?|questions?|question ?bank|calendar|timetable|schedule|averages?|performance|attendance|participation|progress|trends?|analytics|join ?codes?';
/** Hinglish verbs that follow their object: "Optics ka paper banao", "test cancel kar do". */
const HINDI_VERBS =
  'banao|bana ?do|banaiye|banana|dikhao|dikha ?do|dikhaiye|batao|bata ?do|karo|kar ?do|kariye|hatao|hata ?do|badlo|badal ?do|daalo|daal ?do|jodo|jod ?do|bhejo|bhej ?do|rakho|rakh ?do|nikalo|nikal ?do';

const ACTION_THEN_OBJECT = new RegExp(`\\b(${VERBS})\\b[^.?!]{0,60}?\\b(${OBJECTS})\\b`, 'i');
const OBJECT_THEN_HINDI = new RegExp(`\\b(${OBJECTS})\\b[^.?!]{0,60}?\\b(${HINDI_VERBS})\\b`, 'i');
/** A class by its name, like 9A or 10 B (capital section letter). */
const CLASS_NAME = /\b(1[0-2]|[1-9])\s?-?[A-H]\b/;
const ACTION_WORD = new RegExp(`\\b(${VERBS}|${HINDI_VERBS})\\b`, 'i');
/** "Add Ravi to class 10 B", "Ravi ko 9A mein daalo". */
const INTO_CLASS =
  /\b(add|move|put|enrol\w*|enroll\w*|shift)\b[^.?!]{0,40}\b(to|in|into)\s+(class|section)\b|\bmein\b[^.?!]{0,20}\b(add|daalo|daal ?do|jodo|jod ?do)\b/i;

/** "Plot it", "chart this": a chart of something the chat already read. */
const CHART_IT = /\b(plot|chart|graph)\s+(it|this|that|these|them|those)\b/i;

/** A teaching question: explain, define, why… */
const TEACHING =
  /^\s*(please\s+)?(explain|define|describe|derive|prove|solve|summari[sz]e|why|what (is|are|was|were|does|do)|how (does|do|is|are) (a|an|the)\b|differentiate|difference between|tell me about|teach)\b|\b(samjhao|samjha ?do|kya hai|kya hota|kyun)\b/i;
/** Words that make even a teaching-shaped question about the school's own data. */
const STRONG_DATA =
  /\b(students?|class ?tests?|online ?exams?|my tests?|our tests?|results?|marks|scores?|toppers?|calendar|roll ?(no|number)s?|question ?bank|scheduled|my|our)\b|\b(the|this|that|last|next|latest|today's|tomorrow's|yesterday's) (class |online |unit )?(tests?|exams?|papers?)\b|\b(tests?|exams?|papers?) (called|named)\b/i;

export function wantsTools(question: string): boolean {
  if (QUESTION_SET.test(question) || OWN_DATA.test(question)) return true;
  if (ACTION_THEN_OBJECT.test(question) || OBJECT_THEN_HINDI.test(question)) return true;
  if (INTO_CLASS.test(question) || CHART_IT.test(question)) return true;
  if (CLASS_NAME.test(question) && ACTION_WORD.test(question)) return true;
  if (TEACHING.test(question) && !STRONG_DATA.test(question)) return false;
  return SCHOOL_DATA.test(question);
}

/** "Make it 20", "rename this", "that exam", "move it": a change to something the chat made. */
const REFERS = /\b(it|this|that|these|them|those)\b|\bthe (tests?|exams?|papers?|quiz)\b/i;

/** A short reply ("biology, any 10") to a request that went to the agent stays with the agent. */
const FOLLOW_UP_WORDS = 12;

/**
 * Whether this answer goes through the agent loop: the calendar always does
 * (its skill is the calendar tools), drawn formats never do, and an ordinary
 * answer when the question is about the school's data.
 */
export function usesTools(
  question: string,
  format: string = 'answer',
  previousQuestion?: string,
  /** Names of the teacher's MCP servers and tools: a question naming one goes to the agent. */
  mcpWords: string[] = [],
  chat: {
    /** The chat's last answer used tools (it has steps or cards). */
    afterAgent?: boolean;
    /** The chat made or changed a test or exam, or an approved MCP result is waiting. */
    recent?: boolean;
  } = {},
): boolean {
  if (format === 'calendar') return true;
  if (format !== 'answer') return false;
  if (wantsTools(question)) return true;
  const lower = question.toLowerCase();
  if (mcpWords.some((w) => w.length >= 3 && lower.includes(w))) return true;
  const short = question.trim().split(/\s+/).length <= FOLLOW_UP_WORDS;
  if (!short) return false;
  if (chat.afterAgent && !TEACHING.test(question)) return true;
  if ((chat.recent || chat.afterAgent) && REFERS.test(question)) return true;
  return previousQuestion !== undefined && wantsTools(previousQuestion);
}

/** Now in Indian time, e.g. "2026-12-11 15:04 (Fri)", for the agent's prompt. */
export function istNow(at = Date.now()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hour12: false,
  }).formatToParts(new Date(at));
  const p = (type: Intl.DateTimeFormatPartTypes) => parts.find((x) => x.type === type)?.value;
  return `${p('year')}-${p('month')}-${p('day')} ${p('hour')}:${p('minute')} (${p('weekday')})`;
}

/** What a teacher's own skill makes, read from its name (and, failing that, its instructions). */
export type SkillKind = 'lessonplan' | 'flashcards' | 'slides' | 'mindmap' | 'descriptive' | 'mcq';
const SKILL_KINDS: [RegExp, SkillKind][] = [
  [/\blesson ?plans?\b/i, 'lessonplan'],
  [/\bflash ?cards?\b/i, 'flashcards'],
  [/\b(slides?|slide ?deck|presentations?|ppt)\b/i, 'slides'],
  [/\bmind ?maps?\b/i, 'mindmap'],
  [/\b(mcqs?|multiple[- ]choice|objective|quiz\w*|neet|jee)\b/i, 'mcq'],
  [
    /\b(question ?papers?|test ?papers?|sample ?papers?|worksheets?|descriptive|subjective|written|board pattern|short answer|long answer)\b/i,
    'descriptive',
  ],
];

/**
 * An installed skill that asks for one of the app's drawn outputs (a lesson
 * plan, a paper, slides…) answers in that format, so it opens in the side
 * panel; an MCQ skill makes a class test through the agent.
 */
export function skillKind(skill: { name: string; instructions: string }): SkillKind | null {
  for (const text of [skill.name, skill.instructions]) {
    for (const [re, kind] of SKILL_KINDS) if (re.test(text)) return kind;
  }
  return null;
}
