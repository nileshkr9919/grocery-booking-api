import {Test, TestingModule} from '@nestjs/testing';
import {OrderController} from './order.controller';
import {OrderService} from './order.service';
import {OrderStatus, MessagePatterns} from '@grocery-booking-api/shared';

describe('OrderController', () => {
  let controller: OrderController;

  const mockOrderService = {
    processOrder: jest.fn(),
    getOrdersByUserId: jest.fn(),
    getOrderById: jest.fn(),
    updateOrderStatus: jest.fn(),
  };

  const mockOrder = {
    id: 'order-1',
    userId: 'user-1',
    items: [],
    totalAmount: 0,
    status: OrderStatus.PENDING,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrderController],
      providers: [{provide: OrderService, useValue: mockOrderService}],
    }).compile();

    controller = module.get<OrderController>(OrderController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('processOrder — MessagePattern ORDER_PROCESS', () => {
    it('should use provided idempotencyKey when present', async () => {
      const data = {
        userId: 'user-1',
        items: [],
        totalAmount: 0,
        idempotencyKey: 'my-key',
      };
      mockOrderService.processOrder.mockResolvedValue(mockOrder);

      await controller.processOrder(data);

      expect(mockOrderService.processOrder).toHaveBeenCalledWith(
        data,
        'my-key',
      );
    });

    it('should generate a UUID idempotencyKey when none is provided', async () => {
      const data = {userId: 'user-1', items: [], totalAmount: 0};
      mockOrderService.processOrder.mockResolvedValue(mockOrder);

      await controller.processOrder(data);

      const calledKey = mockOrderService.processOrder.mock.calls[0][1];
      expect(typeof calledKey).toBe('string');
      expect(calledKey.length).toBeGreaterThan(0);
    });

    it('should return the order from service', async () => {
      mockOrderService.processOrder.mockResolvedValue(mockOrder);

      const result = await controller.processOrder({
        userId: 'user-1',
        items: [],
        totalAmount: 0,
      });

      expect(result).toEqual(mockOrder);
    });
  });

  describe('getUserOrders — MessagePattern USER_LIST_ORDERS', () => {
    it('should call getOrdersByUserId with userId', async () => {
      mockOrderService.getOrdersByUserId.mockResolvedValue([mockOrder]);

      await controller.getUserOrders({userId: 'user-1'});

      expect(mockOrderService.getOrdersByUserId).toHaveBeenCalledWith('user-1');
    });
  });

  describe('getOrder — MessagePattern ORDER_GET', () => {
    it('should accept a string orderId payload', async () => {
      mockOrderService.getOrderById.mockResolvedValue(mockOrder);

      await controller.getOrder('order-1');

      expect(mockOrderService.getOrderById).toHaveBeenCalledWith('order-1');
    });

    it('should accept an object payload with orderId field', async () => {
      mockOrderService.getOrderById.mockResolvedValue(mockOrder);

      await controller.getOrder({orderId: 'order-1'});

      expect(mockOrderService.getOrderById).toHaveBeenCalledWith('order-1');
    });
  });

  describe('updateOrderStatus — MessagePattern ORDER_UPDATE', () => {
    it('should call updateOrderStatus with orderId and status', async () => {
      const data = {orderId: 'order-1', status: OrderStatus.COMPLETED};
      mockOrderService.updateOrderStatus.mockResolvedValue({
        ...mockOrder,
        status: OrderStatus.COMPLETED,
      });

      await controller.updateOrderStatus(data);

      expect(mockOrderService.updateOrderStatus).toHaveBeenCalledWith(
        'order-1',
        OrderStatus.COMPLETED,
      );
    });
  });
});
