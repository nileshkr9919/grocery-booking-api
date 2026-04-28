import {Injectable, NotFoundException, Logger, BadRequestException, ForbiddenException} from '@nestjs/common';
import {InjectRepository} from '@nestjs/typeorm';
import {Repository} from 'typeorm';
import {OrderSaga} from './sagas/order.saga';
import {PaymentSaga} from './sagas/payment.saga';
import {
  Order,
  OrderStatus,
  CreateOrderDto,
  OrderItem,
  OrderSagaData,
  RedisService,
  CACHE_TTL,
} from '@order-management-api/shared';

@Injectable()
export class OrderService {
  private readonly logger = new Logger(OrderService.name);

  constructor(
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
    private readonly orderSaga: OrderSaga,
    private readonly paymentSaga: PaymentSaga,
    private readonly redisService: RedisService,
  ) {}

  async processOrder(
    orderData: CreateOrderDto & {userId: string},
    idempotencyKey: string,
  ): Promise<Order> {
    // Check idempotency
    const existingOrderId = await this.redisService.get(
      `order:${idempotencyKey}`,
    );
    if (existingOrderId) {
      const existingOrder = await this.orderRepository.findOne({
        where: {id: existingOrderId},
        relations: ['items'],
      });
      if (!existingOrder) {
        throw new NotFoundException(
          'Order not found despite having idempotency key',
        );
      }
      return existingOrder;
    }

    let savedOrder: Order | undefined;
    try {
      // Create initial order with PENDING status
      const order = new Order();
      order.userId = orderData.userId;
      order.status = OrderStatus.PENDING;
      order.items = orderData.items.map(item => {
        const orderItem = new OrderItem();
        orderItem.groceryItemId = item.groceryItemId;
        orderItem.quantity = item.quantity;
        orderItem.price = 0; // Will be populated by inventory service during saga
        return orderItem;
      });

      savedOrder = await this.orderRepository.save(order);

      // Store idempotency key
      await this.redisService.set(
        `order:${idempotencyKey}`,
        savedOrder.id,
        CACHE_TTL.ORDER_IDEMPOTENCY,
      );

      // Execute order saga
      const sagaData: OrderSagaData = {
        orderId: savedOrder.id,
        userId: savedOrder.userId,
        items: savedOrder.items.map(item => ({
          itemId: item.groceryItemId,
          quantity: item.quantity,
          price: item.price,
        })),
        status: savedOrder.status,
        idempotencyKey,
      };

      const sagaResult = await this.orderSaga.startOrderSaga(sagaData);

      // Update order with saga result and store sagaId
      return this.orderRepository.save({
        ...savedOrder,
        status: sagaResult.data.status,
      });
    } catch (error) {
      const err = error as Error;
      // Handle saga failure
      if (savedOrder?.id) {
        const failedOrder = await this.orderRepository.save({
          ...savedOrder,
          status: OrderStatus.FAILED,
        });

        this.logger.error(
          `Order processing failed: orderId=${failedOrder.id} error=${err.message}`,
          err.stack,
        );
      }

      throw new Error(`Order processing failed: ${err.message}`);
    }
  }

  async updateOrderStatus(
    orderId: string,
    status: OrderStatus,
  ): Promise<Order> {
    const order = await this.orderRepository.findOne({
      where: {id: orderId},
      relations: ['items'],
    });
    if (!order) {
      throw new NotFoundException('Order not found');
    }

    order.status = status;
    return this.orderRepository.save(order);
  }

  async getOrderById(orderId: string): Promise<Order> {
    const order = await this.orderRepository.findOne({
      where: {id: orderId},
      relations: ['items'],
    });
    if (!order) {
      throw new NotFoundException('Order not found');
    }
    return order;
  }

  async getOrdersByUserId(userId: string, page = 1, limit = 20): Promise<Order[]> {
    return this.orderRepository.find({
      where: {userId},
      relations: ['items'],
      order: {createdAt: 'DESC'},
      skip: (page - 1) * limit,
      take: limit,
    });
  }

  async getOrderSagaState(sagaId: string): Promise<OrderSagaData | null> {
    return this.orderSaga.getSagaStateById(sagaId);
  }

  private validateOrderExists(order: Order | null, orderId: string): void {
    if (!order) {
      throw new NotFoundException(`Order ${orderId} not found`);
    }
  }

  private validateUserAuthorization(order: Order, userId: string): void {
    if (order.userId !== userId) {
      throw new ForbiddenException(
        'User is not authorized to pay for this order',
      );
    }
  }

  private validateOrderAwaitingPayment(order: Order): void {
    if (order.status !== OrderStatus.AWAITING_PAYMENT) {
      throw new BadRequestException(
        'Order is not awaiting payment',
      );
    }
  }

  private buildPaymentSagaData(orderId: string, userId: string, order: Order) {
    return {
      orderId,
      userId,
      items: order.items.map(item => ({
        itemId: item.groceryItemId,
        quantity: item.quantity,
        price: item.price,
      })),
      status: order.status,
    };
  }

  async pay(orderId: string, userId: string): Promise<Order> {
    const order = await this.orderRepository.findOne({
      where: {id: orderId},
      relations: ['items'],
    });

    this.validateOrderExists(order, orderId);
    this.validateUserAuthorization(order!, userId);
    this.validateOrderAwaitingPayment(order!);

    try {
      const paymentSagaData = this.buildPaymentSagaData(orderId, userId, order!);
      const sagaResult = await this.paymentSaga.startPaymentSaga(paymentSagaData);

      order!.status = sagaResult.data.status;
      return this.orderRepository.save(order!);
    } catch (error) {
      const err = error as Error;
      order!.status = OrderStatus.FAILED;
      await this.orderRepository.save(order!);

      this.logger.error(
        `Payment saga failed for order ${orderId}: ${err.message}`,
        err.stack,
      );
      throw new Error(`Payment failed: ${err.message}`);
    }
  }
}
