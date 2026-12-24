import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { AppError } from '../src/errors/appError';
import { ContentService } from '../src/services/contentService';
import { TokenVerifier } from '../src/services/tokenVerifier';
import { Role, VerifiedUser } from '../src/types/content';
import { FakeContentRepository } from './fakeContentRepository';

class MockTokenVerifier implements TokenVerifier {
  async verify(token: string): Promise<VerifiedUser> {
    if (token === 'admin-token') {
      return { userId: '11111111-1111-1111-1111-111111111111', role: 'admin' };
    }
    if (token === 'editor-token') {
      return { userId: '22222222-2222-2222-2222-222222222222', role: 'editor' };
    }
    if (token === 'visitor-token') {
      return {
        userId: '33333333-3333-3333-3333-333333333333',
        role: 'visitor' as Role,
      };
    }
    throw new AppError('UNAUTHORIZED', 401, 'Invalid or expired token');
  }
}

describe('content-service routes', () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    const repo = new FakeContentRepository();
    const contentService = new ContentService(repo);
    const tokenVerifier = new MockTokenVerifier();
    app = createApp({ contentService, tokenVerifier });
  });

  it('GET /health returns ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  describe('profile', () => {
    it('allows public GET /profile and authenticated PUT /profile for admin and editor', async () => {
      const initialRes = await request(app).get('/profile');
      expect(initialRes.status).toBe(200);
      expect(initialRes.body).toEqual({
        name: '',
        title: '',
        bio: '',
        photoUrl: null,
        contactEmail: '',
      });

      const adminUpdate = await request(app)
        .put('/profile')
        .set('Authorization', 'Bearer admin-token')
        .send({
          name: 'Abebe Kebede',
          title: 'Software Engineer',
          bio: 'Building component-based systems.',
          photoUrl: 'https://example.com/photo.jpg',
          contactEmail: 'abebe@example.com',
        });

      expect(adminUpdate.status).toBe(200);
      expect(adminUpdate.body.name).toBe('Abebe Kebede');

      const editorUpdate = await request(app)
        .put('/profile')
        .set('Authorization', 'Bearer editor-token')
        .send({
          name: 'Abebe Kebede',
          title: 'Senior Software Engineer',
          bio: 'Updated bio.',
          photoUrl: null,
          contactEmail: 'abebe@example.com',
        });

      expect(editorUpdate.status).toBe(200);
      expect(editorUpdate.body.title).toBe('Senior Software Engineer');
    });

    it('rejects unauthenticated or unauthorized PUT /profile', async () => {
      const noToken = await request(app).put('/profile').send({});
      expect(noToken.status).toBe(401);
      expect(noToken.body.error.code).toBe('UNAUTHORIZED');

      const badRole = await request(app)
        .put('/profile')
        .set('Authorization', 'Bearer visitor-token')
        .send({});
      expect(badRole.status).toBe(403);
      expect(badRole.body.error.code).toBe('FORBIDDEN');
    });

    it('rejects invalid photoUrl and invalid email', async () => {
      const badUrl = await request(app)
        .put('/profile')
        .set('Authorization', 'Bearer admin-token')
        .send({
          name: 'Abebe',
          title: 'Engineer',
          bio: 'Bio',
          photoUrl: 'ftp://example.com/photo.jpg',
          contactEmail: 'abebe@example.com',
        });
      expect(badUrl.status).toBe(400);
      expect(badUrl.body.error.code).toBe('VALIDATION_ERROR');

      const badEmail = await request(app)
        .put('/profile')
        .set('Authorization', 'Bearer admin-token')
        .send({
          name: 'Abebe',
          title: 'Engineer',
          bio: 'Bio',
          contactEmail: 'not-an-email',
        });
      expect(badEmail.status).toBe(400);
      expect(badEmail.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns a validation error for malformed JSON', async () => {
      const res = await request(app)
        .put('/profile')
        .set('Authorization', 'Bearer editor-token')
        .type('json')
        .send('{');

      expect(res.status).toBe(400);
      expect(res.body).toEqual({
        error: { code: 'VALIDATION_ERROR', message: 'Request body contains invalid JSON' },
      });
    });
  });

  describe('cv-items', () => {
    it('supports CRUD and public listing', async () => {
      const createRes = await request(app)
        .post('/cv-items')
        .set('Authorization', 'Bearer editor-token')
        .send({
          type: 'education',
          title: 'BSc Software Engineering',
          place: 'AASTU',
          startDate: '2022-09-01',
          endDate: '2026-06-30',
          description: 'Undergraduate degree',
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.id).toBeTypeOf('string');

      const listRes = await request(app).get('/cv-items');
      expect(listRes.status).toBe(200);
      expect(listRes.body).toHaveLength(1);

      const updateRes = await request(app)
        .put(`/cv-items/${createRes.body.id}`)
        .set('Authorization', 'Bearer admin-token')
        .send({
          type: 'education',
          title: 'BSc Software Engineering (Honors)',
          place: 'AASTU',
          startDate: '2022-09-01',
          endDate: null,
          description: 'Updated',
        });
      expect(updateRes.status).toBe(200);
      expect(updateRes.body.title).toBe('BSc Software Engineering (Honors)');

      const delRes = await request(app)
        .delete(`/cv-items/${createRes.body.id}`)
        .set('Authorization', 'Bearer admin-token');
      expect(delRes.status).toBe(204);
    });

    it('rejects endDate before startDate, invalid type, and unknown IDs', async () => {
      const badDate = await request(app)
        .post('/cv-items')
        .set('Authorization', 'Bearer admin-token')
        .send({
          type: 'experience',
          title: 'Intern',
          place: 'Tech Co',
          startDate: '2025-05-01',
          endDate: '2025-01-01',
          description: 'Invalid range',
        });
      expect(badDate.status).toBe(400);
      expect(badDate.body.error.code).toBe('VALIDATION_ERROR');

      const badType = await request(app)
        .post('/cv-items')
        .set('Authorization', 'Bearer admin-token')
        .send({
          type: 'hobby',
          title: 'Chess',
          place: 'Club',
          startDate: '2024-01-01',
          description: 'Invalid type',
        });
      expect(badType.status).toBe(400);

      const missingId = '99999999-9999-9999-9999-999999999999';
      const notFound = await request(app)
        .delete(`/cv-items/${missingId}`)
        .set('Authorization', 'Bearer admin-token');
      expect(notFound.status).toBe(404);
      expect(notFound.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('projects', () => {
    it('returns projects sorted by position and supports CRUD', async () => {
      await request(app)
        .post('/projects')
        .set('Authorization', 'Bearer admin-token')
        .send({
          title: 'Second Project',
          description: 'Position 2',
          url: 'https://github.com/example/two',
          imageUrl: 'https://example.com/two.png',
          position: 2,
        });

      const firstRes = await request(app)
        .post('/projects')
        .set('Authorization', 'Bearer editor-token')
        .send({
          title: 'First Project',
          description: 'Position 1',
          url: 'https://github.com/example/one',
          position: 1,
        });

      expect(firstRes.status).toBe(201);

      const listRes = await request(app).get('/projects');
      expect(listRes.status).toBe(200);
      expect(listRes.body.map((p: { title: string }) => p.title)).toEqual([
        'First Project',
        'Second Project',
      ]);

      const updateRes = await request(app)
        .put(`/projects/${firstRes.body.id}`)
        .set('Authorization', 'Bearer admin-token')
        .send({
          title: 'First Project Updated',
          description: 'Moved to 5',
          position: 5,
        });
      expect(updateRes.status).toBe(200);

      const reorderedRes = await request(app).get('/projects');
      expect(reorderedRes.body.map((p: { title: string }) => p.title)).toEqual([
        'Second Project',
        'First Project Updated',
      ]);

      const delRes = await request(app)
        .delete(`/projects/${firstRes.body.id}`)
        .set('Authorization', 'Bearer admin-token');
      expect(delRes.status).toBe(204);
    });

    it('rejects non-http URLs and negative position', async () => {
      const badUrl = await request(app)
        .post('/projects')
        .set('Authorization', 'Bearer admin-token')
        .send({
          title: 'Bad URL',
          description: 'Desc',
          url: 'javascript:alert(1)',
          position: 0,
        });
      expect(badUrl.status).toBe(400);
      expect(badUrl.body.error.code).toBe('VALIDATION_ERROR');

      const badPos = await request(app)
        .post('/projects')
        .set('Authorization', 'Bearer admin-token')
        .send({
          title: 'Negative Pos',
          description: 'Desc',
          position: -1,
        });
      expect(badPos.status).toBe(400);
      expect(badPos.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('enforces the PostgreSQL integer limit on create and update', async () => {
      const project = { title: 'Project', description: 'Description', position: 2_147_483_647 };
      const tooLarge = { ...project, position: 2_147_483_648 };

      const rejectedCreate = await request(app)
        .post('/projects')
        .set('Authorization', 'Bearer editor-token')
        .send(tooLarge);
      expect(rejectedCreate.status).toBe(400);
      expect(rejectedCreate.body.error.code).toBe('VALIDATION_ERROR');

      const created = await request(app)
        .post('/projects')
        .set('Authorization', 'Bearer editor-token')
        .send(project);
      expect(created.status).toBe(201);
      expect(created.body.position).toBe(project.position);

      const rejectedUpdate = await request(app)
        .put(`/projects/${created.body.id}`)
        .set('Authorization', 'Bearer editor-token')
        .send(tooLarge);
      expect(rejectedUpdate.status).toBe(400);
      expect(rejectedUpdate.body.error.code).toBe('VALIDATION_ERROR');

      const listed = await request(app).get('/projects');
      expect(listed.status).toBe(200);
      expect(listed.body).toEqual([created.body]);
    });
  });
});
