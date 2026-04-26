import {Test, TestingModule} from '@nestjs/testing';
import {ExecutionContext, UnauthorizedException} from '@nestjs/common';
import {Reflector} from '@nestjs/core';
import {of, throwError} from 'rxjs';
import {AuthGuard} from './auth.guard';
import {RedisService} from '@order-management-api/shared';

describe('AuthGuard', () => {
  let guard: AuthGuard;
  let reflector: jest.Mocked<Reflector>;
  let authClient: {send: jest.Mock};
  let testModule: TestingModule;

  const mockValidResponse = {
    userId: 'user-1',
    email: 'test@example.com',
    role: 'USER',
    isValid: true,
  };

  const buildContext = (
    isPublic: boolean,
    authHeader?: string,
  ): ExecutionContext => {
    const request: any = {
      headers: authHeader ? {authorization: authHeader} : {},
    };
    return {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({getRequest: () => request}),
      _request: request,
    } as any;
  };

  beforeEach(async () => {
    authClient = {send: jest.fn()};

    testModule = await Test.createTestingModule({
      providers: [
        AuthGuard,
        {provide: 'AUTH_SERVICE', useValue: authClient},
        {provide: Reflector, useValue: {getAllAndOverride: jest.fn()}},
        {provide: RedisService, useValue: {
          get: jest.fn().mockResolvedValue(null), // cache miss by default
          set: jest.fn().mockResolvedValue('OK'),
          del: jest.fn().mockResolvedValue(1),
        }},
      ],
    }).compile();

    guard = testModule.get<AuthGuard>(AuthGuard);
    reflector = testModule.get(Reflector);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(guard).toBeDefined();
  });

  describe('canActivate', () => {
    it('should return true for @Public() routes without calling auth service', async () => {
      reflector.getAllAndOverride.mockReturnValue(true);
      const ctx = buildContext(true);

      const result = await guard.canActivate(ctx);

      expect(result).toBe(true);
      expect(authClient.send).not.toHaveBeenCalled();
    });

    it('should throw UnauthorizedException when no token provided', async () => {
      reflector.getAllAndOverride.mockReturnValue(false);
      const ctx = buildContext(false);

      await expect(guard.canActivate(ctx)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should throw UnauthorizedException when token is invalid', async () => {
      reflector.getAllAndOverride.mockReturnValue(false);
      authClient.send.mockReturnValue(of({...mockValidResponse, isValid: false}));
      const ctx = buildContext(false, 'Bearer bad-token');

      await expect(guard.canActivate(ctx)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should attach user to request and return true for valid token', async () => {
      const redisService = testModule.get(RedisService);
      (redisService.get as jest.Mock)
        .mockResolvedValueOnce(null) // blacklist check — not blacklisted
        .mockResolvedValueOnce(null); // cache check — not found
      reflector.getAllAndOverride.mockReturnValue(false);
      authClient.send.mockReturnValue(of(mockValidResponse));
      const ctx = buildContext(false, 'Bearer valid-token');

      const result = await guard.canActivate(ctx);
      const request = ctx.switchToHttp().getRequest();

      expect(result).toBe(true);
      expect(request['user']).toEqual({
        userId: 'user-1',
        email: 'test@example.com',
        role: 'USER',
      });
    });

    it('should return cached user and skip auth service when token is in cache', async () => {
      const redisService = testModule.get(RedisService);
      const cachedUser = {userId: 'user-1', email: 'test@example.com', role: 'USER'};
      (redisService.get as jest.Mock)
        .mockResolvedValueOnce(null) // blacklist check — not blacklisted
        .mockResolvedValueOnce(JSON.stringify(cachedUser)); // cache check — found
      reflector.getAllAndOverride.mockReturnValue(false);
      const ctx = buildContext(false, 'Bearer cached-token');

      const result = await guard.canActivate(ctx);
      const request = ctx.switchToHttp().getRequest();

      expect(result).toBe(true);
      expect(request['user']).toEqual(cachedUser);
      expect(authClient.send).not.toHaveBeenCalled();
    });

    it('should fall through to auth service when Redis throws on get', async () => {
      const redisService = testModule.get(RedisService);
      (redisService.get as jest.Mock)
        .mockRejectedValueOnce(new Error('Redis down')) // blacklist check fails
        .mockRejectedValueOnce(new Error('Redis down')); // cache check fails
      reflector.getAllAndOverride.mockReturnValue(false);
      authClient.send.mockReturnValue(of(mockValidResponse));
      const ctx = buildContext(false, 'Bearer some-token');

      const result = await guard.canActivate(ctx);

      expect(result).toBe(true);
      expect(authClient.send).toHaveBeenCalled();
    });

    it('should throw UnauthorizedException when auth service throws', async () => {
      reflector.getAllAndOverride.mockReturnValue(false);
      authClient.send.mockReturnValue(
        throwError(() => new Error('service down')),
      );
      const ctx = buildContext(false, 'Bearer some-token');

      await expect(guard.canActivate(ctx)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });
});
