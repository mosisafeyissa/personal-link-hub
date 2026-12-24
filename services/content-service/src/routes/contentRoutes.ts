import { NextFunction, Request, Response, Router } from 'express';
import { requireRole } from '../middleware/requireAuth';
import { ContentService } from '../services/contentService';
import { TokenVerifier } from '../services/tokenVerifier';

export function createContentRoutes(
  contentService: ContentService,
  tokenVerifier: TokenVerifier
): Router {
  const router = Router();
  const canEdit = requireRole(tokenVerifier, ['admin', 'editor']);

  router.get('/profile', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const profile = await contentService.getProfile();
      res.json(profile);
    } catch (error) {
      next(error);
    }
  });

  router.put('/profile', canEdit, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profile = await contentService.updateProfile(req.body);
      res.json(profile);
    } catch (error) {
      next(error);
    }
  });

  router.get('/cv-items', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const items = await contentService.listCvItems();
      res.json(items);
    } catch (error) {
      next(error);
    }
  });

  router.post('/cv-items', canEdit, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const created = await contentService.createCvItem(req.body);
      res.status(201).json(created);
    } catch (error) {
      next(error);
    }
  });

  router.put('/cv-items/:id', canEdit, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await contentService.updateCvItem(String(req.params.id), req.body);
      res.json(updated);
    } catch (error) {
      next(error);
    }
  });

  router.delete('/cv-items/:id', canEdit, async (req: Request, res: Response, next: NextFunction) => {
    try {
      await contentService.deleteCvItem(String(req.params.id));
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  });

  router.get('/projects', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const projects = await contentService.listProjects();
      res.json(projects);
    } catch (error) {
      next(error);
    }
  });

  router.post('/projects', canEdit, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const created = await contentService.createProject(req.body);
      res.status(201).json(created);
    } catch (error) {
      next(error);
    }
  });

  router.put('/projects/:id', canEdit, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await contentService.updateProject(String(req.params.id), req.body);
      res.json(updated);
    } catch (error) {
      next(error);
    }
  });

  router.delete('/projects/:id', canEdit, async (req: Request, res: Response, next: NextFunction) => {
    try {
      await contentService.deleteProject(String(req.params.id));
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  });

  return router;
}
