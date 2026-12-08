export type ProblemCategory = 'CAMPUS_MAIN_ISSUES' | 'ACADEMIC_PROBLEMS';
export type UrgencyMode = 'PANIC_MODE' | 'DEEP_DIVE' | 'QUICK_FIX';
export type PreferredLanguage = 'EN' | 'HI' | 'HINGLISH';
export type CampusStatus = 'DRAFTED' | 'SENT' | 'RESOLVED';
export type OrbState = 'idle' | 'thinking' | 'solved';

export interface StudentContext {
  branch: string;
  semester: string;
  roll_no: string;
  hostel_block: string;
  preferred_language: PreferredLanguage;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  branch: string;
  semester: string;
  roll_no: string;
  hostel_block: string;
  preferred_language: PreferredLanguage;
  created_at: string;
}

export interface JargonItem {
  term: string;
  explanation: string;
}

export interface StudyChecklistItem {
  id: string;
  task: string;
  completed: boolean;
}

export interface FlashcardItem {
  front: string;
  back: string;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correct_index: number;
  explanation: string;
}

export interface AcademicStructuredSolution {
  normalized_topic: string;
  solution_markdown: string;
  jargon_glossary: JargonItem[];
  study_checklist: StudyChecklistItem[];
  flashcards: FlashcardItem[];
  quiz: QuizQuestion[];
  whatsapp_summary: string;
  reasoning_summary: string;
  generation_mode?: 'gemini' | 'demo_fallback';
}

export interface ActionStep {
  step_number: number;
  authority: string;
  action: string;
  estimated_time: string;
}

export interface EmailDraft {
  subject: string;
  recipient_suggestion: string;
  body: string;
}

export interface CampusStructuredSolution {
  normalized_topic: string;
  action_steps: ActionStep[];
  email_draft: EmailDraft;
  whatsapp_summary: string;
  reasoning_summary: string;
  generation_mode?: 'gemini' | 'demo_fallback';
}

export type StructuredSolution = AcademicStructuredSolution | CampusStructuredSolution;

export interface ProblemRecord {
  id: string;
  user_id: string | null;
  category: ProblemCategory;
  urgency_mode: UrgencyMode;
  language: PreferredLanguage;
  description: string;
  image_url: string | null;
  structured_solution: StructuredSolution;
  checklist_progress: Record<string, boolean>;
  status: CampusStatus;
  normalized_topic: string;
  created_at: string;
  updated_at: string;
}

export interface TrendingTopicItem {
  topic: string;
  category: ProblemCategory;
  count: number;
  sample_prompt: string;
}
