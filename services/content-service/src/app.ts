import express, { Express, NextFunction, Request, Response } from 'express';
import { AppError } from './errors/appError';
import { createContentRoutes } from './routes/contentRoutes';
import { ContentService } from './services/contentService';
import { TokenVerifier } from './services/tokenVerifier';

export interface AppDeps {
  contentService: ContentService;
  tokenVerifier: TokenVerifier;
}

export function createApp(deps: AppDeps): Express {
  const app = express();
  app.use(express.json());

  app.get('/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  app.use('/', createContentRoutes(deps.contentService, deps.tokenVerifier));

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({
        error: { code: err.code, message: err.message },
      });
      return;
    }

    if (err instanceof SyntaxError && 'type' in err && err.type === 'entity.parse.failed') {
      res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Request body contains invalid JSON' },
      });
      return;
    }

    console.error('Unexpected error:', err);
    res.status(500).json({
      error: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
    });
  });

  return app;
}
