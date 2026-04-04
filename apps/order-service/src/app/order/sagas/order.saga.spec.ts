import {Test, TestingModule} from '@nestjs/testing';
import {Logger} from '@nestjs/common';
import {of} from 'rxjs';
import {OrderSaga} from './order.saga';
import {
  RedisService,
  OrderSagaData,
  OrderStatus,
  MessagePatterns,
} from '@grocery-booking-api/shared';

describe('OrderSaga', () => {
  let saga: OrderSaga;
  let inventoryClient: any;
  let redisService: any;

  const mockSagaData: OrderSagaData = {
    orderId: 'order-1',
    userId: 'user-1',
    items: [{itemId: 'item-1', quantity: 2, price: 3.0}],
    status: OrderStatus.PENDING,
    idempotencyKey: 'key-1',
    totalAmount: 6.0,
  };

  const mockInventoryClient = {
    send: jest.fn(),
    emit: jest.fn(),
  };

  const mockRedisService = {
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue('OK'),
    del: jest.fn().mockResolvedValue(1),
    setList: jest.fn().mockResolvedValue(1),
    expire: jest.fn().mockResolvedValue(1),
    getList: jest.fn().mockResolvedValue([]),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrderSaga,
        {provide: 'INVENTORY_SERVICE', useValue: mockInventoryClient},
        {provide: RedisService, useValue: mockRedisService},
        {provide: Logger, useValue: {debug: jest.fn(), error: jest.fn(), log: jest.fn(), warn: jest.fn()}},
      ],
    }).compile();

    saga = module.get<OrderSaga>(OrderSaga);
    inventoryClient = module.get('INVENTORY_SERVICE');
    redisService = module.get(RedisService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(saga).toBeDefined();
  });

  describe('startOrderSaga — success path', () => {
    it('should return completed saga data with paymentId', async () => {
      mockInventoryClient.send.mockReturnValue(of({success: true}));

      const result = await saga.startOrderSaga(mockSagaData);

      expect(result.status).toBe(OrderStatus.COMPLETED);
      expect(result.paymentId).toBe(`dummy-payment-${mockSagaData.orderId}`);
    });

    it('should call inventoryClient.send with INVENTORY_RESERVE and saga items', async () => {
      mockInventoryClient.send.mockReturnValue(of({success: true}));

      await saga.startOrderSaga(mockSagaData);

      expect(mockInventoryClient.send).toHaveBeenCalledWith(
        MessagePatterns.INVENTORY_RESERVE,
        {orderId: mockSagaData.orderId, items: mockSagaData.items},
      );
    });

    it('should store saga state in Redis with key matching saga:ORDER_SAGA:*', async () => {
      mockInventoryClient.send.mockReturnValue(of({success: true}));

      await saga.startOrderSaga(mockSagaData);

      const setCalls = mockRedisService.set.mock.calls;
      const sagaStateCall = setCalls.find(([key]: [string]) =>
        key.startsWith('saga:ORDER_SAGA:'),
      );
      expect(sagaStateCall).toBeDefined();
    });
  });

  describe('startOrderSaga — failure path', () => {
    it('should throw when inventory reservation fails', async () => {
      mockInventoryClient.send.mockReturnValue(of({success: false}));

      await expect(saga.startOrderSaga(mockSagaData)).rejects.toThrow(
        'Inventory reservation failed',
      );
    });

    it('should NOT emit INVENTORY_RELEASE when step 0 fails (no prior steps to compensate)', async () => {
      mockInventoryClient.send.mockReturnValue(of({success: false}));

      await expect(saga.startOrderSaga(mockSagaData)).rejects.toThrow();

      expect(mockInventoryClient.emit).not.toHaveBeenCalled();
    });

    it('should update saga state to FAILED in Redis', async () => {
      mockInventoryClient.send.mockReturnValue(of({success: false}));

      await expect(saga.startOrderSaga(mockSagaData)).rejects.toThrow();

      const setCalls = mockRedisService.set.mock.calls;
      const failedStateCall = setCalls.find(([, value]: [string, string]) => {
        try {
          return JSON.parse(value).status === 'FAILED';
        } catch {
          return false;
        }
      });
      expect(failedStateCall).toBeDefined();
    });
  });

  describe('getOrderSagaState', () => {
    it('should return null when no state exists in Redis', async () => {
      mockRedisService.get.mockResolvedValue(null);

      const result = await saga.getOrderSagaState('order-1');

      expect(result).toBeNull();
      expect(mockRedisService.get).toHaveBeenCalledWith('saga:ORDER_SAGA:order-1');
    });

    it('should return saga data when state exists in Redis', async () => {
      const storedState = {
        currentStep: 1,
        data: {...mockSagaData, status: OrderStatus.COMPLETED},
        status: 'COMPLETED',
      };
      mockRedisService.get.mockResolvedValue(JSON.stringify(storedState));

      const result = await saga.getOrderSagaState('order-1');

      expect(result).toEqual(storedState.data);
    });
  });
});
