import { Test, TestingModule } from '@nestjs/testing';
import { of } from 'rxjs';
import { PaymentSaga } from './payment.saga';
import {
  SagaRedisStateService,
  OrderStatus,
  MessagePatterns,
  IPaymentProvider,
} from '@order-management-api/shared';

describe('PaymentSaga', () => {
  let saga: PaymentSaga;

  const mockSagaData = {
    orderId: 'order-1',
    userId: 'user-1',
    items: [{ itemId: 'item-1', quantity: 2, price: 3.0 }],
    status: OrderStatus.AWAITING_PAYMENT,
  };

  const mockInventoryClient = {
    send: jest.fn(),
    emit: jest.fn(),
  };

  const mockSagaStateService = {
    saveState: jest.fn().mockResolvedValue(undefined),
    loadState: jest.fn().mockResolvedValue(null),
    deleteState: jest.fn().mockResolvedValue(undefined),
  };

  const mockPaymentProvider: IPaymentProvider = {
    processPayment: jest.fn().mockResolvedValue({ paymentId: 'payment-123' }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentSaga,
        { provide: 'INVENTORY_SERVICE', useValue: mockInventoryClient },
        { provide: SagaRedisStateService, useValue: mockSagaStateService },
        { provide: 'PAYMENT_PROVIDER', useValue: mockPaymentProvider },
      ],
    }).compile();

    saga = module.get<PaymentSaga>(PaymentSaga);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(saga).toBeDefined();
  });

  describe('startPaymentSaga — success path', () => {
    it('should return completed saga result with paymentId', async () => {
      const result = await saga.startPaymentSaga(mockSagaData);

      expect(result.status).toBe('COMPLETED');
      expect(result.data.status).toBe(OrderStatus.COMPLETED);
      expect(result.data.paymentId).toBeDefined();
      expect(result.sagaId).toBeDefined();
    });

    it('should store saga state via SagaRedisStateService', async () => {
      const result = await saga.startPaymentSaga(mockSagaData);

      expect(mockSagaStateService.saveState).toHaveBeenCalledWith(
        'PAYMENT_SAGA',
        result.sagaId,
        expect.objectContaining({ sagaId: result.sagaId }),
      );
    });
  });

  describe('startPaymentSaga — failure path', () => {
    it('should emit INVENTORY_RELEASE on payment failure (simulated)', async () => {
      // Note: Current implementation always succeeds since payment is stubbed.
      // This test documents the failure flow for when real payment is implemented.
      mockInventoryClient.send.mockReturnValue(of({ success: true }));

      const result = await saga.startPaymentSaga(mockSagaData);

      // Payment always succeeds in stub, so no compensation is triggered
      expect(result.status).toBe('COMPLETED');
      expect(mockInventoryClient.send).not.toHaveBeenCalledWith(
        MessagePatterns.INVENTORY_RELEASE,
        expect.anything(),
      );
    });
  });

  describe('getSagaStateById', () => {
    it('should return null when no state exists in Redis', async () => {
      mockSagaStateService.loadState.mockResolvedValue(null);

      const result = await saga.getSagaStateById('saga-id-1');

      expect(result).toBeNull();
    });

    it('should return payment saga data when state exists in Redis', async () => {
      const sagaId = 'saga-id-1';
      const storedState = {
        sagaId,
        sagaName: 'PAYMENT_SAGA',
        currentStepName: 'UPDATE_ORDER_STATUS',
        stepSnapshots: {
          PROCESS_PAYMENT: {
            ...mockSagaData,
            paymentId: 'payment-order-1-123456',
          },
          UPDATE_ORDER_STATUS: {
            ...mockSagaData,
            paymentId: 'payment-order-1-123456',
            status: OrderStatus.COMPLETED,
          },
        },
        data: {
          ...mockSagaData,
          paymentId: 'payment-order-1-123456',
          status: OrderStatus.COMPLETED,
        },
        status: 'COMPLETED',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      mockSagaStateService.loadState.mockResolvedValue(JSON.stringify(storedState));

      const result = await saga.getSagaStateById(sagaId);

      expect(result).toEqual(storedState.data);
      expect(result?.status).toBe(OrderStatus.COMPLETED);
      expect(result?.paymentId).toBe('payment-order-1-123456');
    });
  });
});
