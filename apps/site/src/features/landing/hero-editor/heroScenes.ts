/**
 * What the home page's editor preview plays: one teacher request per thing
 * the KiwiTeach AI chat makes, in the order of the app's right-panel tabs
 * (apps/web/src/features/ai-chat/agent/right-pane.tsx). Tab names, icons and
 * card lines use the app's own labels (en-ai-skills.ts, en-agent.ts).
 */

/** The app's right-panel tabs: Paper, the made kinds (ai-formats.ts), Calendar and Saved. */
export type PaneTab =
  | 'paper'
  | 'slides'
  | 'mindmap'
  | 'flashcards'
  | 'lessonplan'
  | 'descriptive'
  | 'calendar'
  | 'saved';

export const PANE_TABS: { id: PaneTab; label: string; hint: string; icon: string }[] = [
  { id: 'paper', label: 'Paper', hint: 'Question paper preview', icon: 'paper' },
  { id: 'slides', label: 'Slides', hint: 'Presentation slides', icon: 'presentation' },
  { id: 'mindmap', label: 'Mindmap', hint: 'Chapter mindmap', icon: 'mindmap' },
  { id: 'flashcards', label: 'Cards', hint: 'Flash card deck', icon: 'flashcards' },
  { id: 'lessonplan', label: 'Lesson', hint: 'Lesson plan', icon: 'lessonplan' },
  { id: 'descriptive', label: 'Written', hint: 'Descriptive paper', icon: 'descriptive' },
  { id: 'calendar', label: 'Calendar', hint: 'Tests and exams by date', icon: 'calendar' },
  { id: 'saved', label: 'Saved', hint: 'Slides, mind maps and charts you made', icon: 'saved' },
];

export type ArtifactId =
  | 'mcq'
  | 'answerKey'
  | 'written'
  | 'slides'
  | 'mindmap'
  | 'flashcards'
  | 'lesson'
  | 'calendar'
  | 'saved';

export interface HeroScene {
  artifact: ArtifactId;
  tab: PaneTab;
  prompt: string;
  reply: string;
  /** The card under the reply that opens the made thing in the panel (as made-card.tsx). */
  card?: { icon: string; title: string; line: string };
}

/** The day the calendar scene schedules its test: the first Friday on or after the 15th of this month. */
export function scheduledDay(now = new Date()) {
  const day = new Date(now.getFullYear(), now.getMonth(), 15);
  while (day.getDay() !== 5) day.setDate(day.getDate() + 1);
  return day;
}

const dayLabel = (d: Date) =>
  d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

export function heroScenes(now = new Date()): HeroScene[] {
  return [
    {
      artifact: 'mcq',
      tab: 'paper',
      prompt: 'Make a 10-minute NEET practice paper on Laws of Motion for Batch B2',
      reply: 'Here is an 8-question NEET paper on Laws of Motion, 4 marks each, two columns on A4.',
      card: {
        icon: 'mcq',
        title: 'Laws of Motion · NEET practice',
        line: '8 questions · 32 marks',
      },
    },
    {
      artifact: 'answerKey',
      tab: 'paper',
      prompt: 'Add the answer key and save it as a class test',
      reply:
        'Answer key added on page 2. Saved to Class Tests as “Laws of Motion · NEET practice”, 8 questions.',
    },
    {
      artifact: 'written',
      tab: 'descriptive',
      prompt: 'Subjective test on light for Class 10, 12 marks',
      reply: 'A descriptive paper in three sections, with the marks for each question.',
      card: {
        icon: 'descriptive',
        title: 'Light – Reflection and Refraction',
        line: '4 questions · 12 marks',
      },
    },
    {
      artifact: 'slides',
      tab: 'slides',
      prompt: '8-slide presentation on photosynthesis',
      reply: 'Eight slides, from the light reactions to the Calvin cycle, with a diagram slide.',
      card: { icon: 'presentation', title: 'Photosynthesis in Higher Plants', line: '8 slides' },
    },
    {
      artifact: 'mindmap',
      tab: 'mindmap',
      prompt: '@mindmap Cell: The Unit of Life',
      reply: 'The chapter as a mind map: cell theory, the two cell types and the organelles.',
      card: { icon: 'mindmap', title: 'Cell: The Unit of Life', line: 'Mind map' },
    },
    {
      artifact: 'flashcards',
      tab: 'flashcards',
      prompt: '12 flash cards on osmosis',
      reply: 'Twelve cards on osmosis and water potential. Tap a card to flip it.',
      card: { icon: 'flashcards', title: 'Osmosis and Water Potential', line: '12 cards' },
    },
    {
      artifact: 'lesson',
      tab: 'lessonplan',
      prompt: '40-minute lesson plan on atoms for Class 9',
      reply: 'A 40-minute plan with objectives, a sealed-flask demo and an exit ticket.',
      card: { icon: 'lessonplan', title: 'Atoms and Molecules', line: '40-minute lesson' },
    },
    {
      artifact: 'calendar',
      tab: 'calendar',
      prompt: 'Schedule the Laws of Motion test for Batch B2 on Friday at 10 am',
      reply: `Scheduled for ${dayLabel(scheduledDay(now))}, 10:00, Batch B2. It is on the school calendar.`,
    },
    {
      artifact: 'saved',
      tab: 'saved',
      prompt: 'Where are the slides and mind maps I made?',
      reply: 'Everything you make is kept in Saved, ready to open, edit or present again.',
    },
  ];
}

/** Each scene's time on screen; nine scenes make a loop just under 20 seconds. */
export const SCENE_MS = 2200;
