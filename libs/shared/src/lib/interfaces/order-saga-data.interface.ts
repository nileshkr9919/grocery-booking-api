import { OrderStatus } from '../enums/order-status.enum';

export interface ReservedItem {
  productId: string;
  variantId?: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  productName: string;
  productImage?: string;
}

export interface OrderSagaData {
  orderId: string;
  userId: string;
  items: {
    productId: string;
    variantId?: string;
    quantity: number;
  }[];
  status: OrderStatus;
  idempotencyKey: string;
  addressId: string;
  couponCode?: string;

  // Populated after RESERVE_INVENTORY step
  reservedItems?: ReservedItem[];
  subtotalAmount?: number;
  totalAmount?: number;

  // Populated after CREATE_PAYMENT_INTENT step
  paymentTransactionId?: string;
}
