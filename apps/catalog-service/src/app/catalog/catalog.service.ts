import {Injectable, ConflictException, BadRequestException, Logger} from '@nestjs/common';
import {InjectRepository} from '@nestjs/typeorm';
import {Repository} from 'typeorm';
import {Product} from './entities/product.entity';
import {InventoryItem} from './entities/inventory-item.entity';
import {RedisService} from '@order-management-api/shared';

@Injectable()
export class CatalogService {
  private readonly logger = new Logger(CatalogService.name);
  private readonly MAX_RETRIES = 3;
  private readonly RETRY_DELAY = 50;

  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(InventoryItem)
    private readonly inventoryRepository: Repository<InventoryItem>,
    private readonly redisService: RedisService,
  ) {}

  async getAllProducts() {
    return this.productRepository.find({relations: ['inventory']});
  }

  async getProduct(id: string) {
    return this.productRepository.findOne({where: {id}, relations: ['inventory']});
  }

  async createProduct(data: {name: string; description?: string; price: number; unit: string; categories?: string[]; initialQuantity?: number}) {
    const product = this.productRepository.create({
      name: data.name,
      description: data.description,
      price: data.price,
      unit: data.unit,
      categories: data.categories || [],
    });

    const savedProduct = await this.productRepository.save(product);

    const inventory = this.inventoryRepository.create({
      productId: savedProduct.id,
      availableQuantity: data.initialQuantity || 0,
      reservedQuantity: 0,
    });

    const savedInventory = await this.inventoryRepository.save(inventory);
    savedProduct.inventory = savedInventory;

    return savedProduct;
  }

  async updateProduct(id: string, data: {name?: string; description?: string; price?: number; unit?: string; categories?: string[]}) {
    await this.productRepository.update(id, data);
    return this.getProduct(id);
  }

  async updateInventory(productId: string, availableQuantity: number) {
    const inventory = await this.inventoryRepository.findOne({where: {productId}});
    if (!inventory) {
      throw new BadRequestException('Product not found');
    }

    inventory.availableQuantity = availableQuantity;
    return this.inventoryRepository.save(inventory);
  }

  async reserveInventory(orderId: string, items: Array<{productId: string; quantity: number}>) {
    const idempotencyKey = `reservation:${orderId}`;
    const cached = await this.redisService.get(idempotencyKey);
    if (cached) {
      return JSON.parse(cached);
    }

    for (let attempt = 0; attempt < this.MAX_RETRIES; attempt++) {
      try {
        const reserved: Array<{productId: string; quantity: number; unitPrice: number}> = [];

        for (const item of items) {
          const inventory = await this.inventoryRepository.findOne({
            where: {productId: item.productId},
            relations: ['product'],
          });

          if (!inventory) {
            throw new BadRequestException(`Product ${item.productId} not found`);
          }

          if (inventory.availableQuantity < item.quantity) {
            throw new ConflictException(`Insufficient stock for product ${item.productId}`);
          }

          inventory.availableQuantity -= item.quantity;
          inventory.reservedQuantity += item.quantity;

          await this.inventoryRepository.save(inventory);
          reserved.push({
            productId: item.productId,
            quantity: item.quantity,
            unitPrice: parseFloat(inventory.product!.price.toString()),
          });
        }

        const result = {success: true, items: reserved};
        await this.redisService.set(idempotencyKey, JSON.stringify(result), 3600);
        return result;
      } catch (error: any) {
        if (error.code === 'SQLITE_CONSTRAINT_UNIQUE' || error.code === '40001') {
          await new Promise(resolve => setTimeout(resolve, this.RETRY_DELAY * (attempt + 1)));
          continue;
        }
        throw error;
      }
    }

    throw new ConflictException('Failed to reserve inventory after retries');
  }

  async releaseInventory(orderId: string, items: Array<{productId: string; quantity: number}>) {
    for (const item of items) {
      const inventory = await this.inventoryRepository.findOne({where: {productId: item.productId}});

      if (inventory) {
        inventory.availableQuantity += item.quantity;
        inventory.reservedQuantity = Math.max(0, inventory.reservedQuantity - item.quantity);
        await this.inventoryRepository.save(inventory);
      }
    }

    await this.redisService.del(`reservation:${orderId}`);
    return {success: true};
  }
}
