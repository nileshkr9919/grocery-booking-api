import {Module, ValidationPipe} from '@nestjs/common';
import {APP_GUARD, APP_INTERCEPTOR, APP_PIPE} from '@nestjs/core';
import {ConfigModule, ConfigService} from '@nestjs/config';
import {HttpModule} from '@nestjs/axios';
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
    HttpModule,
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        throttlers: [{ttl: 60000, limit: 30}],
        skipIf: (context) =>
          context.switchToHttp().getRequest<Request>().path === '/metrics',
        storage: process.env.NODE_ENV !== 'test'
          ? new ThrottlerStorageRedisService(new Redis({
              host: configService.get<string>('redis.host') || 'localhost',
              port: configService.get<number>('redis.port') || 6379,
              password: configService.get<string>('redis.password') || undefined,
            }))
          : undefined,
      }),
      inject: [ConfigService],
    }),
    HealthModule,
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
  ],
})
export class AppModule { }
