import {Controller, Post, Get, Body, Headers, BadRequestException} from '@nestjs/common';
import {AuthService} from './auth.service';
import {UserRole} from '../user/user.entity';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  async register(@Body() data: {email: string; password: string; role?: UserRole}) {
    try {
      return await this.authService.register(data.email, data.password, data.role);
    } catch (error: any) {
      if (error.code === '23505') {
        throw new BadRequestException('Email already exists');
      }
      throw error;
    }
  }

  @Post('login')
  async login(@Body() data: {email: string; password: string}) {
    return this.authService.login(data.email, data.password);
  }

  @Get('validate')
  async validateToken(@Headers('authorization') authHeader: string) {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new BadRequestException('Missing or invalid authorization header');
    }
    const token = authHeader.substring(7);
    return this.authService.validateToken(token);
  }

  @Post('logout')
  async logout(@Headers('authorization') authHeader: string) {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new BadRequestException('Missing or invalid authorization header');
    }
    const token = authHeader.substring(7);
    await this.authService.logout(token);
    return {message: 'Logged out successfully'};
  }
}
