import {Module} from '@nestjs/common';
import {TerminusModule} from '@nestjs/terminus';
import {HttpModule} from '@nestjs/axios';
import {RedisModule} from '@order-management-api/shared';
import {HealthController} from './health.controller';
import {RedisHealthIndicator} from './redis-health.indicator';

@Module({
  imports: [TerminusModule, HttpModule, RedisModule],
  controllers: [HealthController],
  providers: [RedisHealthIndicator],
})
export class HealthModule {}
