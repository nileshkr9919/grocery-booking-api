import {Module} from '@nestjs/common';
import {ConfigModule, ConfigService} from '@nestjs/config';
import {JwtModule} from '@nestjs/jwt';
import {AuthController} from './auth.controller';
import {AuthService} from './auth.service';
import {RedisModule, redisConfig} from '@grocery-booking-api/shared';
import {ClientsModule} from '@nestjs/microservices';
import {JwtStrategy} from './strategies/jwt.strategy';

@Module({
  imports: [
    ConfigModule,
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
