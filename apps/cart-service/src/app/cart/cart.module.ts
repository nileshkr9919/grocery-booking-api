import { Module, Logger } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { ConfigModule } from '@nestjs/config';
import { HttpModule } from '@nestjs/axios';
import { CartController } from './cart.controller';
import { CartService } from './cart.service';
import {
  CacheModule,
  pinoLoggerConfig,
  MetricsModule,
} from '@order-management-api/shared';

@Module({
  imports: [
    LoggerModule.forRoot(pinoLoggerConfig),
    ConfigModule.forRoot({ isGlobal: true }),
    HttpModule,
    CacheModule,
    MetricsModule,
  ],
  controllers: [CartController],
  providers: [CartService, Logger],
  exports: [CartService],
})
export class CartModule {}
