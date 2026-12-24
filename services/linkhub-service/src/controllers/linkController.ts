import { NextFunction, Request, Response } from 'express';
import { ClickReporter } from '../clients/clickClient';
import { LinkService } from '../services/linkService';

function deviceFromAgent(agent: string | undefined): string {
  if (!agent) return 'unknown';
  if (/ipad|tablet|kindle|silk/i.test(agent)) return 'tablet';
  if (/mobile|iphone|android/i.test(agent)) return 'mobile';
  return 'desktop';
}

export class LinkController {
  constructor(private readonly links: LinkService, private readonly clicks: ClickReporter) {}

  list = (visibleOnly: boolean) => async (_req: Request, res: Response, next: NextFunction) => {
    try { res.json(await this.links.list(visibleOnly)); } catch (error) { next(error); }
  };

  create = async (req: Request, res: Response, next: NextFunction) => {
    try { res.status(201).json(await this.links.create(req.body)); } catch (error) { next(error); }
  };

  update = async (req: Request, res: Response, next: NextFunction) => {
    try { res.json(await this.links.update(String(req.params.id), req.body)); } catch (error) { next(error); }
  };

  remove = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await this.links.remove(String(req.params.id));
      res.status(204).send();
    } catch (error) { next(error); }
  };

  move = async (req: Request, res: Response, next: NextFunction) => {
    try { res.json(await this.links.move(String(req.params.id), req.body)); } catch (error) { next(error); }
  };

  visibility = async (req: Request, res: Response, next: NextFunction) => {
    try { res.json(await this.links.setVisibility(String(req.params.id), req.body)); } catch (error) { next(error); }
  };

  redirect = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const link = await this.links.resolve(String(req.params.id));
      if (req.method === 'GET') {
        const country = (req.get('X-Country-Code') || req.get('X-Country') || '').trim() || 'unknown';
        // Reporting is best effort. Never wait for the report service before redirecting.
        void this.clicks.report({
          linkId: link.id,
          linkLabel: link.label,
          clickedAt: new Date().toISOString(),
          country,
          device: deviceFromAgent(req.get('User-Agent')),
        }).catch(() => console.error('Click reporting failed'));
      }
      res.redirect(302, link.url);
    } catch (error) { next(error); }
  };
}
