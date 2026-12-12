/**
 * Whether a question is about the school's own data, so the model is offered
 * tools. Tool steps are not streamed, so a plain teaching question ("explain
 * osmosis") keeps the streamed answer; a question that names the school's
 * things (tests, exams, classes, students, the bank) goes through the agent
 * loop, where the model still decides whether to call a tool. English and
 * common Hinglish words, like the old app's intent check.
 */
const SCHOOL_DATA =
  /\b(question ?bank|bank|chapters?|class ?tests?|tests?|papers?|online ?exams?|exams?|calendar|schedul\w*|publish\w*|classes|sections?|students?|roll ?(no|number)s?|reports?|results?|scores?|marks|accuracy|weak(est)?|strong(est)?|toppers?|average|performance|charts?|graphs?|plot|plots|pie ?charts?|trends?|attendance|participation|distribution|analytics|statistics|stats|usage|revis\w+|how many|kitne|kitna|banao|bana ?do|dikhao|dikha ?do|batao|bata ?do|kaun|kab)\b/i;

/** Asking for questions or a paper: the agent makes it from the school's question bank. */
const QUESTION_SET =
  /\b\d+\s*(questions?|qs|mcqs?)\b|\b(mcqs?|quiz\w*|worksheets?|question ?sets?)\b|\b(neet|jee)\b[^.?!]{0,40}\bquestions?\b|\bquestions?\b[^.?!]{0,40}\b(neet|jee)\b/i;

/** "Show me hard questions from…", "how is Ravi doing", "do we have…": the school's own data. */
const OWN_DATA =
  /\b(show|find|search|list|pull|get)\b[^.?!]{0,30}\bquestions?\b|\bhow (is|are)\b[^.?!]{0,40}\bdoing\b|\b(do we have|our school|my school|hamare|hamari|mere)\b/i;

export function wantsTools(question: string): boolean {
  return SCHOOL_DATA.test(question) || OWN_DATA.test(question) || QUESTION_SET.test(question);
}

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
): boolean {
  if (format === 'calendar') return true;
  if (format !== 'answer') return false;
  if (wantsTools(question)) return true;
  const lower = question.toLowerCase();
  if (mcpWords.some((w) => w.length >= 3 && lower.includes(w))) return true;
  const short = question.trim().split(/\s+/).length <= FOLLOW_UP_WORDS;
  return short && previousQuestion !== undefined && wantsTools(previousQuestion);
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
