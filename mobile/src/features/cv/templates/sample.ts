import type { Cv, CvEntry } from '../model.ts';

// A made-up student used only in the template carousel, so every design shows a full page before
// the student has typed anything. Anything the student has filled in replaces the sample. Never printed.
const e = (id: string, title: string, subtitle: string, dates: string, location: string, bullets: string[]): CvEntry => ({ id: `sample-${id}`, title, subtitle, dates, location, bullets });
const SAMPLE = {
  name: 'Zara Qureshi', headline: 'BS Software Engineering student', email: 'zara.qureshi@mail.com', phone: '+92 321 5550142', location: 'Islamabad, Pakistan', linkedin: 'https://linkedin.com/in/zara-qureshi', github: 'https://github.com/zaraq',
  summary: 'Final-year software engineering student who enjoys building simple, useful mobile apps. Led a five-person team project and likes turning feedback into clear improvements.',
  education: [{ ...e('e1', 'BS Software Engineering', 'Riverside Institute of Technology', '', '', ['Final year project: campus bus tracker']), start: { y: 2022, m: 9 }, current: true, expected: { y: 2026, m: 6 }, grade: '3.7 / 4.0' }, e('e2', 'FSc Pre-Engineering', 'Cedar College', '2020 – 2022', 'Islamabad', ['A grade'])],
  experience: [e('x1', 'Mobile Developer Intern', 'Brightpath Labs', 'Jun 2025 – Aug 2025', 'Remote', ['Built two screens of a React Native shopping app', 'Fixed 30 bugs reported by testers in the first month']), e('x2', 'Lab Assistant', 'Riverside Institute of Technology', '2024 – 2025', 'Islamabad', ['Helped 40 first-year students in weekly programming labs'])],
  projects: [{ ...e('p1', 'Campus Bus Tracker', '', '', '', ['Live bus locations for 2,000 students', 'Shows the next bus and how full it is']), tech: ['Flutter', 'Firebase', 'Google Maps'], live: { on: true, url: 'https://busapp.example.com' }, repo: { on: true, url: 'https://github.com/zaraq/bus-tracker' } }, { ...e('p2', 'Recipe Finder', '', '', '', ['Search recipes by the ingredients you already have']), tech: ['React', 'TypeScript'] }],
  certificates: [e('c1', 'Introduction to UX Design', 'Online course', '2024', '', [])],
  awards: [e('a1', 'Best Project, Software Expo', 'Riverside Institute of Technology', '2025', '', [])],
  skills: ['Kotlin', 'React Native', 'TypeScript', 'Firebase', 'SQL', 'Git', 'Figma'],
  languages: [{ id: 'sample-l1', name: 'Urdu', level: 'native' as const }, { id: 'sample-l2', name: 'English', level: 'fluent' as const }],
  interests: ['Photography', 'Hiking'],
};
// An illustrated stand-in photo for templates shown with the photo on before a photo is picked.
export const SAMPLE_PHOTO = `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#E9DCCF"/><circle cx="50" cy="40" r="19" fill="#C99B7A"/><path d="M31 36a19 19 0 0 1 38 0c0-14-8-22-19-22s-19 8-19 22z" fill="#3A2A22"/><path d="M14 100c2-22 18-32 36-32s34 10 36 32z" fill="#2F6B4F"/></svg>')}`;

export function withSample(cv: Cv): Cv {
  const text = (mine: string, sample: string) => mine.trim() ? mine : sample;
  const list = <T>(mine: T[], sample: T[]) => mine.length ? mine : sample;
  return {
    ...cv, name: text(cv.name, SAMPLE.name), headline: text(cv.headline, SAMPLE.headline), email: text(cv.email, SAMPLE.email), phone: text(cv.phone, SAMPLE.phone),
    location: text(cv.location, SAMPLE.location), linkedin: text(cv.linkedin, SAMPLE.linkedin), github: text(cv.github, SAMPLE.github), summary: text(cv.summary, SAMPLE.summary),
    education: list(cv.education, SAMPLE.education), experience: list(cv.experience, SAMPLE.experience), projects: list(cv.projects, SAMPLE.projects),
    certificates: list(cv.certificates, SAMPLE.certificates), awards: list(cv.awards, SAMPLE.awards), skills: list(cv.skills, SAMPLE.skills),
    languages: list(cv.languages, SAMPLE.languages), interests: list(cv.interests, SAMPLE.interests),
  };
}
