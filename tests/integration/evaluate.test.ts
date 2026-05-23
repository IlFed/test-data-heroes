import request from 'supertest';
import { Knex } from 'knex';
import { Express } from 'express';
import { createTestContext, cleanUserData } from '../helpers/test-context';

describe('Evaluate API', () => {
  let db: Knex;
  let app: Express;

  beforeAll(() => {
    const ctx = createTestContext();
    db = ctx.db;
    app = ctx.app;
  });

  beforeEach(async () => {
    await cleanUserData(db);
  });

  afterAll(async () => {
    await db.destroy();
  });

  describe('Default preferences in evaluation', () => {
    it('should allow transactional email (enabled by default)', async () => {
      const res = await request(app)
        .post('/evaluate')
        .send({
          userId: 'eval-user-1',
          notificationType: 'transactional',
          channel: 'email',
          region: 'US',
          datetime: '2026-05-21T14:00:00Z',
        })
        .expect(200);
      expect(res.body.decision).toBe('allow');
    });

    it('should deny marketing email (disabled by default)', async () => {
      const res = await request(app)
        .post('/evaluate')
        .send({
          userId: 'eval-user-2',
          notificationType: 'marketing',
          channel: 'email',
          region: 'US',
          datetime: '2026-05-21T14:00:00Z',
        })
        .expect(200);
      expect(res.body.decision).toBe('deny');
      expect(res.body.reason).toBe('disabled_by_default');
    });
  });

  describe('User preference overrides', () => {
    it('should allow marketing email when user explicitly enables it', async () => {
      const userId = 'eval-override-1';
      await request(app)
        .post(`/users/${userId}/preferences`)
        .send({ preferences: [{ notificationType: 'marketing', channel: 'email', enabled: true }] })
        .expect(200);

      const res = await request(app)
        .post('/evaluate')
        .send({ userId, notificationType: 'marketing', channel: 'email', region: 'US', datetime: '2026-05-21T14:00:00Z' })
        .expect(200);
      expect(res.body.decision).toBe('allow');
    });

    it('should deny when user explicitly disables a notification', async () => {
      const userId = 'eval-override-2';
      await request(app)
        .post(`/users/${userId}/preferences`)
        .send({ preferences: [{ notificationType: 'transactional', channel: 'email', enabled: false }] })
        .expect(200);

      const res = await request(app)
        .post('/evaluate')
        .send({ userId, notificationType: 'transactional', channel: 'email', region: 'US', datetime: '2026-05-21T14:00:00Z' })
        .expect(200);
      expect(res.body.decision).toBe('deny');
      expect(res.body.reason).toBe('disabled_by_user_preference');
    });
  });

  describe('Quiet hours', () => {
    it('should deny marketing push during quiet hours', async () => {
      const userId = 'eval-qh-1';
      await request(app)
        .post(`/users/${userId}/preferences`)
        .send({
          preferences: [{ notificationType: 'marketing', channel: 'push', enabled: true }],
          quietHours: { startTime: '22:00', endTime: '08:00', timezone: 'Europe/Moscow' },
        })
        .expect(200);

      // 23:30 Moscow (UTC+3) = 20:30 UTC
      const res = await request(app)
        .post('/evaluate')
        .send({ userId, notificationType: 'marketing', channel: 'push', region: 'RU', datetime: '2026-05-21T20:30:00Z' })
        .expect(200);
      expect(res.body.decision).toBe('deny');
      expect(res.body.reason).toBe('blocked_by_quiet_hours');
    });

    it('should allow marketing push outside quiet hours', async () => {
      const userId = 'eval-qh-2';
      await request(app)
        .post(`/users/${userId}/preferences`)
        .send({
          preferences: [{ notificationType: 'marketing', channel: 'push', enabled: true }],
          quietHours: { startTime: '22:00', endTime: '08:00', timezone: 'Europe/Moscow' },
        })
        .expect(200);

      // 12:00 Moscow = 09:00 UTC
      const res = await request(app)
        .post('/evaluate')
        .send({ userId, notificationType: 'marketing', channel: 'push', region: 'RU', datetime: '2026-05-21T09:00:00Z' })
        .expect(200);
      expect(res.body.decision).toBe('allow');
    });

    it('should allow transactional during quiet hours (bypass)', async () => {
      const userId = 'eval-qh-3';
      await request(app)
        .post(`/users/${userId}/preferences`)
        .send({ quietHours: { startTime: '22:00', endTime: '08:00', timezone: 'Europe/Moscow' } })
        .expect(200);

      // 23:30 Moscow = 20:30 UTC
      const res = await request(app)
        .post('/evaluate')
        .send({ userId, notificationType: 'transactional', channel: 'email', region: 'RU', datetime: '2026-05-21T20:30:00Z' })
        .expect(200);
      expect(res.body.decision).toBe('allow');
    });
  });

  describe('Global policies', () => {
    it('should deny marketing SMS in EU when global policy exists', async () => {
      await db('global_policies').insert({
        notification_type: 'marketing', channel: 'sms', region: 'EU', reason: 'GDPR compliance',
      });

      const res = await request(app)
        .post('/evaluate')
        .send({ userId: 'eval-gp-1', notificationType: 'marketing', channel: 'sms', region: 'EU', datetime: '2026-05-21T14:00:00Z' })
        .expect(200);
      expect(res.body.decision).toBe('deny');
      expect(res.body.reason).toBe('blocked_by_global_policy');
    });

    it('should allow the same notification in a different region', async () => {
      await db('global_policies').insert({
        notification_type: 'marketing', channel: 'sms', region: 'EU', reason: 'GDPR',
      });
      await request(app)
        .post('/users/eval-gp-2/preferences')
        .send({ preferences: [{ notificationType: 'marketing', channel: 'sms', enabled: true }] })
        .expect(200);

      const res = await request(app)
        .post('/evaluate')
        .send({ userId: 'eval-gp-2', notificationType: 'marketing', channel: 'sms', region: 'US', datetime: '2026-05-21T14:00:00Z' })
        .expect(200);
      expect(res.body.decision).toBe('allow');
    });

    it('global policy takes priority over user preference', async () => {
      const userId = 'eval-gp-3';
      await request(app)
        .post(`/users/${userId}/preferences`)
        .send({ preferences: [{ notificationType: 'marketing', channel: 'email', enabled: true }] })
        .expect(200);
      await db('global_policies').insert({ notification_type: 'marketing', channel: 'email', region: 'EU' });

      const res = await request(app)
        .post('/evaluate')
        .send({ userId, notificationType: 'marketing', channel: 'email', region: 'EU', datetime: '2026-05-21T14:00:00Z' })
        .expect(200);
      expect(res.body.decision).toBe('deny');
      expect(res.body.reason).toBe('blocked_by_global_policy');
    });
  });

  describe('Validation', () => {
    it('should return 400 for invalid datetime', async () => {
      await request(app)
        .post('/evaluate')
        .send({ userId: 'v1', notificationType: 'marketing', channel: 'email', region: 'US', datetime: 'bad' })
        .expect(400);
    });

    it('should return 400 for missing fields', async () => {
      await request(app).post('/evaluate').send({ userId: 'v2' }).expect(400);
    });
  });
});
