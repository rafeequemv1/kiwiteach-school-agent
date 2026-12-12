import { describe, expect, it } from 'vitest';
import { usesTools, wantsTools } from '../src/ai/intent';

/** Routing: what goes to the agent (tools, not streamed) and what streams as a plain answer. */

const AGENT = [
  // Making things
  'make a sample test paper',
  'Make a sample test paper on light',
  'make an online exam',
  'Create an online exam for 9A tomorrow at 10',
  'Prepare a unit test for class 10 on electricity',
  'Generate a worksheet on fractions',
  'Set up a test for Friday',
  'publish the optics test as an online exam',
  'Make a 20 question test on optics',
  // Classes and students
  'add Ravi to class 9A',
  'Add Ravi and Sita to 10 B',
  'add these students: Asha, Vikram, Neha',
  'Move Priya to class 8 C',
  'create a class called 9A',
  'Make a new class 7B',
  'list the students in 9B',
  'Ravi ko 9A mein add karo',
  'Ravi ko class 9A mein daal do',
  // Changing tests and exams
  "reschedule tomorrow's test to Friday",
  'Postpone the physics exam to next Monday',
  'cancel the test on Friday',
  'delete the last test',
  'Remove question 3 from the optics test',
  'Replace questions 2 and 5 in my last paper',
  'Rename the test to Unit Test 1',
  'change the mix of the last test to 50% hard',
  'Add 5 more questions to the optics test',
  'release the results of the chemistry exam',
  'hide results until the exam closes',
  'kal wala test friday ko shift karo',
  'last test delete kar do',
  'optics test ka naam badlo',
  // Results and analytics
  "show results of yesterday's exam",
  'Show me the marks of 9A in the last exam',
  'plot class averages',
  'Plot class averages for the last 5 tests',
  'Chart the score distribution of the last exam',
  'compare the performance of 9A and 9B',
  'Who topped the last exam?',
  'kal ke exam ka result dikhao',
  'Class 10 ke kitne students hain?',
  'What is the average score of 9B in the last test?',
  // Materials and reports
  'list study materials for the optics chapter',
  'Show the notes and materials for Cell: The Unit of Life',
  'Report question 4 of the optics test as out of syllabus',
  'flag this question, the figure is wrong',
  'What exams are scheduled this week?',
  'Show my class tests',
  'Plot it',
  'chart this as a pie',
];

const STREAMED = [
  'explain osmosis',
  'Explain photosynthesis simply',
  'What is a question tag?',
  'Explain total internal reflection for class 12 with an everyday example',
  'Newton ka teesra niyam simple bhasha mein samjhao',
  'Make notes on photosynthesis for class 9',
  'Create a lesson plan on fractions',
  'List the differences between mitosis and meiosis',
  'Compare mitosis and meiosis',
  'Plot a graph of y = x^2',
  'Show that the sum of angles of a triangle is 180 degrees',
  'Explain how to calculate the average speed of a car',
  'Explain the strong nuclear force',
  'Why is the sky blue?',
  'Draw a ray diagram for a convex lens for class 10',
  'Write a short poem about the monsoon',
  'What is the difference between speed and velocity?',
  'Prakash sansleshan kya hai?',
];

describe('intent routing', () => {
  it('sends requests to do something in the app or about school data to the agent', () => {
    for (const q of AGENT) expect(wantsTools(q), q).toBe(true);
  });

  it('keeps plain teaching questions streamed', () => {
    for (const q of STREAMED) expect(wantsTools(q), q).toBe(false);
  });

  it('keeps short follow-ups with the agent and drawn formats out of it', () => {
    expect(usesTools('Friday 10 am', 'answer', "reschedule tomorrow's test")).toBe(true);
    expect(usesTools('the second one', 'answer', 'delete the last test')).toBe(true);
    expect(usesTools('explain osmosis', 'answer', 'explain diffusion')).toBe(false);
    expect(usesTools('make an online exam', 'slides')).toBe(false);
    expect(usesTools('anything this week', 'calendar')).toBe(true);
  });
});
