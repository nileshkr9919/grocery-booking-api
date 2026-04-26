import { OrderStatus } from '../enums/order-status.enum';

export interface OrderSagaData {
  orderId: string;
  userId: string;
  items: {
    itemId: string;
    quantity: number;
    price: number;
  }[];
  status: OrderStatus;
  idempotencyKey: string;
  paymentId?: string;
}
