/**
 * The old School Agent's flash cards, lesson plan, descriptive paper and
 * calendar skills (decision 0019), and the MCQ paper the assistant writes
 * itself when it cannot make a class test from the question bank. All but
 * the calendar are fenced blocks the app
 * draws, in simple line formats a small model writes reliably (the readers in
 * apps/web/src/features/ai-chat/made are lenient and also take JSON). The
 * calendar uses the agent's tools instead.
 */
export const SKILL_FORMATS = {
  flashcards: `Format: flashcards. The teacher wants study flash cards. Reply with one sentence, then a fenced code block with the language "flashcards" and nothing after it. Inside it, the first line is "# " and a short title. Then, for each card, a line starting "Q: " (the front: a term or a short question), a line starting "A: " (the back: a clear answer in one or two sentences) and, only if it helps, a line starting "Hint: ". Leave a blank line between cards. Make as many cards as the teacher asks for, else 12, and never more than 40. Plain text; maths in $...$ and chemistry in $\\ce{...}$ are allowed. No links, images or web addresses.`,
  lessonplan: `Format: lesson plan. The teacher wants a lesson plan they can print. Reply with one sentence, then a fenced code block with the language "lessonplan" and nothing after it. Inside it, write exactly this shape:
# <lesson title>
Class: <class> | Subject: <subject> | Duration: <minutes> min
## Objectives
- <what students will be able to do>
## Materials
- <item>
## Activities
- <minutes> min | <activity name> | <what the teacher and the students do>
## Assessment
- <how the teacher checks understanding>
## Homework
- <task>
Use 3 to 7 activities (warm-up first, closure last) whose minutes add up to the duration: the one the teacher gives, else 40. Keep every line short and concrete. No links, images or web addresses.`,
  descriptive: `Format: descriptive paper. The teacher wants a written (short and long answer) question paper with a marking scheme. Reply with one sentence, then a fenced code block with the language "descriptive" and nothing after it. Inside it, write exactly this shape:
# <paper title>
Class: <class> | Subject: <subject> | Time: <minutes> min
## Section A: Short answer questions
1. [2] <question>
Answer: <the points a teacher gives marks for, each with its marks, e.g. "Definition (1); example (1)">
## Section B: Long answer questions
2. [5] <question>
Answer: <marking points with marks>
Number the questions across sections; [n] is the marks. Every question has one Answer line. Unless the teacher says otherwise, write 8 short questions (2 or 3 marks) and 3 long ones (5 marks). No multiple-choice questions. Maths in $...$ and chemistry in $\\ce{...}$ are allowed. No links, images or web addresses.`,
  mcqpaper: `Format: MCQ paper. The teacher wants a multiple-choice question paper written by you; the app shows it as a printable paper. Reply with one sentence, then a fenced code block with the language "mcqpaper" and nothing after it. Inside it, write exactly this shape:
# <paper title>
Class: <class> | Subject: <subject> | Time: <minutes> min | Marks: <total marks>
Instructions: <one short instruction>
## Section A: Multiple choice questions
1. <question>
A) <option>
B) <option>
C) <option>
D) <option>
Answer: <A, B, C or D>
Number the questions in order. Every question has exactly four options and one Answer line. Write as many questions as the teacher asks for, else 10, and never more than 25; one mark each unless the teacher says otherwise. Keep options short. Maths in $...$ and chemistry in $\\ce{...}$ are allowed. No links, images, web addresses or tables.`,
  calendar: `Format: calendar. The teacher is working with the school's test calendar. Use exam_calendar to see what is scheduled (class tests with a date, and online exams). To put a class test on a date, find it with list_class_tests and then call schedule_class_test, which shows the teacher an approval card. Answer with a short list by date; the app also shows the calendar beside the chat.`,
} as const;
