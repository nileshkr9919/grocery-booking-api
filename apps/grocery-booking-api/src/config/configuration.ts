export default () => ({
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD,
    ttl: parseInt(process.env.REDIS_CACHE_TTL || '3600', 10),
  },
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
  },
  api: {
    port: parseInt(process.env.API_PORT || '3000', 10),
    globalPrefix: process.env.API_GLOBAL_PREFIX || 'api',
  },
  services: {
    auth: process.env.AUTH_SERVICE_URL || 'http://auth-service:3001',
    catalog: process.env.CATALOG_SERVICE_URL || 'http://catalog-service:3002',
    order: process.env.ORDER_SERVICE_URL || 'http://order-service:3003',
    cart: process.env.CART_SERVICE_URL || 'http://cart-service:3004',
  },
});
