import { Order } from '../entities/order.entity';

export class CheckoutResultDto {
  order: Order;
  message: string;

  constructor(order: Order, message: string) {
    this.order = order;
    this.message = message;
  }
}
