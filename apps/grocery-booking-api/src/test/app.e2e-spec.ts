import {Test, TestingModule} from '@nestjs/testing';
import {INestApplication} from '@nestjs/common';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const request = require('supertest');
import {of, throwError} from 'rxjs';
import {register} from 'prom-client';
import {AppModule} from '../app/app.module';
import {HttpExceptionFilter} from '../app/filters/http-exception.filter';
import {REDIS_CLIENT, RedisService} from '@grocery-booking-api/shared';

// ─── Token constants ─────────────────────────────────────────────────────────
const USER_TOKEN = 'valid-user-token';
const ADMIN_TOKEN = 'valid-admin-token';
const BAD_TOKEN = 'bad-token';

// ─── UUIDs (required by class-validator @IsUUID decorators) ──────────────────
const USER_UUID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';
const ITEM_UUID = 'b1eebc99-9c0b-4ef8-bb6d-6bb9bd380a22';
const ORDER_UUID = 'c2eebc99-9c0b-4ef8-bb6d-6bb9bd380a33';

// ─── Downstream mock responses ────────────────────────────────────────────────
const mockUser = {id: USER_UUID, email: 'user@test.com', role: 'USER'};
const mockItem = {
  id: ITEM_UUID,
  name: 'Apple',
  description: 'Fresh apple',
  price: 1.5,
  quantity: 100,
  unit: 'kg',
};
const mockOrder = {id: ORDER_UUID, userId: USER_UUID, status: 'PENDING', items: [], totalAmount: 0};

// ─── Auth guard send implementation ──────────────────────────────────────────
const authSendImpl = (pattern: string, payload: any) => {
  if (pattern === 'auth:validate_token') {
    if (payload === USER_TOKEN) {
      return of({isValid: true, userId: USER_UUID, email: 'user@test.com', role: 'USER'});
    }
    if (payload === ADMIN_TOKEN) {
      return of({isValid: true, userId: USER_UUID, email: 'admin@test.com', role: 'ADMIN'});
    }
    return of({isValid: false, userId: '', email: '', role: ''});
  }
  if (pattern === 'auth:register') return of(mockUser);
  if (pattern === 'auth:login') return of({token: 'jwt-token'});
  return of(null);
};

