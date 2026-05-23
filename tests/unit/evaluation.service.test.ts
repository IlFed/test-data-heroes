import { EvaluationService } from '../../src/domain/services/evaluation.service';
import { createLogger } from '../../src/infrastructure/logger';

// Mock repositories
const mockDefaultPrefRepo = {
  findAll: jest.fn(),
  findByTypeAndChannel: jest.fn(),
};
const mockUserPrefRepo = {
  findByUserId: jest.fn(),
  findByUserTypeChannel: jest.fn(),
  upsert: jest.fn(),
};
const mockQuietHoursRepo = {
  findByUserId: jest.fn(),
  upsert: jest.fn(),
  deleteByUserId: jest.fn(),
};
const mockGlobalPolicyRepo = {
  findAll: jest.fn(),
  findBlockingPolicy: jest.fn(),
  upsert: jest.fn(),
  delete: jest.fn(),
};

describe('EvaluationService (unit)', () => {
  let service: EvaluationService;

  beforeEach(() => {
    jest.clearAllMocks();
    const logger = createLogger();
    service = new EvaluationService(
      mockDefaultPrefRepo as any,
      mockUserPrefRepo as any,
      mockQuietHoursRepo as any,
      mockGlobalPolicyRepo as any,
      logger,
    );
  });

  it('should deny when global policy blocks', async () => {
    mockGlobalPolicyRepo.findBlockingPolicy.mockResolvedValue({
      id: '1', notification_type: 'marketing', channel: 'sms', region: 'EU', reason: 'GDPR',
    });

    const result = await service.evaluate({
      userId: 'u1', notificationType: 'marketing', channel: 'sms', region: 'EU', datetime: '2026-05-21T12:00:00Z',
    });

    expect(result.decision).toBe('deny');
    expect(result.reason).toBe('blocked_by_global_policy');
  });

  it('should deny non-transactional during quiet hours', async () => {
    mockGlobalPolicyRepo.findBlockingPolicy.mockResolvedValue(undefined);
    mockQuietHoursRepo.findByUserId.mockResolvedValue({
      id: '1', user_id: 'u1', start_time: '22:00:00', end_time: '08:00:00', timezone: 'Europe/Moscow',
    });

    // 23:30 Moscow = 20:30 UTC
    const result = await service.evaluate({
      userId: 'u1', notificationType: 'marketing', channel: 'push', region: 'RU', datetime: '2026-05-21T20:30:00Z',
    });

    expect(result.decision).toBe('deny');
    expect(result.reason).toBe('blocked_by_quiet_hours');
  });

  it('should allow transactional during quiet hours', async () => {
    mockGlobalPolicyRepo.findBlockingPolicy.mockResolvedValue(undefined);
    mockQuietHoursRepo.findByUserId.mockResolvedValue({
      id: '1', user_id: 'u1', start_time: '22:00:00', end_time: '08:00:00', timezone: 'Europe/Moscow',
    });
    mockUserPrefRepo.findByUserTypeChannel.mockResolvedValue(undefined);
    mockDefaultPrefRepo.findByTypeAndChannel.mockResolvedValue({
      id: '1', notification_type: 'transactional', channel: 'email', enabled: true,
    });

    const result = await service.evaluate({
      userId: 'u1', notificationType: 'transactional', channel: 'email', region: 'RU', datetime: '2026-05-21T20:30:00Z',
    });

    expect(result.decision).toBe('allow');
    // quiet hours repo should NOT have been checked for transactional
    expect(mockQuietHoursRepo.findByUserId).not.toHaveBeenCalled();
  });

  it('should deny when user preference is disabled', async () => {
    mockGlobalPolicyRepo.findBlockingPolicy.mockResolvedValue(undefined);
    mockQuietHoursRepo.findByUserId.mockResolvedValue(undefined);
    mockUserPrefRepo.findByUserTypeChannel.mockResolvedValue({
      id: '1', user_id: 'u1', notification_type: 'social', channel: 'push', enabled: false,
    });

    const result = await service.evaluate({
      userId: 'u1', notificationType: 'social', channel: 'push', region: 'US', datetime: '2026-05-21T12:00:00Z',
    });

    expect(result.decision).toBe('deny');
    expect(result.reason).toBe('disabled_by_user_preference');
  });

  it('should allow when user preference is enabled', async () => {
    mockGlobalPolicyRepo.findBlockingPolicy.mockResolvedValue(undefined);
    mockQuietHoursRepo.findByUserId.mockResolvedValue(undefined);
    mockUserPrefRepo.findByUserTypeChannel.mockResolvedValue({
      id: '1', user_id: 'u1', notification_type: 'marketing', channel: 'email', enabled: true,
    });

    const result = await service.evaluate({
      userId: 'u1', notificationType: 'marketing', channel: 'email', region: 'US', datetime: '2026-05-21T12:00:00Z',
    });

    expect(result.decision).toBe('allow');
  });

  it('should deny when default is disabled and no user override', async () => {
    mockGlobalPolicyRepo.findBlockingPolicy.mockResolvedValue(undefined);
    mockQuietHoursRepo.findByUserId.mockResolvedValue(undefined);
    mockUserPrefRepo.findByUserTypeChannel.mockResolvedValue(undefined);
    mockDefaultPrefRepo.findByTypeAndChannel.mockResolvedValue({
      id: '1', notification_type: 'marketing', channel: 'sms', enabled: false,
    });

    const result = await service.evaluate({
      userId: 'u1', notificationType: 'marketing', channel: 'sms', region: 'US', datetime: '2026-05-21T12:00:00Z',
    });

    expect(result.decision).toBe('deny');
    expect(result.reason).toBe('disabled_by_default');
  });

  it('should allow when no default exists and no user override', async () => {
    mockGlobalPolicyRepo.findBlockingPolicy.mockResolvedValue(undefined);
    mockQuietHoursRepo.findByUserId.mockResolvedValue(undefined);
    mockUserPrefRepo.findByUserTypeChannel.mockResolvedValue(undefined);
    mockDefaultPrefRepo.findByTypeAndChannel.mockResolvedValue(undefined);

    const result = await service.evaluate({
      userId: 'u1', notificationType: 'custom', channel: 'email', region: 'US', datetime: '2026-05-21T12:00:00Z',
    });

    expect(result.decision).toBe('allow');
  });

  it('should handle same-day quiet hours correctly', async () => {
    mockGlobalPolicyRepo.findBlockingPolicy.mockResolvedValue(undefined);
    mockQuietHoursRepo.findByUserId.mockResolvedValue({
      id: '1', user_id: 'u1', start_time: '09:00:00', end_time: '17:00:00', timezone: 'UTC',
    });

    // 12:00 UTC — inside 09:00-17:00
    const result = await service.evaluate({
      userId: 'u1', notificationType: 'marketing', channel: 'push', region: 'US', datetime: '2026-05-21T12:00:00Z',
    });

    expect(result.decision).toBe('deny');
    expect(result.reason).toBe('blocked_by_quiet_hours');
  });
});
