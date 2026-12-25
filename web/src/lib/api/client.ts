import { clearToken, getToken, setToken } from './tokenStore';
import type {
  ContactRequest,
  ContactResponse,
  CurrentUser,
  CvItem,
  CvItemInput,
  GroupBy,
  LinkItem,
  LoginResponse,
  MessageRecord,
  Profile,
  Project,
  ProjectInput,
  PublicUser,
  ReportFilters,
  ReportResult,
  UserRole,
} from './types';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

function baseUrl(): string {
  if (typeof window === 'undefined') {
    return process.env.GATEWAY_URL || 'http://gateway';
  }
  return '';
}

async function requestJson<T>(
  path: string,
  options: RequestInit & { auth?: boolean } = {}
): Promise<T> {
  const { auth = false, headers: customHeaders, ...rest } = options;
  const headers: Record<string, string> = {
    ...(rest.body ? { 'Content-Type': 'application/json' } : {}),
    ...(customHeaders as Record<string, string> | undefined),
  };

  if (auth) {
    const token = getToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const res = await fetch(`${baseUrl()}${path}`, {
    ...rest,
    headers,
  });

  if (!res.ok) {
    let code = 'UNKNOWN_ERROR';
    let message = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { error?: { code?: string; message?: string } };
      if (body?.error?.code) code = body.error.code;
      if (body?.error?.message) message = body.error.message;
    } catch {
      // ignore non-JSON error body
    }

    if (res.status === 401 && auth && typeof window !== 'undefined') {
      clearToken();
      if (window.location.pathname !== '/login') {
        window.location.assign('/login');
      }
    }

    throw new ApiError(res.status, code, message);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return (await res.json()) as T;
}

export function buildReportQuery(filters: ReportFilters, groupBy: GroupBy): string {
  const params = new URLSearchParams();
  params.set('groupBy', groupBy);
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  if (filters.linkId) params.set('linkId', filters.linkId);
  if (filters.country) params.set('country', filters.country);
  if (filters.device) params.set('device', filters.device);
  return params.toString();
}

export function buildReportExportUrl(
  filters: ReportFilters,
  groupBy: GroupBy,
  format: 'xlsx' | 'pdf'
): string {
  const params = new URLSearchParams(buildReportQuery(filters, groupBy));
  params.set('format', format);
  return `/api/report/export?${params.toString()}`;
}

export function extractFilename(header: string | null, fallback: string): string {
  if (!header) return fallback;
  const match = /filename="([^"]+)"/i.exec(header);
  return match?.[1] || fallback;
}

export interface WebApiClient {
  login(email: string, password: string): Promise<LoginResponse>;
  logout(): void;
  getMe(): Promise<CurrentUser>;
  getProfile(): Promise<Profile>;
  updateProfile(input: Profile): Promise<Profile>;
  listCvItems(): Promise<CvItem[]>;
  createCvItem(input: CvItemInput): Promise<CvItem>;
  updateCvItem(id: string, input: CvItemInput): Promise<CvItem>;
  deleteCvItem(id: string): Promise<void>;
  listProjects(): Promise<Project[]>;
  createProject(input: ProjectInput): Promise<Project>;
  updateProject(id: string, input: ProjectInput): Promise<Project>;
  deleteProject(id: string): Promise<void>;
  listPublicLinks(): Promise<LinkItem[]>;
  listAllLinks(): Promise<LinkItem[]>;
  createLink(input: { label: string; url: string }): Promise<LinkItem>;
  updateLink(id: string, input: { label: string; url: string }): Promise<LinkItem>;
  deleteLink(id: string): Promise<void>;
  moveLink(id: string, direction: 'up' | 'down'): Promise<LinkItem>;
  setLinkVisibility(id: string, hidden: boolean): Promise<LinkItem>;
  submitContact(input: ContactRequest): Promise<ContactResponse>;
  listMessages(limit?: number): Promise<MessageRecord[]>;
  listUsers(): Promise<PublicUser[]>;
  createUser(input: { email: string; password: string; role: UserRole }): Promise<PublicUser>;
  deleteUser(id: string): Promise<void>;
  getReport(filters: ReportFilters, groupBy: GroupBy): Promise<ReportResult>;
  downloadReport(filters: ReportFilters, groupBy: GroupBy, format: 'xlsx' | 'pdf'): Promise<{ blob: Blob; filename: string }>;
}

