import {Test, TestingModule} from '@nestjs/testing';
import {getRepositoryToken} from '@nestjs/typeorm';
import {NotFoundException} from '@nestjs/common';
import {of} from 'rxjs';
import {InventoryService} from './inventory.service';
import {GroceryItem, RedisService} from '@order-management-api/shared';

describe('InventoryService', () => {
  let service: InventoryService;
  let redisService: jest.Mocked<RedisService>;
  let itemRepository: any;

  const mockGroceryItem: GroceryItem = {
    id: '1',
    name: 'Test Item',
    description: 'Test Description',
    price: 10,
    quantity: 100,
    unit: 'kg',
    categories: ['test'],
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  // Transaction manager — delegates to txFindOne/txSave which tests can override
  const txFindOne = jest.fn();
  const txSave = jest.fn();

  const mockItemRepository = {
    find: jest.fn(),
    findOne: jest.fn(),
    save: jest.fn(),
    manager: {
      transaction: jest.fn().mockImplementation(async (cb: (mgr: any) => any) =>
        cb({findOne: txFindOne, save: txSave}),
      ),
    },
  };

  const mockInventoryClient = {
    send: jest.fn(),
    emit: jest.fn().mockReturnValue(of({})),
  };

  const mockRedisService = {
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue('OK'),
    del: jest.fn().mockResolvedValue(1),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InventoryService,
        {
          provide: getRepositoryToken(GroceryItem),
          useValue: mockItemRepository,
        },
        {
          provide: 'INVENTORY_SERVICE',
          useValue: mockInventoryClient,
        },
        {
          provide: RedisService,
          useValue: mockRedisService,
        },
      ],
    }).compile();

    service = module.get<InventoryService>(InventoryService);
    redisService = module.get(RedisService);
    itemRepository = module.get(getRepositoryToken(GroceryItem));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getItems', () => {
    it('should return all grocery items with quantity > 0', async () => {
      itemRepository.find.mockResolvedValue([mockGroceryItem]);

      const result = await service.getItems();

      expect(result).toEqual([mockGroceryItem]);
      expect(itemRepository.find).toHaveBeenCalled();
    });
  });

  describe('getItem', () => {
    it('should return a specific grocery item by id', async () => {
      itemRepository.findOne.mockResolvedValue(mockGroceryItem);

      const result = await service.getItem('1');

      expect(result).toEqual(mockGroceryItem);
      expect(itemRepository.findOne).toHaveBeenCalledWith({where: {id: '1'}});
    });

    it('should throw NotFoundException when item is not found', async () => {
      itemRepository.findOne.mockResolvedValue(null);

      await expect(service.getItem('999')).rejects.toThrow(NotFoundException);
    });
  });

  describe('checkInventory', () => {
    it('should return available true and quantity when item exists in DB', async () => {
      mockRedisService.get.mockResolvedValue(null);
      itemRepository.findOne.mockResolvedValue(mockGroceryItem);

      const result = await service.checkInventory('1');

      expect(result).toEqual({available: true, quantity: 100});
      expect(itemRepository.findOne).toHaveBeenCalledWith({where: {id: '1'}});
    });

    it('should return available false when item quantity is 0', async () => {
      mockRedisService.get.mockResolvedValue(null);
      itemRepository.findOne.mockResolvedValue({...mockGroceryItem, quantity: 0});

      const result = await service.checkInventory('1');

      expect(result.available).toBe(false);
      expect(result.quantity).toBe(0);
    });

    it('should return from cache when item is cached', async () => {
      mockRedisService.get.mockResolvedValue(
        JSON.stringify({...mockGroceryItem, quantity: 50}),
      );

      const result = await service.checkInventory('1');

      expect(result).toEqual({available: true, quantity: 50});
      expect(itemRepository.findOne).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when item not found in DB or cache', async () => {
      mockRedisService.get.mockResolvedValue(null);
      itemRepository.findOne.mockResolvedValue(null);

      await expect(service.checkInventory('999')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('reserveInventory', () => {
    const items = [{itemId: '1', quantity: 2}];

    beforeEach(() => {
      jest.clearAllMocks();
      // Reset transaction mock to run the callback with txFindOne/txSave
      mockItemRepository.manager.transaction.mockImplementation(
        async (cb: (mgr: any) => any) => cb({findOne: txFindOne, save: txSave}),
      );
    });

    it('should return true when reservation succeeds', async () => {
      mockRedisService.get.mockResolvedValue(null);
      txFindOne.mockResolvedValue({...mockGroceryItem, quantity: 100});
      txSave.mockResolvedValue({...mockGroceryItem, quantity: 98});

      const result = await service.reserveInventory('order-1', items);

      expect(result).toBe(true);
      expect(txSave).toHaveBeenCalled();
    });

    it('should return false when stock is insufficient', async () => {
      mockRedisService.get.mockResolvedValue(null);
      txFindOne.mockResolvedValue({...mockGroceryItem, quantity: 1});

      const result = await service.reserveInventory('order-1', [{itemId: '1', quantity: 200}]);

      expect(result).toBe(false);
      expect(txSave).not.toHaveBeenCalled();
    });

    it('should return true immediately when reservation already exists (idempotency)', async () => {
      mockRedisService.get.mockResolvedValue('true');

      const result = await service.reserveInventory('order-1', items);

      expect(result).toBe(true);
      expect(mockItemRepository.manager.transaction).not.toHaveBeenCalled();
    });

    it('should return false when partial items fail (second item has insufficient stock)', async () => {
      mockRedisService.get.mockResolvedValue(null);
      // First call: item-1 has 10 units — passes; second call: item-2 has 0 units — fails
      txFindOne
        .mockResolvedValueOnce({...mockGroceryItem, id: 'item-1', quantity: 10})
        .mockResolvedValueOnce({...mockGroceryItem, id: 'item-2', quantity: 0});

      const result = await service.reserveInventory('order-1', [
        {itemId: 'item-1', quantity: 2},
        {itemId: 'item-2', quantity: 5},
      ]);

      expect(result).toBe(false);
    });
  });

  describe('releaseInventory', () => {
    const items = [{itemId: '1', quantity: 2}];

    beforeEach(() => {
      jest.clearAllMocks();
      mockItemRepository.manager.transaction.mockImplementation(
        async (cb: (mgr: any) => any) => cb({findOne: txFindOne, save: txSave}),
      );
    });

    it('should release inventory when reservation exists', async () => {
      mockRedisService.get.mockResolvedValue('true');
      txFindOne.mockResolvedValue({...mockGroceryItem, quantity: 100});
      txSave.mockResolvedValue({...mockGroceryItem, quantity: 102});

      await expect(
        service.releaseInventory('order-1', items),
      ).resolves.toBeUndefined();
      expect(mockRedisService.del).toHaveBeenCalledWith('reservation:order-1');
    });

    it('should do nothing when no reservation exists', async () => {
      mockRedisService.get.mockResolvedValue(null);

      await expect(
        service.releaseInventory('order-1', items),
      ).resolves.toBeUndefined();
      expect(mockItemRepository.manager.transaction).not.toHaveBeenCalled();
    });
  });

  describe('updateInventoryLevel', () => {
    it('should update item quantity and return updated item', async () => {
      const updated = {...mockGroceryItem, quantity: 50};
      itemRepository.findOne.mockResolvedValue(mockGroceryItem);
      itemRepository.save.mockResolvedValue(updated);

      const result = await service.updateInventoryLevel('1', 50);

      expect(itemRepository.save).toHaveBeenCalledWith({
        ...mockGroceryItem,
        quantity: 50,
      });
      expect(result.quantity).toBe(50);
    });

    it('should throw NotFoundException for unknown item', async () => {
      itemRepository.findOne.mockResolvedValue(null);

      await expect(service.updateInventoryLevel('999', 50)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
