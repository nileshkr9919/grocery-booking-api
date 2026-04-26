import {Injectable} from '@nestjs/common';
import {HealthIndicator, HealthIndicatorResult} from '@nestjs/terminus';
import {RedisService} from '@order-management-api/shared';

@Injectable()
export class RedisHealthIndicator extends HealthIndicator {
  constructor(private readonly redisService: RedisService) {
    super();
  }

  async isHealthy(key: string): Promise<HealthIndicatorResult> {
    try {
      const result = await this.redisService.ping();
      return this.getStatus(key, result === 'PONG');
    } catch {
      return this.getStatus(key, false);
    }
  }
}
