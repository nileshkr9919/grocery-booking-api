export const CACHE_TTL = {
  CART: 7 * 24 * 60 * 60, // 7 days
  ORDER_IDEMPOTENCY: 24 * 60 * 60, // 24 hours
  SAGA_STATE: 24 * 60 * 60, // 24 hours
  DEFAULT: 7 * 24 * 60 * 60, // 7 days
} as const;