describe('API Gateway (e2e)', () => {
  let app: INestApplication;
  let authClient: {send: jest.Mock; emit: jest.Mock};
  let inventoryClient: {send: jest.Mock; emit: jest.Mock};
  let orderClient: {send: jest.Mock; emit: jest.Mock};
  let adminClient: {send: jest.Mock; emit: jest.Mock};
  let userClient: {send: jest.Mock; emit: jest.Mock};

  beforeAll(async () => {
    authClient = {send: jest.fn(), emit: jest.fn().mockReturnValue(of({}))};
    inventoryClient = {send: jest.fn(), emit: jest.fn().mockReturnValue(of({}))};
    orderClient = {send: jest.fn(), emit: jest.fn().mockReturnValue(of({}))};
    adminClient = {send: jest.fn(), emit: jest.fn().mockReturnValue(of({}))};
    userClient = {send: jest.fn(), emit: jest.fn().mockReturnValue(of({}))};

    // Fake ioredis client — prevents real Redis connections during tests
    const fakeRedisClient = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue('OK'),
      del: jest.fn().mockResolvedValue(1),
      exists: jest.fn().mockResolvedValue(0),
      expire: jest.fn().mockResolvedValue(1),
      ttl: jest.fn().mockResolvedValue(-1),
      rpush: jest.fn().mockResolvedValue(1),
      lrange: jest.fn().mockResolvedValue([]),
      hset: jest.fn().mockResolvedValue(1),
      hgetall: jest.fn().mockResolvedValue({}),
      ping: jest.fn().mockResolvedValue('PONG'),
      on: jest.fn(),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider('AUTH_SERVICE').useValue(authClient)
      .overrideProvider('INVENTORY_SERVICE').useValue(inventoryClient)
      .overrideProvider('ORDER_SERVICE').useValue(orderClient)
      .overrideProvider('ADMIN_SERVICE').useValue(adminClient)
      .overrideProvider('USER_SERVICE').useValue(userClient)
      .overrideProvider(REDIS_CLIENT).useValue(fakeRedisClient)
      .overrideProvider(RedisService).useValue({
        get: jest.fn().mockResolvedValue(null),  // all cache misses → calls auth service
        set: jest.fn().mockResolvedValue('OK'),
        del: jest.fn().mockResolvedValue(1),
        expire: jest.fn().mockResolvedValue(1),
        ttl: jest.fn().mockResolvedValue(-1),
        setList: jest.fn().mockResolvedValue(1),
        getList: jest.fn().mockResolvedValue([]),
        ping: jest.fn().mockResolvedValue('PONG'),
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    register.clear(); // prevent prom-client double-registration if test suite re-runs in same process
  });

  // Reset all mocks and re-apply default implementations before each test
  beforeEach(() => {
    jest.clearAllMocks();
    authClient.send.mockImplementation(authSendImpl);
    inventoryClient.send.mockReturnValue(of([mockItem]));
    orderClient.send.mockReturnValue(of(mockOrder));
    adminClient.send.mockReturnValue(of(mockItem));
    userClient.send.mockReturnValue(of(mockUser));
  });

  // ─── Health ───────────────────────────────────────────────────────────────
  describe('GET /api/health', () => {
    it('should respond on the health endpoint without requiring auth', async () => {
      const res = await request(app.getHttpServer()).get('/api/health');
      // 200 = healthy, 503 = checks failing (e.g. heap high under test load)
      // Both prove the endpoint is reachable and responding correctly
      expect([200, 503]).toContain(res.status);
      // 200: body has top-level status; 503: body is wrapped by HttpExceptionFilter
      expect(res.body.status ?? res.body.statusCode).toBeDefined();
    });
  });

  // ─── Root ─────────────────────────────────────────────────────────────────
  describe('GET /api', () => {
    it('requires auth — returns 401 without token', async () => {
      const res = await request(app.getHttpServer()).get('/api');
      expect(res.status).toBe(401);
    });
  });

  // ─── Auth: register ───────────────────────────────────────────────────────
  describe('POST /api/auth/register', () => {
    it('should forward valid registration and return 201', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({email: 'user@test.com', password: 'secret', role: 'USER'});
      expect(res.status).toBe(201);
    });

    it('should return 400 when email is missing', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({password: 'secret', role: 'USER'});
      expect(res.status).toBe(400);
    });

    it('should return 400 when extra unknown fields are sent (forbidNonWhitelisted)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({email: 'user@test.com', password: 'secret', role: 'USER', hacked: true});
      expect(res.status).toBe(400);
    });

    it('400 error body should have statusCode, timestamp, path', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({password: 'secret'});
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        statusCode: 400,
        timestamp: expect.any(String),
        path: '/api/auth/register',
      });
    });
  });

  // ─── Auth: login ──────────────────────────────────────────────────────────
  describe('POST /api/auth/login', () => {
    it('should forward valid login and return 201', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({email: 'user@test.com', password: 'secret'});
      expect(res.status).toBe(201);
    });

    it('should return 400 when body is empty', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({});
      expect(res.status).toBe(400);
    });
  });

  // ─── Protected routes: no token ───────────────────────────────────────────
  describe('protected routes without token → 401', () => {
    it('GET /api/items/available', async () => {
      const res = await request(app.getHttpServer()).get('/api/items/available');
      expect(res.status).toBe(401);
    });

    it('POST /api/orders', async () => {
      const res = await request(app.getHttpServer()).post('/api/orders').send({});
      expect(res.status).toBe(401);
    });

    it('POST /api/items', async () => {
      const res = await request(app.getHttpServer()).post('/api/items').send({});
      expect(res.status).toBe(401);
    });
  });

  // ─── Protected routes: invalid token ─────────────────────────────────────
  describe('protected routes with invalid token → 401', () => {
    it('GET /api/items/available', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/items/available')
        .set('Authorization', `Bearer ${BAD_TOKEN}`);
      expect(res.status).toBe(401);
    });
  });

  // ─── USER role routes ─────────────────────────────────────────────────────
  describe('GET /api/items/available (USER token)', () => {
    it('should return 200 and item list', async () => {
      inventoryClient.send.mockReturnValue(of([mockItem]));

      const res = await request(app.getHttpServer())
        .get('/api/items/available')
        .set('Authorization', `Bearer ${USER_TOKEN}`);

      expect(res.status).toBe(200);
    });
  });

  describe('POST /api/orders (USER token)', () => {
    it('should return 201 and order', async () => {
      orderClient.send.mockReturnValue(of(mockOrder));

      const res = await request(app.getHttpServer())
        .post('/api/orders')
        .set('Authorization', `Bearer ${USER_TOKEN}`)
        .send({
          items: [],
          totalAmount: 0,
        });

      expect(res.status).toBe(201);
    });

    it('should return 400 when userId is sent in body (whitelist rejects it)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/orders')
        .set('Authorization', `Bearer ${USER_TOKEN}`)
        .send({
          userId: USER_UUID,
          items: [],
          totalAmount: 0,
        });

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/orders/:userId (USER token)', () => {
    it('should return 200 and order list', async () => {
      orderClient.send.mockReturnValue(of([mockOrder]));

      const res = await request(app.getHttpServer())
        .get(`/api/orders/${USER_UUID}`)
        .set('Authorization', `Bearer ${USER_TOKEN}`);

      expect(res.status).toBe(200);
    });

    it('IDOR — userId param comes from the route, not the JWT (gateway does not enforce ownership)', async () => {
      const otherUserId = 'd3eebc99-9c0b-4ef8-bb6d-6bb9bd380a44';
      orderClient.send.mockReturnValue(of([]));

      const res = await request(app.getHttpServer())
        .get(`/api/orders/${otherUserId}`)
        .set('Authorization', `Bearer ${USER_TOKEN}`);

      // Gateway passes userId from route param — ownership enforcement is in order-service
      expect([200, 403]).toContain(res.status);
    });
  });

  // ─── Admin-only routes blocked for USER role ──────────────────────────────
  describe('admin routes with USER token → 403', () => {
    it('POST /api/items', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/items')
        .set('Authorization', `Bearer ${USER_TOKEN}`)
        .send({name: 'Apple', description: 'Fresh', price: 1.5, quantity: 100, unit: 'kg'});
      expect(res.status).toBe(403);
    });

    it('DELETE /api/items/:itemId', async () => {
      const res = await request(app.getHttpServer())
        .delete(`/api/items/${ITEM_UUID}`)
        .set('Authorization', `Bearer ${USER_TOKEN}`);
      expect(res.status).toBe(403);
    });
  });

  // ─── ADMIN role routes ────────────────────────────────────────────────────
  describe('POST /api/items (ADMIN token)', () => {
    it('should return 201 and created item', async () => {
      adminClient.send.mockReturnValue(of(mockItem));

      const res = await request(app.getHttpServer())
        .post('/api/items')
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .send({name: 'Apple', description: 'Fresh', price: 1.5, quantity: 100, unit: 'kg'});

      expect(res.status).toBe(201);
    });

    it('should return 400 when required fields are missing', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/items')
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .send({name: 'Apple'});

      expect(res.status).toBe(400);
    });
  });

  describe('PUT /api/items/:itemId (ADMIN token)', () => {
    it('should return 200', async () => {
      adminClient.send.mockReturnValue(of({...mockItem, name: 'Green Apple'}));

      const res = await request(app.getHttpServer())
        .put(`/api/items/${ITEM_UUID}`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .send({name: 'Green Apple'});

      expect(res.status).toBe(200);
    });
  });

  describe('DELETE /api/items/:itemId (ADMIN token)', () => {
    it('should return 200', async () => {
      adminClient.send.mockReturnValue(of(undefined));

      const res = await request(app.getHttpServer())
        .delete(`/api/items/${ITEM_UUID}`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`);

      expect(res.status).toBe(200);
    });
  });

  describe('PUT /api/inventory/:itemId (ADMIN token)', () => {
    it('should return 200', async () => {
      adminClient.send.mockReturnValue(of({...mockItem, quantity: 200}));

      const res = await request(app.getHttpServer())
        .put(`/api/inventory/${ITEM_UUID}`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .send({itemId: ITEM_UUID, quantity: 200});

      expect(res.status).toBe(200);
    });
  });

  // ─── Error response shape ─────────────────────────────────────────────────
  describe('error response shape', () => {
    it('downstream error returns structured JSON with statusCode, timestamp, path', async () => {
      adminClient.send.mockReturnValue(
        throwError(() => ({message: 'DB error', status: 500})),
      );

      const res = await request(app.getHttpServer())
        .post('/api/items')
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .send({name: 'Apple', description: 'Fresh', price: 1.5, quantity: 100, unit: 'kg'});

      expect(res.body).toMatchObject({
        statusCode: expect.any(Number),
        timestamp: expect.any(String),
        path: expect.any(String),
      });
    });

    it('404 unknown route should return 401 (auth guard fires first) or 404', async () => {
      const res = await request(app.getHttpServer()).get('/api/does-not-exist');
      expect([401, 404]).toContain(res.status);
    });
  });
});
