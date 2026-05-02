import {initTracing} from '@order-management-api/shared';
initTracing(process.env['OTEL_SERVICE_NAME'] ?? 'order-service');

import {NestFactory} from '@nestjs/core';
import {ValidationPipe} from '@nestjs/common';
import {OrderModule} from './app/order/order.module';
import {Logger} from 'nestjs-pino';
import {HttpExceptionFilter} from './app/filters/http-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(OrderModule);
  app.useGlobalPipes(new ValidationPipe({whitelist: true, transform: true}));
  app.useGlobalFilters(new HttpExceptionFilter());
  app.enableShutdownHooks();
  const logger = app.get(Logger);
  app.useLogger(logger);
  await app.listen(parseInt(process.env['PORT'] ?? '3003', 10));
  logger.log('Order Service is listening on port 3003');
}

bootstrap();
