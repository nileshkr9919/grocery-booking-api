import {Module, Logger} from '@nestjs/common';
import {LoggerModule} from 'nestjs-pino';
import {TypeOrmModule} from '@nestjs/typeorm';
import {ConfigModule, ConfigService} from '@nestjs/config';
import {ScheduleModule} from '@nestjs/schedule';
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
import {ClientsModule, Transport} from '@nestjs/microservices';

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
        entities: [Order, OrderItem],
        synchronize: configService.get<string>('NODE_ENV') !== 'production',
        logging: configService.get<string>('NODE_ENV') !== 'production',
      }),
      inject: [ConfigService],
    }),
    TypeOrmModule.forFeature([Order, OrderItem]),
    ClientsModule.register([
      {
        name: 'INVENTORY_SERVICE',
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
