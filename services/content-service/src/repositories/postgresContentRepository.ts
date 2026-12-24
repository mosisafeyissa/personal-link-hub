import { Pool } from 'pg';
import {
  CvItem,
  CvItemInput,
  CvItemType,
  Profile,
  ProfileInput,
  Project,
  ProjectInput,
} from '../types/content';
import { ContentRepository } from './contentRepository';

interface ProfileRow {
  name: string;
  title: string;
  bio: string;
  photo_url: string | null;
  contact_email: string;
}

interface CvItemRow {
  id: string;
  type: CvItemType;
  title: string;
  place: string;
  start_date: string;
  end_date: string | null;
  description: string;
}

interface ProjectRow {
  id: string;
  title: string;
  description: string;
  url: string | null;
  image_url: string | null;
  position: number;
}

function mapProfileRow(row: ProfileRow): Profile {
  return {
    name: row.name,
    title: row.title,
    bio: row.bio,
    photoUrl: row.photo_url,
    contactEmail: row.contact_email,
  };
}

function mapCvItemRow(row: CvItemRow): CvItem {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    place: row.place,
    startDate: row.start_date,
    endDate: row.end_date,
    description: row.description,
  };
}

function mapProjectRow(row: ProjectRow): Project {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    url: row.url,
    imageUrl: row.image_url,
    position: row.position,
  };
}

export class PostgresContentRepository implements ContentRepository {
  constructor(private readonly db: Pool) {}

  async getProfile(): Promise<Profile> {
    const result = await this.db.query<ProfileRow>(
      `SELECT name, title, bio, photo_url, contact_email
       FROM content.profile
       WHERE id = 1`
    );

    if (result.rows.length === 0) {
      return {
        name: '',
        title: '',
        bio: '',
        photoUrl: null,
        contactEmail: '',
      };
    }

    return mapProfileRow(result.rows[0]);
  }

  async upsertProfile(input: ProfileInput): Promise<Profile> {
    const result = await this.db.query<ProfileRow>(
      `INSERT INTO content.profile (id, name, title, bio, photo_url, contact_email, updated_at)
       VALUES (1, $1, $2, $3, $4, $5, NOW())
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name,
         title = EXCLUDED.title,
         bio = EXCLUDED.bio,
         photo_url = EXCLUDED.photo_url,
         contact_email = EXCLUDED.contact_email,
         updated_at = NOW()
       RETURNING name, title, bio, photo_url, contact_email`,
      [
        input.name,
        input.title,
        input.bio,
        input.photoUrl ?? null,
        input.contactEmail,
      ]
    );

    return mapProfileRow(result.rows[0]);
  }

  async listCvItems(): Promise<CvItem[]> {
    const result = await this.db.query<CvItemRow>(
      `SELECT id, type, title, place,
              TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date,
              TO_CHAR(end_date, 'YYYY-MM-DD') AS end_date,
              description
       FROM content.cv_items
       ORDER BY start_date DESC, created_at ASC`
    );

    return result.rows.map(mapCvItemRow);
  }

  async createCvItem(input: CvItemInput): Promise<CvItem> {
    const result = await this.db.query<CvItemRow>(
      `INSERT INTO content.cv_items (type, title, place, start_date, end_date, description)
       VALUES ($1, $2, $3, $4::date, $5::date, $6)
       RETURNING id, type, title, place,
                 TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date,
                 TO_CHAR(end_date, 'YYYY-MM-DD') AS end_date,
                 description`,
      [
        input.type,
        input.title,
        input.place,
        input.startDate,
        input.endDate ?? null,
        input.description,
      ]
    );

    return mapCvItemRow(result.rows[0]);
  }

  async updateCvItem(id: string, input: CvItemInput): Promise<CvItem | null> {
    const result = await this.db.query<CvItemRow>(
      `UPDATE content.cv_items
       SET type = $2,
           title = $3,
           place = $4,
           start_date = $5::date,
           end_date = $6::date,
           description = $7,
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, type, title, place,
                 TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date,
                 TO_CHAR(end_date, 'YYYY-MM-DD') AS end_date,
                 description`,
      [
        id,
        input.type,
        input.title,
        input.place,
        input.startDate,
        input.endDate ?? null,
        input.description,
      ]
    );

    if (result.rows.length === 0) {
      return null;
    }

    return mapCvItemRow(result.rows[0]);
  }

  async deleteCvItem(id: string): Promise<boolean> {
    const result = await this.db.query(
      `DELETE FROM content.cv_items WHERE id = $1`,
      [id]
    );
    return (result.rowCount ?? 0) > 0;
  }

  async listProjects(): Promise<Project[]> {
    const result = await this.db.query<ProjectRow>(
      `SELECT id, title, description, url, image_url, position
       FROM content.projects
       ORDER BY position ASC, created_at ASC`
    );

    return result.rows.map(mapProjectRow);
  }

  async createProject(input: ProjectInput): Promise<Project> {
    const result = await this.db.query<ProjectRow>(
      `INSERT INTO content.projects (title, description, url, image_url, position)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, title, description, url, image_url, position`,
      [
        input.title,
        input.description,
        input.url ?? null,
        input.imageUrl ?? null,
        input.position,
      ]
    );

    return mapProjectRow(result.rows[0]);
  }

  async updateProject(id: string, input: ProjectInput): Promise<Project | null> {
    const result = await this.db.query<ProjectRow>(
      `UPDATE content.projects
       SET title = $2,
           description = $3,
           url = $4,
           image_url = $5,
           position = $6,
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, title, description, url, image_url, position`,
      [
        id,
        input.title,
        input.description,
        input.url ?? null,
        input.imageUrl ?? null,
        input.position,
      ]
    );

    if (result.rows.length === 0) {
      return null;
    }

    return mapProjectRow(result.rows[0]);
  }

  async deleteProject(id: string): Promise<boolean> {
    const result = await this.db.query(
      `DELETE FROM content.projects WHERE id = $1`,
      [id]
    );
    return (result.rowCount ?? 0) > 0;
  }
}
