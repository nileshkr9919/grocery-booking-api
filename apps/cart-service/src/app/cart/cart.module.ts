import { Module, Logger } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { ConfigModule } from '@nestjs/config';
import { CartController } from './cart.controller';
import { CartService } from './cart.service';
import {
  CacheModule,
  pinoLoggerConfig,
  MetricsModule,
} from '@order-management-api/shared';
import { ClientsModule, Transport } from '@nestjs/microservices';

@Module({
  imports: [
    LoggerModule.forRoot(pinoLoggerConfig),
    ConfigModule.forRoot({ isGlobal: true }),
    ClientsModule.register([
      {
        name: 'ORDER_SERVICE',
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
    ]),
    CacheModule,
    MetricsModule,
  ],
  controllers: [CartController],
  providers: [CartService, Logger],
  exports: [CartService],
})
export class CartModule {}
