import { NextFunction, Request, RequestHandler, Response } from 'express';
import { AppError } from '../errors/appError';
import { TokenVerifier } from '../services/tokenVerifier';
import { Role, VerifiedUser } from '../types/content';

export interface AuthenticatedRequest extends Request {
  user?: VerifiedUser;
}

/**
 * Middleware that validates the Bearer token via TokenVerifier and enforces
 * that the authenticated user's role is in allowedRoles.
 */
export function requireRole(
  tokenVerifier: TokenVerifier,
  allowedRoles: readonly Role[]
): RequestHandler {
  return async (
    req: AuthenticatedRequest,
    _res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        throw new AppError('UNAUTHORIZED', 401, 'Missing or invalid authorization header');
      }

      const token = authHeader.slice('Bearer '.length).trim();
      if (!token) {
        throw new AppError('UNAUTHORIZED', 401, 'Missing bearer token');
      }

      const user = await tokenVerifier.verify(token);
      if (!allowedRoles.includes(user.role)) {
        throw new AppError('FORBIDDEN', 403, 'Insufficient permissions');
      }

      req.user = user;
      next();
    } catch (error) {
      next(error);
    }
  };
}
