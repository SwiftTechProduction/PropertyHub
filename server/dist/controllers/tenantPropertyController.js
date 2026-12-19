"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.setRoomAvailability = exports.deleteTenantRoom = exports.updateTenantRoom = exports.deleteTenantProperty = exports.listTenantProperties = void 0;
const propertyDb_1 = require("../propertyDb");
const rentalRules_1 = require("../utils/rentalRules");
const propertyImages_1 = require("../utils/propertyImages");
const rentalBookingController_1 = require("./rentalBookingController");
const propertySummary = `p.id AS "_id",p.title,p.description,p.city,p.address,p.category_id AS "categoryId",
    (SELECT name FROM property_categories c WHERE c.id=p.category_id) AS category,
    p.property_type AS "propertyType",p.guest_capacity AS "guestCapacity",p.base_price AS "basePrice",
    p.image,p.images,p.amenities,p.is_active AS "isActive"`;
const listTenantProperties = async (req, res) => {
    const result = await propertyDb_1.pool.query(`SELECT ${propertySummary},
        COALESCE((SELECT json_agg(json_build_object('_id',r.id,'name',r.name,'description',r.description,
        'capacity',r.capacity,'totalUnits',r.total_units,'basePrice',r.base_price,'images',r.images) ORDER BY r.base_price)
        FROM property_rooms r WHERE r.property_id=p.id),'[]'::json) AS rooms,
        COALESCE((SELECT json_agg(json_build_object('_id',pr.id,'roomId',pr.room_id,'startsOn',pr.starts_on,'endsOn',pr.ends_on,
        'adjustmentType',pr.adjustment_type,'adjustmentValue',pr.adjustment_value,'eventName',pr.event_name) ORDER BY pr.starts_on)
        FROM price_rules pr WHERE pr.property_id=p.id),'[]'::json) AS "priceRules"
        FROM properties p WHERE p.tenant_id=$1 ORDER BY p.created_at DESC`, [req.user.id]);
    res.json(result.rows);
};
exports.listTenantProperties = listTenantProperties;
const deleteTenantProperty = async (req, res) => {
    const owned = await propertyDb_1.pool.query('SELECT id FROM properties WHERE id=$1 AND tenant_id=$2', [req.params.id, req.user.id]);
    if (!owned.rowCount)
        return res.status(404).json({ message: 'Properti tidak ditemukan.' });
    const hasBookings = await propertyDb_1.pool.query('SELECT 1 FROM bookings WHERE property_id=$1 LIMIT 1', [req.params.id]);
    if (hasBookings.rowCount)
        return res.status(409).json({ message: 'Properti memiliki riwayat booking. Nonaktifkan listing sebagai gantinya.' });
    const result = await propertyDb_1.pool.query('DELETE FROM properties WHERE id=$1 AND tenant_id=$2 RETURNING id', [req.params.id, req.user.id]);
    if (!result.rowCount)
        return res.status(404).json({ message: 'Properti tidak ditemukan.' });
    res.json({ message: 'Properti berhasil dihapus.' });
};
exports.deleteTenantProperty = deleteTenantProperty;
const updateTenantRoom = async (req, res) => {
    const { name, description, capacity, totalUnits, basePrice } = req.body;
    const roomName = String(name || '').trim();
    const roomCapacity = Number(capacity);
    const units = Number(totalUnits);
    const price = Number(basePrice);
    if (req.body.images !== undefined && !(0, propertyImages_1.validPropertyImages)(req.body.images))
        return res.status(400).json({ message: 'Maksimal 5 foto JPG/PNG dengan total 3 MB.' });
    if (!roomName || !String(description || '').trim() || String(description).length > 1000 || !Number.isInteger(roomCapacity) || roomCapacity < 1 || roomCapacity > 9999 || !Number.isInteger(units) || units < 1 || !Number.isFinite(price) || price < 0)
        return res.status(400).json({ message: 'Nama, deskripsi, kapasitas, jumlah unit, dan harga kamar wajib valid.' });
    try {
        await (0, rentalBookingController_1.syncRentalBookingStates)();
        const outcome = await (0, propertyDb_1.withPropertyTransaction)(async (client) => {
            const room = await client.query(`SELECT r.id FROM property_rooms r JOIN properties p ON p.id=r.property_id
                WHERE r.id=$1 AND p.id=$2 AND p.tenant_id=$3 FOR UPDATE OF r`, [req.params.roomId, req.params.id, req.user.id]);
            if (!room.rowCount)
                return 404;
            const booked = await client.query(`SELECT COALESCE(MAX((SELECT COUNT(*) FROM bookings b WHERE b.room_id=$1
                AND b.status IN ('waiting_for_payment','waiting_for_confirmation','confirmed') AND b.check_in<=days.day AND b.check_out>days.day)
                + COALESCE((SELECT manual_booked_units FROM room_availability WHERE room_id=$1 AND stay_date=days.day),0)),0)::int AS count
                FROM (SELECT stay_date AS day FROM room_availability WHERE room_id=$1 AND stay_date>=(NOW() AT TIME ZONE 'Asia/Jakarta')::date
                    UNION SELECT generate_series(GREATEST(check_in,(NOW() AT TIME ZONE 'Asia/Jakarta')::date),check_out-1,interval '1 day')::date
                    FROM bookings WHERE room_id=$1 AND status IN ('waiting_for_payment','waiting_for_confirmation','confirmed') AND check_out>(NOW() AT TIME ZONE 'Asia/Jakarta')::date) days`, [req.params.roomId]);
            if (Number(booked.rows[0].count) > units)
                return 409;
            await client.query(`UPDATE property_rooms SET name=$1,description=$2,capacity=$3,total_units=$4,base_price=$5,images=COALESCE($6::jsonb,images) WHERE id=$7`, [roomName, String(description).trim(), roomCapacity, units, price, req.body.images === undefined ? null : JSON.stringify(req.body.images), req.params.roomId]);
            return 200;
        });
        if (outcome === 404)
            return res.status(404).json({ message: 'Tipe kamar tidak ditemukan.' });
        if (outcome === 409)
            return res.status(409).json({ message: 'Jumlah unit tidak boleh kurang dari booking yang sudah ada.' });
        res.json({ message: 'Tipe kamar berhasil diperbarui.' });
    }
    catch {
        res.status(500).json({ message: 'Tipe kamar gagal diperbarui.' });
    }
};
exports.updateTenantRoom = updateTenantRoom;
const deleteTenantRoom = async (req, res) => {
    const owned = await propertyDb_1.pool.query(`SELECT r.id FROM property_rooms r JOIN properties p ON p.id=r.property_id
        WHERE r.id=$1 AND p.id=$2 AND p.tenant_id=$3`, [req.params.roomId, req.params.id, req.user.id]);
    if (!owned.rowCount)
        return res.status(404).json({ message: 'Tipe kamar tidak ditemukan.' });
    const bookings = await propertyDb_1.pool.query('SELECT 1 FROM bookings WHERE room_id=$1 AND property_id=$2 LIMIT 1', [req.params.roomId, req.params.id]);
    if (bookings.rowCount)
        return res.status(409).json({ message: 'Tipe kamar memiliki booking. Nonaktifkan listing sebagai gantinya.' });
    const result = await propertyDb_1.pool.query(`DELETE FROM property_rooms r USING properties p
        WHERE r.property_id=p.id AND p.tenant_id=$1 AND p.id=$2 AND r.id=$3 RETURNING r.id`, [req.user.id, req.params.id, req.params.roomId]);
    if (!result.rowCount)
        return res.status(404).json({ message: 'Tipe kamar tidak ditemukan.' });
    res.json({ message: 'Tipe kamar berhasil dihapus.' });
};
exports.deleteTenantRoom = deleteTenantRoom;
const setRoomAvailability = async (req, res) => {
    const { date } = req.body;
    const status = req.body.status === undefined && typeof req.body.isAvailable === 'boolean'
        ? (req.body.isAvailable ? 'available' : 'closed') : req.body.status;
    if (!(0, rentalRules_1.isValidIsoDate)(date) || !['available', 'closed', 'booked'].includes(status))
        return res.status(400).json({ message: 'Tanggal dan status ketersediaan tidak valid.' });
    const manualBookedUnits = status === 'booked' ? Number(req.body.manualBookedUnits ?? 1) : 0;
    if (!Number.isInteger(manualBookedUnits) || manualBookedUnits < (status === 'booked' ? 1 : 0))
        return res.status(400).json({ message: 'Jumlah unit yang dibooking tidak valid.' });
    try {
        await (0, rentalBookingController_1.syncRentalBookingStates)();
        const outcome = await (0, propertyDb_1.withPropertyTransaction)(async (client) => {
            const room = await client.query(`SELECT r.id,r.total_units FROM property_rooms r JOIN properties p ON p.id=r.property_id
                WHERE r.id=$1 AND p.id=$2 AND p.tenant_id=$3 FOR UPDATE OF r`, [req.params.roomId, req.params.id, req.user.id]);
            if (!room.rowCount)
                return { code: 404, message: 'Tipe kamar tidak ditemukan.' };
            const booked = await client.query(`SELECT COUNT(*)::int AS count FROM bookings WHERE room_id=$1 AND status IN ('waiting_for_payment','waiting_for_confirmation','confirmed')
                AND check_in <= $2::date AND check_out > $2::date`, [req.params.roomId, date]);
            const activeUnits = Number(booked.rows[0].count);
            if (status === 'closed' && activeUnits > 0)
                return { code: 409, message: 'Tanggal ini sudah memiliki booking aktif.' };
            if (manualBookedUnits + activeUnits > Number(room.rows[0].total_units))
                return { code: 409, message: 'Jumlah booking manual melebihi unit yang tersisa.' };
            const isAvailable = status !== 'closed';
            await client.query(`INSERT INTO room_availability (room_id,stay_date,is_available,status,manual_booked_units) VALUES ($1,$2,$3,$4,$5)
                ON CONFLICT (room_id,stay_date) DO UPDATE SET is_available=EXCLUDED.is_available,status=EXCLUDED.status,manual_booked_units=EXCLUDED.manual_booked_units`, [req.params.roomId, date, isAvailable, status, manualBookedUnits]);
            return { code: 200, date, isAvailable, status, manualBookedUnits, availableUnits: isAvailable ? Number(room.rows[0].total_units) - activeUnits - manualBookedUnits : 0 };
        });
        if (outcome.code !== 200)
            return res.status(outcome.code).json({ message: outcome.message });
        res.json(outcome);
    }
    catch {
        res.status(500).json({ message: 'Ketersediaan gagal diperbarui.' });
    }
};
exports.setRoomAvailability = setRoomAvailability;
