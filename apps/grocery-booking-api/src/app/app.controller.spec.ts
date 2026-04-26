import {Test, TestingModule} from '@nestjs/testing';
import {AppController} from './app.controller';
import {AppService} from './app.service';
import {
  MessagePatterns,
  UserRole,
  CreateUserDto,
  LoginDto,
  CreateOrderDto,
  CreateGroceryItemDto,
  UpdateGroceryItemDto,
  UpdateInventoryDto,
} from '@order-management-api/shared';

describe('AppController', () => {
  let controller: AppController;

  const mockForwardRequest = jest.fn();

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        {
          provide: AppService,
          useValue: {forwardRequest: mockForwardRequest},
        },
      ],
    }).compile();

    controller = module.get<AppController>(AppController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('register — POST auth/register', () => {
    it('should forward register request to auth service', async () => {
      const dto: CreateUserDto = {
        email: 'a@b.com',
        password: 'pass',
        role: UserRole.USER,
      };
      const mockResult = {id: '1', email: dto.email};
      mockForwardRequest.mockResolvedValue(mockResult);

      const result = await controller.register(dto);

      expect(mockForwardRequest).toHaveBeenCalledWith(
        'auth',
        MessagePatterns.AUTH_REGISTER,
        dto,
      );
      expect(result).toEqual(mockResult);
    });
  });

  describe('login — POST auth/login', () => {
    it('should forward login request to auth service', async () => {
      const dto: LoginDto = {email: 'a@b.com', password: 'pass'};
      mockForwardRequest.mockResolvedValue({token: 'jwt'});

      const result = await controller.login(dto);

      expect(mockForwardRequest).toHaveBeenCalledWith(
        'auth',
        MessagePatterns.AUTH_LOGIN,
        dto,
      );
      expect(result).toEqual({token: 'jwt'});
    });
  });

  describe('getAvailableItems — GET items/available', () => {
    it('should forward to inventory service', async () => {
      mockForwardRequest.mockResolvedValue([]);

      await controller.getAvailableItems();

      expect(mockForwardRequest).toHaveBeenCalledWith(
        'inventory',
        MessagePatterns.USER_LIST_ITEMS,
        {},
      );
    });
  });

  describe('createOrder — POST orders', () => {
    it('should forward to order service with userId injected from JWT', async () => {
      const dto: CreateOrderDto = {items: []};
      const mockReq = {headers: {}, user: {userId: 'u-1'}} as any;
      mockForwardRequest.mockResolvedValue({id: 'order-1'});

      await controller.createOrder(dto, mockReq);

      expect(mockForwardRequest).toHaveBeenCalledWith(
        'order',
        MessagePatterns.ORDER_PROCESS,
        {...dto, userId: 'u-1'},
      );
    });
  });

  describe('getUserOrders — GET orders', () => {
    it('should forward to order service with userId from JWT', async () => {
      const mockReq = {user: {userId: 'u-1'}} as any;
      mockForwardRequest.mockResolvedValue([]);

      await controller.getUserOrders(mockReq);

      expect(mockForwardRequest).toHaveBeenCalledWith(
        'order',
        MessagePatterns.USER_LIST_ORDERS,
        {userId: 'u-1'},
      );
    });
  });

  describe('createItem — POST items', () => {
    it('should forward to admin service', async () => {
      const dto: CreateGroceryItemDto = {
        name: 'Apple',
        description: 'Fresh',
        price: 1.5,
        quantity: 100,
        unit: 'kg',
      };
      mockForwardRequest.mockResolvedValue({id: 'item-1'});

      await controller.createItem(dto);

      expect(mockForwardRequest).toHaveBeenCalledWith(
        'admin',
        MessagePatterns.ADMIN_CREATE_ITEM,
        dto,
      );
    });
  });

  describe('updateItem — PUT items/:itemId', () => {
    it('should forward to admin service with itemId merged into payload', async () => {
      const dto: UpdateGroceryItemDto = {name: 'Updated Apple'};
      mockForwardRequest.mockResolvedValue({id: 'item-1', name: 'Updated Apple'});

      await controller.updateItem('item-1', dto);

      expect(mockForwardRequest).toHaveBeenCalledWith(
        'admin',
        MessagePatterns.ADMIN_UPDATE_ITEM,
        {itemId: 'item-1', ...dto},
      );
    });
  });

  describe('deleteItem — DELETE items/:itemId', () => {
    it('should forward to admin service with itemId', async () => {
      mockForwardRequest.mockResolvedValue(undefined);

      await controller.deleteItem('item-1');

      expect(mockForwardRequest).toHaveBeenCalledWith(
        'admin',
        MessagePatterns.ADMIN_DELETE_ITEM,
        {itemId: 'item-1'},
      );
    });
  });

  describe('updateInventory — PUT inventory/:itemId', () => {
    it('should forward to admin service with id and quantity', async () => {
      const dto: UpdateInventoryDto = {itemId: 'item-1', quantity: 50};
      mockForwardRequest.mockResolvedValue(undefined);

      await controller.updateInventory('item-1', dto);

      expect(mockForwardRequest).toHaveBeenCalledWith(
        'admin',
        MessagePatterns.ADMIN_UPDATE_INVENTORY,
        {id: 'item-1', quantity: 50},
      );
    });
  });

  describe('getData — GET /', () => {
    it('should return Hello API message', () => {
      expect(controller.getData()).toEqual({message: 'Hello API'});
    });
  });
});
