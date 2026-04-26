import { Test, TestingModule } from '@nestjs/testing';
import { CacheService } from './cache.service';
import { RedisService } from '../redis/redis.service';

describe('CacheService', () => {
  let service: CacheService;
  let redisService: RedisService;

  const mockRedisService = {
    get: jest.fn(),
    set: jest.fn().mockResolvedValue('OK'),
    del: jest.fn().mockResolvedValue(1),
    exists: jest.fn().mockResolvedValue(0),
    ttl: jest.fn().mockResolvedValue(-1),
    expire: jest.fn().mockResolvedValue(1),
    scan: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CacheService,
        { provide: RedisService, useValue: mockRedisService },
      ],
    }).compile();

    service = module.get<CacheService>(CacheService);
    redisService = module.get<RedisService>(RedisService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('clear', () => {
    it('should delete all keys matching namespace pattern', async () => {
      const keys = [
        'cart:user-1',
        'cart:user-2',
        'cart:user-3',
      ];

      jest.spyOn(redisService, 'scan').mockResolvedValueOnce(keys);

      await service.clear('cart');

      expect(redisService.scan).toHaveBeenCalledWith('cart:*');
      expect(redisService.del).toHaveBeenCalledTimes(3);
      keys.forEach(key => {
        expect(redisService.del).toHaveBeenCalledWith(key);
      });
    });

    it('should handle empty namespace with default "cache" prefix', async () => {
      jest.spyOn(redisService, 'scan').mockResolvedValueOnce([]);

      await service.clear();

      expect(redisService.scan).toHaveBeenCalledWith('cache:*');
      expect(redisService.del).not.toHaveBeenCalled();
    });

    it('should throw on scan error', async () => {
      jest.spyOn(redisService, 'scan').mockRejectedValueOnce(new Error('Scan failed'));

      await expect(service.clear('cart')).rejects.toThrow('Scan failed');
    });
  });

  describe('get', () => {
    it('should retrieve and parse cached value', async () => {
      const testValue = { id: 'test-id', data: 'test-data' };
      jest.spyOn(redisService, 'get').mockResolvedValueOnce(JSON.stringify(testValue));

      const result = await service.get('key1', { namespace: 'test' });

      expect(result).toEqual(testValue);
      expect(redisService.get).toHaveBeenCalledWith('test:key1');
    });

    it('should return null if key does not exist', async () => {
      jest.spyOn(redisService, 'get').mockResolvedValueOnce(null);

      const result = await service.get('key1');

      expect(result).toBeNull();
    });
  });

  describe('set', () => {
    it('should set cache with default TTL', async () => {
      const testValue = { id: 'test-id' };

      await service.set('key1', testValue);

      expect(redisService.set).toHaveBeenCalledWith(
        'cache:key1',
        JSON.stringify(testValue),
        604800,
      );
    });

    it('should set cache with custom TTL', async () => {
      const testValue = { id: 'test-id' };

      await service.set('key1', testValue, { ttl: 3600 });

      expect(redisService.set).toHaveBeenCalledWith(
        'cache:key1',
        JSON.stringify(testValue),
        3600,
      );
    });
  });
});
