import { AppError } from '../errors/appError';
import { Direction, LinkInput, LinkUpdate } from '../models/link';

function invalid(message: string): never {
  throw new AppError('VALIDATION_ERROR', 400, message);
}

function validateLabel(label: unknown): string {
  if (typeof label === 'string' && label.includes(String.fromCharCode(0))) {
    return invalid('Label must not contain null characters');
  }
  if (typeof label !== 'string' || label.trim().length < 1 || label.trim().length > 60) {
    return invalid('Label must contain 1 to 60 characters');
  }
  return label.trim();
}

function validateUrl(url: unknown): string {
  if (typeof url !== 'string' || !/^https?:\/\//i.test(url.trim()) || /[\u0000-\u001f\u007f]/.test(url)) {
    return invalid('URL must be a valid HTTP or HTTPS URL');
  }
  try {
    const parsed = new URL(url.trim());
    if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname) {
      return invalid('URL must be a valid HTTP or HTTPS URL');
    }
  } catch {
    return invalid('URL must be a valid HTTP or HTTPS URL');
  }
  return url.trim();
}

export function validateLinkInput(body: unknown): LinkInput {
  if (!body || typeof body !== 'object') return invalid('Label and URL are required');
  const { label, url } = body as Record<string, unknown>;
  return { label: validateLabel(label), url: validateUrl(url) };
}

export function validateLinkUpdate(body: unknown): LinkUpdate {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return invalid('Label or URL is required');
  const fields = body as Record<string, unknown>;
  const update: LinkUpdate = {};
  if ('label' in fields) update.label = validateLabel(fields.label);
  if ('url' in fields) update.url = validateUrl(fields.url);
  if (update.label === undefined && update.url === undefined) return invalid('Label or URL is required');
  return update;
}

export function validateDirection(body: unknown): Direction {
  const direction = body && typeof body === 'object' ? (body as Record<string, unknown>).direction : undefined;
  if (direction !== 'up' && direction !== 'down') return invalid('Direction must be up or down');
  return direction;
}

export function validateHidden(body: unknown): boolean {
  const hidden = body && typeof body === 'object' ? (body as Record<string, unknown>).hidden : undefined;
  if (typeof hidden !== 'boolean') return invalid('Hidden must be a boolean');
  return hidden;
}

export function validateId(id: string): void {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    throw new AppError('NOT_FOUND', 404, 'Link not found');
  }
}
