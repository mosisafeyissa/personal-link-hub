import { AppError } from '../errors/appError';

export interface VerifiedUser {
  userId: string;
  role: 'admin' | 'editor';
}

export interface TokenVerifier {
  verify(token: string): Promise<VerifiedUser>;
}

export class HttpTokenVerifier implements TokenVerifier {
  private readonly verifyUrl: string;

  constructor(authServiceUrl: string, private readonly timeoutMs = 2000) {
    this.verifyUrl = `${authServiceUrl.replace(/\/+$/, '')}/auth/verify`;
  }

  async verify(token: string): Promise<VerifiedUser> {
    let response: Response;
    try {
      response = await fetch(this.verifyUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch {
      throw new AppError('PROVIDER_ERROR', 502, 'Authentication service unavailable');
    }

    if (!response.ok) {
      if (response.status === 401) {
        throw new AppError('UNAUTHORIZED', 401, 'Invalid or expired token');
      }
      throw new AppError('PROVIDER_ERROR', 502, 'Authentication service unavailable');
    }

    const body = (await response.json()) as { userId?: unknown; role?: unknown };
    if (
      typeof body.userId !== 'string' ||
      (body.role !== 'admin' && body.role !== 'editor')
    ) {
      throw new AppError('PROVIDER_ERROR', 502, 'Invalid authentication response');
    }

    return { userId: body.userId, role: body.role };
  }
}
