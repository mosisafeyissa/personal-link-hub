import express, { Express, NextFunction, Request, Response } from 'express';
import { TokenVerifier } from './clients/authClient';
import { ClickReporter } from './clients/clickClient';
import { LinkController } from './controllers/linkController';
import { AppError } from './errors/appError';
import { safeErrorCode } from './db/pool';
import { createLinkRoutes } from './routes/linkRoutes';
import { LinkService } from './services/linkService';

export interface AppDeps {
  links: LinkService;
  verifier: TokenVerifier;
  clicks: ClickReporter;
}

export function createApp(deps: AppDeps): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());
  app.get('/health', (_req, res) => { res.json({ status: 'ok' }); });
  app.use(createLinkRoutes(new LinkController(deps.links, deps.clicks), deps.verifier));
  app.use((_req: Request, _res: Response, next: NextFunction) => {
    next(new AppError('NOT_FOUND', 404, 'Endpoint not found'));
  });
  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof AppError) {
      res.status(error.statusCode).json({ error: { code: error.code, message: error.message } });
      return;
    }
    if (error instanceof URIError) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid URL encoding' } });
      return;
    }
    if (error && typeof error === 'object' && 'type' in error && error.type === 'entity.parse.failed') {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid JSON body' } });
      return;
    }
    if (error && typeof error === 'object' && 'type' in error && error.type === 'entity.too.large') {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Request body is too large' } });
      return;
    }
    if (error && typeof error === 'object' && 'type' in error &&
        (error.type === 'charset.unsupported' || error.type === 'encoding.unsupported')) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Unsupported request encoding' } });
      return;
    }
    console.error('Unexpected linkhub error', { code: safeErrorCode(error) });
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } });
  });
  return app;
}
