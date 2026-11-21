'use strict';
// Requires: server running on PORT, DB freshly loaded from schema.sql + seed.sql
const { describe, test } = require('node:test');
const assert = require('node:assert/strict');

const BASE = `http://localhost:${process.env.PORT || 5002}/api`;

/** POST /auth/login, return "token=<jwt>" for use as Cookie header */
async function login(email) {
  const res = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'password123' }),
  });
  assert.strictEqual(res.status, 200, `login failed for ${email}: ${res.status}`);
  const tokenCookie = res.headers.getSetCookie().find(c => c.startsWith('token='));
  assert.ok(tokenCookie, `no token cookie for ${email}`);
  return tokenCookie.split(';')[0]; // "token=eyJ..."
}

/** Return YYYY-MM-DD for today + n days (local time, matches server) */
function daysFromNow(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString('en-CA');
}

// Shared state across sequential tests
let andiCookie, dewiCookie, adminCookie;
let andiBookingID, dewiBookingID, paymentID;

// Tests inside describe() run sequentially by default in node:test
describe('Drivana API', () => {
  test('1. GET /auth/me without cookie → 401', async () => {
    const res = await fetch(`${BASE}/auth/me`);
    assert.strictEqual(res.status, 401);
  });

  test('2. rentee Andi PATCH /vehicles/:vin/status → 403', async () => {
    andiCookie = await login('andi@drivana.test');
    const res = await fetch(`${BASE}/vehicles/MHKA1BA1JKK000001/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: andiCookie },
      body: JSON.stringify({ status: 'Approved' }),
    });
    assert.strictEqual(res.status, 403);
  });

  test('3. Andi books MHRGK5850LJ000002 D+30..D+32 → 201, price=900000', async () => {
    const start = daysFromNow(30);
    const end = daysFromNow(32);
    const res = await fetch(`${BASE}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: andiCookie },
      body: JSON.stringify({ vehicleVIN: 'MHRGK5850LJ000002', startDate: start, endDate: end }),
    });
    assert.strictEqual(res.status, 201);
    const body = await res.json();
    assert.strictEqual(body.bookingTotalPrice, 900000); // 3 days × 300000
    andiBookingID = body.bookingID;
  });

  test('4. Dewi books same car D+31..D+33 → 201 (Pending does not block)', async () => {
    dewiCookie = await login('dewi@drivana.test');
    const start = daysFromNow(31);
    const end = daysFromNow(33);
    const res = await fetch(`${BASE}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: dewiCookie },
      body: JSON.stringify({ vehicleVIN: 'MHRGK5850LJ000002', startDate: start, endDate: end }),
    });
    assert.strictEqual(res.status, 201);
    const body = await res.json();
    dewiBookingID = body.bookingID;
  });

  test('5. POST /bookings with endDate < startDate → 400', async () => {
    const res = await fetch(`${BASE}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: andiCookie },
      body: JSON.stringify({
        vehicleVIN: 'MHRGK5850LJ000002',
        startDate: daysFromNow(10),
        endDate: daysFromNow(5),
      }),
    });
    assert.strictEqual(res.status, 400);
  });

  test('6. POST /bookings with startDate = yesterday → 400', async () => {
    const yesterday = daysFromNow(-1);
    const res = await fetch(`${BASE}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: andiCookie },
      body: JSON.stringify({
        vehicleVIN: 'MHRGK5850LJ000002',
        startDate: yesterday,
        endDate: daysFromNow(2),
      }),
    });
    assert.strictEqual(res.status, 400);
  });

  test('7. Admin approves Andi\'s booking → 200', async () => {
    adminCookie = await login('admin@drivana.test');
    const res = await fetch(`${BASE}/bookings/${andiBookingID}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ status: 'Approved' }),
    });
    assert.strictEqual(res.status, 200);
  });

  test('8. Admin approves Dewi\'s booking → 409 (overlap with Andi\'s Approved)', async () => {
    const res = await fetch(`${BASE}/bookings/${dewiBookingID}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ status: 'Approved' }),
    });
    assert.strictEqual(res.status, 409);
  });

  test('9. Dewi books same car D+32..D+34 → 409 (blocked by Andi\'s Approved booking)', async () => {
    const start = daysFromNow(32);
    const end = daysFromNow(34);
    const res = await fetch(`${BASE}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: dewiCookie },
      body: JSON.stringify({ vehicleVIN: 'MHRGK5850LJ000002', startDate: start, endDate: end }),
    });
    assert.strictEqual(res.status, 409);
  });

  test('10. Dewi tries to pay Andi\'s booking → 403', async () => {
    const res = await fetch(`${BASE}/bookings/${andiBookingID}/pay`, {
      method: 'POST',
      headers: { Cookie: dewiCookie },
    });
    assert.strictEqual(res.status, 403);
  });

  test('11. Andi pays Andi\'s booking → 201, paymentStatus=Held', async () => {
    const res = await fetch(`${BASE}/bookings/${andiBookingID}/pay`, {
      method: 'POST',
      headers: { Cookie: andiCookie },
    });
    assert.strictEqual(res.status, 201);
    const body = await res.json();
    assert.strictEqual(body.paymentStatus, 'Held');
    paymentID = body.paymentID;
  });

  test('12. Andi tries to pay again → 409 (booking now Confirmed)', async () => {
    const res = await fetch(`${BASE}/bookings/${andiBookingID}/pay`, {
      method: 'POST',
      headers: { Cookie: andiCookie },
    });
    assert.strictEqual(res.status, 409);
  });

  test('13. Admin tries to release payment while booking is Confirmed → 409', async () => {
    const res = await fetch(`${BASE}/payments/${paymentID}/release`, {
      method: 'PATCH',
      headers: { Cookie: adminCookie },
    });
    assert.strictEqual(res.status, 409);
  });

  test('14. Admin marks Andi\'s booking Active → 200', async () => {
    const res = await fetch(`${BASE}/bookings/${andiBookingID}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ status: 'Active' }),
    });
    assert.strictEqual(res.status, 200);
  });

  test('15. Admin marks Andi\'s booking Completed → 200', async () => {
    const res = await fetch(`${BASE}/bookings/${andiBookingID}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ status: 'Completed' }),
    });
    assert.strictEqual(res.status, 200);
  });

  test('16. Admin releases payment → 200', async () => {
    const res = await fetch(`${BASE}/payments/${paymentID}/release`, {
      method: 'PATCH',
      headers: { Cookie: adminCookie },
    });
    assert.strictEqual(res.status, 200);
  });

  test('17. Andi GET /documents/mine → 200', async () => {
    const res = await fetch(`${BASE}/documents/mine`, {
      headers: { Cookie: andiCookie },
    });
    assert.strictEqual(res.status, 200);
  });

  test('18. GET /vehicles/all — rentee gets 403', async () => {
    const res = await fetch(`${BASE}/vehicles/all`, { headers: { Cookie: andiCookie } });
    assert.strictEqual(res.status, 403);
  });

  test('19. GET /vehicles/all — admin gets all vehicles including MHFAB8EM0K0000003', async () => {
    const res = await fetch(`${BASE}/vehicles/all`, { headers: { Cookie: adminCookie } });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.ok(Array.isArray(data));
    assert.ok(data.some(v => v.vehicleVIN === 'MHFAB8EM0K0000003'));
  });
});
