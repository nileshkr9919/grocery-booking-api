import {Injectable, UnauthorizedException} from '@nestjs/common';
import {JwtPayloadDto} from '@order-management-api/shared';
import {JwtService} from '@nestjs/jwt';
import {RedisService} from '@order-management-api/shared';
import {InjectRepository} from '@nestjs/typeorm';
import {Repository} from 'typeorm';
import {User, UserRole} from '../user/user.entity';
import * as bcrypt from 'bcryptjs';

export interface TokenValidationResponse {
  userId: string;
  email: string;
  role: string;
  isValid: boolean;
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly jwtService: JwtService,
    private readonly redisService: RedisService,
  ) {}

  async register(email: string, password: string, role: UserRole = UserRole.USER) {
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = this.userRepository.create({
      email,
      password: hashedPassword,
      role,
    });
    return this.userRepository.save(user);
  }

  async login(email: string, password: string) {
    const user = await this.userRepository.findOne({where: {email}});

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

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
    return this.userRepository.findOne({where: {email: payload.email}});
  }

  async logout(token: string): Promise<void> {
    await this.redisService.del(`auth:token:cache:${token}`);
    await this.redisService.set(`auth:blacklist:${token}`, '1', 86400);
  }
}
