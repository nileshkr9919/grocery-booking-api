import {Module, Logger} from '@nestjs/common';
import {LoggerModule} from 'nestjs-pino';
import {TypeOrmModule} from '@nestjs/typeorm';
import {ConfigModule, ConfigService} from '@nestjs/config';
import {ScheduleModule} from '@nestjs/schedule';
import {HttpModule} from '@nestjs/axios';
import {OrderController} from './order.controller';
import {OrderService} from './order.service';
import {OrderSaga} from './sagas/order.saga';
import {PaymentSaga} from './sagas/payment.saga';
import {OrderCleanupService} from './order.cleanup.service';
import {
  Order,
  OrderItem,
  RedisModule,
  pinoLoggerConfig,
  MetricsModule,
  SagaRedisStateService,
  StubPaymentProvider,
} from '@order-management-api/shared';
import {OrderDeliveryAddress} from './entities/order-delivery-address.entity';
import {OrderEvent} from './entities/order-event.entity';
import {Delivery} from './entities/delivery.entity';
import {Return} from './entities/return.entity';
import {ReturnItem} from './entities/return-item.entity';
import {Refund} from './entities/refund.entity';
import {Coupon} from './entities/coupon.entity';
import {OrderCoupon} from './entities/order-coupon.entity';

@Module({
  imports: [
    LoggerModule.forRoot(pinoLoggerConfig),
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    ScheduleModule.forRoot(),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.get<string>('DB_HOST'),
        port: configService.get<number>('DB_PORT'),
        username: configService.get<string>('DB_USERNAME'),
        password: configService.get<string>('DB_PASSWORD'),
        database: configService.get<string>('DB_NAME'),
        entities: [
          Order,
          OrderItem,
          OrderDeliveryAddress,
          OrderEvent,
          Delivery,
          Return,
          ReturnItem,
          Refund,
          Coupon,
          OrderCoupon,
        ],
        synchronize: configService.get<string>('NODE_ENV') !== 'production',
        logging: configService.get<string>('NODE_ENV') !== 'production',
      }),
      inject: [ConfigService],
    }),
    TypeOrmModule.forFeature([
      Order,
      OrderItem,
      OrderDeliveryAddress,
      OrderEvent,
      Delivery,
      Return,
      ReturnItem,
      Refund,
      Coupon,
      OrderCoupon,
    ]),
    HttpModule,
    RedisModule,
    MetricsModule,
  ],
  controllers: [OrderController],
  providers: [
    OrderService,
    OrderSaga,
    PaymentSaga,
    OrderCleanupService,
    SagaRedisStateService,
    {
      provide: 'PAYMENT_PROVIDER',
      useClass: StubPaymentProvider,
    },
    Logger,
  ],
  exports: [OrderService, OrderSaga, PaymentSaga, SagaRedisStateService],
})
export class OrderModule {}
