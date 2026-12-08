import { Router } from 'express';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { sanitizeUser, updateUserContext } from '../services/store.ts';
import { studentContextSchema } from '../validation/schemas.ts';

const router = Router();

router.patch('/context', requireAuth, (req: AuthRequest, res, next) => {
  try {
    const parsed = studentContextSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: parsed.error.issues[0]?.message || 'Invalid student context values',
      });
      return;
    }

    const updated = updateUserContext(req.user!.id, parsed.data);
    if (!updated) {
      res.status(404).json({ success: false, error: 'User account not found' });
      return;
    }

    res.json({
      success: true,
      user: sanitizeUser(updated),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
