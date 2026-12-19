"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateRentalBookingStatus = exports.submitPaymentProof = exports.cancelRentalBooking = exports.getTenantRentalBookings = exports.getMyRentalBookings = exports.createRentalBooking = exports.syncRentalBookingStates = void 0;
const propertyDb_1 = require("../propertyDb");
const rentalRules_1 = require("../utils/rentalRules");
const indonesiaHolidays_1 = require("../utils/indonesiaHolidays");
const roomInventory_1 = require("../utils/roomInventory");
const syncRentalBookingStates = async () => {
    await propertyDb_1.pool.query(`UPDATE bookings SET status='expired', updated_at=NOW()
        WHERE status='waiting_for_payment' AND payment_deadline <= NOW()`);
    await propertyDb_1.pool.query(`UPDATE bookings SET status='completed', updated_at=NOW()
        WHERE status='confirmed' AND check_out <= (NOW() AT TIME ZONE 'Asia/Jakarta')::date`);
};
exports.syncRentalBookingStates = syncRentalBookingStates;
const createRentalBooking = async (req, res) => {
    const { propertyId, roomId, checkIn, checkOut, guests, expectedAmount } = req.body;
    const guestCount = Number(guests);
    if (!propertyId || !roomId || !(0, rentalRules_1.isValidStayRange)(checkIn, checkOut) || checkIn < (0, indonesiaHolidays_1.indonesiaToday)() || !Number.isInteger(guestCount) || guestCount < 1 || guestCount > 9999) {
        return res.status(400).json({ message: 'Properti, kamar, tanggal menginap, dan jumlah tamu harus valid.' });
    }
    try {
        await (0, exports.syncRentalBookingStates)();
        const booking = await (0, propertyDb_1.withPropertyTransaction)(async (client) => {
            const room = await client.query(`SELECT r.id, r.capacity, r.base_price FROM property_rooms r
                JOIN properties p ON p.id=r.property_id
                WHERE r.id=$1 AND p.id=$2 AND p.is_active=TRUE FOR UPDATE OF r`, [roomId, propertyId]);
            if (!room.rowCount || Number(room.rows[0].capacity) < guestCount)
                throw new Error('Kamar tidak tersedia untuk jumlah tamu tersebut.');
            const availability = await client.query(`SELECT BOOL_AND(${(0, roomInventory_1.openRoomSql)('r', 'dates.stay_date')} AND ${(0, roomInventory_1.availableUnitsSql)('r', 'dates.stay_date')} > 0) AS available
                FROM property_rooms r CROSS JOIN generate_series($2::date, $3::date-1, interval '1 day') dates(stay_date) WHERE r.id=$1`, [roomId, checkIn, checkOut]);
            if (!availability.rows[0].available)
                throw new Error('Kamar sudah tidak tersedia pada tanggal tersebut.');
            const price = await client.query(`SELECT SUM(${(0, indonesiaHolidays_1.nightlyPriceSql)('r.base_price', 'rule', 'dates.stay_date')}) AS amount
                FROM property_rooms r CROSS JOIN generate_series($2::date, $3::date-1, interval '1 day') dates(stay_date)
                LEFT JOIN LATERAL (SELECT adjustment_type, adjustment_value FROM price_rules
                    WHERE property_id=$4 AND (room_id=r.id OR room_id IS NULL)
                    AND starts_on<=dates.stay_date::date AND ends_on>=dates.stay_date::date
                    ORDER BY (room_id IS NOT NULL) DESC, created_at DESC LIMIT 1) rule ON TRUE
                WHERE r.id=$1`, [roomId, checkIn, checkOut, propertyId]);
            const amount = Number(price.rows[0].amount);
            if (expectedAmount !== undefined && Number(expectedAmount) !== amount)
                throw new Error('Harga telah berubah. Muat ulang halaman untuk melihat harga terbaru.');
            const result = await client.query(`INSERT INTO bookings(property_id,room_id,user_id,check_in,check_out,guests,amount)
                VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id AS "_id"`, [propertyId, roomId, req.user.id, checkIn, checkOut, guestCount, amount]);
            return result.rows[0];
        });
        res.status(201).json(booking);
    }
    catch (error) {
        res.status(409).json({ message: error.message || 'Pemesanan gagal dibuat.' });
    }
};
exports.createRentalBooking = createRentalBooking;
const listBookings = async (req, res, tenant) => {
    await (0, exports.syncRentalBookingStates)();
    if ((req.query.from && !(0, rentalRules_1.isValidIsoDate)(String(req.query.from))) || (req.query.to && !(0, rentalRules_1.isValidIsoDate)(String(req.query.to)))) {
        return res.status(400).json({ message: 'Tanggal filter order tidak valid.' });
    }
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const pageSize = Math.min(50, Math.max(1, Number.parseInt(req.query.pageSize, 10) || 10));
    const values = [req.user.id, String(req.query.search || '').trim(), String(req.query.status || ''), req.query.from || null, req.query.to || null];
    const owner = tenant ? 'p.tenant_id' : 'b.user_id';
    const searchName = tenant ? 'u.name' : 'p.title';
    const source = `FROM bookings b JOIN properties p ON p.id=b.property_id JOIN property_rooms r ON r.id=b.room_id
        JOIN users u ON u.id=b.user_id JOIN users tenant ON tenant.id=p.tenant_id
        WHERE ${owner}=$1 AND ($2='' OR b.id::text ILIKE '%'||$2||'%' OR ${searchName} ILIKE '%'||$2||'%')
        AND ($3='' OR b.status=$3) AND ($4::date IS NULL OR b.check_in >= $4::date) AND ($5::date IS NULL OR b.check_in <= $5::date)`;
    const items = await propertyDb_1.pool.query(`SELECT b.id AS "_id",b.check_in::text AS "checkIn",b.check_out::text AS "checkOut",
        b.guests,b.amount,b.status,b.payment_proof AS "paymentProof",b.payment_deadline AS "paymentDeadline",
        p.id AS "propertyId",p.title AS "propertyTitle",p.city,p.image,r.name AS "roomName",
        u.name AS "guestName",u.email AS "guestEmail",tenant.name AS "tenantName",tenant.email AS "tenantEmail"
        ${source} ORDER BY b.created_at DESC LIMIT $6 OFFSET $7`, [...values, pageSize, (page - 1) * pageSize]);
    const count = await propertyDb_1.pool.query(`SELECT COUNT(*)::int AS total ${source}`, values);
    res.json({ items: items.rows, total: count.rows[0].total, page, pageSize, pageCount: Math.ceil(count.rows[0].total / pageSize) });
};
const getMyRentalBookings = (req, res) => listBookings(req, res, false);
exports.getMyRentalBookings = getMyRentalBookings;
const getTenantRentalBookings = (req, res) => listBookings(req, res, true);
exports.getTenantRentalBookings = getTenantRentalBookings;
const cancelRentalBooking = async (req, res) => {
    await (0, exports.syncRentalBookingStates)();
    const result = await propertyDb_1.pool.query(`UPDATE bookings SET status='cancelled',updated_at=NOW()
        WHERE id=$1 AND user_id=$2 AND status='waiting_for_payment' AND payment_proof='' AND payment_deadline > NOW() RETURNING id`, [req.params.id, req.user.id]);
    if (!result.rowCount)
        return res.status(409).json({ message: 'Pesanan tidak dapat dibatalkan.' });
    res.json({ message: 'Booking berhasil dibatalkan.' });
};
exports.cancelRentalBooking = cancelRentalBooking;
const submitPaymentProof = async (req, res) => {
    const proof = String(req.body.paymentProof || '').trim();
    if (!(0, rentalRules_1.isValidImageDataUrl)(proof, ['image/jpeg', 'image/png'], 1_000_000))
        return res.status(400).json({ message: 'Bukti harus berupa JPG/PNG maksimal 1 MB.' });
    const bytes = Buffer.from(proof.split(',')[1], 'base64');
    const jpeg = proof.startsWith('data:image/jpeg;') && bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
    const png = proof.startsWith('data:image/png;') && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    if (!jpeg && !png)
        return res.status(400).json({ message: 'Isi file bukti harus berupa gambar JPG/PNG.' });
    await (0, exports.syncRentalBookingStates)();
    const result = await propertyDb_1.pool.query(`UPDATE bookings SET payment_proof=$1,status='waiting_for_confirmation',updated_at=NOW()
        WHERE id=$2 AND user_id=$3 AND status='waiting_for_payment' AND payment_deadline > NOW() RETURNING id`, [proof, req.params.id, req.user.id]);
    if (!result.rowCount)
        return res.status(409).json({ message: 'Booking tidak ditemukan atau tenggat pembayaran sudah lewat.' });
    res.json({ message: 'Bukti pembayaran terkirim untuk konfirmasi tenant.' });
};
exports.submitPaymentProof = submitPaymentProof;
const updateRentalBookingStatus = async (req, res) => {
    if (!['confirmed', 'rejected'].includes(req.body.status))
        return res.status(400).json({ message: 'Status keputusan tidak valid.' });
    const result = await propertyDb_1.pool.query(`UPDATE bookings b SET status=$1,updated_at=NOW() FROM properties p
        WHERE b.property_id=p.id AND p.tenant_id=$2 AND b.id=$3 AND b.status='waiting_for_confirmation' AND b.payment_proof<>'' RETURNING b.id`, [req.body.status, req.user.id, req.params.id]);
    if (!result.rowCount)
        return res.status(404).json({ message: 'Booking menunggu konfirmasi tidak ditemukan.' });
    res.json({ message: req.body.status === 'confirmed' ? 'Pembayaran dikonfirmasi.' : 'Bukti pembayaran ditolak.' });
};
exports.updateRentalBookingStatus = updateRentalBookingStatus;
