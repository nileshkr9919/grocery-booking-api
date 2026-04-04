import {Test, TestingModule} from '@nestjs/testing';
import {ExecutionContext, UnauthorizedException} from '@nestjs/common';
import {Reflector} from '@nestjs/core';
import {of, throwError} from 'rxjs';
import {AuthGuard} from './auth.guard';

describe('AuthGuard', () => {
  let guard: AuthGuard;
  let reflector: jest.Mocked<Reflector>;
  let authClient: {send: jest.Mock};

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

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthGuard,
        {provide: 'AUTH_SERVICE', useValue: authClient},
        {
          provide: Reflector,
          useValue: {getAllAndOverride: jest.fn()},
        },
      ],
    }).compile();

    guard = module.get<AuthGuard>(AuthGuard);
    reflector = module.get(Reflector);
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
