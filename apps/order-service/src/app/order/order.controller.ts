import {Controller, Post, Get, Put, Body, Param, Headers} from '@nestjs/common';
import {OrderService} from './order.service';
import {CreateOrderDto, UpdateOrderStatusDto} from '@order-management-api/shared';
import {v4 as uuidv4} from 'uuid';

@Controller('orders')
export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  @Post()
  async processOrder(
    @Body() data: CreateOrderDto,
    @Headers('x-user-id') userId: string,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    const key = idempotencyKey ?? uuidv4();
    return this.orderService.processOrder({...data, userId}, key);
  }

  @Get()
  async getUserOrders(@Headers('x-user-id') userId: string) {
    return this.orderService.getOrdersByUserId(userId);
  }

  @Get(':id')
  async getOrder(@Param('id') orderId: string) {
    return this.orderService.getOrderById(orderId);
  }

  @Put(':id')
  async updateOrderStatus(
    @Param('id') orderId: string,
    @Body() data: UpdateOrderStatusDto,
  ) {
    return this.orderService.updateOrderStatus(orderId, data.status);
  }

  @Post(':id/pay')
  async payOrder(
    @Param('id') orderId: string,
    @Headers('x-user-id') userId: string,
  ) {
    return this.orderService.pay(orderId, userId);
  }
}
