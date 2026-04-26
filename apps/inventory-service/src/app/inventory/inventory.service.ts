import {Injectable, NotFoundException, Logger} from '@nestjs/common';
import {InjectRepository} from '@nestjs/typeorm';
import {Repository, MoreThan} from 'typeorm';
import {
  GroceryItem,
  RedisService,
} from '@order-management-api/shared';

@Injectable()
export class InventoryService {
  private readonly logger = new Logger(InventoryService.name);

  constructor(
    @InjectRepository(GroceryItem)
    private readonly itemRepository: Repository<GroceryItem>,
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
      const updatedItems: GroceryItem[] = [];
      const success = await this.itemRepository.manager.transaction(async (manager) => {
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
          updatedItems.push(current);
        }
        await this.redisService.set(reservationKey, 'true', 24 * 60 * 60);
        return true;
      });

      // Only write cache after transaction succeeds
      if (success) {
        for (const item of updatedItems) {
          await this.cacheItem(item);
        }
      }
      return success;
    } catch (error) {
      this.logger.error(`Failed to reserve inventory for order ${orderId}`, (error as Error).stack);
      return false;
    }
  }

  async syncItemFromAdmin(data: GroceryItem | {id: string; deleted: boolean}): Promise<void> {
    // Handle deletion from admin service
    if ('deleted' in data && data.deleted) {
      await this.itemRepository.delete(data.id);
      await this.redisService.del(`item:${data.id}`);
      return;
    }

    // Handle upsert from admin service
    const item = data as GroceryItem;
    const existingItem = await this.itemRepository.findOne({where: {id: item.id}});

    if (existingItem) {
      Object.assign(existingItem, item);
      await this.itemRepository.save(existingItem);
    } else {
      await this.itemRepository.save(item);
    }

    // Update cache
    await this.cacheItem(item);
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
      const updatedItems: GroceryItem[] = [];
      await this.itemRepository.manager.transaction(async (manager) => {
        for (const item of items) {
          const current = await manager.findOne(GroceryItem, {
            where: {id: item.itemId},
            lock: {mode: 'pessimistic_write'},
          });
          if (!current) continue;
          current.quantity += item.quantity;
          await manager.save(GroceryItem, current);
          updatedItems.push(current);
        }
        await this.redisService.del(reservationKey);
      });

      // Only write cache after transaction succeeds
      for (const item of updatedItems) {
        await this.cacheItem(item);
      }
    } catch (error) {
      this.logger.error(`Failed to release inventory for order ${orderId}`, (error as Error).stack);
    }
  }
}
