import {Injectable, Inject, NotFoundException, Logger} from '@nestjs/common';
import {InjectRepository} from '@nestjs/typeorm';
import {Repository, MoreThan} from 'typeorm';
import {
  GroceryItem,
  RedisService,
  MessagePatterns,
} from '@grocery-booking-api/shared';
import {ClientProxy} from '@nestjs/microservices';
import {firstValueFrom} from 'rxjs';

@Injectable()
export class InventoryService {
  private readonly logger = new Logger(InventoryService.name);

  constructor(
    @InjectRepository(GroceryItem)
    private readonly itemRepository: Repository<GroceryItem>,
    @Inject('INVENTORY_SERVICE') private readonly inventoryClient: ClientProxy,
    private readonly redisService: RedisService,
  ) {}

  async getItems(): Promise<GroceryItem[]> {
    return this.itemRepository.find({where: {quantity: MoreThan(0)}});
  }

  async getItem(itemId: string): Promise<GroceryItem> {
    const item = await this.itemRepository.findOne({where: {id: itemId}});
    if (!item) {
      throw new NotFoundException('Item not found');
    }
    return item;
  }

  private async getCachedItem(itemId: string): Promise<GroceryItem | null> {
    const cachedItem = await this.redisService.get(`item:${itemId}`);
    return cachedItem ? JSON.parse(cachedItem) : null;
  }

  private async cacheItem(item: GroceryItem): Promise<void> {
    await this.redisService.set(`item:${item.id}`, JSON.stringify(item), 3600); // Cache for 1 hour
  }

  async checkInventory(
    itemId: string,
  ): Promise<{available: boolean; quantity: number}> {
    // Try to get from cache first
    const cachedItem = await this.getCachedItem(itemId);
    if (cachedItem) {
      return {
        available: cachedItem.quantity > 0,
        quantity: cachedItem.quantity,
      };
    }

    // If not in cache, get from database
    const item = await this.itemRepository.findOne({where: {id: itemId}});
    if (!item) {
      throw new NotFoundException('Item not found');
    }

    // Cache the item
    await this.cacheItem(item);

    return {
      available: item.quantity > 0,
      quantity: item.quantity,
    };
  }

  async updateInventoryLevel(
    itemId: string,
    quantity: number,
  ): Promise<GroceryItem> {
    const item = await this.itemRepository.findOne({where: {id: itemId}});
    if (!item) {
      throw new NotFoundException('Item not found');
    }

    item.quantity = quantity;
    const updatedItem = await this.itemRepository.save(item);

    // Update cache
    await this.cacheItem(updatedItem);

    // Notify other services about inventory update through Redis pub/sub
    await firstValueFrom(
      this.inventoryClient.emit(MessagePatterns.INVENTORY_UPDATE, {
        itemId,
        quantity,
      }),
    );

    return updatedItem;
  }

  async reserveInventory(
    orderId: string,
    items: {itemId: string; quantity: number}[],
  ): Promise<boolean> {
    const reservationKey = `reservation:${orderId}`;

    // Idempotency: return immediately if reservation already committed
    const existingReservation = await this.redisService.get(reservationKey);
    if (existingReservation) {
      return true;
    }

    try {
      return await this.itemRepository.manager.transaction(async (manager) => {
        for (const item of items) {
          const current = await manager.findOne(GroceryItem, {
            where: {id: item.itemId},
            lock: {mode: 'pessimistic_write'},
          });
          if (!current || current.quantity < item.quantity) {
            return false;
          }
          current.quantity -= item.quantity;
          await manager.save(GroceryItem, current);
          // Update cache with locked, committed value
          await this.redisService.set(`item:${item.itemId}`, JSON.stringify(current), 3600);
        }
        await this.redisService.set(reservationKey, 'true', 24 * 60 * 60);
        return true;
      });
    } catch (error) {
      this.logger.error(`Failed to reserve inventory for order ${orderId}`, (error as Error).stack);
      return false;
    }
  }

  async releaseInventory(
    orderId: string,
    items: {itemId: string; quantity: number}[],
  ): Promise<void> {
    const reservationKey = `reservation:${orderId}`;

    const existingReservation = await this.redisService.get(reservationKey);
    if (!existingReservation) {
      return;
    }

    try {
      await this.itemRepository.manager.transaction(async (manager) => {
        for (const item of items) {
          const current = await manager.findOne(GroceryItem, {
            where: {id: item.itemId},
            lock: {mode: 'pessimistic_write'},
          });
          if (!current) continue;
          current.quantity += item.quantity;
          await manager.save(GroceryItem, current);
          await this.redisService.set(`item:${item.itemId}`, JSON.stringify(current), 3600);
        }
        await this.redisService.del(reservationKey);
      });
    } catch (error) {
      this.logger.error(`Failed to release inventory for order ${orderId}`, (error as Error).stack);
    }
  }
}
