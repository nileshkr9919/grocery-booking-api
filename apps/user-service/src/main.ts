import {initTracing} from '@grocery-booking-api/shared';
initTracing(process.env['OTEL_SERVICE_NAME'] ?? 'user-service');

import {NestFactory} from '@nestjs/core';
import {Transport} from '@nestjs/microservices';
import {AppModule} from './app.module';
import {Logger} from 'nestjs-pino';

async function bootstrap() {
  const app = await NestFactory.createMicroservice(AppModule, {
    transport: Transport.REDIS,
    options: {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379', 10),
      retryAttempts: 5,
      retryDelay: 3000,
    },
  });

  app.enableShutdownHooks();
  const logger = app.get(Logger);
  app.useLogger(logger);
  await app.listen();
  logger.log('User Microservice is listening');
}

bootstrap();
