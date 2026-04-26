import {Test, TestingModule} from '@nestjs/testing';
import {ExecutionContext} from '@nestjs/common';
import {Reflector} from '@nestjs/core';
import {RolesGuard} from './roles.guard';
import {UserRole} from '@order-management-api/shared';

describe('RolesGuard', () => {
  let guard: RolesGuard;
  let reflector: jest.Mocked<Reflector>;

  const buildContext = (user?: {role: string}): ExecutionContext =>
    ({
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({getRequest: () => ({user})}),
    }) as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RolesGuard,
        {provide: Reflector, useValue: {getAllAndOverride: jest.fn()}},
      ],
    }).compile();

    guard = module.get<RolesGuard>(RolesGuard);
    reflector = module.get(Reflector);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(guard).toBeDefined();
  });

  describe('canActivate', () => {
    it('should return true when no roles are required', () => {
      reflector.getAllAndOverride.mockReturnValue(undefined);

      expect(guard.canActivate(buildContext())).toBe(true);
    });

    it('should return false when user is not on request', () => {
      reflector.getAllAndOverride.mockReturnValue([UserRole.ADMIN]);

      expect(guard.canActivate(buildContext(undefined))).toBe(false);
    });

    it('should return false when user has the wrong role', () => {
      reflector.getAllAndOverride.mockReturnValue([UserRole.ADMIN]);

      expect(guard.canActivate(buildContext({role: UserRole.USER}))).toBe(
        false,
      );
    });

    it('should return true when user role matches required role', () => {
      reflector.getAllAndOverride.mockReturnValue([UserRole.USER]);

      expect(guard.canActivate(buildContext({role: UserRole.USER}))).toBe(true);
    });

    it('should return true when admin accesses a USER+ADMIN route', () => {
      reflector.getAllAndOverride.mockReturnValue([
        UserRole.USER,
        UserRole.ADMIN,
      ]);

      expect(guard.canActivate(buildContext({role: UserRole.ADMIN}))).toBe(
        true,
      );
    });
  });
});
