import { Router, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { optionalAuth, requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { solveRateLimiter } from '../middleware/rateLimit.ts';
import {
  draftFollowupEmail,
  simplifyAcademicSolution,
  streamSolveProblem,
} from '../services/aiService.ts';
import {
  createProblemQuery,
  findProblemById,
  getTrendingTopics,
  listUserProblems,
  updateProblemQuery,
} from '../services/store.ts';
import type {
  AcademicStructuredSolution,
  CampusStructuredSolution,
  ProblemCategory,
  StudentContext,
} from '../types.ts';
import {
  followupEmailSchema,
  problemCategoryEnum,
  simplifyProblemSchema,
  solveProblemSchema,
  updateStatusSchema,
} from '../validation/schemas.ts';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB max
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new Error('Only JPEG, PNG, and WebP images are allowed (max 5MB).'));
      return;
    }
    cb(null, true);
  },
});

function handleUpload(req: Request, res: Response, next: NextFunction): void {
  const contentType = req.headers['content-type'] || '';
  if (!contentType.includes('multipart/form-data')) {
    next();
    return;
  }
  upload.single('image')(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({ success: false, error: 'Image size must be 5MB or smaller.' });
        return;
      }
      res.status(400).json({ success: false, error: err.message || 'Invalid image upload.' });
      return;
    }
    next();
  });
}

function buildStudentContext(req: AuthRequest, bodyContext: unknown): StudentContext {
  let parsedCtx: Record<string, unknown> = {};
  if (typeof bodyContext === 'string') {
    try {
      parsedCtx = JSON.parse(bodyContext);
    } catch {
      parsedCtx = {};
    }
  } else if (bodyContext && typeof bodyContext === 'object') {
    parsedCtx = bodyContext as Record<string, unknown>;
  }

  return {
    branch:
      (typeof parsedCtx.branch === 'string' && parsedCtx.branch.trim()) ||
      req.user?.branch ||
      'B.Tech CSE',
    semester:
      (typeof parsedCtx.semester === 'string' && parsedCtx.semester.trim()) ||
      req.user?.semester ||
      'Sem 5',
    roll_no:
      (typeof parsedCtx.roll_no === 'string' ? parsedCtx.roll_no.trim() : undefined) ??
      req.user?.roll_no ??
      '',
    hostel_block:
      (typeof parsedCtx.hostel_block === 'string' && parsedCtx.hostel_block.trim()) ||
      req.user?.hostel_block ||
      'Hostel Block B',
    preferred_language:
      (parsedCtx.preferred_language as StudentContext['preferred_language']) ||
      req.user?.preferred_language ||
      'EN',
  };
}

const router = Router();

// Public: Top 4 anonymized weekly trending problems
router.get('/trending', (_req, res) => {
  const trending = getTrendingTopics();
  res.json({ success: true, trending });
});

// Auth required: Searchable past solutions
router.get('/history', requireAuth, (req: AuthRequest, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q : undefined;
  const rawCat = typeof req.query.category === 'string' ? req.query.category : undefined;

  let category: ProblemCategory | undefined;
  if (rawCat && rawCat !== 'ALL') {
    const parsedCat = problemCategoryEnum.safeParse(rawCat);
    if (!parsedCat.success) {
      res.status(400).json({ success: false, error: 'Invalid category filter.' });
      return;
    }
    category = parsedCat.data;
  }

  const problems = listUserProblems(req.user!.id, { q, category });
  res.json({ success: true, problems });
});

// Optional Auth + Rate Limited: Multimodal solve with optional SSE (?stream=true)
router.post(
  '/solve',
  optionalAuth,
  solveRateLimiter,
  handleUpload,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    const isStream = req.query.stream === 'true';

    try {
      const rawBody = { ...req.body };
      if (typeof rawBody.context === 'string') {
        try {
          rawBody.context = JSON.parse(rawBody.context);
        } catch {
          delete rawBody.context;
        }
      }

      const parsed = solveProblemSchema.safeParse(rawBody);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: parsed.error.issues[0]?.message || 'Invalid problem submission.',
        });
        return;
      }

      const studentContext = buildStudentContext(req, parsed.data.context);
      const imageArg = req.file
        ? { buffer: req.file.buffer, mimeType: req.file.mimetype }
        : undefined;

      if (isStream) {
        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('Connection', 'keep-alive');
        res.flushHeaders?.();

        const sendEvent = (event: string, data: unknown) => {
          if (!res.writableEnded) {
            res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
          }
        };

        sendEvent('status', { phase: 'thinking' });

        try {
          const structured = await streamSolveProblem({
            category: parsed.data.category,
            urgency_mode: parsed.data.urgency_mode,
            language: parsed.data.language,
            description: parsed.data.description,
            context: studentContext,
            image: imageArg,
            onDelta: (chunk) => {
              sendEvent('delta', { text: chunk });
            },
          });

          const initialChecklist: Record<string, boolean> = {};
          if (parsed.data.category === 'ACADEMIC_PROBLEMS') {
            const acad = structured as AcademicStructuredSolution;
            for (const item of acad.study_checklist || []) {
              initialChecklist[item.id] = Boolean(item.completed);
            }
          }

          const saved = createProblemQuery({
            user_id: req.user ? req.user.id : null,
            category: parsed.data.category,
            urgency_mode: parsed.data.urgency_mode,
            language: parsed.data.language,
            description: parsed.data.description,
            image_url: req.file ? `uploaded:${req.file.originalname}` : null,
            structured_solution: structured,
            checklist_progress: initialChecklist,
            status: 'DRAFTED',
            normalized_topic: structured.normalized_topic,
          });

          sendEvent('complete', { success: true, problem: saved });
          res.end();
        } catch (err) {
          const message =
            err instanceof Error ? err.message : 'Failed to generate solution. Please try again.';
          sendEvent('error', { success: false, error: message });
          res.end();
        }
        return;
      }

      const structured = await streamSolveProblem({
        category: parsed.data.category,
        urgency_mode: parsed.data.urgency_mode,
        language: parsed.data.language,
        description: parsed.data.description,
        context: studentContext,
        image: imageArg,
        onDelta: () => {},
      });

      const initialChecklist: Record<string, boolean> = {};
      if (parsed.data.category === 'ACADEMIC_PROBLEMS') {
        const acad = structured as AcademicStructuredSolution;
        for (const item of acad.study_checklist || []) {
          initialChecklist[item.id] = Boolean(item.completed);
        }
      }

      const saved = createProblemQuery({
        user_id: req.user ? req.user.id : null,
        category: parsed.data.category,
        urgency_mode: parsed.data.urgency_mode,
        language: parsed.data.language,
        description: parsed.data.description,
        image_url: req.file ? `uploaded:${req.file.originalname}` : null,
        structured_solution: structured,
        checklist_progress: initialChecklist,
        status: 'DRAFTED',
        normalized_topic: structured.normalized_topic,
      });

      res.status(201).json({ success: true, problem: saved });
    } catch (err) {
      next(err);
    }
  }
);

