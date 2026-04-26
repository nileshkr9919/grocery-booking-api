import {Controller} from '@nestjs/common';
import {MessagePattern, EventPattern, Payload} from '@nestjs/microservices';
import {InventoryService} from './inventory.service';
import {MessagePatterns, GroceryItem} from '@order-management-api/shared';

@Controller()
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @MessagePattern(MessagePatterns.USER_LIST_ITEMS)
  async getAvailableItems(): Promise<GroceryItem[]> {
    return this.inventoryService.getItems();
  }

  @MessagePattern(MessagePatterns.INVENTORY_CHECK)
  async checkInventory(
    @Payload() itemId: string,
  ): Promise<{available: boolean; quantity: number}> {
    return this.inventoryService.checkInventory(itemId);
  }

  @MessagePattern(MessagePatterns.INVENTORY_UPDATE)
  async updateInventoryLevel(
    @Payload() data: {itemId: string; quantity: number},
  ): Promise<GroceryItem> {
    return this.inventoryService.updateInventoryLevel(
      data.itemId,
      data.quantity,
    );
  }

  @MessagePattern(MessagePatterns.INVENTORY_RESERVE)
  async reserveInventory(
    @Payload()
    data: {
      orderId: string;
      items: {itemId: string; quantity: number}[];
    },
  ): Promise<boolean> {
    return this.inventoryService.reserveInventory(data.orderId, data.items);
  }

  @MessagePattern(MessagePatterns.INVENTORY_RELEASE)
  async releaseInventory(
    @Payload()
    data: {
      orderId: string;
      items: {itemId: string; quantity: number}[];
    },
  ): Promise<void> {
    return this.inventoryService.releaseInventory(data.orderId, data.items);
  }

  @EventPattern(MessagePatterns.ADMIN_UPDATE_INVENTORY)
  async syncFromAdmin(
    @Payload() data: GroceryItem | {id: string; deleted: boolean},
  ): Promise<void> {
    return this.inventoryService.syncItemFromAdmin(data);
  }
}
