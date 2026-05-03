import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { AppModule } from './app/app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const port = process.env.PORT || 3005;

  await app.listen(port);
  Logger.log(`Payment Service is running on port ${port}`);
}

bootstrap();
