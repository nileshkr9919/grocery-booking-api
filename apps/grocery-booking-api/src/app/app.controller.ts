import {Controller, Post, Get, Put, Delete, Body, Param, Req} from '@nestjs/common';
import {Request} from 'express';
import {SkipThrottle} from '@nestjs/throttler';
import {AppService} from './app.service';
import {
  Public,
  CreateUserDto,
  MessagePatterns,
  LoginDto,
  Roles,
  UserRole,
  CreateOrderDto,
  CreateGroceryItemDto,
  UpdateGroceryItemDto,
  UpdateInventoryDto,
} from '@order-management-api/shared';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  // Public routes (no authentication required)
  @Public()
  @Post('auth/register')
  async register(@Body() createUserDto: CreateUserDto) {
    return this.appService.forwardRequest(
      'auth',
      MessagePatterns.AUTH_REGISTER,
      createUserDto,
    );
  }

  @Public()
  @Post('auth/login')
  async login(@Body() loginDto: LoginDto) {
    return this.appService.forwardRequest(
      'auth',
      MessagePatterns.AUTH_LOGIN,
      loginDto,
    );
  }

  @Post('auth/logout')
  async logout(@Req() req: Request) {
    const token = req.headers.authorization?.split(' ')[1];
    return this.appService.forwardRequest('auth', MessagePatterns.AUTH_LOGOUT, token);
  }

  // User endpoints (requires authentication)
  @SkipThrottle()
  @Roles(UserRole.USER, UserRole.ADMIN)
  @Get('items/available')
  async getAvailableItems() {
    return this.appService.forwardRequest(
      'inventory',
      MessagePatterns.USER_LIST_ITEMS,
      {},
    );
  }

  @SkipThrottle()
  @Roles(UserRole.USER, UserRole.ADMIN)
  @Post('orders')
  async createOrder(@Body() orderData: CreateOrderDto, @Req() req: Request) {
    const user = (req as any)['user'] as {userId: string};
    return this.appService.forwardRequest('order', MessagePatterns.ORDER_PROCESS, {
      ...orderData,
      userId: user.userId,
    });
  }

  @SkipThrottle()
  @Roles(UserRole.USER, UserRole.ADMIN)
  @Get('orders')
  async getUserOrders(@Req() req: Request) {
    const user = (req as any)['user'] as {userId: string};
    return this.appService.forwardRequest(
      'order',
      MessagePatterns.USER_LIST_ORDERS,
      {userId: user.userId},
    );
  }

  // Admin endpoints
  @SkipThrottle()
  @Roles(UserRole.ADMIN)
  @Post('items')
  async createItem(@Body() itemData: CreateGroceryItemDto) {
    return this.appService.forwardRequest(
      'admin',
      MessagePatterns.ADMIN_CREATE_ITEM,
      itemData,
    );
  }

  @SkipThrottle()
  @Roles(UserRole.ADMIN)
  @Put('items/:itemId')
  async updateItem(
    @Param('itemId') itemId: string,
    @Body() itemData: UpdateGroceryItemDto,
  ) {
    return this.appService.forwardRequest(
      'admin',
      MessagePatterns.ADMIN_UPDATE_ITEM,
      {
        itemId,
        ...itemData,
      },
    );
  }

  @SkipThrottle()
  @Roles(UserRole.ADMIN)
  @Delete('items/:itemId')
  async deleteItem(@Param('itemId') itemId: string) {
    return this.appService.forwardRequest(
      'admin',
      MessagePatterns.ADMIN_DELETE_ITEM,
      {itemId},
    );
  }

  @SkipThrottle()
  @Roles(UserRole.ADMIN)
  @Put('inventory/:itemId')
  async updateInventory(
    @Param('itemId') itemId: string,
    @Body() inventoryData: UpdateInventoryDto,
  ) {
    return this.appService.forwardRequest(
      'admin',
      MessagePatterns.ADMIN_UPDATE_INVENTORY,
      {
        id: itemId,
        quantity: inventoryData.quantity,
      },
    );
  }

  @SkipThrottle()
  @Get()
  getData() {
    return {message: 'Hello API'};
  }
}
