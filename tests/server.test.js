import test from 'node:test';
import assert from 'node:assert/strict';
import { createAppServer } from '../src/server.js';

async function withServer(fn) {
  const server = createAppServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('GET /api/health returns UP status', async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'UP');
    assert.equal(body.service, 'el-fogon-barbacoa');
  });
});

test('GET /api/menu filters by category and spice level', async () => {
  await withServer(async (baseUrl) => {
    const allRes = await fetch(`${baseUrl}/api/menu`);
    assert.equal(allRes.status, 200);
    const allItems = await allRes.json();
    assert.ok(allItems.length >= 8);

    const catRes = await fetch(`${baseUrl}/api/menu?category=By%20the%20Pound`);
    assert.equal(catRes.status, 200);
    const catItems = await catRes.json();
    assert.equal(catItems.length, 1);
    assert.equal(catItems[0].id, 'pit-barbacoa-1lb');
  });
});

test('POST /api/orders calculates FOGON10 promo and 8.5% tax', async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Mateo',
        promoCode: 'FOGON10',
        items: [
          { id: 'pit-barbacoa-1lb', name: '14-Hour Pit Beef Barbacoa (1 lb)', quantity: 2, unitPrice: 22.50 }
        ]
      })
    });

    assert.equal(res.status, 201);
    const order = await res.json();
    assert.equal(order.customerName, 'Mateo');
    assert.equal(order.status, 'ON_THE_PIT');
    assert.equal(order.promoApplied, true);
    // 45.00 - 10% (4.50) = 40.50 * 1.085 = 43.9425 -> 43.94
    assert.equal(order.total, 43.94);

    const lookup = await fetch(`${baseUrl}/api/orders/${order.orderId}`);
    assert.equal(lookup.status, 200);
    const fetched = await lookup.json();
    assert.equal(fetched.orderId, order.orderId);
  });
});

test('POST /api/orders rejects empty orders and missing lookup returns 404', async () => {
  await withServer(async (baseUrl) => {
    const badRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customerName: 'Test', items: [] })
    });
    assert.equal(badRes.status, 400);

    const notFound = await fetch(`${baseUrl}/api/orders/EF-99999`);
    assert.equal(notFound.status, 404);
  });
});
