import { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/appError';

export interface AuthUser {
  userId: string;
  role: 'admin' | 'editor';
}

export interface TokenVerifier {
  verify(token: string): AuthUser;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

/**
 * Creates middleware that reads "Authorization: Bearer <token>", verifies the JWT,
 * and attaches { userId, role } to req.user.
 */
export function createRequireAuth(verifier: TokenVerifier) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      next(new AppError('UNAUTHORIZED', 401, 'Missing or invalid authorization header'));
      return;
    }

    const token = header.slice('Bearer '.length).trim();
    if (!token) {
      next(new AppError('UNAUTHORIZED', 401, 'Missing bearer token'));
      return;
    }

    try {
      req.user = verifier.verify(token);
      next();
    } catch {
      next(new AppError('UNAUTHORIZED', 401, 'Invalid or expired token'));
    }
  };
}

/**
 * Middleware that checks whether req.user.role is one of the allowed roles.
 */
export function requireRole(...allowedRoles: Array<'admin' | 'editor'>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('UNAUTHORIZED', 401, 'Authentication required'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new AppError('FORBIDDEN', 403, 'Insufficient permissions'));
      return;
    }

    next();
  };
}
