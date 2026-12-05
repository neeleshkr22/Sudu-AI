const request = require('supertest');
const { createApp } = require('../src/app');
const { openDatabase } = require('../src/db/database');

describe('orders API', () => {
  let db;
  let app;

  beforeEach(() => {
    db = openDatabase(':memory:');
    app = createApp(db);
  });

  afterEach(() => {
    db.close();
  });

  async function login() {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ username: 'manager', password: 'sudu-demo' });
    expect(response.status).toBe(200);
    return response.body.token;
  }

  it('creates an order, lists it, and rejects a non-positive quantity', async () => {
    const token = await login();

    const created = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ productName: 'Test fixture', quantity: 12, dueDate: '2026-12-20' });

    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      productName: 'Test fixture',
      quantity: 12,
      status: 'Pending',
      dueDate: '2026-12-20',
      version: 1,
      nextStatus: 'In Progress',
    });
    expect(created.body.priorityScore).toBeGreaterThan(0);

    const invalid = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ productName: 'Bad batch', quantity: -5, dueDate: '2026-12-20' });

    expect(invalid.status).toBe(400);
    expect(invalid.body.details.map((error) => error.field)).toContain('quantity');

    const list = await request(app)
      .get('/api/orders')
      .set('Authorization', `Bearer ${token}`);

    expect(list.status).toBe(200);
    expect(list.body.total).toBe(1);
    expect(list.body.data[0].id).toBe(created.body.id);
    expect(list.body.summary.pending).toBe(1);
  });

  it('moves status forward and refuses a stale or illegal update', async () => {
    const token = await login();
    const created = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ productName: 'Shaft collar', quantity: 40, dueDate: '2026-12-18' });

    const started = await request(app)
      .patch(`/api/orders/${created.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'In Progress', version: 1 });

    expect(started.status).toBe(200);
    expect(started.body.status).toBe('In Progress');
    expect(started.body.version).toBe(2);
    expect(started.body.nextStatus).toBe('Completed');

    const stale = await request(app)
      .patch(`/api/orders/${created.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Completed', version: 1 });
    expect(stale.status).toBe(409);

    const skip = await request(app)
      .patch(`/api/orders/${created.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Pending', version: 2 });
    expect(skip.status).toBe(409);

    const missing = await request(app)
      .patch('/api/orders/999')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'In Progress', version: 1 });
    expect(missing.status).toBe(404);
  });

  it('requires a token before reading orders', async () => {
    const response = await request(app).get('/api/orders');
    expect(response.status).toBe(401);

    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.status).toBe('ok');
  });
});
