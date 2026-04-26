import {Test, TestingModule} from '@nestjs/testing';
import {UnauthorizedException} from '@nestjs/common';
import {JwtService} from '@nestjs/jwt';
import {of} from 'rxjs';
import {AuthService} from './auth.service';
import {RedisService, MessagePatterns} from '@order-management-api/shared';
import * as bcrypt from 'bcryptjs';

describe('AuthService', () => {
  let service: AuthService;

  const mockUserClient = {send: jest.fn()};
  const mockJwtService = {sign: jest.fn(), verify: jest.fn()};
  const mockRedisService = {set: jest.fn(), get: jest.fn(), del: jest.fn()};

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {provide: 'USER_SERVICE', useValue: mockUserClient},
        {provide: JwtService, useValue: mockJwtService},
        {provide: RedisService, useValue: mockRedisService},
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('register', () => {
    it('should hash password and send USER_CREATE to user service', async () => {
      const created = {id: '1', email: 'a@b.com'};
      mockUserClient.send.mockReturnValue(of(created));

      const result = await service.register('a@b.com', 'pass');

      const [pattern, payload] = mockUserClient.send.mock.calls[0];
      expect(pattern).toBe(MessagePatterns.USER_CREATE);
      expect(payload.email).toBe('a@b.com');
      expect(payload.password).not.toBe('pass'); // hashed
      expect(result).toEqual(created);
    });
  });

  describe('login', () => {
    it('should return token on valid credentials', async () => {
      const hashed = await bcrypt.hash('pass', 10);
      const user = {id: '1', email: 'a@b.com', role: 'USER', password: hashed};
      mockUserClient.send.mockReturnValue(of(user));
      mockJwtService.sign.mockReturnValue('jwt-token');

      const result = await service.login('a@b.com', 'pass');

      expect(result).toEqual({token: 'jwt-token'});
      expect(mockJwtService.sign).toHaveBeenCalledWith({
        sub: user.id,
        email: user.email,
        role: user.role,
      });
    });

    it('should throw UnauthorizedException when user not found', async () => {
      mockUserClient.send.mockReturnValue(of(null));

      await expect(service.login('no@one.com', 'pass')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should throw UnauthorizedException when password is wrong', async () => {
      const hashed = await bcrypt.hash('correct', 10);
      const user = {id: '1', email: 'a@b.com', role: 'USER', password: hashed};
      mockUserClient.send.mockReturnValue(of(user));

      await expect(service.login('a@b.com', 'wrong')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('validateToken', () => {
    it('should return valid response with user data when token is good', async () => {
      mockJwtService.verify.mockReturnValue({sub: '1', email: 'a@b.com', role: 'USER'});

      const result = await service.validateToken('good-token');

      expect(result).toEqual({
        userId: '1',
        email: 'a@b.com',
        role: 'USER',
        isValid: true,
      });
    });

    it('should return isValid: false when token verification throws', async () => {
      mockJwtService.verify.mockImplementation(() => {
        throw new Error('expired');
      });

      const result = await service.validateToken('bad-token');

      expect(result.isValid).toBe(false);
    });
  });

  describe('logout', () => {
    it('should delete the auth token cache key from Redis', async () => {
      mockRedisService.del.mockResolvedValue(1);

      await service.logout('jwt-token-abc');

      expect(mockRedisService.del).toHaveBeenCalledWith('auth:token:cache:jwt-token-abc');
    });
  });
});
