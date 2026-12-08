import { z } from 'zod';

export const problemCategoryEnum = z.enum(['CAMPUS_MAIN_ISSUES', 'ACADEMIC_PROBLEMS']);
export const urgencyModeEnum = z.enum(['PANIC_MODE', 'DEEP_DIVE', 'QUICK_FIX']);
export const preferredLanguageEnum = z.enum(['EN', 'HI', 'HINGLISH']);
export const campusStatusEnum = z.enum(['DRAFTED', 'SENT', 'RESOLVED']);

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Please enter a valid university email address').toLowerCase(),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  branch: z.string().trim().max(80).optional(),
  semester: z.string().trim().max(30).optional(),
  roll_no: z.string().trim().max(40).optional(),
  hostel_block: z.string().trim().max(60).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const studentContextSchema = z.object({
  branch: z.string().trim().min(1, 'Branch is required').max(80),
  semester: z.string().trim().min(1, 'Semester is required').max(30),
  roll_no: z.string().trim().max(40).default(''),
  hostel_block: z.string().trim().min(1, 'Hostel block is required').max(60),
  preferred_language: preferredLanguageEnum.default('EN'),
});

export const solveProblemSchema = z.object({
  category: problemCategoryEnum,
  urgency_mode: urgencyModeEnum,
  language: preferredLanguageEnum.default('EN'),
  description: z
    .string()
    .trim()
    .min(5, 'Please describe your problem in at least 5 characters')
    .max(4000, 'Description cannot exceed 4000 characters'),
  context: z
    .object({
      branch: z.string().trim().max(80).optional(),
      semester: z.string().trim().max(30).optional(),
      roll_no: z.string().trim().max(40).optional(),
      hostel_block: z.string().trim().max(60).optional(),
      preferred_language: preferredLanguageEnum.optional(),
    })
    .optional(),
});

export const updateStatusSchema = z.object({
  status: campusStatusEnum.optional(),
  checklist_progress: z.record(z.string(), z.boolean()).optional(),
});

export const simplifyProblemSchema = z.object({
  description: z.string().trim().min(3).max(4000).optional(),
  category: problemCategoryEnum.optional(),
  language: preferredLanguageEnum.optional(),
  current_solution_markdown: z.string().optional(),
  context: z
    .object({
      branch: z.string().trim().max(80).optional(),
      semester: z.string().trim().max(30).optional(),
      roll_no: z.string().trim().max(40).optional(),
      hostel_block: z.string().trim().max(60).optional(),
      preferred_language: preferredLanguageEnum.optional(),
    })
    .optional(),
});

export const followupEmailSchema = z.object({
  custom_note: z.string().trim().max(500).optional(),
});

export const academicSolutionOutputSchema = z.object({
  normalized_topic: z.string().min(2),
  solution_markdown: z.string().min(10),
  jargon_glossary: z
    .array(
      z.object({
        term: z.string(),
        explanation: z.string(),
      })
    )
    .default([]),
  study_checklist: z
    .array(
      z.object({
        id: z.string(),
        task: z.string(),
        completed: z.boolean().default(false),
      })
    )
    .default([]),
  flashcards: z
    .array(
      z.object({
        front: z.string(),
        back: z.string(),
      })
    )
    .default([]),
  quiz: z
    .array(
      z.object({
        question: z.string(),
        options: z.array(z.string()).min(2),
        correct_index: z.number().int().min(0),
        explanation: z.string(),
      })
    )
    .default([]),
  whatsapp_summary: z.string().min(5),
  reasoning_summary: z.string().min(5),
});

export const campusSolutionOutputSchema = z.object({
  normalized_topic: z.string().min(2),
  action_steps: z
    .array(
      z.object({
        step_number: z.number().int().positive(),
        authority: z.string(),
        action: z.string(),
        estimated_time: z.string(),
      })
    )
    .min(1),
  email_draft: z.object({
    subject: z.string(),
    recipient_suggestion: z.string(),
    body: z.string(),
  }),
  whatsapp_summary: z.string().min(5),
  reasoning_summary: z.string().min(5),
});
