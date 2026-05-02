import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import {HttpService} from '@nestjs/axios';
import {ConfigService} from '@nestjs/config';
import {Request} from 'express';
import {firstValueFrom, timeout} from 'rxjs';
import {IS_PUBLIC_KEY, RedisService} from '@order-management-api/shared';
import {Reflector} from '@nestjs/core';

interface TokenValidationResponse {
  userId: string;
  email: string;
  role: string;
  isValid: boolean;
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
    private readonly reflector: Reflector,
    private readonly redisService: RedisService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const token = this.extractTokenFromHeader(request);

    if (!token) {
      throw new UnauthorizedException('No token provided');
    }

    // Check blacklist first — token may have been revoked via logout
    const blacklistKey = `auth:blacklist:${token}`;
    try {
      const isBlacklisted = await this.redisService.get(blacklistKey);
      if (isBlacklisted) {
        throw new UnauthorizedException('Token has been revoked');
      }
    } catch (error) {
      // Only ignore Redis connection errors, not blacklist found
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      // Redis unavailable — fall through to auth service
    }

    // Check cache first — avoids a round-trip to auth service on every request
    const cacheKey = `auth:token:cache:${token}`;
    try {
      const cached = await this.redisService.get(cacheKey);
      if (cached) {
        request['user'] = JSON.parse(cached);
        return true;
      }
    } catch {
      // Redis unavailable — fall through to auth service
    }

    try {
      const authServiceUrl = this.configService.get<string>('services.auth');
      const response = await firstValueFrom<TokenValidationResponse>(
        this.httpService
          .get<TokenValidationResponse>(`${authServiceUrl}/auth/validate`, {
            headers: {Authorization: `Bearer ${token}`},
            timeout: 3000,
          })
          .pipe(timeout(5000)),
      );

      if (!response.data.isValid) {
        throw new UnauthorizedException('Invalid token');
      }

      const userPayload = {
        userId: response.data.userId,
        email: response.data.email,
        role: response.data.role,
      };

      // Cache valid tokens for 5 minutes to reduce auth service load
      try {
        await this.redisService.set(cacheKey, JSON.stringify(userPayload), 300);
      } catch {
        // Redis unavailable — skip cache write
      }

      request['user'] = userPayload;
      return true;
    } catch (error: any) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new UnauthorizedException('Failed to validate token');
    }
  }

  private extractTokenFromHeader(request: Request): string | undefined {
    const [type, token] = request.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' ? token : undefined;
  }
}
