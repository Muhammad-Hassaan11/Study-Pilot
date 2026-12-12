// Ready-made questions for "Use sample questions" (spec 031, Task 7), by course and week. Each answer is in the slides of that week.
import type { Question } from '../types.ts';

type Sample = Omit<Question, 'id' | 'reviewed'>;
const choice = (text: string, correct: string, options: string[]): Sample => ({ kind: 'choice', text, options, correct, marks: 1 });
const fact = (text: string, correct: 'True' | 'False'): Sample => ({ kind: 'truefalse', text, options: [], correct, marks: 1 });
const short = (text: string, correct: string): Sample => ({ kind: 'short', text, options: [], correct, marks: 2 });

const DECKS: Record<string, Sample[]> = {
  'cs110-t-w13': [
    choice('What does the return type of a function tell you?', 'The kind of value that comes back', ['The name of the function', 'The kind of value that comes back', 'The number of parameters']),
    fact('Without &, a function gets a copy of an int.', 'True'),
    choice('What is (7 + 8) / 2 in C++, where every number is whole?', '7', ['7', '7.5', '8']),
    short('Which word sends a value back to the place of the call?', 'return'),
  ],
  'cs110-t-w14': [
    choice('What is the index of the first value in an array?', '0', ['0', '1', '-1']),
    fact('An array can grow while the program is running.', 'False'),
    choice('An array has 5 values. Which condition visits all of them and stops in time?', 'i < 5', ['i < 4', 'i < 5', 'i <= 5']),
    short('What do we call the number of a value in an array?', 'index'),
  ],
  'cs110-l-w13': [
    choice('What should you write first?', 'The steps in plain words', ['The whole program', 'The last function', 'The steps in plain words']),
    fact('You should run the program after each small step.', 'True'),
    short('What is the average of 0 and 5?', '2.5'),
  ],
  'cs110-l-w14': [
    choice('Which value should the variable for the highest temperature start with?', 'The first value of the array', ['0', 'The first value of the array', '100']),
    fact('The division for the average belongs inside the loop.', 'False'),
    short('Which type do we use for a temperature with a fraction?', 'double'),
  ],
  'it101-w13': [
    choice('Which device joins different networks?', 'A router', ['A switch', 'A router', 'A printer']),
    fact('Wi-Fi and the internet are the same thing.', 'False'),
    choice('What does a DNS server do?', 'It finds the address that belongs to a name', ['It stores your files', 'It makes Wi-Fi faster', 'It finds the address that belongs to a name']),
    short('What do we call the small parts a file is split into when it is sent?', 'packets'),
  ],
  'it101-w14': [
    choice('What helps most to make a password strong?', 'Its length', ['Its length', 'Your name in it', 'Using it everywhere']),
    fact('The padlock in the browser proves that the people behind a site are honest.', 'False'),
    choice('A message says that your account closes today. What do you do?', 'Open the website yourself and look there', ['Use the link at once', 'Open the website yourself and look there', 'Send your password']),
    short('What do we call a second copy of your work in another place?', 'backup'),
  ],
};
export const SAMPLES: Record<string, Question[]> = Object.fromEntries(Object.entries(DECKS)
  .map(([deck, list]) => [deck, list.map((q, i) => ({ ...q, id: `sample-${deck}-${i + 1}`, reviewed: false }))]));
