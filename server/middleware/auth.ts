import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { findUserById } from '../services/store.ts';
import type { UserRecord } from '../types.ts';

const EPHEMERAL_DEV_SECRET = crypto.randomBytes(32).toString('hex');

function getJwtSecret(): string {
  const configured = process.env.JWT_SECRET;
  if (configured && configured.trim().length >= 12 && configured !== 'MY_JWT_SECRET') {
    return configured;
  }
  return EPHEMERAL_DEV_SECRET;
}

export interface AuthRequest extends Request {
  user?: UserRecord;
}

export function signToken(userId: string): string {
  return jwt.sign({ sub: userId }, getJwtSecret(), { expiresIn: '7d' });
}

export function optionalAuth(req: AuthRequest, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    next();
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    next();
    return;
  }
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as { sub?: string };
    if (decoded.sub) {
      const user = findUserById(decoded.sub);
      if (user) {
        req.user = user;
      }
    }
  } catch {
    // Optional auth ignores expired/invalid tokens so guest endpoints still work
  }
  next();
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ success: false, error: 'Authentication required. Please log in.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as { sub?: string };
    if (!decoded.sub) {
      res.status(401).json({ success: false, error: 'Invalid authentication token.' });
      return;
    }
    const user = findUserById(decoded.sub);
    if (!user) {
      res.status(401).json({ success: false, error: 'User account not found.' });
      return;
    }
    req.user = user;
    next();
  } catch {
    res.status(401).json({ success: false, error: 'Session expired. Please log in again.' });
  }
}
