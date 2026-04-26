import { Module, Logger } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { ConfigModule } from '@nestjs/config';
import { CartController } from './cart.controller';
import { CartService } from './cart.service';
import {
  CacheModule,
  redisConfig,
  pinoLoggerConfig,
  MetricsModule,
} from '@order-management-api/shared';
import { ClientsModule } from '@nestjs/microservices';

@Module({
  imports: [
    LoggerModule.forRoot(pinoLoggerConfig),
    ConfigModule.forRoot({ isGlobal: true }),
    ClientsModule.register([
      {
        name: 'ORDER_SERVICE',
        ...redisConfig,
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
