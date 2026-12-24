import jwt from 'jsonwebtoken';
import { UserRole } from '../repositories/userRepository';

export interface TokenPayload {
  userId: string;
  role: UserRole;
}

export interface TokenService {
  sign(payload: TokenPayload): string;
  verify(token: string): TokenPayload;
}

export class JwtTokenService implements TokenService {
  constructor(private readonly secret: string) {
    if (!secret) {
      throw new Error('JWT_SECRET environment variable is required');
    }
  }

  sign(payload: TokenPayload): string {
    return jwt.sign(payload, this.secret, { expiresIn: '1h' });
  }

  verify(token: string): TokenPayload {
    const decoded = jwt.verify(token, this.secret);
    if (
      typeof decoded !== 'object' ||
      decoded === null ||
      typeof decoded.userId !== 'string' ||
      (decoded.role !== 'admin' && decoded.role !== 'editor')
    ) {
      throw new Error('Invalid token payload');
    }
    return { userId: decoded.userId, role: decoded.role };
  }
}
