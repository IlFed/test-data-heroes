import request from 'supertest';
import { Knex } from 'knex';
import { Express } from 'express';
import { createTestContext, cleanUserData } from '../helpers/test-context';

describe('Preferences API', () => {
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

  // ─────────────────────────────────────────────────────────────
  // Scenario 1: New user gets default preferences
  // ─────────────────────────────────────────────────────────────
  describe('Scenario 1: New user and defaults', () => {
    it('should return default preferences for a user with no overrides', async () => {
      const res = await request(app)
        .get('/users/new-user-1/preferences')
        .expect(200);

      expect(res.body.userId).toBe('new-user-1');
      expect(res.body.preferences).toBeInstanceOf(Array);
      expect(res.body.preferences.length).toBeGreaterThan(0);

      // All should be from 'default' source
      for (const pref of res.body.preferences) {
        expect(pref.source).toBe('default');
      }

      // transactional email should be enabled by default
      const txEmail = res.body.preferences.find(
        (p: any) => p.notificationType === 'transactional' && p.channel === 'email',
      );
      expect(txEmail).toBeDefined();
      expect(txEmail.enabled).toBe(true);

      // marketing email should be disabled by default
      const mktEmail = res.body.preferences.find(
        (p: any) => p.notificationType === 'marketing' && p.channel === 'email',
      );
      expect(mktEmail).toBeDefined();
      expect(mktEmail.enabled).toBe(false);

      // No quiet hours
      expect(res.body.quietHours).toBeNull();
    });
  });

  // ─────────────────────────────────────────────────────────────
  // Scenario 2: User changes preferences
  // ─────────────────────────────────────────────────────────────
  describe('Scenario 2: User preference changes', () => {
    it('should allow a user to disable marketing email', async () => {
      const userId = 'user-pref-test';

      // First enable marketing email (override default which is disabled)
      await request(app)
        .post(`/users/${userId}/preferences`)
        .send({
          preferences: [
            { notificationType: 'marketing', channel: 'email', enabled: true },
          ],
        })
        .expect(200);

      // Now disable it
      const res = await request(app)
        .post(`/users/${userId}/preferences`)
        .send({
          preferences: [
            { notificationType: 'marketing', channel: 'email', enabled: false },
          ],
        })
        .expect(200);

      const mktEmail = res.body.preferences.find(
        (p: any) => p.notificationType === 'marketing' && p.channel === 'email',
      );
      expect(mktEmail.enabled).toBe(false);
      expect(mktEmail.source).toBe('user');

      // Transactional email should remain enabled (untouched)
      const txEmail = res.body.preferences.find(
        (p: any) => p.notificationType === 'transactional' && p.channel === 'email',
      );
      expect(txEmail.enabled).toBe(true);
    });

    it('should reflect user override in GET after POST', async () => {
      const userId = 'user-get-test';

      await request(app)
        .post(`/users/${userId}/preferences`)
        .send({
          preferences: [
            { notificationType: 'social', channel: 'push', enabled: false },
          ],
        })
        .expect(200);

      const res = await request(app)
        .get(`/users/${userId}/preferences`)
        .expect(200);

      const socialPush = res.body.preferences.find(
        (p: any) => p.notificationType === 'social' && p.channel === 'push',
      );
      expect(socialPush.enabled).toBe(false);
      expect(socialPush.source).toBe('user');
    });
  });

  // ─────────────────────────────────────────────────────────────
  // Scenario 3: Quiet hours
  // ─────────────────────────────────────────────────────────────
  describe('Scenario 3: Quiet hours', () => {
    it('should set and return quiet hours', async () => {
      const userId = 'user-qh-test';

      const res = await request(app)
        .post(`/users/${userId}/preferences`)
        .send({
          quietHours: {
            startTime: '22:00',
            endTime: '08:00',
            timezone: 'Europe/Moscow',
          },
        })
        .expect(200);

      expect(res.body.quietHours).toEqual({
        startTime: '22:00',
        endTime: '08:00',
        timezone: 'Europe/Moscow',
      });
    });

    it('should remove quiet hours when null is sent', async () => {
      const userId = 'user-qh-remove';

      // Set quiet hours
      await request(app)
        .post(`/users/${userId}/preferences`)
        .send({
          quietHours: {
            startTime: '23:00',
            endTime: '07:00',
            timezone: 'UTC',
          },
        })
        .expect(200);

      // Remove them
      const res = await request(app)
        .post(`/users/${userId}/preferences`)
        .send({ quietHours: null })
        .expect(200);

      expect(res.body.quietHours).toBeNull();
    });
  });

  // ─────────────────────────────────────────────────────────────
  // Scenario 5: Idempotency
  // ─────────────────────────────────────────────────────────────
  describe('Scenario 5: Idempotency', () => {
    it('should produce the same result when the same change is applied twice', async () => {
      const userId = 'user-idemp';
      const payload = {
        preferences: [
          { notificationType: 'marketing', channel: 'email', enabled: false },
        ],
      };

      // Apply the same change twice
      const res1 = await request(app)
        .post(`/users/${userId}/preferences`)
        .send(payload)
        .expect(200);

      const res2 = await request(app)
        .post(`/users/${userId}/preferences`)
        .send(payload)
        .expect(200);

      // Results should be identical
      expect(res1.body.preferences).toEqual(res2.body.preferences);
      expect(res1.body.quietHours).toEqual(res2.body.quietHours);

      // Only one record in the database
      const rows = await db('user_preferences')
        .where({ user_id: userId, notification_type: 'marketing', channel: 'email' });
      expect(rows).toHaveLength(1);
      expect(rows[0].enabled).toBe(false);
    });

    it('should be idempotent for quiet hours updates', async () => {
      const userId = 'user-idemp-qh';
      const payload = {
        quietHours: {
          startTime: '22:00',
          endTime: '08:00',
          timezone: 'Europe/Moscow',
        },
      };

      await request(app).post(`/users/${userId}/preferences`).send(payload).expect(200);
      await request(app).post(`/users/${userId}/preferences`).send(payload).expect(200);

      const rows = await db('user_quiet_hours').where({ user_id: userId });
      expect(rows).toHaveLength(1);
    });
  });

  // ─────────────────────────────────────────────────────────────
  // Validation
  // ─────────────────────────────────────────────────────────────
  describe('Validation', () => {
    it('should return 400 for invalid quiet hours format', async () => {
      await request(app)
        .post('/users/val-test/preferences')
        .send({
          quietHours: {
            startTime: '25:00',   // invalid
            endTime: '08:00',
            timezone: 'UTC',
          },
        })
        .expect(400);
    });
  });
});
