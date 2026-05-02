import {Controller, Post, Get, Put, Delete, Body, Param, Req} from '@nestjs/common';
import {Request} from 'express';
import {SkipThrottle} from '@nestjs/throttler';
import {AppService} from './app.service';
import {
  Public,
  CreateUserDto,
  LoginDto,
  Roles,
  UserRole,
  CreateOrderDto,
  CreateGroceryItemDto,
  UpdateGroceryItemDto,
  UpdateInventoryDto,
  AddToCartDto,
} from '@order-management-api/shared';
import {v4 as uuidv4} from 'uuid';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  // Public routes (no authentication required)
  @Public()
  @Post('auth/register')
  async register(@Body() createUserDto: CreateUserDto) {
    return this.appService.forwardRequest('auth', 'POST', '/auth/register', createUserDto);
  }

  @Public()
  @Post('auth/login')
  async login(@Body() loginDto: LoginDto) {
    return this.appService.forwardRequest('auth', 'POST', '/auth/login', loginDto);
  }

  @Post('auth/logout')
  async logout(@Req() req: Request) {
    const token = req.headers.authorization?.split(' ')[1];
    return this.appService.forwardRequest('auth', 'POST', '/auth/logout', undefined, {
      Authorization: `Bearer ${token}`,
    });
  }

  // User endpoints (requires authentication)
  @SkipThrottle()
  @Roles(UserRole.USER, UserRole.ADMIN)
  @Get('items/available')
  async getAvailableItems(@Req() req: Request) {
    const user = (req as any)['user'] as {userId: string; email: string; role: string};
    return this.appService.forwardRequest('catalog', 'GET', '/catalog/items', undefined, {
      'x-user-id': user.userId,
    });
  }

  @SkipThrottle()
  @Roles(UserRole.USER, UserRole.ADMIN)
  @Post('orders')
  async createOrder(@Body() orderData: CreateOrderDto, @Req() req: Request) {
    const user = (req as any)['user'] as {userId: string; email: string; role: string};
    return this.appService.forwardRequest(
      'order',
      'POST',
      '/orders',
      {...orderData, userId: user.userId},
      {'x-user-id': user.userId},
    );
  }

  @SkipThrottle()
  @Roles(UserRole.USER, UserRole.ADMIN)
  @Get('orders')
  async getUserOrders(@Req() req: Request) {
    const user = (req as any)['user'] as {userId: string};
    return this.appService.forwardRequest(
      'order',
      'GET',
      '/orders',
      undefined,
      {'x-user-id': user.userId},
    );
  }

  // Admin endpoints
  @SkipThrottle()
  @Roles(UserRole.ADMIN)
  @Post('items')
  async createItem(@Body() itemData: CreateGroceryItemDto, @Req() req: Request) {
    const user = (req as any)['user'] as {role: string};
    return this.appService.forwardRequest(
      'catalog',
      'POST',
      '/catalog/products',
      itemData,
      {'x-user-role': user.role},
    );
  }

  @SkipThrottle()
  @Roles(UserRole.ADMIN)
  @Put('items/:itemId')
  async updateItem(
    @Param('itemId') itemId: string,
    @Body() itemData: UpdateGroceryItemDto,
    @Req() req: Request,
  ) {
    const user = (req as any)['user'] as {role: string};
    return this.appService.forwardRequest(
      'catalog',
      'PUT',
      `/catalog/products/${itemId}`,
      itemData,
      {'x-user-role': user.role},
    );
  }

  @SkipThrottle()
  @Roles(UserRole.ADMIN)
  @Delete('items/:itemId')
  async deleteItem(@Param('itemId') itemId: string, @Req() req: Request) {
    const user = (req as any)['user'] as {role: string};
    return this.appService.forwardRequest(
      'catalog',
      'DELETE',
      `/catalog/products/${itemId}`,
      undefined,
      {'x-user-role': user.role},
    );
  }

  @SkipThrottle()
  @Roles(UserRole.ADMIN)
  @Put('inventory/:itemId')
  async updateInventory(
    @Param('itemId') itemId: string,
    @Body() inventoryData: UpdateInventoryDto,
    @Req() req: Request,
  ) {
    const user = (req as any)['user'] as {role: string};
    return this.appService.forwardRequest(
      'catalog',
      'PUT',
      `/catalog/inventory/${itemId}`,
      {availableQuantity: inventoryData.quantity},
      {'x-user-role': user.role},
    );
  }

  // Cart endpoints
  @SkipThrottle()
  @Roles(UserRole.USER, UserRole.ADMIN)
  @Get('cart')
  async getCart(@Req() req: Request) {
    const user = (req as any)['user'] as {userId: string};
    return this.appService.forwardRequest(
      'cart',
      'GET',
      '/cart',
      undefined,
      {'x-user-id': user.userId},
    );
  }

  @SkipThrottle()
  @Roles(UserRole.USER, UserRole.ADMIN)
  @Post('cart/items')
  async addToCart(@Body() dto: AddToCartDto, @Req() req: Request) {
    const user = (req as any)['user'] as {userId: string};
    return this.appService.forwardRequest(
      'cart',
      'POST',
      '/cart/items',
      dto,
      {'x-user-id': user.userId},
    );
  }

  @SkipThrottle()
  @Roles(UserRole.USER, UserRole.ADMIN)
  @Delete('cart/items/:productId')
  async removeFromCart(
    @Param('productId') productId: string,
    @Req() req: Request,
  ) {
    const user = (req as any)['user'] as {userId: string};
    return this.appService.forwardRequest(
      'cart',
      'DELETE',
      `/cart/items/${productId}`,
      undefined,
      {'x-user-id': user.userId},
    );
  }

  @SkipThrottle()
  @Roles(UserRole.USER, UserRole.ADMIN)
  @Delete('cart')
  async clearCart(@Req() req: Request) {
    const user = (req as any)['user'] as {userId: string};
    return this.appService.forwardRequest(
      'cart',
      'DELETE',
      '/cart',
      undefined,
      {'x-user-id': user.userId},
    );
  }

  @SkipThrottle()
  @Roles(UserRole.USER, UserRole.ADMIN)
  @Post('cart/checkout')
  async checkout(@Req() req: Request) {
    const user = (req as any)['user'] as {userId: string};
    const idempotencyKey = uuidv4();
    return this.appService.forwardRequest(
      'cart',
      'POST',
      '/cart/checkout',
      undefined,
      {'x-user-id': user.userId, 'x-idempotency-key': idempotencyKey},
    );
  }

  @SkipThrottle()
  @Roles(UserRole.USER, UserRole.ADMIN)
  @Post('orders/:orderId/pay')
  async payOrder(@Param('orderId') orderId: string, @Req() req: Request) {
    const user = (req as any)['user'] as {userId: string};
    return this.appService.forwardRequest(
      'order',
      'POST',
      `/orders/${orderId}/pay`,
      undefined,
      {'x-user-id': user.userId},
    );
  }

  @SkipThrottle()
  @Get()
  getData() {
    return {message: 'Hello API'};
  }
}
