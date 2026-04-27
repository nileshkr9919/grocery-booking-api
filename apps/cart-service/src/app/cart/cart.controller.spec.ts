import { Test, TestingModule } from '@nestjs/testing';
import { CartController } from './cart.controller';
import { CartService } from './cart.service';
import { OrderStatus } from '@order-management-api/shared';

describe('CartController', () => {
  let controller: CartController;
  let service: CartService;

  const mockCartService = {
    getCart: jest.fn(),
    addItem: jest.fn(),
    removeItem: jest.fn(),
    clearCart: jest.fn(),
    checkout: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CartController],
      providers: [{ provide: CartService, useValue: mockCartService }],
    }).compile();

    controller = module.get<CartController>(CartController);
    service = module.get<CartService>(CartService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getCart', () => {
    it('should call service.getCart', async () => {
      const mockCart = { userId: 'user-1', items: [], updatedAt: '2026-01-01' };
      jest.spyOn(service, 'getCart').mockResolvedValue(mockCart);

      const result = await controller.getCart({ userId: 'user-1' });

      expect(result).toEqual(mockCart);
      expect(service.getCart).toHaveBeenCalledWith('user-1');
    });
  });

  describe('addItem', () => {
    it('should call service.addItem', async () => {
      const mockCart = { userId: 'user-1', items: [], updatedAt: '2026-01-01' };
      jest.spyOn(service, 'addItem').mockResolvedValue(mockCart);

      const result = await controller.addItem({
        userId: 'user-1',
        item: { groceryItemId: 'item-1', quantity: 2 },
      });

      expect(result).toEqual(mockCart);
      expect(service.addItem).toHaveBeenCalledWith('user-1', {
        groceryItemId: 'item-1',
        quantity: 2,
      });
    });
  });

  describe('removeItem', () => {
    it('should call service.removeItem', async () => {
      const mockCart = { userId: 'user-1', items: [], updatedAt: '2026-01-01' };
      jest.spyOn(service, 'removeItem').mockResolvedValue(mockCart);

      const result = await controller.removeItem({
        userId: 'user-1',
        groceryItemId: 'item-1',
      });

      expect(result).toEqual(mockCart);
      expect(service.removeItem).toHaveBeenCalledWith('user-1', 'item-1');
    });
  });

  describe('clearCart', () => {
    it('should call service.clearCart', async () => {
      jest.spyOn(service, 'clearCart').mockResolvedValue(undefined);

      const result = await controller.clearCart({ userId: 'user-1' });

      expect(result.message).toBe('Cart cleared');
      expect(service.clearCart).toHaveBeenCalledWith('user-1');
    });
  });

  describe('checkout', () => {
    it('should call service.checkout with generated idempotency key', async () => {
      const mockOrder = {
        id: 'order-1',
        userId: 'user-1',
        items: [],
        status: OrderStatus.AWAITING_PAYMENT,
      };
      const mockResult = {
        order: mockOrder,
        message: 'Order created',
      };
      jest.spyOn(service, 'checkout').mockResolvedValue(mockResult);

      const result = await controller.checkout({ userId: 'user-1' });

      expect(result).toEqual(mockResult);
      expect(service.checkout).toHaveBeenCalledWith(
        'user-1',
        expect.any(String),
      );
    });
  });
});
