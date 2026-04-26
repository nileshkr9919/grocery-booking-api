import {Test, TestingModule} from '@nestjs/testing';
import {UserController} from './user.controller';
import {UserService} from './user.service';
import {User, CreateUserDto, UserRole} from '@order-management-api/shared';

describe('UserController', () => {
  let controller: UserController;

  const mockUserService = {
    create: jest.fn(),
    findByEmail: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  const mockUser: User = {
    id: 'user-1',
    email: 'test@example.com',
    password: 'hashed-password',
    role: UserRole.USER,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UserController],
      providers: [{provide: UserService, useValue: mockUserService}],
    }).compile();

    controller = module.get<UserController>(UserController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('createUser', () => {
    it('should create a new user', async () => {
      const dto: CreateUserDto = {
        email: 'test@example.com',
        password: 'password123',
        role: UserRole.USER,
      };
      mockUserService.create.mockResolvedValue(mockUser);

      const result = await controller.createUser(dto);

      expect(result).toEqual(mockUser);
      expect(mockUserService.create).toHaveBeenCalledWith(dto);
    });
  });

  describe('getUser', () => {
    it('should get user by id when string is passed', async () => {
      mockUserService.findOne.mockResolvedValue(mockUser);

      const result = await controller.getUser('user-1');

      expect(result).toEqual(mockUser);
      expect(mockUserService.findOne).toHaveBeenCalledWith('user-1');
    });

    it('should get user by email when email is in object', async () => {
      mockUserService.findByEmail.mockResolvedValue(mockUser);

      const result = await controller.getUser({email: 'test@example.com'});

      expect(result).toEqual(mockUser);
      expect(mockUserService.findByEmail).toHaveBeenCalledWith(
        'test@example.com',
      );
    });

    it('should get user by id when id is in object', async () => {
      mockUserService.findOne.mockResolvedValue(mockUser);

      const result = await controller.getUser({id: 'user-1'});

      expect(result).toEqual(mockUser);
      expect(mockUserService.findOne).toHaveBeenCalledWith('user-1');
    });
  });

  describe('getAllUsers', () => {
    it('should return all users with default pagination', async () => {
      const mockUsers = [mockUser];
      mockUserService.findAll.mockResolvedValue(mockUsers);

      const result = await controller.getAllUsers();

      expect(result).toEqual(mockUsers);
      expect(mockUserService.findAll).toHaveBeenCalledWith(undefined, undefined);
    });

    it('should return users with custom pagination', async () => {
      const mockUsers = [mockUser];
      mockUserService.findAll.mockResolvedValue(mockUsers);

      const result = await controller.getAllUsers({page: 2, limit: 10});

      expect(result).toEqual(mockUsers);
      expect(mockUserService.findAll).toHaveBeenCalledWith(2, 10);
    });
  });

  describe('updateUser', () => {
    it('should update user', async () => {
      const updatedUser = {...mockUser, email: 'newemail@example.com'};
      mockUserService.update.mockResolvedValue(updatedUser);

      const result = await controller.updateUser({
        id: 'user-1',
        updates: {email: 'newemail@example.com'},
      });

      expect(result).toEqual(updatedUser);
      expect(mockUserService.update).toHaveBeenCalledWith('user-1', {
        email: 'newemail@example.com',
      });
    });
  });

  describe('deleteUser', () => {
    it('should delete user', async () => {
      mockUserService.remove.mockResolvedValue(undefined);

      await controller.deleteUser('user-1');

      expect(mockUserService.remove).toHaveBeenCalledWith('user-1');
    });
  });
});
