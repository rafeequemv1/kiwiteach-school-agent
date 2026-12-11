/** Skills and memory for the AI chat. Spread into en.ts. */
export const enSkills = {
  'skills.intro':
    'Skills are instructions you write once and switch on in any chat. Memory notes are things the assistant keeps in mind in every chat. Only you can see them.',
  'skills.yours': 'Your skills',
  'skills.none': 'You have no skills yet. Write one, or start with some examples you can edit.',
  'skills.addStarters': 'Add example skills',
  'skills.new': 'New skill',
  'skills.edit': 'Edit skill',
  'skills.name': 'Name',
  'skills.instructions': 'Instructions for the assistant',
  'skills.instructionsHint':
    'Say what the answer should look like, e.g. the order of sections, length, or your school’s format.',
  'skills.save': 'Save skill',
  'skills.add': 'Add skill',
  'skills.editOne': 'Edit',
  'skills.deleteOne': 'Delete',
  'skills.deleteConfirm': 'Delete {name}?',
  'skills.saved': 'Skill saved.',
  'skills.memory': 'Memory',
  'skills.memoryHint':
    'Short facts about you and your classes, e.g. “I teach Class 9 and 10 Science (CBSE) in Kochi.” Up to 30 notes.',
  'skills.memoryNone': 'No notes yet.',
  'skills.note': 'New note',
  'skills.remember': 'Remember',
  'skills.forget': 'Forget',
  'skills.forgetFor': 'Forget: {note}',
  'chat.skill': 'Skill',
  'chat.noSkill': 'No skill',
  'chat.manageSkills': 'Manage skills',
  'error.skill_not_found': 'That skill no longer exists. Pick another one.',
  'error.skill_limit': 'You can keep up to 30 skills. Delete one first.',
  'error.memory_limit': 'You can keep up to 30 notes. Forget one first.',
  'error.memory_not_found': 'That note is already gone.',
} as const;

/** Example skills a teacher can add with one click and then edit. */
export const STARTER_SKILLS = [
  {
    name: 'Lesson plan',
    instructions:
      'Write lesson plans for one 40-minute period unless I say otherwise, in this order: learning outcomes (linked to the NCERT chapter), materials, warm-up (5 minutes), main activity, check for understanding, homework.',
  },
  {
    name: 'Worksheet',
    instructions:
      'Make printable worksheets: a heading with blanks for name, class and date; questions from easy to hard, mixing fill in the blanks, short answers and one higher-order question; the answer key at the end, on its own.',
  },
  {
    name: 'Explain simply',
    instructions:
      'Explain for students who find the topic hard: everyday Indian examples, short sentences and one idea at a time. End with three quick check questions and their answers.',
  },
  {
    name: 'CBSE question paper',
    instructions:
      'Write questions in the CBSE board pattern for the class I name: sections by marks (1, 2, 3 and 5 marks), including competency-based and case-based questions, marks in brackets after each question, and a marking scheme at the end.',
  },
];
