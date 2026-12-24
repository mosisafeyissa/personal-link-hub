export type UserRole = 'admin' | 'editor';

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: Date;
}

export interface CreateUserInput {
  email: string;
  passwordHash: string;
  role: UserRole;
}

/**
 * Storage contract for user records.
 * The service layer depends only on this interface so tests can swap in a mock.
 */
export interface UserRepository {
  findByEmail(email: string): Promise<User | null>;
  findById(id: string): Promise<User | null>;
  create(input: CreateUserInput): Promise<User>;
  list(): Promise<User[]>;
  delete(id: string): Promise<boolean>;
  countAdmins(): Promise<number>;
}
