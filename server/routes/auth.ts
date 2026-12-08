import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { requireAuth, signToken, type AuthRequest } from '../middleware/auth.ts';
import { createUser, findUserByEmail, sanitizeUser } from '../services/store.ts';
import { loginSchema, registerSchema } from '../validation/schemas.ts';

const router = Router();

router.post('/register', async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: parsed.error.issues[0]?.message || 'Invalid registration details',
      });
      return;
    }

    const existing = findUserByEmail(parsed.data.email);
    if (existing) {
      res.status(409).json({
        success: false,
        error: 'An account with this email already exists. Please log in instead.',
      });
      return;
    }

    const password_hash = await bcrypt.hash(parsed.data.password, 10);
    const user = createUser({
      name: parsed.data.name,
      email: parsed.data.email,
      password_hash,
      branch: parsed.data.branch,
      semester: parsed.data.semester,
      roll_no: parsed.data.roll_no,
      hostel_block: parsed.data.hostel_block,
    });

    const token = signToken(user.id);
    res.status(201).json({
      success: true,
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: parsed.error.issues[0]?.message || 'Invalid login credentials',
      });
      return;
    }

    const user = findUserByEmail(parsed.data.email);
    if (!user) {
      res.status(401).json({
        success: false,
        error: 'Invalid email or password.',
      });
      return;
    }

    const valid = await bcrypt.compare(parsed.data.password, user.password_hash);
    if (!valid) {
      res.status(401).json({
        success: false,
        error: 'Invalid email or password.',
      });
      return;
    }

    const token = signToken(user.id);
    res.json({
      success: true,
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, (req: AuthRequest, res) => {
  res.json({
    success: true,
    user: sanitizeUser(req.user!),
  });
});

export default router;
