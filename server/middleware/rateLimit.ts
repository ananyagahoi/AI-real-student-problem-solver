import rateLimit from 'express-rate-limit';
import type { AuthRequest } from './auth.ts';

export const solveRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  limit: (req) => {
    const authReq = req as AuthRequest;
    return authReq.user ? 50 : 5;
  },
  keyGenerator: (req) => {
    const authReq = req as AuthRequest;
    if (authReq.user) {
      return `user:${authReq.user.id}`;
    }
    const forwarded = req.headers['x-forwarded-for'];
    const ip =
      typeof forwarded === 'string'
        ? forwarded.split(',')[0].trim()
        : req.ip || req.socket.remoteAddress || 'guest';
    return `ip:${ip}`;
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    const authReq = req as AuthRequest;
    const message = authReq.user
      ? 'Hourly limit reached (50 solutions/hour). Please try again shortly.'
      : 'Guest Mode limit reached (5 solutions/hour). Log in for up to 50 solutions/hour.';
    res.status(429).json({ success: false, error: message });
  },
});
