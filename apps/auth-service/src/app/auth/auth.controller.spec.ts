import {Test, TestingModule} from '@nestjs/testing';
import {AuthController} from './auth.controller';
import {AuthService} from './auth.service';

describe('AuthController', () => {
  let controller: AuthController;
  let authService: jest.Mocked<AuthService>;

  const mockAuthService = {
    register: jest.fn(),
    login: jest.fn(),
    validateToken: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{provide: AuthService, useValue: mockAuthService}],
    }).compile();

    controller = module.get<AuthController>(AuthController);
    authService = module.get(AuthService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('register — MessagePattern AUTH_REGISTER', () => {
    it('should call authService.register with email and password', async () => {
      const data = {email: 'a@b.com', password: 'pass'};
      mockAuthService.register.mockResolvedValue({id: '1', email: data.email});

      await controller.register(data);

      expect(authService.register).toHaveBeenCalledWith(data.email, data.password);
    });

    it('should return the result from authService.register', async () => {
      const mockUser = {id: '1', email: 'a@b.com'};
      mockAuthService.register.mockResolvedValue(mockUser);

      const result = await controller.register({
        email: 'a@b.com',
        password: 'pass',
      });

      expect(result).toEqual(mockUser);
    });
  });

  describe('login — MessagePattern AUTH_LOGIN', () => {
    it('should call authService.login with email and password', async () => {
      const data = {email: 'a@b.com', password: 'pass'};
      mockAuthService.login.mockResolvedValue({token: 'jwt'});

      await controller.login(data);

      expect(authService.login).toHaveBeenCalledWith(data.email, data.password);
    });

    it('should return the token from authService.login', async () => {
      mockAuthService.login.mockResolvedValue({token: 'jwt-token'});

      const result = await controller.login({
        email: 'a@b.com',
        password: 'pass',
      });

      expect(result).toEqual({token: 'jwt-token'});
    });
  });

  describe('validateToken — MessagePattern AUTH_VALIDATE_TOKEN', () => {
    it('should call authService.validateToken with the token', async () => {
      const token = 'some-token';
      mockAuthService.validateToken.mockResolvedValue({
        userId: '1',
        email: 'a@b.com',
        role: 'USER',
        isValid: true,
      });

      await controller.validateToken(token);

      expect(authService.validateToken).toHaveBeenCalledWith(token);
    });

    it('should return the validation response', async () => {
      const response = {
        userId: '1',
        email: 'a@b.com',
        role: 'USER',
        isValid: true,
      };
      mockAuthService.validateToken.mockResolvedValue(response);

      const result = await controller.validateToken('valid-token');

      expect(result).toEqual(response);
    });

    it('should return isValid false for an invalid token', async () => {
      mockAuthService.validateToken.mockResolvedValue({
        userId: '',
        email: '',
        role: '',
        isValid: false,
      });

      const result = await controller.validateToken('bad-token');

      expect(result.isValid).toBe(false);
    });
  });
});
