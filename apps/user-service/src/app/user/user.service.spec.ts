import {Test, TestingModule} from '@nestjs/testing';
import {getRepositoryToken} from '@nestjs/typeorm';
import {Repository} from 'typeorm';
import {UserService} from './user.service';
import {User, RedisService, UserRole} from '@order-management-api/shared';
import {NotFoundException} from '@nestjs/common';

describe('UserService', () => {
  let service: UserService;
  let userRepository: Repository<User>;
  let redisService: RedisService;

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
      providers: [
        UserService,
        {
          provide: getRepositoryToken(User),
          useValue: {
            create: jest.fn(),
            save: jest.fn(),
            findOne: jest.fn(),
            find: jest.fn(),
            remove: jest.fn(),
          },
        },
        {
          provide: RedisService,
          useValue: {
            get: jest.fn(),
            set: jest.fn().mockResolvedValue('OK'),
            del: jest.fn().mockResolvedValue(1),
          },
        },
      ],
    }).compile();

    service = module.get<UserService>(UserService);
    userRepository = module.get<Repository<User>>(getRepositoryToken(User));
    redisService = module.get<RedisService>(RedisService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a new user and cache it', async () => {
      const createUserDto = {
        email: 'test@example.com',
        password: 'password123',
        role: UserRole.USER,
      };
      jest.spyOn(userRepository, 'create').mockReturnValue(mockUser);
      jest.spyOn(userRepository, 'save').mockResolvedValue(mockUser);

      const result = await service.create(createUserDto);

      expect(result).toEqual(mockUser);
      expect(userRepository.create).toHaveBeenCalledWith(createUserDto);
      expect(userRepository.save).toHaveBeenCalledWith(mockUser);
      expect(redisService.set).toHaveBeenCalledWith(
        `user:${mockUser.id}`,
        JSON.stringify(mockUser),
      );
    });
  });

  describe('findByEmail', () => {
    it('should return user by email', async () => {
      jest
        .spyOn(userRepository, 'findOne')
        .mockResolvedValue(mockUser);

      const result = await service.findByEmail('test@example.com');

      expect(result).toEqual(mockUser);
      expect(userRepository.findOne).toHaveBeenCalledWith({
        where: {email: 'test@example.com'},
      });
    });

    it('should return null when user not found', async () => {
      jest.spyOn(userRepository, 'findOne').mockResolvedValue(null);

      const result = await service.findByEmail('notfound@example.com');

      expect(result).toBeNull();
    });
  });

  describe('findAll', () => {
    it('should return all users with default pagination', async () => {
      const mockUsers = [mockUser];
      jest.spyOn(userRepository, 'find').mockResolvedValue(mockUsers);

      const result = await service.findAll();

      expect(result).toEqual(mockUsers);
      expect(userRepository.find).toHaveBeenCalledWith({
        skip: 0,
        take: 20,
      });
    });

    it('should return users with custom pagination', async () => {
      const mockUsers = [mockUser];
      jest.spyOn(userRepository, 'find').mockResolvedValue(mockUsers);

      const result = await service.findAll(2, 10);

      expect(result).toEqual(mockUsers);
      expect(userRepository.find).toHaveBeenCalledWith({
        skip: 10,
        take: 10,
      });
    });
  });

  describe('findOne', () => {
    it('should return cached user if available', async () => {
      const cachedUser = JSON.parse(JSON.stringify(mockUser));
      jest
        .spyOn(redisService, 'get')
        .mockResolvedValue(JSON.stringify(mockUser));

      const result = await service.findOne('user-1');

      expect(result).toEqual(cachedUser);
      expect(redisService.get).toHaveBeenCalledWith('user:user-1');
    });

    it('should fetch from database and cache if not in cache', async () => {
      jest.spyOn(redisService, 'get').mockResolvedValue(null);
      jest.spyOn(userRepository, 'findOne').mockResolvedValue(mockUser);

      const result = await service.findOne('user-1');

      expect(result).toEqual(mockUser);
      expect(userRepository.findOne).toHaveBeenCalledWith({
        where: {id: 'user-1'},
      });
      expect(redisService.set).toHaveBeenCalledWith(
        'user:user-1',
        JSON.stringify(mockUser),
      );
    });

    it('should throw NotFoundException when user not found', async () => {
      jest.spyOn(redisService, 'get').mockResolvedValue(null);
      jest.spyOn(userRepository, 'findOne').mockResolvedValue(null);

      await expect(service.findOne('nonexistent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('should update user and refresh cache', async () => {
      const updatedUser = {...mockUser, email: 'newemail@example.com'};
      jest.spyOn(userRepository, 'findOne').mockResolvedValue(mockUser);
      jest.spyOn(userRepository, 'save').mockResolvedValue(updatedUser);
      jest.spyOn(redisService, 'get').mockResolvedValue(null);

      const result = await service.update('user-1', {
        email: 'newemail@example.com',
      });

      expect(result).toEqual(updatedUser);
      expect(userRepository.save).toHaveBeenCalledWith(updatedUser);
      expect(redisService.set).toHaveBeenCalledWith(
        'user:user-1',
        JSON.stringify(updatedUser),
      );
    });

    it('should throw NotFoundException when user not found', async () => {
      jest.spyOn(redisService, 'get').mockResolvedValue(null);
      jest.spyOn(userRepository, 'findOne').mockResolvedValue(null);

      await expect(
        service.update('nonexistent', {email: 'test@example.com'}),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('should remove user and delete from cache', async () => {
      jest.spyOn(redisService, 'get').mockResolvedValue(null);
      jest.spyOn(userRepository, 'findOne').mockResolvedValue(mockUser);
      jest.spyOn(userRepository, 'remove').mockResolvedValue(mockUser);

      await service.remove('user-1');

      expect(userRepository.remove).toHaveBeenCalledWith(mockUser);
      expect(redisService.del).toHaveBeenCalledWith('user:user-1');
    });

    it('should throw NotFoundException when user not found', async () => {
      jest.spyOn(redisService, 'get').mockResolvedValue(null);
      jest.spyOn(userRepository, 'findOne').mockResolvedValue(null);

      await expect(service.remove('nonexistent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
