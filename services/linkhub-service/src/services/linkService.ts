import { AppError } from '../errors/appError';
import { Link } from '../models/link';
import { LinkRepository } from '../repositories/linkRepository';
import { validateDirection, validateHidden, validateId, validateLinkInput, validateLinkUpdate } from './linkValidation';

function requireLink(link: Link | null): Link {
  if (!link) throw new AppError('NOT_FOUND', 404, 'Link not found');
  return link;
}

export class LinkService {
  constructor(private readonly repository: LinkRepository) {}

  list(visibleOnly: boolean): Promise<Link[]> {
    return this.repository.list(visibleOnly);
  }

  create(body: unknown): Promise<Link> {
    return this.repository.create(validateLinkInput(body));
  }

  async update(id: string, body: unknown): Promise<Link> {
    validateId(id);
    return requireLink(await this.repository.update(id, validateLinkUpdate(body)));
  }

  async remove(id: string): Promise<void> {
    validateId(id);
    if (!await this.repository.remove(id)) throw new AppError('NOT_FOUND', 404, 'Link not found');
  }

  async move(id: string, body: unknown): Promise<Link> {
    validateId(id);
    return requireLink(await this.repository.move(id, validateDirection(body)));
  }

  async setVisibility(id: string, body: unknown): Promise<Link> {
    validateId(id);
    return requireLink(await this.repository.setHidden(id, validateHidden(body)));
  }

  async resolve(id: string): Promise<Link> {
    validateId(id);
    const link = requireLink(await this.repository.findById(id));
    if (link.hidden) throw new AppError('NOT_FOUND', 404, 'Link not found');
    return link;
  }
}
