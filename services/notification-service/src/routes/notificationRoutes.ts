import { NextFunction, Request, Response, Router } from 'express';
import { TokenVerifier } from '../clients/authClient';
import { requireAdmin } from '../middleware/authMiddleware';
import { NotificationService } from '../services/notificationService';

export function createNotificationRoutes(
  service: NotificationService,
  verifier: TokenVerifier
): Router {
  const router = Router();
  const adminOnly = requireAdmin(verifier);

  router.post('/contact', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await service.submitContact(req.body);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  });

  router.get('/messages', adminOnly, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const messages = await service.listMessages(req.query.limit);
      res.status(200).json(messages);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
