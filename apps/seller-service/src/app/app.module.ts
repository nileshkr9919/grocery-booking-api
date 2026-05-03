import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LoggerModule } from 'nestjs-pino';
import { HttpModule } from '@nestjs/axios';
import { HealthModule } from './health/health.module';
import {
  pinoLoggerConfig,
  RedisModule,
  MetricsModule,
} from '@order-management-api/shared';
import { Seller } from './seller/seller.entity';
import { SellerPayout } from './seller/seller-payout.entity';
import { SellerPolicy } from './seller/seller-policy.entity';

@Module({
  imports: [
    LoggerModule.forRoot(pinoLoggerConfig),
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.get<string>('DB_HOST'),
        port: configService.get<number>('DB_PORT'),
        username: configService.get<string>('DB_USERNAME'),
        password: configService.get<string>('DB_PASSWORD'),
        database: configService.get<string>('DB_NAME') || 'seller_db',
        entities: [Seller, SellerPayout, SellerPolicy],
        synchronize: configService.get<string>('NODE_ENV') !== 'production',
        logging: configService.get<string>('NODE_ENV') !== 'production',
      }),
      inject: [ConfigService],
    }),
    TypeOrmModule.forFeature([Seller, SellerPayout, SellerPolicy]),
    HttpModule,
    RedisModule,
    MetricsModule,
    HealthModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
