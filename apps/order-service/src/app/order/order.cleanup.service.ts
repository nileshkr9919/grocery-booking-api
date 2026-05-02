import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import { HttpService } from '@nestjs/axios';
import { Order, OrderStatus } from '@order-management-api/shared';
import { firstValueFrom, timeout } from 'rxjs';

@Injectable()
export class OrderCleanupService {
  private readonly logger = new Logger(OrderCleanupService.name);

  constructor(
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
    private readonly httpService: HttpService,
  ) {}

  @Cron('*/5 * * * *')
  async cleanupUnpaidOrders(): Promise<void> {
    try {
      const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);

      const unpaidOrders = await this.orderRepository.find({
        where: {
          status: OrderStatus.AWAITING_PAYMENT,
          updatedAt: LessThan(fifteenMinutesAgo),
        },
        relations: ['items'],
      });

      if (unpaidOrders.length === 0) {
        return;
      }

      this.logger.debug(
        `Found ${unpaidOrders.length} unpaid orders to clean up`,
      );

      for (const order of unpaidOrders) {
        try {
          // Release inventory
          const catalogUrl = process.env.CATALOG_SERVICE_URL || 'http://catalog-service:3002';
          await firstValueFrom(
            this.httpService.post(`${catalogUrl}/internal/inventory/release`, {
              orderId: order.id,
              items: order.items.map(item => ({
                productId: item.productId,
                quantity: item.quantity,
              })),
            }).pipe(timeout(10000)),
          );

          // Mark order as FAILED
          order.status = OrderStatus.FAILED;
          await this.orderRepository.save(order);

          this.logger.log(
            `Cleaned up unpaid order ${order.id} after 15-minute timeout`,
          );
        } catch (error) {
          const err = error as Error;
          this.logger.error(
            `Failed to clean up order ${order.id}: ${err.message}`,
            err.stack,
          );
        }
      }
    } catch (error) {
      const err = error as Error;
      this.logger.error(
        `Cleanup job failed: ${err.message}`,
        err.stack,
      );
    }
  }
}
