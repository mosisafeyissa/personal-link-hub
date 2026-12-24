import { AppError } from '../errors/appError';
import { ContentRepository } from '../repositories/contentRepository';
import {
  CvItem,
  CvItemInput,
  CvItemType,
  Profile,
  ProfileInput,
  Project,
  ProjectInput,
} from '../types/content';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const VALID_CV_TYPES: readonly CvItemType[] = ['education', 'experience', 'skill'];
const MAX_PROJECT_POSITION = 2_147_483_647;

function requireNonEmptyString(value: unknown, fieldName: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new AppError('VALIDATION_ERROR', 400, `${fieldName} is required`);
  }
  return value.trim();
}

function requireString(value: unknown, fieldName: string): string {
  if (typeof value !== 'string') {
    throw new AppError('VALIDATION_ERROR', 400, `${fieldName} must be a string`);
  }
  return value.trim();
}

function validateOptionalHttpUrl(
  value: unknown,
  fieldName: string
): string | null {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  if (typeof value !== 'string') {
    throw new AppError('VALIDATION_ERROR', 400, `${fieldName} must be a string`);
  }

  const trimmed = value.trim();
  if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
    throw new AppError(
      'VALIDATION_ERROR',
      400,
      `${fieldName} must start with http:// or https://`
    );
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('Invalid protocol');
    }
  } catch {
    throw new AppError('VALIDATION_ERROR', 400, `${fieldName} is not a valid URL`);
  }

  return trimmed;
}

function validateIsoDate(value: unknown, fieldName: string): string {
  const str = requireNonEmptyString(value, fieldName);
  if (!ISO_DATE_REGEX.test(str)) {
    throw new AppError(
      'VALIDATION_ERROR',
      400,
      `${fieldName} must be in YYYY-MM-DD format`
    );
  }

  const parsed = new Date(`${str}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== str) {
    throw new AppError('VALIDATION_ERROR', 400, `${fieldName} is not a valid calendar date`);
  }

  return str;
}

function validateUuid(id: string): void {
  if (!UUID_REGEX.test(id)) {
    throw new AppError('VALIDATION_ERROR', 400, 'Invalid resource ID format');
  }
}

function validateProfileInput(raw: unknown): ProfileInput {
  if (!raw || typeof raw !== 'object') {
    throw new AppError('VALIDATION_ERROR', 400, 'Request body must be a JSON object');
  }
  const body = raw as Record<string, unknown>;

  const name = requireNonEmptyString(body.name, 'name');
  const title = requireNonEmptyString(body.title, 'title');
  const bio = requireString(body.bio, 'bio');
  const photoUrl = validateOptionalHttpUrl(body.photoUrl, 'photoUrl');
  const contactEmail = requireNonEmptyString(body.contactEmail, 'contactEmail');

  if (!EMAIL_REGEX.test(contactEmail)) {
    throw new AppError('VALIDATION_ERROR', 400, 'contactEmail is not valid');
  }

  return { name, title, bio, photoUrl, contactEmail };
}

function validateCvItemInput(raw: unknown): CvItemInput {
  if (!raw || typeof raw !== 'object') {
    throw new AppError('VALIDATION_ERROR', 400, 'Request body must be a JSON object');
  }
  const body = raw as Record<string, unknown>;

  if (
    typeof body.type !== 'string' ||
    !VALID_CV_TYPES.includes(body.type as CvItemType)
  ) {
    throw new AppError(
      'VALIDATION_ERROR',
      400,
      'type must be one of: education, experience, skill'
    );
  }

  const type = body.type as CvItemType;
  const title = requireNonEmptyString(body.title, 'title');
  const place = requireNonEmptyString(body.place, 'place');
  const startDate = validateIsoDate(body.startDate, 'startDate');
  const description = requireString(body.description, 'description');

  let endDate: string | null = null;
  if (body.endDate !== undefined && body.endDate !== null && body.endDate !== '') {
    endDate = validateIsoDate(body.endDate, 'endDate');
    if (endDate < startDate) {
      throw new AppError(
        'VALIDATION_ERROR',
        400,
        'endDate must not be before startDate'
      );
    }
  }

  return { type, title, place, startDate, endDate, description };
}

function validateProjectInput(raw: unknown): ProjectInput {
  if (!raw || typeof raw !== 'object') {
    throw new AppError('VALIDATION_ERROR', 400, 'Request body must be a JSON object');
  }
  const body = raw as Record<string, unknown>;

  const title = requireNonEmptyString(body.title, 'title');
  const description = requireString(body.description, 'description');
  const url = validateOptionalHttpUrl(body.url, 'url');
  const imageUrl = validateOptionalHttpUrl(body.imageUrl, 'imageUrl');

  if (
    typeof body.position !== 'number' ||
    !Number.isInteger(body.position) ||
    body.position < 0 ||
    body.position > MAX_PROJECT_POSITION
  ) {
    throw new AppError(
      'VALIDATION_ERROR',
      400,
      `position must be an integer between 0 and ${MAX_PROJECT_POSITION}`
    );
  }

  return { title, description, url, imageUrl, position: body.position };
}

export class ContentService {
  constructor(private readonly repo: ContentRepository) {}

  async getProfile(): Promise<Profile> {
    return this.repo.getProfile();
  }

  async updateProfile(input: unknown): Promise<Profile> {
    const validated = validateProfileInput(input);
    return this.repo.upsertProfile(validated);
  }

  async listCvItems(): Promise<CvItem[]> {
    return this.repo.listCvItems();
  }

  async createCvItem(input: unknown): Promise<CvItem> {
    const validated = validateCvItemInput(input);
    return this.repo.createCvItem(validated);
  }

  async updateCvItem(id: string, input: unknown): Promise<CvItem> {
    validateUuid(id);
    const validated = validateCvItemInput(input);
    const updated = await this.repo.updateCvItem(id, validated);
    if (!updated) {
      throw new AppError('NOT_FOUND', 404, 'CV item not found');
    }
    return updated;
  }

  async deleteCvItem(id: string): Promise<void> {
    validateUuid(id);
    const deleted = await this.repo.deleteCvItem(id);
    if (!deleted) {
      throw new AppError('NOT_FOUND', 404, 'CV item not found');
    }
  }

  async listProjects(): Promise<Project[]> {
    const projects = await this.repo.listProjects();
    return [...projects].sort((a, b) => a.position - b.position);
  }

  async createProject(input: unknown): Promise<Project> {
    const validated = validateProjectInput(input);
    return this.repo.createProject(validated);
  }

  async updateProject(id: string, input: unknown): Promise<Project> {
    validateUuid(id);
    const validated = validateProjectInput(input);
    const updated = await this.repo.updateProject(id, validated);
    if (!updated) {
      throw new AppError('NOT_FOUND', 404, 'Project not found');
    }
    return updated;
  }

  async deleteProject(id: string): Promise<void> {
    validateUuid(id);
    const deleted = await this.repo.deleteProject(id);
    if (!deleted) {
      throw new AppError('NOT_FOUND', 404, 'Project not found');
    }
  }
}
