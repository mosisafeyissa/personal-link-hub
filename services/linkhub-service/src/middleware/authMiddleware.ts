import { NextFunction, Request, Response } from 'express';
import { TokenVerifier } from '../clients/authClient';
import { AppError } from '../errors/appError';

export function createRequireAuth(verifier: TokenVerifier) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const header = req.headers.authorization;
    const match = header?.match(/^Bearer\s+(\S+)$/i);
    if (!match) {
      next(new AppError('UNAUTHORIZED', 401, 'Missing or invalid authorization header'));
      return;
    }
    try {
      // Both roles returned by the verifier may manage links.
      const user = await verifier.verify(match[1]);
      if (user.role !== 'admin' && user.role !== 'editor') {
        throw new AppError('FORBIDDEN', 403, 'Insufficient permissions');
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}