export const apiClient: WebApiClient = {
  async login(email, password) {
    const res = await requestJson<LoginResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setToken(res.token);
    return res;
  },
  logout() {
    clearToken();
  },
  getMe() {
    return requestJson<CurrentUser>('/api/auth/me', { auth: true });
  },
  getProfile() {
    return requestJson<Profile>('/api/content/profile', { cache: 'no-store' });
  },
  updateProfile(input) {
    return requestJson<Profile>('/api/content/profile', {
      method: 'PUT',
      auth: true,
      body: JSON.stringify(input),
    });
  },
  listCvItems() {
    return requestJson<CvItem[]>('/api/content/cv-items', { cache: 'no-store' });
  },
  createCvItem(input) {
    return requestJson<CvItem>('/api/content/cv-items', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(input),
    });
  },
  updateCvItem(id, input) {
    return requestJson<CvItem>(`/api/content/cv-items/${id}`, {
      method: 'PUT',
      auth: true,
      body: JSON.stringify(input),
    });
  },
  deleteCvItem(id) {
    return requestJson<void>(`/api/content/cv-items/${id}`, {
      method: 'DELETE',
      auth: true,
    });
  },
  listProjects() {
    return requestJson<Project[]>('/api/content/projects', { cache: 'no-store' });
  },
  createProject(input) {
    return requestJson<Project>('/api/content/projects', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(input),
    });
  },
  updateProject(id, input) {
    return requestJson<Project>(`/api/content/projects/${id}`, {
      method: 'PUT',
      auth: true,
      body: JSON.stringify(input),
    });
  },
  deleteProject(id) {
    return requestJson<void>(`/api/content/projects/${id}`, {
      method: 'DELETE',
      auth: true,
    });
  },
  listPublicLinks() {
    return requestJson<LinkItem[]>('/api/links', { cache: 'no-store' });
  },
  listAllLinks() {
    return requestJson<LinkItem[]>('/api/links/all', { auth: true });
  },
  createLink(input) {
    return requestJson<LinkItem>('/api/links', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(input),
    });
  },
  updateLink(id, input) {
    return requestJson<LinkItem>(`/api/links/${id}`, {
      method: 'PUT',
      auth: true,
      body: JSON.stringify(input),
    });
  },
  deleteLink(id) {
    return requestJson<void>(`/api/links/${id}`, {
      method: 'DELETE',
      auth: true,
    });
  },
  moveLink(id, direction) {
    return requestJson<LinkItem>(`/api/links/${id}/move`, {
      method: 'POST',
      auth: true,
      body: JSON.stringify({ direction }),
    });
  },
  setLinkVisibility(id, hidden) {
    return requestJson<LinkItem>(`/api/links/${id}/visibility`, {
      method: 'PATCH',
      auth: true,
      body: JSON.stringify({ hidden }),
    });
  },
  submitContact(input) {
    return requestJson<ContactResponse>('/api/notify/contact', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  listMessages(limit = 50) {
    return requestJson<MessageRecord[]>(`/api/notify/messages?limit=${limit}`, { auth: true });
  },
  listUsers() {
    return requestJson<PublicUser[]>('/api/users', { auth: true });
  },
  createUser(input) {
    return requestJson<PublicUser>('/api/users', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(input),
    });
  },
  deleteUser(id) {
    return requestJson<void>(`/api/users/${id}`, {
      method: 'DELETE',
      auth: true,
    });
  },
  getReport(filters, groupBy) {
    return requestJson<ReportResult>(`/api/report/clicks?${buildReportQuery(filters, groupBy)}`, {
      auth: true,
    });
  },
  async downloadReport(filters, groupBy, format) {
    const url = buildReportExportUrl(filters, groupBy, format);
    const token = getToken();
    const res = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      throw new ApiError(res.status, 'EXPORT_ERROR', `Export failed (${res.status})`);
    }
    const blob = await res.blob();
    const filename = extractFilename(
      res.headers.get('content-disposition'),
      `click-report.${format}`
    );
    return { blob, filename };
  },
};
