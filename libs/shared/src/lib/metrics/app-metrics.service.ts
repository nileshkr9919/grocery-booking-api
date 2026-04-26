import {Injectable} from '@nestjs/common';
import {Counter, Histogram} from 'prom-client';
import {InjectMetric} from '@willsoto/nestjs-prometheus';

@Injectable()
export class AppMetricsService {
  constructor(
    @InjectMetric('orders_created_total')
    public ordersCreatedTotal: Counter,

    @InjectMetric('saga_failures_total')
    public sagaFailuresTotal: Counter,

    @InjectMetric('cache_hits_total')
    public cacheHitsTotal: Counter,

    @InjectMetric('cache_misses_total')
    public cacheMissesTotal: Counter,

    @InjectMetric('inventory_reservations_failed_total')
    public inventoryReservationsFailedTotal: Counter,
  ) {}
}
