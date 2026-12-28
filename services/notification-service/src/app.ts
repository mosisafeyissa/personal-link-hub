import express, { Express, NextFunction, Request, Response } from 'express';
import { TokenVerifier } from './clients/authClient';
import { AppError } from './errors/appError';
import { createNotificationRoutes } from './routes/notificationRoutes';
import { NotificationService } from './services/notificationService';

export interface AppDeps {
  notificationService: NotificationService;
  verifier: TokenVerifier;
}

export function createApp(deps: AppDeps): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());

  app.get('/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  app.use(createNotificationRoutes(deps.notificationService, deps.verifier));

  app.use((_req: Request, _res: Response, next: NextFunction) => {
    next(new AppError('NOT_FOUND', 404, 'Endpoint not found'));
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({ error: { code: err.code, message: err.message } });
      return;
    }
    if (err && typeof err === 'object' && 'type' in err && err.type === 'entity.parse.failed') {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid JSON body' } });
      return;
    }
    console.error('Unexpected notification-service error');
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } });
  });

  return app;
}
