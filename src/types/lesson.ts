export type SubjectId =
  | 'arabic'
  | 'english'
  | 'history'
  | 'physics'
  | 'math'
  | 'biology'
  | 'programming'
  | 'chemistry'
  | 'accounting'
  | 'business'
  | 'psychology'
  | 'geography'
  | 'french'
  | 'financial-literacy'
  | 'religion'
  | 'national-education'
  | 'science';

export type TrackId = 'core' | 'medicine' | 'engineering' | 'business' | 'arts' | 'non-graded';

export type CurriculumTerm = 'term1' | 'term2' | 'full';

export type SimulationKind =
  | 'parabola'
  | 'ratio'
  | 'ohms-law'
  | 'projectile'
  | 'plant-transport'
  | 'binary-search';

export type TeacherMode = 'explain' | 'socratic' | 'exam' | 'summary';

export interface ExplanationStep {
  title: string;
  body: string;
  keyTakeaway?: string;
}

export interface FormulaItem {
  label: string;
  expression: string;
  note: string;
}

export interface WorkedExample {
  problem: string;
  given: string[];
  steps: string[];
  answer: string;
}

export interface FlashcardItem {
  front: string;
  back: string;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface Lesson {
  id: string;
  title: string;
  subtitle: string;
  subject: SubjectId;
  track?: TrackId;
  unit?: string;
  term?: CurriculumTerm;
  level: string;
  durationMinutes: number;
  image?: string;
  simulation?: SimulationKind;
  summary: string;
  objectives: string[];
  steps: ExplanationStep[];
  formulas: FormulaItem[];
  example: WorkedExample;
  flashcards: FlashcardItem[];
  quiz: QuizQuestion[];
  isCustom?: boolean;
  createdAt?: string;
}

export interface SubjectMeta {
  id: SubjectId;
  name: string;
  track: TrackId;
  trackLabel: string;
  description: string;
  accentText: string;
  accentBg: string;
  units: {
    title: string;
    term?: CurriculumTerm;
    lessons: {
      id: string;
      title: string;
      summary: string;
      durationMinutes: number;
      simulation?: SimulationKind;
      image?: string;
    }[];
  }[];
}

export interface TrackMeta {
  id: TrackId;
  name: string;
  subtitle: string;
}

export type AppView = 'home' | 'teacher' | 'subjects' | 'lab' | 'my-lessons' | 'lesson' | 'create';
