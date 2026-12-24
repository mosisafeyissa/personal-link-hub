import { NextFunction, Request, Response } from 'express';
import { TokenVerifier } from '../clients/authClient';
import { AppError } from '../errors/appError';

export function requireAdmin(verifier: TokenVerifier) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const header = req.headers.authorization;
      if (!header || !header.startsWith('Bearer ')) {
        throw new AppError('UNAUTHORIZED', 401, 'Missing or invalid authorization header');
      }

      const token = header.slice('Bearer '.length).trim();
      if (!token) {
        throw new AppError('UNAUTHORIZED', 401, 'Missing bearer token');
      }

      const user = await verifier.verify(token);
      if (user.role !== 'admin') {
        throw new AppError('FORBIDDEN', 403, 'Admin role required');
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}
