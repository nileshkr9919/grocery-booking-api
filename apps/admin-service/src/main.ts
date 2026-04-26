import {initTracing} from '@order-management-api/shared';
initTracing(process.env['OTEL_SERVICE_NAME'] ?? 'admin-service');

import {NestFactory} from '@nestjs/core';
import {Transport} from '@nestjs/microservices';
import {AdminModule} from './app/admin/admin.module';
import {Logger} from 'nestjs-pino';
import {RpcExceptionFilter} from '@order-management-api/shared';

async function bootstrap() {
  const app = await NestFactory.createMicroservice(AdminModule, {
    transport: Transport.REDIS,
    options: {
      host: process.env.REDIS_TRANSPORT_HOST || 'localhost',
      port: parseInt(process.env.REDIS_TRANSPORT_PORT || '6379', 10),
      password: process.env.REDIS_TRANSPORT_PASSWORD || undefined,
      db: parseInt(process.env.REDIS_TRANSPORT_DB || '1', 10),
      retryAttempts: 5,
      retryDelay: 3000,
    },
  });

  app.enableShutdownHooks();
  const logger = app.get(Logger);
  app.useLogger(logger);
  app.useGlobalFilters(new RpcExceptionFilter());
  await app.listen();
  logger.log('Admin Microservice is listening');
}

bootstrap();
