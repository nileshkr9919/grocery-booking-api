import {Test, TestingModule} from '@nestjs/testing';
import {NotFoundException} from '@nestjs/common';
import {getRepositoryToken} from '@nestjs/typeorm';
import {
  GroceryItem,
  RedisService,
  MessagePatterns,
} from '@order-management-api/shared';
import {AdminService} from './admin.service';

describe('AdminService', () => {
  let service: AdminService;
  let itemRepository: any;
  let inventoryClient: any;

  const mockItem: GroceryItem = {
    id: '1',
    name: 'Apple',
    description: 'Fresh apple',
    price: 1.5,
    quantity: 100,
    unit: 'kg',
    categories: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockItemRepository = {
    create: jest.fn(),
    save: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
    remove: jest.fn(),
  };

  const mockAdminClient = {emit: jest.fn()};
  const mockInventoryClient = {emit: jest.fn()};
  const mockRedisService = {get: jest.fn(), set: jest.fn(), del: jest.fn()};

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminService,
        {
          provide: getRepositoryToken(GroceryItem),
          useValue: mockItemRepository,
        },
        {provide: 'ADMIN_SERVICE', useValue: mockAdminClient},
        {provide: 'INVENTORY_SERVICE', useValue: mockInventoryClient},
        {provide: RedisService, useValue: mockRedisService},
      ],
    }).compile();

    service = module.get<AdminService>(AdminService);
    itemRepository = module.get(getRepositoryToken(GroceryItem));
    inventoryClient = module.get('INVENTORY_SERVICE');
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createItem', () => {
    it('should create, save item and emit to inventory service', async () => {
      mockItemRepository.create.mockReturnValue(mockItem);
      mockItemRepository.save.mockResolvedValue(mockItem);
      mockInventoryClient.emit.mockReturnValue(undefined);

      const result = await service.createItem(mockItem);

      expect(mockItemRepository.save).toHaveBeenCalledWith(mockItem);
      expect(mockInventoryClient.emit).toHaveBeenCalledWith(
        MessagePatterns.ADMIN_UPDATE_INVENTORY,
        mockItem,
      );
      expect(result).toEqual(mockItem);
    });
  });

  describe('getItems', () => {
    it('should return all items', async () => {
      mockItemRepository.find.mockResolvedValue([mockItem]);

      const result = await service.getItems();

      expect(result).toEqual([mockItem]);
      expect(mockItemRepository.find).toHaveBeenCalled();
    });
  });

  describe('getItem', () => {
    it('should return item by id', async () => {
      mockItemRepository.findOne.mockResolvedValue(mockItem);

      const result = await service.getItem('1');

      expect(result).toEqual(mockItem);
      expect(mockItemRepository.findOne).toHaveBeenCalledWith({where: {id: '1'}});
    });

    it('should throw NotFoundException when item not found', async () => {
      mockItemRepository.findOne.mockResolvedValue(null);

      await expect(service.getItem('999')).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateItem', () => {
    it('should update item, save and emit to inventory service', async () => {
      const updates = {name: 'Green Apple'};
      const updatedItem = {...mockItem, ...updates};
      mockItemRepository.findOne.mockResolvedValue({...mockItem});
      mockItemRepository.save.mockResolvedValue(updatedItem);
      mockInventoryClient.emit.mockReturnValue(undefined);

      const result = await service.updateItem('1', updates);

      expect(mockItemRepository.save).toHaveBeenCalled();
      expect(mockInventoryClient.emit).toHaveBeenCalledWith(
        MessagePatterns.ADMIN_UPDATE_INVENTORY,
        updatedItem,
      );
      expect(result.name).toBe('Green Apple');
    });

    it('should throw NotFoundException when item not found', async () => {
      mockItemRepository.findOne.mockResolvedValue(null);

      await expect(service.updateItem('999', {name: 'x'})).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('deleteItem', () => {
    it('should remove item and emit deletion to inventory service', async () => {
      mockItemRepository.findOne.mockResolvedValue(mockItem);
      mockItemRepository.remove.mockResolvedValue(undefined);
      mockInventoryClient.emit.mockReturnValue(undefined);

      await service.deleteItem('1');

      expect(mockItemRepository.remove).toHaveBeenCalledWith(mockItem);
      expect(mockInventoryClient.emit).toHaveBeenCalledWith(
        MessagePatterns.ADMIN_UPDATE_INVENTORY,
        {id: '1', deleted: true},
      );
    });

    it('should throw NotFoundException when item not found', async () => {
      mockItemRepository.findOne.mockResolvedValue(null);

      await expect(service.deleteItem('999')).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateInventory', () => {
    it('should update quantity and emit to inventory service', async () => {
      const updated = {...mockItem, quantity: 200};
      mockItemRepository.findOne.mockResolvedValue({...mockItem});
      mockItemRepository.save.mockResolvedValue(updated);
      mockInventoryClient.emit.mockReturnValue(undefined);

      const result = await service.updateInventory('1', 200);

      expect(mockItemRepository.save).toHaveBeenCalled();
      expect(mockInventoryClient.emit).toHaveBeenCalledWith(
        MessagePatterns.ADMIN_UPDATE_INVENTORY,
        updated,
      );
      expect(result.quantity).toBe(200);
    });

    it('should throw NotFoundException when item not found', async () => {
      mockItemRepository.findOne.mockResolvedValue(null);

      await expect(service.updateInventory('999', 50)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
