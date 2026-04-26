import {Test, TestingModule} from '@nestjs/testing';
import {AdminController} from './admin.controller';
import {AdminService} from './admin.service';
import {GroceryItem} from '@order-management-api/shared';

describe('AdminController', () => {
  let controller: AdminController;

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

  const mockAdminService = {
    createItem: jest.fn(),
    getItems: jest.fn(),
    getItem: jest.fn(),
    updateItem: jest.fn(),
    deleteItem: jest.fn(),
    updateInventory: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdminController],
      providers: [{provide: AdminService, useValue: mockAdminService}],
    }).compile();

    controller = module.get<AdminController>(AdminController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('createItem — MessagePattern ADMIN_CREATE_ITEM', () => {
    it('should delegate to adminService.createItem and return result', async () => {
      mockAdminService.createItem.mockResolvedValue(mockItem);

      const result = await controller.createItem({name: 'Apple'});

      expect(mockAdminService.createItem).toHaveBeenCalledWith({name: 'Apple'});
      expect(result).toEqual(mockItem);
    });
  });

  describe('getItems — MessagePattern ADMIN_LIST_ITEMS', () => {
    it('should delegate to adminService.getItems and return list', async () => {
      mockAdminService.getItems.mockResolvedValue([mockItem]);

      const result = await controller.getItems();

      expect(mockAdminService.getItems).toHaveBeenCalled();
      expect(result).toEqual([mockItem]);
    });
  });

  describe('getItem — MessagePattern ADMIN_GET_ITEM', () => {
    it('should delegate to adminService.getItem with id', async () => {
      mockAdminService.getItem.mockResolvedValue(mockItem);

      const result = await controller.getItem('1');

      expect(mockAdminService.getItem).toHaveBeenCalledWith('1');
      expect(result).toEqual(mockItem);
    });
  });

  describe('updateItem — MessagePattern ADMIN_UPDATE_ITEM', () => {
    it('should delegate to adminService.updateItem with id and updates', async () => {
      const updates = {name: 'Green Apple'};
      const updatedItem = {...mockItem, ...updates};
      mockAdminService.updateItem.mockResolvedValue(updatedItem);

      const result = await controller.updateItem({id: '1', updates});

      expect(mockAdminService.updateItem).toHaveBeenCalledWith('1', updates);
      expect(result).toEqual(updatedItem);
    });
  });

  describe('deleteItem — MessagePattern ADMIN_DELETE_ITEM', () => {
    it('should delegate to adminService.deleteItem with id', async () => {
      mockAdminService.deleteItem.mockResolvedValue(undefined);

      await controller.deleteItem('1');

      expect(mockAdminService.deleteItem).toHaveBeenCalledWith('1');
    });
  });

  describe('updateInventory — MessagePattern ADMIN_UPDATE_INVENTORY', () => {
    it('should delegate to adminService.updateInventory with id and quantity', async () => {
      const updated = {...mockItem, quantity: 200};
      mockAdminService.updateInventory.mockResolvedValue(updated);

      const result = await controller.updateInventory({id: '1', quantity: 200});

      expect(mockAdminService.updateInventory).toHaveBeenCalledWith('1', 200);
      expect(result).toEqual(updated);
    });
  });
});
