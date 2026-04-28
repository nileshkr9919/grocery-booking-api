import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../redis/redis.service';
import { CACHE_TTL } from '../constants/cache-ttl.constants';

@Injectable()
export class SagaRedisStateService {
  private readonly logger = new Logger(SagaRedisStateService.name);
  private readonly sagaStatePrefix = 'saga';
  private readonly sagaStateTTL = CACHE_TTL.SAGA_STATE;

  constructor(private readonly redis: RedisService) {}

  async saveState<T>(
    sagaName: string,
    sagaId: string,
    state: T,
  ): Promise<void> {
    const key = this.buildKey(sagaName, sagaId);
    try {
      await this.redis.set(
        key,
        JSON.stringify(state),
        this.sagaStateTTL,
      );
    } catch (error) {
      this.logger.error(
        `Failed to save saga state: sagaName=${sagaName} sagaId=${sagaId}`,
        (error as Error).stack,
      );
      throw error;
    }
  }

  async loadState<T>(
    sagaName: string,
    sagaId: string,
  ): Promise<T | null> {
    const key = this.buildKey(sagaName, sagaId);
    try {
      const raw = await this.redis.get(key);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      this.logger.error(
        `Failed to load saga state: sagaName=${sagaName} sagaId=${sagaId}`,
        (error as Error).stack,
      );
      throw error;
    }
  }

  async deleteState(sagaName: string, sagaId: string): Promise<void> {
    const key = this.buildKey(sagaName, sagaId);
    try {
      await this.redis.del(key);
    } catch (error) {
      this.logger.error(
        `Failed to delete saga state: sagaName=${sagaName} sagaId=${sagaId}`,
        (error as Error).stack,
      );
      throw error;
    }
  }

  private buildKey(sagaName: string, sagaId: string): string {
    return `${this.sagaStatePrefix}:${sagaName}:${sagaId}:state`;
  }
}
