import crypto from 'crypto';
import { CreateUserInput, User, UserRepository } from '../src/repositories/userRepository';

export class FakeUserRepository implements UserRepository {
  private users: User[] = [];

  async findByEmail(email: string): Promise<User | null> {
    return this.users.find((u) => u.email === email) ?? null;
  }

  async findById(id: string): Promise<User | null> {
    return this.users.find((u) => u.id === id) ?? null;
  }

  async create(input: CreateUserInput): Promise<User> {
    const user: User = {
      id: crypto.randomUUID(),
      email: input.email,
      passwordHash: input.passwordHash,
      role: input.role,
      createdAt: new Date(),
    };
    this.users.push(user);
    return user;
  }

  async list(): Promise<User[]> {
    return [...this.users];
  }

  async delete(id: string): Promise<boolean> {
    const index = this.users.findIndex((u) => u.id === id);
    if (index === -1) {
      return false;
    }
    this.users.splice(index, 1);
    return true;
  }

  async countAdmins(): Promise<number> {
    return this.users.filter((u) => u.role === 'admin').length;
  }
}
