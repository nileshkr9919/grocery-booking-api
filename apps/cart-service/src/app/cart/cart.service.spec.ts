import { Test, TestingModule } from '@nestjs/testing';
import { CartService } from './cart.service';
import { ICacheService } from '@order-management-api/shared';
import { ClientProxy, RpcException } from '@nestjs/microservices';
import { of } from 'rxjs';

describe('CartService', () => {
  let service: CartService;
  let cacheService: ICacheService;
  let orderClient: ClientProxy;

  const mockCacheService = {
    get: jest.fn(),
    set: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn().mockResolvedValue(true),
  };

  const mockOrderClient = {
    send: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CartService,
        { provide: 'ICacheService', useValue: mockCacheService },
        { provide: 'ORDER_SERVICE', useValue: mockOrderClient },
      ],
    }).compile();

    service = module.get<CartService>(CartService);
    cacheService = module.get<ICacheService>('ICacheService');
    orderClient = module.get<ClientProxy>('ORDER_SERVICE');
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getCart', () => {
    it('should return empty cart when cache has no data', async () => {
      jest.spyOn(cacheService, 'get').mockResolvedValue(null);

      const result = await service.getCart('user-1');

      expect(result.userId).toBe('user-1');
      expect(result.items).toEqual([]);
      expect(result.updatedAt).toBeDefined();
    });

    it('should return cart when data exists in cache', async () => {
      const cartData = {
        userId: 'user-1',
        items: [{ groceryItemId: 'item-1', quantity: 2, addedAt: '2026-01-01' }],
        updatedAt: '2026-01-01',
      };
      jest.spyOn(cacheService, 'get').mockResolvedValue(cartData);

      const result = await service.getCart('user-1');

      expect(result).toEqual(cartData);
    });
  });

  describe('addItem', () => {
    it('should add new item to cart', async () => {
      jest.spyOn(cacheService, 'get').mockResolvedValue(null);

      const result = await service.addItem('user-1', {
        groceryItemId: 'item-1',
        quantity: 2,
      });

      expect(result.items).toHaveLength(1);
      expect(result.items[0].groceryItemId).toBe('item-1');
      expect(result.items[0].quantity).toBe(2);
      expect(cacheService.set).toHaveBeenCalled();
    });

    it('should merge quantity if item already exists', async () => {
      const cartData = {
        userId: 'user-1',
        items: [{ groceryItemId: 'item-1', quantity: 2, addedAt: '2026-01-01' }],
        updatedAt: '2026-01-01',
      };
      jest.spyOn(cacheService, 'get').mockResolvedValue(cartData);

      const result = await service.addItem('user-1', {
        groceryItemId: 'item-1',
        quantity: 3,
      });

      expect(result.items).toHaveLength(1);
      expect(result.items[0].quantity).toBe(5);
    });
  });

  describe('removeItem', () => {
    it('should remove item from cart', async () => {
      const cartData = {
        userId: 'user-1',
        items: [{ groceryItemId: 'item-1', quantity: 2, addedAt: '2026-01-01' }],
        updatedAt: '2026-01-01',
      };
      jest.spyOn(cacheService, 'get').mockResolvedValue(cartData);

      const result = await service.removeItem('user-1', 'item-1');

      expect(result.items).toHaveLength(0);
      expect(cacheService.delete).toHaveBeenCalled();
    });
  });

  describe('clearCart', () => {
    it('should delete cart from cache', async () => {
      await service.clearCart('user-1');

      expect(cacheService.delete).toHaveBeenCalled();
    });
  });

  describe('checkout', () => {
    it('should throw when cart is empty', async () => {
      jest.spyOn(cacheService, 'get').mockResolvedValue(null);

      await expect(service.checkout('user-1', 'key-1')).rejects.toThrow(
        'Cart is empty',
      );
    });

    it('should create order and clear cart on success', async () => {
      const cartData = {
        userId: 'user-1',
        items: [{ groceryItemId: 'item-1', quantity: 2, addedAt: '2026-01-01' }],
        updatedAt: '2026-01-01',
      };
      jest.spyOn(cacheService, 'get').mockResolvedValue(cartData);
      jest.spyOn(orderClient, 'send').mockReturnValue(
        of({ id: 'order-1', status: 'AWAITING_PAYMENT' }),
      );

      const result = await service.checkout('user-1', 'key-1');

      expect(result.order).toBeDefined();
      expect(result.message).toContain('Proceed to payment');
      expect(cacheService.delete).toHaveBeenCalled();
    });
  });
});