// Optional Auth + Rate Limited: Simplify using beginner-friendly analogy
router.post(
  '/:id/simplify',
  optionalAuth,
  solveRateLimiter,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const parsed = simplifyProblemSchema.safeParse(req.body || {});
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: parsed.error.issues[0]?.message || 'Invalid simplify request.',
        });
        return;
      }

      const existing = findProblemById(req.params.id);
      if (existing && existing.user_id && (!req.user || existing.user_id !== req.user.id)) {
        res.status(403).json({ success: false, error: 'You do not have access to this problem.' });
        return;
      }

      const description = existing?.description || parsed.data.description;
      const language = existing?.language || parsed.data.language || 'EN';
      const currentMarkdown =
        (existing?.structured_solution as AcademicStructuredSolution | undefined)?.solution_markdown ||
        parsed.data.current_solution_markdown ||
        '';

      if (!description) {
        res.status(404).json({ success: false, error: 'Problem record not found.' });
        return;
      }

      const studentContext = buildStudentContext(req, parsed.data.context);
      const result = await simplifyAcademicSolution({
        description,
        currentMarkdown,
        language,
        context: studentContext,
      });

      if (existing && existing.category === 'ACADEMIC_PROBLEMS') {
        const updatedSolution: AcademicStructuredSolution = {
          ...(existing.structured_solution as AcademicStructuredSolution),
          solution_markdown: `${result.simplified_markdown}\n\n---\n\n${currentMarkdown}`,
        };
        updateProblemQuery(existing.id, { structured_solution: updatedSolution });
      }

      res.json({
        success: true,
        ...result,
      });
    } catch (err) {
      next(err);
    }
  }
);

// Auth required: Update Campus status or Academic checklist progress
router.patch('/:id/status', requireAuth, (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const parsed = updateStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: parsed.error.issues[0]?.message || 'Invalid status update payload.',
      });
      return;
    }

    const existing = findProblemById(req.params.id);
    if (!existing) {
      res.status(404).json({ success: false, error: 'Problem record not found.' });
      return;
    }
    if (existing.user_id !== req.user!.id) {
      res.status(403).json({ success: false, error: 'Not authorized to update this solution.' });
      return;
    }

    const updated = updateProblemQuery(existing.id, {
      status: parsed.data.status,
      checklist_progress: parsed.data.checklist_progress,
    });

    res.json({ success: true, problem: updated });
  } catch (err) {
    next(err);
  }
});

// Auth required: Draft a polite follow-up reminder email for SENT campus issues
router.post(
  '/:id/followup-email',
  requireAuth,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const parsed = followupEmailSchema.safeParse(req.body || {});
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: parsed.error.issues[0]?.message || 'Invalid follow-up request.',
        });
        return;
      }

      const existing = findProblemById(req.params.id);
      if (!existing) {
        res.status(404).json({ success: false, error: 'Problem record not found.' });
        return;
      }
      if (existing.user_id !== req.user!.id) {
        res.status(403).json({ success: false, error: 'Not authorized to access this issue.' });
        return;
      }
      if (existing.category !== 'CAMPUS_MAIN_ISSUES') {
        res.status(400).json({
          success: false,
          error: 'Follow-up emails are only available for Campus issues.',
        });
        return;
      }

      const campusSolution = existing.structured_solution as CampusStructuredSolution;
      const studentContext = buildStudentContext(req, undefined);

      const followup = await draftFollowupEmail({
        topic: existing.normalized_topic,
        originalDescription: existing.description,
        previousSubject: campusSolution.email_draft.subject,
        recipientSuggestion: campusSolution.email_draft.recipient_suggestion,
        context: studentContext,
        language: existing.language,
        customNote: parsed.data.custom_note,
      });

      const updatedSolution: CampusStructuredSolution = {
        ...campusSolution,
        email_draft: {
          subject: followup.subject,
          recipient_suggestion: followup.recipient_suggestion,
          body: followup.body,
        },
      };

      const updated = updateProblemQuery(existing.id, { structured_solution: updatedSolution });
      res.json({
        success: true,
        email_draft: updatedSolution.email_draft,
        problem: updated,
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
