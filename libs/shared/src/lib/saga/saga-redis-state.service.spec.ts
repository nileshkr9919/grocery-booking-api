import { Test, TestingModule } from '@nestjs/testing';
import { SagaRedisStateService } from './saga-redis-state.service';
import { RedisService } from '../redis/redis.service';

describe('SagaRedisStateService', () => {
  let service: SagaRedisStateService;
  let redisService: RedisService;

  const mockRedisService = {
    set: jest.fn().mockResolvedValue('OK'),
    get: jest.fn(),
    del: jest.fn().mockResolvedValue(1),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SagaRedisStateService,
        { provide: RedisService, useValue: mockRedisService },
      ],
    }).compile();

    service = module.get<SagaRedisStateService>(SagaRedisStateService);
    redisService = module.get<RedisService>(RedisService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('saveState', () => {
    it('should save state with correct key and TTL', async () => {
      const sagaName = 'ORDER_SAGA';
      const sagaId = 'saga-123';
      const state = { orderId: 'order-1', status: 'PENDING' };

      await service.saveState(sagaName, sagaId, state);

      expect(redisService.set).toHaveBeenCalledWith(
        'saga:ORDER_SAGA:saga-123:state',
        JSON.stringify(state),
        86400,
      );
    });

    it('should throw on save error', async () => {
      const sagaName = 'ORDER_SAGA';
      const sagaId = 'saga-123';
      const state = { orderId: 'order-1' };

      jest.spyOn(redisService, 'set').mockRejectedValueOnce(new Error('Redis error'));

      await expect(service.saveState(sagaName, sagaId, state)).rejects.toThrow(
        'Redis error',
      );
    });
  });

  describe('loadState', () => {
    it('should load state and parse JSON', async () => {
      const sagaName = 'ORDER_SAGA';
      const sagaId = 'saga-123';
      const storedState = { orderId: 'order-1', status: 'COMPLETED' };

      jest.spyOn(redisService, 'get').mockResolvedValueOnce(JSON.stringify(storedState));

      const result = await service.loadState(sagaName, sagaId);

      expect(result).toEqual(storedState);
      expect(redisService.get).toHaveBeenCalledWith('saga:ORDER_SAGA:saga-123:state');
    });

    it('should return null when state does not exist', async () => {
      const sagaName = 'ORDER_SAGA';
      const sagaId = 'saga-123';

      jest.spyOn(redisService, 'get').mockResolvedValueOnce(null);

      const result = await service.loadState(sagaName, sagaId);

      expect(result).toBeNull();
    });

    it('should throw on load error', async () => {
      const sagaName = 'ORDER_SAGA';
      const sagaId = 'saga-123';

      jest.spyOn(redisService, 'get').mockRejectedValueOnce(new Error('Redis error'));

      await expect(service.loadState(sagaName, sagaId)).rejects.toThrow(
        'Redis error',
      );
    });
  });

  describe('deleteState', () => {
    it('should delete state with correct key', async () => {
      const sagaName = 'ORDER_SAGA';
      const sagaId = 'saga-123';

      await service.deleteState(sagaName, sagaId);

      expect(redisService.del).toHaveBeenCalledWith('saga:ORDER_SAGA:saga-123:state');
    });

    it('should throw on delete error', async () => {
      const sagaName = 'ORDER_SAGA';
      const sagaId = 'saga-123';

      jest.spyOn(redisService, 'del').mockRejectedValueOnce(new Error('Redis error'));

      await expect(service.deleteState(sagaName, sagaId)).rejects.toThrow(
        'Redis error',
      );
    });
  });
});
