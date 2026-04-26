import {Injectable, Inject, UnauthorizedException} from '@nestjs/common';
import {JwtPayloadDto} from '@order-management-api/shared';
import {ClientProxy} from '@nestjs/microservices';
import {JwtService} from '@nestjs/jwt';
import {RedisService} from '@order-management-api/shared';
import * as bcrypt from 'bcryptjs';
import {MessagePatterns} from '@order-management-api/shared';
import {lastValueFrom, timeout} from 'rxjs';

export interface TokenValidationResponse {
  userId: string;
  email: string;
  role: string;
  isValid: boolean;
}

@Injectable()
export class AuthService {
  constructor(
    @Inject('USER_SERVICE') private readonly userClient: ClientProxy,
    private readonly jwtService: JwtService,
    private readonly redisService: RedisService,
  ) {}

  async register(email: string, password: string) {
    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user through user service
    return lastValueFrom(
      this.userClient.send(MessagePatterns.USER_CREATE, {
        email,
        password: hashedPassword,
        role: 'USER',
      }).pipe(timeout(5000)),
    );
  }

  async login(email: string, password: string) {
    // Get user through user service
    const user = await lastValueFrom(
      this.userClient.send(MessagePatterns.USER_GET, {email}).pipe(timeout(5000)),
    );

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Generate JWT token
    const token = this.jwtService.sign({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    return {token};
  }

  async validateToken(token: string): Promise<TokenValidationResponse> {
    try {
      const payload = this.jwtService.verify(token);
      return {
        userId: payload.sub,
        email: payload.email,
        role: payload.role,
        isValid: true,
      };
    } catch (error) {
      return {userId: '', email: '', role: '', isValid: false};
    }
  }

  async validateUser(payload: JwtPayloadDto) {
    return lastValueFrom(
      this.userClient.send(MessagePatterns.USER_GET, {email: payload.email}).pipe(timeout(5000)),
    );
  }

  async logout(token: string): Promise<void> {
    // Delete from cache
    await this.redisService.del(`auth:token:cache:${token}`);

    // Add to blacklist with 24h TTL (matching JWT expiry)
    await this.redisService.set(`auth:blacklist:${token}`, '1', 86400);
  }
}
