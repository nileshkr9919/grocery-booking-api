import {Module, ValidationPipe} from '@nestjs/common';
import {APP_GUARD, APP_INTERCEPTOR, APP_PIPE} from '@nestjs/core';
import {ConfigModule, ConfigService} from '@nestjs/config';
import {ClientsModule, Transport} from '@nestjs/microservices';
import {ThrottlerModule, ThrottlerGuard} from '@nestjs/throttler';
import {ThrottlerStorageRedisService} from '@nest-lab/throttler-storage-redis';
import {LoggerModule} from 'nestjs-pino';
import {PrometheusModule} from '@willsoto/nestjs-prometheus';
import {RedisModule, pinoLoggerConfig} from '@order-management-api/shared';
import Redis from 'ioredis';
import {Request} from 'express';
import {AppController} from './app.controller';
import {AppService} from './app.service';
import {AuthGuard} from './guards/auth.guard';
import {RolesGuard} from './guards/roles.guard';
import {CorrelationIdInterceptor} from './interceptors/correlation-id.interceptor';
import {HealthModule} from './health/health.module';
import configuration from '../config/configuration';
import {ClientStrategyFactory} from '@order-management-api/shared';
import {AuthClientStrategy} from '@order-management-api/shared';
import {AdminClientStrategy} from '@order-management-api/shared';
import {UserClientStrategy} from '@order-management-api/shared';
import {OrderClientStrategy} from '@order-management-api/shared';
import {InventoryClientStrategy} from '@order-management-api/shared';
import {CartClientStrategy} from '@order-management-api/shared';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),
    LoggerModule.forRoot(pinoLoggerConfig),
    PrometheusModule.register({
      path: '/metrics',
      defaultMetrics: {enabled: true, config: {prefix: 'grocery_gateway_'}},
    }),
    RedisModule,
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        throttlers: [{ttl: 60000, limit: 30}],
        skipIf: (context) =>
          context.switchToHttp().getRequest<Request>().path === '/metrics',
        storage: process.env.NODE_ENV !== 'test'
          ? new ThrottlerStorageRedisService(new Redis({
              host: configService.get<string>('REDIS_HOST') || 'localhost',
              port: configService.get<number>('REDIS_PORT') || 6379,
              password: configService.get<string>('REDIS_PASSWORD') || undefined,
            }))
          : undefined,
      }),
      inject: [ConfigService],
    }),
    HealthModule,
    ClientsModule.register([
      {
        name: 'AUTH_SERVICE',
        transport: Transport.REDIS,
        options: {
          host: process.env.REDIS_TRANSPORT_HOST || 'localhost',
          port: parseInt(process.env.REDIS_TRANSPORT_PORT || '6379'),
          password: process.env.REDIS_TRANSPORT_PASSWORD || undefined,
          db: parseInt(process.env.REDIS_TRANSPORT_DB || '1'),
        },
      },
      {
        name: 'ADMIN_SERVICE',
        transport: Transport.REDIS,
        options: {
          host: process.env.REDIS_TRANSPORT_HOST || 'localhost',
          port: parseInt(process.env.REDIS_TRANSPORT_PORT || '6379'),
          password: process.env.REDIS_TRANSPORT_PASSWORD || undefined,
          db: parseInt(process.env.REDIS_TRANSPORT_DB || '1'),
        },
      },
      {
        name: 'USER_SERVICE',
        transport: Transport.REDIS,
        options: {
          host: process.env.REDIS_TRANSPORT_HOST || 'localhost',
          port: parseInt(process.env.REDIS_TRANSPORT_PORT || '6379'),
          password: process.env.REDIS_TRANSPORT_PASSWORD || undefined,
          db: parseInt(process.env.REDIS_TRANSPORT_DB || '1'),
        },
      },
      {
        name: 'ORDER_SERVICE',
        transport: Transport.REDIS,
        options: {
          host: process.env.REDIS_TRANSPORT_HOST || 'localhost',
          port: parseInt(process.env.REDIS_TRANSPORT_PORT || '6379'),
          password: process.env.REDIS_TRANSPORT_PASSWORD || undefined,
          db: parseInt(process.env.REDIS_TRANSPORT_DB || '1'),
        },
      },
      {
        name: 'INVENTORY_SERVICE',
        transport: Transport.REDIS,
        options: {
          host: process.env.REDIS_TRANSPORT_HOST || 'localhost',
          port: parseInt(process.env.REDIS_TRANSPORT_PORT || '6379'),
          password: process.env.REDIS_TRANSPORT_PASSWORD || undefined,
          db: parseInt(process.env.REDIS_TRANSPORT_DB || '1'),
        },
      },
      {
        name: 'CART_SERVICE',
        transport: Transport.REDIS,
        options: {
          host: process.env.REDIS_TRANSPORT_HOST || 'localhost',
          port: parseInt(process.env.REDIS_TRANSPORT_PORT || '6379'),
          password: process.env.REDIS_TRANSPORT_PASSWORD || undefined,
          db: parseInt(process.env.REDIS_TRANSPORT_DB || '1'),
        },
      },
    ]),
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    },
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: AuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: CorrelationIdInterceptor,
    },
    ClientStrategyFactory,
    AuthClientStrategy,
    AdminClientStrategy,
    UserClientStrategy,
    OrderClientStrategy,
    InventoryClientStrategy,
    CartClientStrategy,
  ],
})
export class AppModule { }
