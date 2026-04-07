import {initTracing} from '@grocery-booking-api/shared';
initTracing(process.env['OTEL_SERVICE_NAME'] ?? 'order-service');

import {NestFactory} from '@nestjs/core';
import {Transport} from '@nestjs/microservices';
import {OrderModule} from './app/order/order.module';
import {Logger} from 'nestjs-pino';

async function bootstrap() {
  const app = await NestFactory.createMicroservice(OrderModule, {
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
  logger.log('Order Microservice is listening');
}

bootstrap();
