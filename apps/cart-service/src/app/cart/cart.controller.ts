import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { CartService } from './cart.service';
import {
  MessagePatterns,
  CartItemDto,
} from '@order-management-api/shared';
import { v4 as uuidv4 } from 'uuid';

@Controller()
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @MessagePattern(MessagePatterns.CART_GET)
  async getCart(@Payload() data: { userId: string }) {
    return this.cartService.getCart(data.userId);
  }

  @MessagePattern(MessagePatterns.CART_ADD_ITEM)
  async addItem(
    @Payload()
    data: {
      userId: string;
      item: CartItemDto;
    },
  ) {
    return this.cartService.addItem(data.userId, data.item);
  }

  @MessagePattern(MessagePatterns.CART_REMOVE_ITEM)
  async removeItem(
    @Payload()
    data: {
      userId: string;
      groceryItemId: string;
    },
  ) {
    return this.cartService.removeItem(data.userId, data.groceryItemId);
  }

  @MessagePattern(MessagePatterns.CART_CLEAR)
  async clearCart(@Payload() data: { userId: string }) {
    await this.cartService.clearCart(data.userId);
    return { message: 'Cart cleared' };
  }

  @MessagePattern(MessagePatterns.CART_CHECKOUT)
  async checkout(
    @Payload()
    data: {
      userId: string;
      idempotencyKey?: string;
    },
  ) {
    const idempotencyKey = data.idempotencyKey ?? uuidv4();
    return this.cartService.checkout(data.userId, idempotencyKey);
  }
}
