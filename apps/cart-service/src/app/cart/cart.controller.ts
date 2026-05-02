import { Controller, Get, Post, Delete, Headers, Body } from '@nestjs/common';
import { CartService } from './cart.service';
import { CartItemDto } from '@order-management-api/shared';
import { v4 as uuidv4 } from 'uuid';

@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  async getCart(@Headers('x-user-id') userId: string) {
    return this.cartService.getCart(userId);
  }

  @Post('items')
  async addItem(
    @Headers('x-user-id') userId: string,
    @Body() item: CartItemDto,
  ) {
    return this.cartService.addItem(userId, item);
  }

  @Delete('items/:productId')
  async removeItem(
    @Headers('x-user-id') userId: string,
    @Body('productId') productId: string,
  ) {
    return this.cartService.removeItem(userId, productId);
  }

  @Delete()
  async clearCart(@Headers('x-user-id') userId: string) {
    await this.cartService.clearCart(userId);
    return { message: 'Cart cleared' };
  }

  @Post('checkout')
  async checkout(
    @Headers('x-user-id') userId: string,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    const key = idempotencyKey ?? uuidv4();
    return this.cartService.checkout(userId, key);
  }
}
