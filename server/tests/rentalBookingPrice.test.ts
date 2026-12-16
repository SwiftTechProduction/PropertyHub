import assert from 'node:assert/strict';
import test from 'node:test';
import { pool } from '../propertyDb';
import { createRentalBooking } from '../controllers/rentalBookingController';

const response = () => ({ statusCode: 200, body: undefined as any,
    status(code: number) { this.statusCode = code; return this; },
    json(body: any) { this.body = body; return this; } });

for (const expectedAmount of [200000, 150000]) {
    test(expectedAmount === 200000 ? 'creates a booking when the displayed price matches' : 'rejects a booking when its displayed price has changed', async (context) => {
        let inserted = false;
        const client = {
            async query(query: string) {
                if (query.includes('SELECT r.id, r.capacity')) return { rowCount: 1, rows: [{ id: 2, capacity: 2, total_units: 1, base_price: 100000 }] };
                if (query.includes('BOOL_AND(')) return { rowCount: 1, rows: [{ available: true }] };
                if (query.includes('AS price FROM (SELECT 1)')) {
                    assert.match(query, /adjustment_type='fixed'/);
                    assert.doesNotMatch(query, /1\.25|1\.10|ISODOW/);
                    return { rowCount: 1, rows: [{ price: '100000' }] };
                }
                if (query.includes('INSERT INTO bookings')) { inserted = true; return { rowCount: 1, rows: [{ id: 3 }] }; }
                return { rowCount: 0, rows: [] };
            },
            release() {}
        };
        context.mock.method(pool, 'connect', (async () => client) as any);
        context.mock.method(pool, 'query', (async (query: string) => query.includes('SELECT b.id AS')
            ? { rowCount: 1, rows: [{ _id: 3, amount: 200000 }] }
            : { rowCount: 0, rows: [] }) as any);
        const result = response();
        await createRentalBooking({ user: { id: 1 }, body: { propertyId: 1, roomId: 2, checkIn: '2099-01-01', checkOut: '2099-01-03', guests: 2, expectedAmount } }, result);
        assert.equal(result.statusCode, expectedAmount === 200000 ? 201 : 409);
        assert.equal(inserted, expectedAmount === 200000);
    });
}

test('booking accepts 9999 guests when the room has sufficient capacity', async (context) => {
    let bookedGuests = 0;
    const client = {
        async query(query: string, values?: any[]) {
            if (query.includes('SELECT r.id, r.capacity')) return { rowCount: 1, rows: [{ id: 2, capacity: 9999, total_units: 1, base_price: 100000 }] };
            if (query.includes('BOOL_AND(')) return { rowCount: 1, rows: [{ available: true }] };
            if (query.includes('AS price FROM (SELECT 1)')) return { rowCount: 1, rows: [{ price: '100000' }] };
            if (query.includes('INSERT INTO bookings')) { bookedGuests = values?.[5]; return { rowCount: 1, rows: [{ id: 3 }] }; }
            return { rowCount: 0, rows: [] };
        },
        release() {}
    };
    context.mock.method(pool, 'connect', (async () => client) as any);
    context.mock.method(pool, 'query', (async () => ({ rowCount: 1, rows: [{ _id: 3 }] })) as any);
    const result = response();
    await createRentalBooking({ user: { id: 1 }, body: { propertyId: 1, roomId: 2, checkIn: '2099-01-01', checkOut: '2099-01-02', guests: 9999 } }, result);
    assert.equal(result.statusCode, 201);
    assert.equal(bookedGuests, 9999);
    const invalid = response();
    await createRentalBooking({ user: { id: 1 }, body: { propertyId: 1, roomId: 2, checkIn: '2099-01-01', checkOut: '2099-01-02', guests: 10000 } }, invalid);
    assert.equal(invalid.statusCode, 400);
});