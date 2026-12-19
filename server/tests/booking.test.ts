import 'dotenv/config';
import assert from 'node:assert/strict';
import { pool } from '../propertyDb';
import { createRentalBooking, getMyRentalBookings, cancelRentalBooking, submitPaymentProof, updateRentalBookingStatus, syncRentalBookingStates } from '../controllers/rentalBookingController';

const response = () => ({
    code: 200,
    body: null as any,
    status(code: number) { this.code = code; return this; },
    json(body: any) { this.body = body; return this; }
});

const run = async () => {
    const client = await pool.connect();
    const originalQuery = pool.query;
    const originalConnect = pool.connect;
    try {
        await client.query(`CREATE TEMP TABLE users(id bigint PRIMARY KEY, name text, email text);
            CREATE TEMP TABLE properties(id bigint PRIMARY KEY, tenant_id bigint, title text, city text, image text, is_active boolean);
            CREATE TEMP TABLE property_rooms(id bigint PRIMARY KEY, property_id bigint, name text, capacity integer, total_units integer, base_price numeric);
            CREATE TEMP TABLE room_availability(room_id bigint, stay_date date, is_available boolean);
            CREATE TEMP TABLE price_rules(property_id bigint, room_id bigint, starts_on date, ends_on date, adjustment_type text, adjustment_value numeric, created_at timestamptz);
            CREATE TEMP TABLE bookings(id bigserial PRIMARY KEY, property_id bigint, room_id bigint, user_id bigint, check_in date, check_out date,
                guests integer, amount numeric, status text DEFAULT 'waiting_for_payment', payment_proof text DEFAULT '',
                payment_deadline timestamptz DEFAULT NOW() + interval '1 hour', created_at timestamptz DEFAULT NOW(), updated_at timestamptz DEFAULT NOW());
            INSERT INTO users VALUES (1,'Penyewa','user@example.com'),(2,'Tenant','tenant@example.com'),(3,'Lain','other@example.com');
            INSERT INTO properties VALUES (1,2,'Penginapan','Bandung','',true);
            INSERT INTO property_rooms VALUES (1,1,'Kamar',2,1,100000);`);
        pool.query = client.query.bind(client) as any;
        pool.connect = (async () => ({ query: client.query.bind(client), release: () => {} })) as any;

        const request = { user: { id: 1 }, body: { propertyId: 1, roomId: 1, checkIn: '2099-01-01', checkOut: '2099-01-03', guests: 2, expectedAmount: 200000 } };
        let res = response();
        await createRentalBooking(request, res);
        assert.equal(res.code, 201);
        const firstId = res.body._id;

        res = response();
        await createRentalBooking(request, res);
        assert.equal(res.code, 409);

        res = response();
        await updateRentalBookingStatus({ user: { id: 2 }, params: { id: firstId }, body: { status: 'confirmed' } }, res);
        assert.equal(res.code, 404);

        res = response();
        await submitPaymentProof({ user: { id: 1 }, params: { id: firstId }, body: { paymentProof: 'data:image/png;base64,YWJj' } }, res);
        assert.equal(res.code, 400);

        res = response();
        await submitPaymentProof({ user: { id: 1 }, params: { id: firstId }, body: { paymentProof: `data:image/png;base64,${Buffer.alloc(1_000_001).toString('base64')}` } }, res);
        assert.equal(res.code, 400);

        const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=';
        res = response();
        await submitPaymentProof({ user: { id: 3 }, params: { id: firstId }, body: { paymentProof: png } }, res);
        assert.equal(res.code, 409);
        res = response();
        await submitPaymentProof({ user: { id: 1 }, params: { id: firstId }, body: { paymentProof: png } }, res);
        assert.equal(res.code, 200);
        res = response();
        await cancelRentalBooking({ user: { id: 1 }, params: { id: firstId } }, res);
        assert.equal(res.code, 409);
        res = response();
        await updateRentalBookingStatus({ user: { id: 2 }, params: { id: firstId }, body: { status: 'confirmed' } }, res);
        assert.equal(res.code, 200);

        res = response();
        await getMyRentalBookings({ user: { id: 1 }, query: { search: String(firstId), from: '2099-01-01', to: '2099-01-01' } }, res);
        assert.equal(res.body.total, 1);
        assert.equal(res.body.items[0].status, 'confirmed');

        const secondRequest = { ...request, body: { ...request.body, checkIn: '2099-01-03', checkOut: '2099-01-05' } };
        res = response();
        await createRentalBooking(secondRequest, res);
        assert.equal(res.code, 201);
        const secondId = res.body._id;
        await client.query(`UPDATE bookings SET payment_deadline=NOW()-interval '1 second' WHERE id=$1`, [secondId]);
        res = response();
        await submitPaymentProof({ user: { id: 1 }, params: { id: secondId }, body: { paymentProof: png } }, res);
        assert.equal(res.code, 409);
        await syncRentalBookingStates();
        const expired = await client.query('SELECT status FROM bookings WHERE id=$1', [secondId]);
        assert.equal(expired.rows[0].status, 'expired');
        res = response();
        await createRentalBooking(secondRequest, res);
        assert.equal(res.code, 201);
        const thirdId = res.body._id;
        res = response();
        await cancelRentalBooking({ user: { id: 1 }, params: { id: thirdId } }, res);
        assert.equal(res.code, 200);
        console.log('Tes booking, stok, bukti bayar, pencarian, dan pembatalan berhasil.');
    } finally {
        pool.query = originalQuery;
        pool.connect = originalConnect;
        client.release();
        await pool.end();
    }
};

run().catch((error) => { console.error(error); process.exitCode = 1; });