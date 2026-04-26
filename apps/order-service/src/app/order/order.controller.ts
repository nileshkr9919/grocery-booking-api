import {Controller} from '@nestjs/common';
import {MessagePattern, Payload} from '@nestjs/microservices';
import {OrderService} from './order.service';
import {
  CreateOrderDto,
  UpdateOrderStatusDto,
  MessagePatterns,
} from '@order-management-api/shared';
import {v4 as uuidv4} from 'uuid';

@Controller()
export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  @MessagePattern(MessagePatterns.ORDER_PROCESS)
  async processOrder(
    @Payload() data: CreateOrderDto & {userId: string; idempotencyKey?: string},
  ) {
    const idempotencyKey = data.idempotencyKey ?? uuidv4();
    return this.orderService.processOrder(data, idempotencyKey);
  }

  @MessagePattern(MessagePatterns.USER_LIST_ORDERS)
  async getUserOrders(@Payload() data: {userId: string}) {
    return this.orderService.getOrdersByUserId(data.userId);
  }

  @MessagePattern(MessagePatterns.ORDER_GET)
  async getOrder(@Payload() data: {orderId: string} | string) {
    const orderId = typeof data === 'string' ? data : data.orderId;
    return this.orderService.getOrderById(orderId);
  }

  @MessagePattern(MessagePatterns.ORDER_UPDATE)
  async updateOrderStatus(@Payload() data: UpdateOrderStatusDto) {
    return this.orderService.updateOrderStatus(data.orderId, data.status);
  }

  @MessagePattern(MessagePatterns.ORDER_PAY)
  async payOrder(@Payload() data: {orderId: string; userId: string}) {
    return this.orderService.pay(data.orderId, data.userId);
  }
}
