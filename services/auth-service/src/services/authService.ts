import { AppError } from '../errors/appError';
import { User, UserRepository, UserRole } from '../repositories/userRepository';
import { PasswordHasher } from './passwordHasher';
import { TokenService } from './tokenService';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface LoginResult {
  token: string;
  role: UserRole;
}

export interface CurrentUserResult {
  userId: string;
  email: string;
  role: UserRole;
}

export interface PublicUser {
  id: string;
  email: string;
  role: UserRole;
  createdAt: Date;
}

export interface CreateUserParams {
  email: string;
  password: string;
  role: string;
}

function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

export class AuthService {
  constructor(
    private readonly userRepo: UserRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenService: TokenService
  ) {}

  async login(email: string, password: string): Promise<LoginResult> {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.userRepo.findByEmail(normalizedEmail);

    if (!user) {
      throw new AppError('UNAUTHORIZED', 401, 'Invalid email or password');
    }

    const passwordMatches = await this.passwordHasher.compare(password, user.passwordHash);
    if (!passwordMatches) {
      throw new AppError('UNAUTHORIZED', 401, 'Invalid email or password');
    }

    const token = this.tokenService.sign({ userId: user.id, role: user.role });
    return { token, role: user.role };
  }

  async getCurrentUser(userId: string): Promise<CurrentUserResult> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new AppError('UNAUTHORIZED', 401, 'User not found');
    }
    return { userId: user.id, email: user.email, role: user.role };
  }

  verifyToken(token: string): { userId: string; role: UserRole } {
    try {
      return this.tokenService.verify(token);
    } catch {
      throw new AppError('UNAUTHORIZED', 401, 'Invalid or expired token');
    }
  }

  async listUsers(): Promise<PublicUser[]> {
    const users = await this.userRepo.list();
    return users.map(toPublicUser);
  }

  async createUser(input: CreateUserParams): Promise<PublicUser> {
    if (typeof input.email !== 'string' || !EMAIL_REGEX.test(input.email.trim())) {
      throw new AppError('VALIDATION_ERROR', 400, 'A valid email is required');
    }
    if (typeof input.password !== 'string' || input.password.length < 8) {
      throw new AppError(
        'VALIDATION_ERROR',
        400,
        'Password must be at least 8 characters long'
      );
    }
    if (input.role !== 'admin' && input.role !== 'editor') {
      throw new AppError(
        'VALIDATION_ERROR',
        400,
        "Role must be either 'admin' or 'editor'"
      );
    }

    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = await this.userRepo.findByEmail(normalizedEmail);
    if (existing) {
      throw new AppError('VALIDATION_ERROR', 400, 'Email is already in use');
    }

    const passwordHash = await this.passwordHasher.hash(input.password);
    const created = await this.userRepo.create({
      email: normalizedEmail,
      passwordHash,
      role: input.role,
    });
    return toPublicUser(created);
  }

  async deleteUser(id: string): Promise<void> {
    const user = await this.userRepo.findById(id);
    if (!user) {
      throw new AppError('NOT_FOUND', 404, 'User not found');
    }

    if (user.role === 'admin') {
      const adminCount = await this.userRepo.countAdmins();
      if (adminCount <= 1) {
        throw new AppError(
          'VALIDATION_ERROR',
          400,
          'Cannot delete the last remaining admin'
        );
      }
    }

    await this.userRepo.delete(id);
  }

  async seedInitialAdmin(adminEmail?: string, adminPassword?: string): Promise<void> {
    const existingUsers = await this.userRepo.list();
    if (existingUsers.length > 0) {
      return;
    }

    if (!adminEmail || !adminPassword) {
      console.warn(
        'No users exist in auth.users and ADMIN_EMAIL or ADMIN_PASSWORD is missing; skipping initial admin seed.'
      );
      return;
    }

    const passwordHash = await this.passwordHasher.hash(adminPassword);
    await this.userRepo.create({
      email: adminEmail.trim().toLowerCase(),
      passwordHash,
      role: 'admin',
    });
    console.log('Seeded initial admin user.');
  }
}
