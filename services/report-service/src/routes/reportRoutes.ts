import { NextFunction, Request, Response, Router } from 'express';
import { TokenVerifier } from '../clients/authClient';
import { AppError } from '../errors/appError';
import { requireAdmin } from '../middleware/authMiddleware';
import { exportPdf, exportXlsx } from '../services/exportService';
import { ReportService } from '../services/reportService';

export function createReportRoutes(
  reportService: ReportService,
  verifier: TokenVerifier,
  internalKey: string
): Router {
  const router = Router();
  const adminOnly = requireAdmin(verifier);

  router.post('/clicks', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const providedKey = req.header('X-Internal-Key');
      if (!providedKey || providedKey !== internalKey) {
        throw new AppError('UNAUTHORIZED', 401, 'Invalid internal key');
      }

      const created = await reportService.recordClick(req.body);
      res.status(201).json(created);
    } catch (error) {
      next(error);
    }
  });

  router.get('/reports/clicks', adminOnly, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const report = await reportService.getReport(req.query as Record<string, unknown>);
      res.status(200).json(report);
    } catch (error) {
      next(error);
    }
  });

  router.get('/reports/clicks/export', adminOnly, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const format = req.query.format;
      if (format !== 'xlsx' && format !== 'pdf') {
        throw new AppError('VALIDATION_ERROR', 400, "format must be 'xlsx' or 'pdf'");
      }

      const report = await reportService.getReport(req.query as Record<string, unknown>);
      const today = new Date().toISOString().slice(0, 10);

      if (format === 'xlsx') {
        const buffer = await exportXlsx(report);
        res.setHeader(
          'Content-Type',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        );
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="click-report-${today}.xlsx"`
        );
        res.status(200).send(buffer);
        return;
      }

      const buffer = await exportPdf(report);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="click-report-${today}.pdf"`
      );
      res.status(200).send(buffer);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
