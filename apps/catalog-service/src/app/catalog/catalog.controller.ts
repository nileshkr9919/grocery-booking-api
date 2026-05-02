import {Controller, Get, Post, Put, Delete, Body, Param, Headers, BadRequestException} from '@nestjs/common';
import {CatalogService} from './catalog.service';

@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get('items')
  async getAllItems() {
    return this.catalogService.getAllProducts();
  }

  @Get('items/:id')
  async getItem(@Param('id') id: string) {
    return this.catalogService.getProduct(id);
  }

  @Post('products')
  async createProduct(@Body() data: any, @Headers('x-user-role') role?: string) {
    if (role !== 'ADMIN') {
      throw new BadRequestException('Only admins can create products');
    }
    return this.catalogService.createProduct(data);
  }

  @Put('products/:id')
  async updateProduct(@Param('id') id: string, @Body() data: any, @Headers('x-user-role') role?: string) {
    if (role !== 'ADMIN') {
      throw new BadRequestException('Only admins can update products');
    }
    return this.catalogService.updateProduct(id, data);
  }

  @Delete('products/:id')
  async deleteProduct(@Param('id') id: string, @Headers('x-user-role') role?: string) {
    if (role !== 'ADMIN') {
      throw new BadRequestException('Only admins can delete products');
    }
    return {success: true};
  }

  @Put('inventory/:productId')
  async updateInventory(@Param('productId') productId: string, @Body() data: {availableQuantity: number}, @Headers('x-user-role') role?: string) {
    if (role !== 'ADMIN') {
      throw new BadRequestException('Only admins can update inventory');
    }
    return this.catalogService.updateInventory(productId, data.availableQuantity);
  }

  @Post('internal/inventory/reserve')
  async reserveInventory(@Body() data: {orderId: string; items: Array<{productId: string; quantity: number}>}) {
    return this.catalogService.reserveInventory(data.orderId, data.items);
  }

  @Post('internal/inventory/release')
  async releaseInventory(@Body() data: {orderId: string; items: Array<{productId: string; quantity: number}>}) {
    return this.catalogService.releaseInventory(data.orderId, data.items);
  }
}
