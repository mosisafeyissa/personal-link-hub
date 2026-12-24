import express, { Express, NextFunction, Request, Response } from 'express';
import { AppError } from './errors/appError';
import { createAuthRoutes } from './routes/authRoutes';
import { createUserRoutes } from './routes/userRoutes';
import { AuthService } from './services/authService';
import { TokenService } from './services/tokenService';

export interface AppDeps {
  authService: AuthService;
  tokenService: TokenService;
}

export function createApp(deps: AppDeps): Express {
  const app = express();
  app.use(express.json());

  app.get('/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  app.use('/auth', createAuthRoutes(deps.authService, deps.tokenService));
  app.use('/users', createUserRoutes(deps.authService, deps.tokenService));

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({
        error: { code: err.code, message: err.message },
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
