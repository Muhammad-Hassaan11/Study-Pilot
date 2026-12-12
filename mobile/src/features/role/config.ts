// Everything the role changes (spec 032, REQ-ROLE-001). Pure. Screens read this; they never compare the role themselves.
// For now it holds the first-run questions. Tabs, More and the Overview sections join it with Tasks 3 to 6.
import type { Role } from '../foundation/model.ts';

/** `id` is what the account stores; the words can change later. */
export type Option = { id: string; emoji: string; title: string; detail: string };
export type Topic = { id: string; emoji: string; title: string };
export type RoleConfig = { label: string; emoji: string; detail: string; question: string; hint: string; contexts: Option[]; boxes: Option[] };

const option = (id: string, emoji: string, title: string, detail: string): Option => ({ id, emoji, title, detail });

export const DEFAULT_ROLE: Role = 'student';
export const roleConfigs: Record<Role, RoleConfig> = {
  student: {
    label: 'Student', emoji: '🎓', detail: 'Classes, deadlines, exams',
    question: 'Where do you study?', hint: 'Tap your level to continue.',
    contexts: [
      option('university', '🏫', 'University', 'Bachelor’s, Master’s, PhD'), option('college', '📘', 'College', 'Intermediate, A-Levels'),
      option('school', '🏠', 'School', 'Matric, O-Levels'), option('online', '🧑‍💻', 'Online / self-learning', 'Courses, bootcamps'),
    ],
    boxes: [
      option('classes', '📚', 'Stay on top of classes', 'Timetable & deadlines'), option('money', '👛', 'Manage money', 'Hisaab & budgets'),
      option('wellness', '🏃', 'Fitness & wellness', 'Runs, workouts'), option('clubs', '👥', 'Clubs & friends', 'Events, rooms'),
      option('career', '💼', 'Career & jobs', 'Applications, CV'), option('journal', '📝', 'Journaling', 'Daily reflection'),
    ],
  },
  teacher: {
    label: 'Teacher / Lecturer', emoji: '👩‍🏫', detail: 'Classes, meetings, conferences',
    question: 'Where do you teach?', hint: 'Tap one to continue.',
    contexts: [
      option('university', '🏛️', 'University', 'Lecturer, Professor'), option('college', '📘', 'College', 'Intermediate, A-Levels'),
      option('school', '🏠', 'School', 'Primary to Matric'), option('online', '🧑‍💻', 'Online / tutoring', 'Academies, private'),
    ],
    boxes: [
      option('classes', '🗓️', 'Classes & timetable', 'Lectures, rooms'), option('attendance', '✅', 'Attendance', 'QR check-in'),
      option('meetings', '🤝', 'Meetings', 'Agenda, action items'), option('conferences', '🎤', 'Conferences & papers', 'Deadlines, status'),
      option('office-hours', '⏰', 'Office hours', 'Student bookings'), option('money', '👛', 'Money', 'Expenses, reimbursements'),
    ],
  },
  professional: {
    label: 'Working professional', emoji: '💼', detail: 'Work, growth, money',
    question: 'What kind of work do you do?', hint: 'Tap one to continue.',
    contexts: [
      option('tech', '💻', 'Tech & software', 'Dev, product, data'), option('design', '🎨', 'Design & creative', 'UI, media, content'),
      option('business', '📈', 'Business & sales', 'Marketing, management'), option('finance', '🏦', 'Finance & accounting', 'Banking, audit'),
      option('healthcare', '🩺', 'Healthcare', 'Doctors, nurses, pharma'), option('freelance', '🧰', 'Freelance / own business', 'Clients, side hustle'),
    ],
    boxes: [
      option('projects', '✅', 'Projects & tasks', 'Plan your work'), option('meetings', '🤝', 'Meetings', 'Notes, follow-ups'),
      option('career', '📈', 'Career growth', 'Skills, certificates'), option('money', '👛', 'Money', 'Budgets, invoices'),
      option('wellness', '🏃', 'Fitness & wellness', 'Breaks, workouts'), option('networking', '🧑‍🤝‍🧑', 'Networking', 'Contacts, events'),
    ],
  },
};

// Their ids start with "topic-", so a topic never counts as one of a role's boxes ("Business" is also a kind of work).
const topic = (emoji: string, title: string): Topic => ({ id: `topic-${title.toLowerCase().replace(/ /g, '-')}`, emoji, title });
export const topics: Topic[] = [
  topic('💻', 'Coding'), topic('🤖', 'AI'), topic('🎨', 'Design'), topic('📈', 'Business'), topic('⚽', 'Sports'), topic('🎮', 'Gaming'),
  topic('📷', 'Photography'), topic('🎵', 'Music'), topic('✈️', 'Travel'), topic('📖', 'Reading'), topic('🧪', 'Research'), topic('🎤', 'Public speaking'),
];

export const configFor = (role: Role | null | undefined): RoleConfig => roleConfigs[role ?? DEFAULT_ROLE];
