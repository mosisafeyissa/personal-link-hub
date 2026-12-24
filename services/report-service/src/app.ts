import express, { Express, NextFunction, Request, Response } from 'express';
import { TokenVerifier } from './clients/authClient';
import { AppError } from './errors/appError';
import { createReportRoutes } from './routes/reportRoutes';
import { ReportService } from './services/reportService';

export interface AppDeps {
  reportService: ReportService;
  verifier: TokenVerifier;
  internalKey: string;
}

export function createApp(deps: AppDeps): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());

  app.get('/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  app.use(createReportRoutes(deps.reportService, deps.verifier, deps.internalKey));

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
    console.error('Unexpected report-service error:', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } });
  });

  return app;
}
