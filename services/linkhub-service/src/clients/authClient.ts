import { AppError } from '../errors/appError';

export interface VerifiedUser {
  userId: string;
  role: 'admin' | 'editor';
}

export interface TokenVerifier {
  verify(token: string): Promise<VerifiedUser>;
}

export class HttpTokenVerifier implements TokenVerifier {
  constructor(private readonly baseUrl: string, private readonly timeoutMs: number) {}

  async verify(token: string): Promise<VerifiedUser> {
    let response: globalThis.Response;
    try {
      response = await fetch(`${this.baseUrl}/auth/verify`, {
        method: 'POST',
        redirect: 'error',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch {
      throw new AppError('PROVIDER_ERROR', 502, 'Authentication service unavailable');
    }
    if (!response.ok) {
      void response.body?.cancel().catch(() => {});
      if (response.status === 401) throw new AppError('UNAUTHORIZED', 401, 'Invalid or expired token');
      throw new AppError('PROVIDER_ERROR', 502, 'Authentication service unavailable');
    }
    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new AppError('PROVIDER_ERROR', 502, 'Invalid authentication response');
    }
    if (!payload || typeof payload !== 'object') {
      throw new AppError('PROVIDER_ERROR', 502, 'Invalid authentication response');
    }
    const { userId, role } = payload as Record<string, unknown>;
    if (typeof userId !== 'string' ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId) ||
        (role !== 'admin' && role !== 'editor')) {
      throw new AppError('PROVIDER_ERROR', 502, 'Invalid authentication response');
    }
    return { userId, role };
  }
}
