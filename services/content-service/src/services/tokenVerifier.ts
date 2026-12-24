import { AppError } from '../errors/appError';
import { Role, VerifiedUser } from '../types/content';

export interface TokenVerifier {
  verify(token: string): Promise<VerifiedUser>;
}

/**
 * Verifies bearer tokens against auth-service's POST /auth/verify endpoint.
 */
export class HttpTokenVerifier implements TokenVerifier {
  private readonly verifyUrl: string;

  constructor(authServiceUrl: string) {
    this.verifyUrl = `${authServiceUrl.replace(/\/+$/, '')}/auth/verify`;
  }

  async verify(token: string): Promise<VerifiedUser> {
    let response: Response;
    try {
      response = await fetch(this.verifyUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
    } catch {
      throw new AppError('UNAUTHORIZED', 401, 'Unable to verify token');
    }

    if (!response.ok) {
      throw new AppError('UNAUTHORIZED', 401, 'Invalid or expired token');
    }

    const body = (await response.json()) as { userId?: unknown; role?: unknown };
    if (
      typeof body.userId !== 'string' ||
      (body.role !== 'admin' && body.role !== 'editor')
    ) {
      throw new AppError('UNAUTHORIZED', 401, 'Invalid token payload');
    }

    return { userId: body.userId, role: body.role as Role };
  }
}
