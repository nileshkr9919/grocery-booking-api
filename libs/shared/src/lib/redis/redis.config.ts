import {RedisOptions, Transport} from '@nestjs/microservices';

export const redisConfig: RedisOptions = {
  transport: Transport.REDIS,
  options: {
    host: process.env['REDIS_TRANSPORT_HOST'] || 'localhost',
    port: parseInt(process.env['REDIS_TRANSPORT_PORT'] || '6379'),
    password: process.env['REDIS_TRANSPORT_PASSWORD'],
    retryAttempts: 5,
    retryDelay: 3000,
    db: parseInt(process.env['REDIS_TRANSPORT_DB'] || '1'),
  },
};
