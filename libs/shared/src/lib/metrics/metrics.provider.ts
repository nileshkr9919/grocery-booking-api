import {Counter} from 'prom-client';
import {makeCounterProvider} from '@willsoto/nestjs-prometheus';

export const appMetricsProviders = [
  makeCounterProvider({
    name: 'orders_created_total',
    help: 'Total number of orders created',
  }),
  makeCounterProvider({
    name: 'saga_failures_total',
    help: 'Total number of saga execution failures',
  }),
  makeCounterProvider({
    name: 'cache_hits_total',
    help: 'Total number of cache hits',
  }),
  makeCounterProvider({
    name: 'cache_misses_total',
    help: 'Total number of cache misses',
  }),
  makeCounterProvider({
    name: 'inventory_reservations_failed_total',
    help: 'Total number of failed inventory reservations',
  }),
];
