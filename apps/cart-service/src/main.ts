import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { AppModule } from './app/app.module';

async function bootstrap() {
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    AppModule,
    {
      transport: Transport.REDIS,
      options: {
        host: process.env.REDIS_TRANSPORT_HOST || 'localhost',
        port: parseInt(process.env.REDIS_TRANSPORT_PORT || '6379', 10),
        password: process.env.REDIS_TRANSPORT_PASSWORD,
        retryAttempts: 5,
        retryDelay: 3000,
        db: parseInt(process.env.REDIS_TRANSPORT_DB || '1', 10),
      },
    },
  );

  await app.listen();
  Logger.log('🚀 Cart service is running on Redis transport');
}

bootstrap();
