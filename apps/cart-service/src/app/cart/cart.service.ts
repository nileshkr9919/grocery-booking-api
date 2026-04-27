import { Injectable, Logger, Inject } from '@nestjs/common';
import { ClientProxy, RpcException } from '@nestjs/microservices';
import {
  ICacheService,
  Cart,
  CartItem,
  CartItemDto,
  MessagePatterns,
  CheckoutResultDto,
} from '@order-management-api/shared';
import { firstValueFrom, timeout } from 'rxjs';

const CART_TTL = 7 * 24 * 60 * 60;

@Injectable()
export class CartService {
  private readonly logger = new Logger(CartService.name);

  constructor(
    @Inject('ICacheService')
    private readonly cacheService: ICacheService,
    @Inject('ORDER_SERVICE')
    private readonly orderClient: ClientProxy,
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
      i => i.groceryItemId === item.groceryItemId,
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
      ttl: CART_TTL,
      namespace: 'cart',
    });

    return cart;
  }

  async removeItem(userId: string, groceryItemId: string): Promise<Cart> {
    const cart = await this.getCart(userId);
    cart.items = cart.items.filter(i => i.groceryItemId !== groceryItemId);
    cart.updatedAt = new Date().toISOString();

    if (cart.items.length === 0) {
      await this.cacheService.delete(this.cartKey(userId), {
        namespace: 'cart',
      });
    } else {
      await this.cacheService.set(this.cartKey(userId), cart, {
        ttl: CART_TTL,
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
      throw new RpcException('Cart is empty');
    }

    try {
      const order = await firstValueFrom(
        this.orderClient
          .send(MessagePatterns.ORDER_PROCESS, {
            userId,
            items: cart.items.map(item => ({
              groceryItemId: item.groceryItemId,
              quantity: item.quantity,
            })),
            idempotencyKey,
          })
          .pipe(timeout(10000)),
      );

      await this.clearCart(userId);

      return new CheckoutResultDto(
        order,
        `Order created. Proceed to payment: POST /api/orders/${order.id}/pay`,
      );
    } catch (error) {
      const err = error as Error;
      this.logger.error(
        `Checkout failed for user ${userId}: ${err.message}`,
        err.stack,
      );
      throw error;
    }
  }
}
