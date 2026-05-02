import {initTracing} from '@order-management-api/shared';
initTracing(process.env['OTEL_SERVICE_NAME'] ?? 'catalog-service');

import {NestFactory} from '@nestjs/core';
import {ValidationPipe} from '@nestjs/common';
import {AppModule} from './app/app.module';
import {Logger} from 'nestjs-pino';
import {HttpExceptionFilter} from './app/filters/http-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.useGlobalPipes(new ValidationPipe({whitelist: true, transform: true}));
  app.useGlobalFilters(new HttpExceptionFilter());
  app.enableShutdownHooks();

  const logger = app.get(Logger);
  app.useLogger(logger);

  const port = parseInt(process.env['PORT'] ?? '3002', 10);
  await app.listen(port);
  logger.log(`Catalog Service is listening on port ${port}`);
}

bootstrap();
