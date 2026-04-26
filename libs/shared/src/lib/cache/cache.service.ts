import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../redis/redis.service';
import { ICacheService, CacheOptions } from './cache.service.interface';

@Injectable()
export class CacheService implements ICacheService {
  private readonly logger = new Logger(CacheService.name);
  private readonly defaultTTL = 604800; // 7 days in seconds

  constructor(private readonly redisService: RedisService) {}

  private buildKey(key: string, namespace?: string): string {
    const ns = namespace || 'cache';
    return `${ns}:${key}`;
  }

  async get<T>(key: string, options?: CacheOptions): Promise<T | null> {
    try {
      const cacheKey = this.buildKey(key, options?.namespace);
      const cached = await this.redisService.get(cacheKey);
      if (!cached) return null;
      return JSON.parse(cached) as T;
    } catch (error) {
      this.logger.warn(`Failed to get cache key "${key}": ${error}`);
      return null;
    }
  }

  async set<T>(
    key: string,
    value: T,
    options?: CacheOptions,
  ): Promise<void> {
    try {
      const cacheKey = this.buildKey(key, options?.namespace);
      const ttl = options?.ttl ?? this.defaultTTL;
      await this.redisService.set(cacheKey, JSON.stringify(value), ttl);
    } catch (error) {
      this.logger.error(`Failed to set cache key "${key}": ${error}`);
    }
  }

  async delete(key: string, options?: CacheOptions): Promise<boolean> {
    try {
      const cacheKey = this.buildKey(key, options?.namespace);
      const result = await this.redisService.del(cacheKey);
      return result > 0;
    } catch (error) {
      this.logger.error(`Failed to delete cache key "${key}": ${error}`);
      return false;
    }
  }

  async exists(key: string, options?: CacheOptions): Promise<boolean> {
    try {
      const cacheKey = this.buildKey(key, options?.namespace);
      const result = await this.redisService.exists(cacheKey);
      return result > 0;
    } catch (error) {
      this.logger.warn(`Failed to check cache key "${key}": ${error}`);
      return false;
    }
  }

  async getTTL(key: string, options?: CacheOptions): Promise<number> {
    try {
      const cacheKey = this.buildKey(key, options?.namespace);
      return await this.redisService.ttl(cacheKey);
    } catch (error) {
      this.logger.warn(`Failed to get TTL for cache key "${key}": ${error}`);
      return -1;
    }
  }

  async setTTL(
    key: string,
    ttl: number,
    options?: CacheOptions,
  ): Promise<boolean> {
    try {
      const cacheKey = this.buildKey(key, options?.namespace);
      const result = await this.redisService.expire(cacheKey, ttl);
      return result > 0;
    } catch (error) {
      this.logger.error(
        `Failed to set TTL for cache key "${key}": ${error}`,
      );
      return false;
    }
  }

  async clear(namespace?: string): Promise<void> {
    const ns = namespace || 'cache';
    const pattern = `${ns}:*`;
    try {
      const keys = await this.redisService.scan(pattern);
      if (keys.length > 0) {
        await Promise.all(keys.map(key => this.redisService.del(key)));
      }
      this.logger.debug(`Cleared ${keys.length} keys from namespace: ${ns}`);
    } catch (error) {
      this.logger.error(`Failed to clear cache namespace "${ns}": ${error}`);
      throw error;
    }
  }
}
