import { Router } from 'express';
import { TokenVerifier } from '../clients/authClient';
import { LinkController } from '../controllers/linkController';
import { createRequireAuth } from '../middleware/authMiddleware';

export function createLinkRoutes(controller: LinkController, verifier: TokenVerifier): Router {
  const router = Router();
  const requireAuth = createRequireAuth(verifier);
  router.get('/links', controller.list(true));
  router.get('/links/all', requireAuth, controller.list(false));
  router.post('/links', requireAuth, controller.create);
  router.put('/links/:id', requireAuth, controller.update);
  router.delete('/links/:id', requireAuth, controller.remove);
  router.post('/links/:id/move', requireAuth, controller.move);
  router.patch('/links/:id/visibility', requireAuth, controller.visibility);
  router.get('/go/:id', controller.redirect);
  return router;
}
