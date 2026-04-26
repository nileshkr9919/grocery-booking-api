import { Module } from '@nestjs/common';
import { RedisModule } from '../redis/redis.module';
import { CacheService } from './cache.service';
import { ICacheService } from './cache.service.interface';

@Module({
  imports: [RedisModule],
  providers: [
    CacheService,
    {
      provide: 'ICacheService',
      useClass: CacheService,
    },
  ],
  exports: [CacheService, 'ICacheService'],
})
export class CacheModule {}
