import {Test, TestingModule} from '@nestjs/testing';
import {InventoryController} from './inventory.controller';
import {InventoryService} from './inventory.service';

describe('InventoryController', () => {
  let controller: InventoryController;

  const mockInventoryService = {
    getItems: jest.fn(),
    checkInventory: jest.fn(),
    updateInventoryLevel: jest.fn(),
    reserveInventory: jest.fn(),
    releaseInventory: jest.fn(),
  };

  const mockItem = {
    id: '1',
    name: 'Apple',
    description: 'Fresh',
    price: 1.5,
    quantity: 100,
    unit: 'kg',
    categories: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [InventoryController],
      providers: [{provide: InventoryService, useValue: mockInventoryService}],
    }).compile();

    controller = module.get<InventoryController>(InventoryController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getAvailableItems — MessagePattern USER_LIST_ITEMS', () => {
    it('should return items from inventoryService.getItems', async () => {
      mockInventoryService.getItems.mockResolvedValue([mockItem]);

      const result = await controller.getAvailableItems();

      expect(mockInventoryService.getItems).toHaveBeenCalled();
      expect(result).toEqual([mockItem]);
    });
  });

  describe('checkInventory — MessagePattern INVENTORY_CHECK', () => {
    it('should call checkInventory with itemId string', async () => {
      mockInventoryService.checkInventory.mockResolvedValue({
        available: true,
        quantity: 100,
      });

      await controller.checkInventory('item-uuid');

      expect(mockInventoryService.checkInventory).toHaveBeenCalledWith(
        'item-uuid',
      );
    });

    it('should return availability result', async () => {
      const availability = {available: true, quantity: 100};
      mockInventoryService.checkInventory.mockResolvedValue(availability);

      const result = await controller.checkInventory('item-1');

      expect(result).toEqual(availability);
    });
  });

  describe('updateInventoryLevel — MessagePattern INVENTORY_UPDATE', () => {
    it('should call updateInventoryLevel with itemId and quantity', async () => {
      mockInventoryService.updateInventoryLevel.mockResolvedValue({
        ...mockItem,
        quantity: 50,
      });

      await controller.updateInventoryLevel({itemId: '1', quantity: 50});

      expect(mockInventoryService.updateInventoryLevel).toHaveBeenCalledWith(
        '1',
        50,
      );
    });
  });

  describe('reserveInventory — MessagePattern INVENTORY_RESERVE', () => {
    it('should call reserveInventory with orderId and items', async () => {
      mockInventoryService.reserveInventory.mockResolvedValue(true);

      const result = await controller.reserveInventory({
        orderId: 'order-1',
        items: [{itemId: '1', quantity: 2}],
      });

      expect(mockInventoryService.reserveInventory).toHaveBeenCalledWith(
        'order-1',
        [{itemId: '1', quantity: 2}],
      );
      expect(result).toBe(true);
    });
  });

  describe('releaseInventory — MessagePattern INVENTORY_RELEASE', () => {
    it('should call releaseInventory with orderId and items', async () => {
      mockInventoryService.releaseInventory.mockResolvedValue(undefined);

      await controller.releaseInventory({
        orderId: 'order-1',
        items: [{itemId: '1', quantity: 2}],
      });

      expect(mockInventoryService.releaseInventory).toHaveBeenCalledWith(
        'order-1',
        [{itemId: '1', quantity: 2}],
      );
    });
  });
});
