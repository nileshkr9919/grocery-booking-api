import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { redisConfig } from '@order-management-api/shared';
import { AppModule } from './app/app.module';

async function bootstrap() {
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    AppModule,
    {
      transport: Transport.REDIS,
      options: {
        ...redisConfig.options,
      },
    },
  );

  await app.listen();
  Logger.log('🚀 Cart service is running on Redis transport');
}

bootstrap();
