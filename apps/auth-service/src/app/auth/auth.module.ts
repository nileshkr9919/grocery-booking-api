import {Module} from '@nestjs/common';
import {ConfigModule, ConfigService} from '@nestjs/config';
import {LoggerModule} from 'nestjs-pino';
import {JwtModule} from '@nestjs/jwt';
import {AuthController} from './auth.controller';
import {AuthService} from './auth.service';
import {RedisModule, redisConfig, pinoLoggerConfig} from '@grocery-booking-api/shared';
import {ClientsModule} from '@nestjs/microservices';
import {JwtStrategy} from './strategies/jwt.strategy';

@Module({
  imports: [
    LoggerModule.forRoot(pinoLoggerConfig),
    ConfigModule.forRoot({
      isGlobal: true,
      validate: (config: Record<string, unknown>) => {
        const secret = config['JWT_SECRET'];
        if (!secret || (secret as string).length < 32) {
          throw new Error('JWT_SECRET is required and must be at least 32 characters');
        }
        return config;
      },
    }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        secret: configService.get('JWT_SECRET'),
        signOptions: {expiresIn: '24h'},
      }),
      inject: [ConfigService],
    }),
    RedisModule,
    ClientsModule.register([
      {
        name: 'USER_SERVICE',
        ...redisConfig,
      },
    ]),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy],
})
export class AuthModule {}
