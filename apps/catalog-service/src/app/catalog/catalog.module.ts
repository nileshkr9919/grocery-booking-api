import {Module, Logger} from '@nestjs/common';
import {TypeOrmModule} from '@nestjs/typeorm';
import {ConfigModule, ConfigService} from '@nestjs/config';
import {LoggerModule} from 'nestjs-pino';
import {CatalogController} from './catalog.controller';
import {CatalogService} from './catalog.service';
import {Product} from './entities/product.entity';
import {InventoryItem} from './entities/inventory-item.entity';
import {RedisModule, pinoLoggerConfig, MetricsModule} from '@order-management-api/shared';

@Module({
  imports: [
    LoggerModule.forRoot(pinoLoggerConfig),
    ConfigModule.forRoot({isGlobal: true}),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.get<string>('DB_HOST'),
        port: configService.get<number>('DB_PORT'),
        username: configService.get<string>('DB_USERNAME'),
        password: configService.get<string>('DB_PASSWORD'),
        database: configService.get<string>('DB_NAME'),
        entities: [Product, InventoryItem],
        synchronize: configService.get<string>('NODE_ENV') !== 'production',
        logging: configService.get<string>('NODE_ENV') !== 'production',
      }),
      inject: [ConfigService],
    }),
    TypeOrmModule.forFeature([Product, InventoryItem]),
    RedisModule,
    MetricsModule,
  ],
  controllers: [CatalogController],
  providers: [CatalogService, Logger],
  exports: [CatalogService],
})
export class CatalogModule {}
