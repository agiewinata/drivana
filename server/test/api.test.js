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
let budiCookie, sariCookie;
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

  test('7. Budi (owner) approves Andi\'s booking → 200', async () => {
    adminCookie = await login('admin@drivana.test');
    budiCookie = await login('budi@drivana.test');
    const res = await fetch(`${BASE}/bookings/${andiBookingID}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: budiCookie },
      body: JSON.stringify({ status: 'Approved' }),
    });
    assert.strictEqual(res.status, 200);
  });

  test('8. Budi approves Dewi\'s overlapping booking → 409 (overlap with Andi\'s Approved)', async () => {
    const res = await fetch(`${BASE}/bookings/${dewiBookingID}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: budiCookie },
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

  test('14. Budi marks Andi\'s booking Active → 200', async () => {
    const res = await fetch(`${BASE}/bookings/${andiBookingID}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: budiCookie },
      body: JSON.stringify({ status: 'Active' }),
    });
    assert.strictEqual(res.status, 200);
  });

  test('15. Budi marks Andi\'s booking Completed → 200', async () => {
    const res = await fetch(`${BASE}/bookings/${andiBookingID}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: budiCookie },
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

  test('20. Admin PATCH /bookings/:id/status → 403 (admin removed from booking flow)', async () => {
    adminCookie = adminCookie || await login('admin@drivana.test'); // already set in test 7
    const res = await fetch(`${BASE}/bookings/${dewiBookingID}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ status: 'Approved' }),
    });
    assert.strictEqual(res.status, 403);
  });

  test('21. Sari (renter, not the car owner) PATCH /bookings/:id/status → 403', async () => {
    sariCookie = await login('sari@drivana.test');
    const res = await fetch(`${BASE}/bookings/${dewiBookingID}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: sariCookie },
      body: JSON.stringify({ status: 'Approved' }),
    });
    assert.strictEqual(res.status, 403);
  });

  test('22. Sari POST /vehicles → 403 (no verified ID)', async () => {
    const res = await fetch(`${BASE}/vehicles`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sariCookie },
      body: JSON.stringify({
        vehicleVIN: 'TESTVIN123456789A',
        vehicleMake: 'Toyota', vehicleModel: 'Corolla', vehicleYear: 2020,
        vehiclePlateNumber: 'B 9999 ZZZ', vehicleType: 'Sedan',
        vehicleCity: 'Jakarta', vehiclePricePerDay: 300000,
      }),
    });
    assert.strictEqual(res.status, 403);
  });

  test('23. Fresh rentee POST /bookings → 403 (no verified ID)', async () => {
    const email = `gate+${Date.now()}@drivana.test`;
    await fetch(`${BASE}/auth/register`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Gate Test', email, password: 'password123', role: 'rentee' }),
    });
    const freshCookie = await login(email);
    const res = await fetch(`${BASE}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: freshCookie },
      body: JSON.stringify({ vehicleVIN: 'MHKA1BA1JKK000001', startDate: daysFromNow(60), endDate: daysFromNow(62) }),
    });
    assert.strictEqual(res.status, 403);
  });

  test('24. Register as "both", GET /auth/me returns role=both with renterID + renteeID, idVerified=false', async () => {
    const email = `both+${Date.now()}@drivana.test`;
    const regRes = await fetch(`${BASE}/auth/register`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Both Test', email, password: 'password123', role: 'both' }),
    });
    assert.strictEqual(regRes.status, 201);
    const bothCookie = await login(email);
    const meRes = await fetch(`${BASE}/auth/me`, { headers: { Cookie: bothCookie } });
    const me = await meRes.json();
    assert.strictEqual(me.role, 'both');
    assert.ok(typeof me.renterID === 'number' && me.renterID > 0, 'renterID must be a positive number');
    assert.ok(typeof me.renteeID === 'number' && me.renteeID > 0, 'renteeID must be a positive number');
    assert.strictEqual(me.idVerified, false);
  });

  test('25. Register with role "admin" → 400', async () => {
    const res = await fetch(`${BASE}/auth/register`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Bad Actor', email: `admin2+${Date.now()}@drivana.test`, password: 'password123', role: 'admin' }),
    });
    assert.strictEqual(res.status, 400);
  });

  test('26. Andi (rentee) sends a message to andiBookingID → 201 with messageID', async () => {
    const res = await fetch(`${BASE}/bookings/${andiBookingID}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: andiCookie },
      body: JSON.stringify({ text: 'Hello from Andi' }),
    });
    assert.strictEqual(res.status, 201);
    const body = await res.json();
    assert.ok(body.messageID > 0, 'messageID should be a positive number');
  });

  test('27. Budi (renter/car owner) sends a message to andiBookingID → 201', async () => {
    const res = await fetch(`${BASE}/bookings/${andiBookingID}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: budiCookie },
      body: JSON.stringify({ text: 'Hello from Budi' }),
    });
    assert.strictEqual(res.status, 201);
    const body = await res.json();
    assert.ok(body.messageID > 0, 'messageID should be a positive number');
  });

  test('28. Dewi (different rentee) tries to read messages on andiBookingID → 403', async () => {
    const res = await fetch(`${BASE}/bookings/${andiBookingID}/messages`, {
      headers: { Cookie: dewiCookie },
    });
    assert.strictEqual(res.status, 403);
  });

  test('29. GET messages on andiBookingID → 200, array length >= 2', async () => {
    const res = await fetch(`${BASE}/bookings/${andiBookingID}/messages`, {
      headers: { Cookie: andiCookie },
    });
    assert.strictEqual(res.status, 200);
    const body = await res.json();
    assert.ok(Array.isArray(body) && body.length >= 2, 'should have at least 2 messages');
  });
});
