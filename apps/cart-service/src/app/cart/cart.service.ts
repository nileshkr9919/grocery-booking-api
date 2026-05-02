import { Injectable, Logger, Inject, HttpException, HttpStatus } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import {
  ICacheService,
  Cart,
  CartItemDto,
  CheckoutResultDto,
  CACHE_TTL,
} from '@order-management-api/shared';
import { firstValueFrom, timeout } from 'rxjs';

@Injectable()
export class CartService {
  private readonly logger = new Logger(CartService.name);

  constructor(
    @Inject('ICacheService')
    private readonly cacheService: ICacheService,
    private readonly httpService: HttpService,
  ) {}

  private cartKey(userId: string): string {
    return `cart:${userId}`;
  }

  async getCart(userId: string): Promise<Cart> {
    const cart = await this.cacheService.get<Cart>(this.cartKey(userId), {
      namespace: 'cart',
    });
    if (!cart) {
      return {
        userId,
        items: [],
        updatedAt: new Date().toISOString(),
      };
    }
    return cart;
  }

  async addItem(userId: string, item: CartItemDto): Promise<Cart> {
    const cart = await this.getCart(userId);
    const existing = cart.items.find(
      i => i.productId === item.productId,
    );

    if (existing) {
      existing.quantity += item.quantity;
    } else {
      cart.items.push({
        ...item,
        addedAt: new Date().toISOString(),
      });
    }

    cart.updatedAt = new Date().toISOString();
    await this.cacheService.set(this.cartKey(userId), cart, {
      ttl: CACHE_TTL.CART,
      namespace: 'cart',
    });

    return cart;
  }

  async removeItem(userId: string, productId: string): Promise<Cart> {
    const cart = await this.getCart(userId);
    cart.items = cart.items.filter(i => i.productId !== productId);
    cart.updatedAt = new Date().toISOString();

    if (cart.items.length === 0) {
      await this.cacheService.delete(this.cartKey(userId), {
        namespace: 'cart',
      });
    } else {
      await this.cacheService.set(this.cartKey(userId), cart, {
        ttl: CACHE_TTL.CART,
        namespace: 'cart',
      });
    }

    return cart;
  }

  async clearCart(userId: string): Promise<void> {
    await this.cacheService.delete(this.cartKey(userId), {
      namespace: 'cart',
    });
  }

  async checkout(
    userId: string,
    idempotencyKey: string,
  ): Promise<CheckoutResultDto> {
    const cart = await this.getCart(userId);

    if (cart.items.length === 0) {
      throw new HttpException('Cart is empty', HttpStatus.BAD_REQUEST);
    }

    try {
      const orderServiceUrl = process.env.ORDER_SERVICE_URL || 'http://order-service:3003';
      const response = await firstValueFrom(
        this.httpService
          .post(`${orderServiceUrl}/internal/checkout`, {
            userId,
            items: cart.items.map(item => ({
              productId: item.productId,
              quantity: item.quantity,
            })),
            idempotencyKey,
          })
          .pipe(timeout(10000)),
      );

      const order = response.data;
      await this.clearCart(userId);

      return new CheckoutResultDto(
        order,
        `Order created. Proceed to payment: POST /api/orders/${order.id}/pay`,
      );
    } catch (error: any) {
      const err = error as Error;
      this.logger.error(
        `Checkout failed for user ${userId}: ${err.message}`,
        err.stack,
      );
      if (error.response) {
        throw new HttpException(
          error.response.data?.message ?? 'Order creation failed',
          error.response.status,
        );
      }
      throw new HttpException('Order service unavailable', HttpStatus.SERVICE_UNAVAILABLE);
    }
  }
}
