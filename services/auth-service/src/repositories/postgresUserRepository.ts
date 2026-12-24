import { Pool } from 'pg';
import { CreateUserInput, User, UserRepository, UserRole } from './userRepository';

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: Date;
}

function mapRowToUser(row: UserRow): User {
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    createdAt: row.created_at,
  };
}

export class PostgresUserRepository implements UserRepository {
  constructor(private readonly db: Pool) {}

  async findByEmail(email: string): Promise<User | null> {
    const result = await this.db.query<UserRow>(
      'SELECT id, email, password_hash, role, created_at FROM auth.users WHERE email = $1',
      [email]
    );
    return result.rows[0] ? mapRowToUser(result.rows[0]) : null;
  }

  async findById(id: string): Promise<User | null> {
    const result = await this.db.query<UserRow>(
      'SELECT id, email, password_hash, role, created_at FROM auth.users WHERE id = $1',
      [id]
    );
    return result.rows[0] ? mapRowToUser(result.rows[0]) : null;
  }

  async create(input: CreateUserInput): Promise<User> {
    const result = await this.db.query<UserRow>(
      `INSERT INTO auth.users (email, password_hash, role)
       VALUES ($1, $2, $3)
       RETURNING id, email, password_hash, role, created_at`,
      [input.email, input.passwordHash, input.role]
    );
    return mapRowToUser(result.rows[0]);
  }

  async list(): Promise<User[]> {
    const result = await this.db.query<UserRow>(
      'SELECT id, email, password_hash, role, created_at FROM auth.users ORDER BY created_at ASC'
    );
    return result.rows.map(mapRowToUser);
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.db.query('DELETE FROM auth.users WHERE id = $1', [id]);
    return (result.rowCount ?? 0) > 0;
  }

  async countAdmins(): Promise<number> {
    const result = await this.db.query<{ count: number }>(
      "SELECT COUNT(*)::int AS count FROM auth.users WHERE role = 'admin'"
    );
    return result.rows[0].count;
  }
}
