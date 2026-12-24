import { NextFunction, Request, Response, Router } from 'express';
import { createRequireAuth, requireRole, TokenVerifier } from '../middleware/authMiddleware';
import { AuthService } from '../services/authService';

export function createUserRoutes(
  authService: AuthService,
  tokenVerifier: TokenVerifier
): Router {
  const router = Router();
  const requireAuth = createRequireAuth(tokenVerifier);

  router.use(requireAuth, requireRole('admin'));

  router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const users = await authService.listUsers();
      res.status(200).json(users);
    } catch (error) {
      next(error);
    }
  });

  router.post('/', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email, password, role } = req.body ?? {};
      const user = await authService.createUser({ email, password, role });
      res.status(201).json(user);
    } catch (error) {
      next(error);
    }
  });

  router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      await authService.deleteUser(String(req.params.id));
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  });

  return router;
}
