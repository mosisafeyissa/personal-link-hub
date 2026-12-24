import { NextFunction, Request, Response, Router } from 'express';
import { AppError } from '../errors/appError';
import { createRequireAuth, TokenVerifier } from '../middleware/authMiddleware';
import { AuthService } from '../services/authService';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function createAuthRoutes(
  authService: AuthService,
  tokenVerifier: TokenVerifier
): Router {
  const router = Router();
  const requireAuth = createRequireAuth(tokenVerifier);

  router.post('/login', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email, password } = req.body ?? {};

      if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
        throw new AppError('VALIDATION_ERROR', 400, 'A valid email is required');
      }
      if (typeof password !== 'string' || password.length === 0) {
        throw new AppError('VALIDATION_ERROR', 400, 'Password is required');
      }

      const result = await authService.login(email, password);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  });

  router.get('/me', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await authService.getCurrentUser(req.user!.userId);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  });

  router.post('/verify', (req: Request, res: Response, next: NextFunction) => {
    try {
      const { token } = req.body ?? {};
      if (typeof token !== 'string' || token.trim().length === 0) {
        throw new AppError('UNAUTHORIZED', 401, 'Missing or invalid token');
      }

      const payload = authService.verifyToken(token);
      res.status(200).json(payload);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
